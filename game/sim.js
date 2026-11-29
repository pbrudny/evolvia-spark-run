// All game rules live here. This file is the contract between the game and the Evolvia platform:
//   create(seed) -> state, step(state, input) -> state, hash(state) -> string, milestones, reachedMilestones(state)
// Rules (see constitution.md): deterministic only. Use the seeded random generator below (next(s)),
// integers for positions and speeds, no Math.random(), no Date, no timers, no network, no DOM.
//
// Sample game "Spark Run": move with the arrow keys, collect every (wandering) spark to clear a level, avoid the drifters.

export const TICK_RATE = 30; // steps per second
export const W = 64000;      // arena width in milli-pixels (640 px)
export const H = 36000;      // arena height in milli-pixels (360 px)

export const PLAYER_R = 1200;
export const PLAYER_SPEED = 320; // per tick
export const SPARK_R = 700;
export const ENEMY_R = 1400;
export const START_LIVES = 3;
export const INVULNERABLE_TICKS = 60;
// Spark combo: three pickups, each within COMBO_WINDOW_TICKS of the one before, give a short speed boost.
export const COMBO_SIZE = 3;
export const COMBO_WINDOW_TICKS = 45; // 1.5 seconds
export const BOOST_TICKS = 60;        // 2 seconds
export const BOOST_SPEED = 160;       // extra speed per tick while boosted (+50%)
export const BOMB_TICKS = 45;     // fuse: 1.5 seconds
export const BOMB_RADIUS = 9000;  // drifters whose centre is this close are cleared (1.5x the old 6000)
export const BOMB_COOLDOWN = 30;  // ticks after a blast before the next bomb
export const BLAST_TICKS = 10;    // how long the explosion flash is shown
export const BOMB_R = 1050;       // size of the bomb itself: spiders bounce off it (1.5x the old 700)
export const LIFE_CUE_TICKS = 60; // how long the "+1 LIFE" message is shown (2 seconds)
export const DANGER_TICKS = 15;   // incoming-danger look-ahead: half a second
export const DANGER_R = PLAYER_R + ENEMY_R + 400; // a projected spider this close counts as a hit
// Energy barriers: short bars placed just in front of the player that spiders bounce off.
export const BARRIER_TICKS = 6 * TICK_RATE; // each lasts 6 seconds (180 ticks)
export const MAX_BARRIERS = 2;              // at most this many at once
export const BARRIERS_PER_LEVEL = 3;        // placements allowed per level
export const BARRIER_HALF_LEN = 3000;       // half the bar's length
export const BARRIER_HALF_W = 300;          // half the bar's thickness
export const BARRIER_GAP = PLAYER_R + 1200; // bar centre distance from the player centre

// Goals the platform knows about. Reaching one unlocks "What if…?" suggestions for this version.
// minSeconds: the platform rejects a milestone reached faster than this after the session starts.
// Keep it at about half of the bot's fastest time (the gates check this), so a fast human is never rejected.
export const milestones = [
  { id: "level3", name: "Reach level 3", minSeconds: 5 },
  { id: "level5", name: "Reach level 5", minSeconds: 15 },
];

export function reachedMilestones(s) {
  const ids = [];
  if (s.level >= 3) ids.push("level3");
  if (s.level >= 5) ids.push("level5");
  return ids;
}

// Seeded random generator (mulberry32). Its whole state is s.rand, so a state copy replays exactly.
export function next(s) {
  s.rand = (s.rand + 0x6d2b79f5) >>> 0;
  let t = s.rand;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (s, lo, hi) => lo + Math.floor(next(s) * (hi - lo + 1));

export function create(seed = 1) {
  const s = {
    tick: 0, rand: seed >>> 0, level: 0, score: 0, lives: START_LIVES, over: false,
    player: { x: W / 2, y: H / 2, inv: INVULNERABLE_TICKS, combo: 0, lastPick: 0, boost: 0, fx: 1, fy: 0 },
    sparks: [], enemies: [],
    bombs: [], bombCooldown: 0, blasts: [],
    barriers: [], barrierLeft: BARRIERS_PER_LEVEL,
    spiderBonus: false, lifeCue: 0, danger: false,
  };
  startLevel(s, 1);
  return s;
}

function startLevel(s, level) {
  s.level = level;
  s.sparks = [];
  for (let i = 0; i < 4 + 2 * level; i++) {
    // fruit: which fruit picture this spark shows (fixed for its whole life, look only)
    const k = { x: randInt(s, 3000, W - 3000), y: randInt(s, 3000, H - 3000), vx: 0, vy: 0, turn: 0, fruit: i % 3 };
    newHeading(s, k);
    s.sparks.push(k);
  }
  s.enemies = [];
  const speed = 140 + 25 * level;
  for (let i = 0; i < level; i++) {
    // start on the edges, away from the player
    const onSide = next(s) < 0.5;
    const x = onSide ? (next(s) < 0.5 ? 2000 : W - 2000) : randInt(s, 2000, W - 2000);
    const y = onSide ? randInt(s, 2000, H - 2000) : (next(s) < 0.5 ? 2000 : H - 2000);
    s.enemies.push({ x, y, vx: next(s) < 0.5 ? speed : -speed, vy: next(s) < 0.5 ? speed : -speed });
  }
  s.player.inv = INVULNERABLE_TICKS;
  s.spiderBonus = false; // each level can give the clear-all-spiders life once
  s.barrierLeft = BARRIERS_PER_LEVEL;
}

const touching = (a, ar, b, br) => {
  const dx = a.x - b.x, dy = a.y - b.y, r = ar + br;
  return dx * dx + dy * dy <= r * r;
};
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// The player loses a life and goes back to the centre, briefly safe.
function hitPlayer(s) {
  const p = s.player;
  s.lives--;
  p.x = W / 2; p.y = H / 2; p.inv = INVULNERABLE_TICKS;
  if (s.lives <= 0) s.over = true;
}

// Bombs never run out, but only as many can be ticking at once as the level number.
// Each fuse counts down; at zero it clears nearby drifters, hits the player too if they
// are still inside the blast, and frees its slot.
export const maxBombs = (s) => s.level;

function updateBomb(s, wantsBomb) {
  if (s.bombCooldown > 0) s.bombCooldown--;
  if (s.lifeCue > 0) s.lifeCue--;
  for (const bl of s.blasts) bl.t--;
  s.blasts = s.blasts.filter((bl) => bl.t > 0);
  for (const b of s.bombs) {
    b.t--;
    if (b.t <= 0) {
      const had = s.enemies.length;
      s.enemies = s.enemies.filter((e) => !touching(b, BOMB_RADIUS, e, 0));
      // blowing up the last spider of the level gives one extra life, once per level
      if (had > 0 && s.enemies.length === 0 && !s.spiderBonus) {
        s.spiderBonus = true;
        s.lives++;
        s.lifeCue = LIFE_CUE_TICKS;
      }
      if (s.player.inv === 0 && touching(b, BOMB_RADIUS, s.player, PLAYER_R)) hitPlayer(s);
      s.blasts.push({ x: b.x, y: b.y, t: BLAST_TICKS });
      s.bombCooldown = BOMB_COOLDOWN;
    }
  }
  s.bombs = s.bombs.filter((b) => b.t > 0);
  if (wantsBomb && s.bombCooldown === 0 && s.bombs.length < maxBombs(s)) {
    s.bombs.push({ x: s.player.x, y: s.player.y, t: BOMB_TICKS });
  }
}

// A spider that walks into a ticking bomb steps back and bounces, like off a wall:
// it flips the part of its speed along the side it hit. A spider a bomb was dropped
// on top of just walks off it.
// (ox, oy) is where the spider stood before this step.
function bounceOffBombs(s, e, ox, oy) {
  for (const b of s.bombs) {
    if (!touching(e, ENEMY_R, b, BOMB_R)) continue;
    if (touching({ x: ox, y: oy }, ENEMY_R, b, BOMB_R)) continue;
    e.x = ox; e.y = oy;
    if (Math.abs(b.x - ox) >= Math.abs(b.y - oy)) e.vx = -e.vx; else e.vy = -e.vy;
  }
}

// Barriers count down and vanish at zero. A press places a new one in front of the player
// (the way they last moved), across their path, if fewer than MAX_BARRIERS are up and
// placements are left this level. Barriers never touch the player or the fruit.
function updateBarriers(s, wants) {
  for (const b of s.barriers) b.t--;
  s.barriers = s.barriers.filter((b) => b.t > 0);
  if (!wants || s.barriers.length >= MAX_BARRIERS || s.barrierLeft <= 0) return;
  const p = s.player, across = p.fx !== 0; // facing left/right: an upright bar
  const hw = across ? BARRIER_HALF_W : BARRIER_HALF_LEN, hh = across ? BARRIER_HALF_LEN : BARRIER_HALF_W;
  s.barriers.push({
    x: clamp(p.x + p.fx * BARRIER_GAP, hw, W - hw),
    y: clamp(p.y + p.fy * BARRIER_GAP, hh, H - hh),
    hw, hh, t: BARRIER_TICKS,
  });
  s.barrierLeft--;
}

// How far (x, y) is outside barrier b on each axis (0 when inside that axis' span).
const outside = (b, x, y) => [Math.max(Math.abs(x - b.x) - b.hw, 0), Math.max(Math.abs(y - b.y) - b.hh, 0)];
const touchesBarrier = (b, x, y) => { const [ax, ay] = outside(b, x, y); return ax * ax + ay * ay <= ENEMY_R * ENEMY_R; };

// Same bounce as off a bomb or wall: step back and flip the speed along the side that was hit.
function bounceOffBarriers(s, e, ox, oy) {
  for (const b of s.barriers) {
    if (!touchesBarrier(b, e.x, e.y) || touchesBarrier(b, ox, oy)) continue;
    const [ax, ay] = outside(b, ox, oy);
    e.x = ox; e.y = oy;
    if (ax >= ay) e.vx = -e.vx; else e.vy = -e.vy;
  }
}

// Incoming danger (information only, changes nothing else): a spider is getting closer and,
// walking straight on for up to DANGER_TICKS, would come within DANGER_R of the player.
const dist2 = (ax, ay, b) => (ax - b.x) * (ax - b.x) + (ay - b.y) * (ay - b.y);
export function inDanger(s) {
  const p = s.player;
  for (const e of s.enemies) {
    const now = dist2(e.x, e.y, p);
    if (dist2(e.x + e.vx, e.y + e.vy, p) >= now) continue; // not getting closer
    for (let t = 1; t <= DANGER_TICKS; t++) {
      if (dist2(e.x + e.vx * t, e.y + e.vy * t, p) <= DANGER_R * DANGER_R) return true;
    }
  }
  return false;
}

// Moving sparks. They wander, turn now and then, and steer away from a nearby player.
// Each speed component is capped at SPARK_MAX_AXIS, so even diagonally (about 141) a spark
// is slower than the player's slowest (diagonal) step (about 226).
export const SPARK_MAX_AXIS = 100;
export const sparkSpeed = (level) => Math.min(40 + 12 * level, SPARK_MAX_AXIS);
export const sparkTurnTicks = (level) => Math.max(15, 100 - 15 * level); // shortest time between turns
const sparkFleeRange = (level) => Math.min(6000 + 500 * level, 10000);
const sparkSteer = (level) => Math.min(3 + 2 * level, 15); // how hard a spark swerves per tick
const DIRS = [[10, 0], [7, 7], [0, 10], [-7, 7], [-10, 0], [-7, -7], [0, -10], [7, -7]]; // tenths

function newHeading(s, k) {
  const [dx, dy] = DIRS[randInt(s, 0, 7)], sp = sparkSpeed(s.level), t = sparkTurnTicks(s.level);
  k.vx = Math.trunc((dx * sp) / 10);
  k.vy = Math.trunc((dy * sp) / 10);
  k.turn = randInt(s, t, 2 * t);
}

function moveSpark(s, k, p) {
  if (k.vx === undefined) { k.vx = 0; k.vy = 0; k.turn = 0; }
  if (--k.turn <= 0) newHeading(s, k);
  const ax = k.x - p.x, ay = k.y - p.y, range = sparkFleeRange(s.level);
  if (ax * ax + ay * ay < range * range) {
    const d = Math.round(Math.sqrt(ax * ax + ay * ay)) || 1, sp = sparkSpeed(s.level), st = sparkSteer(s.level);
    const tx = Math.trunc((ax * sp) / d), ty = Math.trunc((ay * sp) / d);
    k.vx += clamp(tx - k.vx, -st, st);
    k.vy += clamp(ty - k.vy, -st, st);
  }
  k.vx = clamp(k.vx, -SPARK_MAX_AXIS, SPARK_MAX_AXIS);
  k.vy = clamp(k.vy, -SPARK_MAX_AXIS, SPARK_MAX_AXIS);
  k.x += k.vx; k.y += k.vy;
  if (k.x < SPARK_R || k.x > W - SPARK_R) { k.vx = -k.vx; k.x = clamp(k.x, SPARK_R, W - SPARK_R); }
  if (k.y < SPARK_R || k.y > H - SPARK_R) { k.vy = -k.vy; k.y = clamp(k.y, SPARK_R, H - SPARK_R); }
}

// input: { dx: -1|0|1, dy: -1|0|1, bomb: true|false, barrier: true|false }
export function step(s, input = { dx: 0, dy: 0 }) {
  if (s.over) return s;
  const p = s.player;
  const dx = clamp(input.dx | 0, -1, 1), dy = clamp(input.dy | 0, -1, 1);
  const diag = dx !== 0 && dy !== 0;
  const base = p.boost > 0 ? PLAYER_SPEED + BOOST_SPEED : PLAYER_SPEED;
  const sp = diag ? Math.round(base * 0.7071) : base;
  p.x = clamp(p.x + dx * sp, PLAYER_R, W - PLAYER_R);
  p.y = clamp(p.y + dy * sp, PLAYER_R, H - PLAYER_R);
  if (p.inv > 0) p.inv--;
  if (p.boost > 0) p.boost--;
  if (dx !== 0) { p.fx = dx; p.fy = 0; } else if (dy !== 0) { p.fx = 0; p.fy = dy; }
  updateBomb(s, !!input.bomb);
  updateBarriers(s, !!input.barrier);

  for (const e of s.enemies) {
    const ox = e.x, oy = e.y;
    e.x += e.vx; e.y += e.vy;
    if (e.x < ENEMY_R || e.x > W - ENEMY_R) { e.vx = -e.vx; e.x = clamp(e.x, ENEMY_R, W - ENEMY_R); }
    if (e.y < ENEMY_R || e.y > H - ENEMY_R) { e.vy = -e.vy; e.y = clamp(e.y, ENEMY_R, H - ENEMY_R); }
    bounceOffBombs(s, e, ox, oy);
    bounceOffBarriers(s, e, ox, oy);
    if (p.inv === 0 && touching(p, PLAYER_R, e, ENEMY_R)) {
      hitPlayer(s);
      if (s.over) break;
    }
  }

  for (const k of s.sparks) moveSpark(s, k, p);
  const before = s.sparks.length;
  s.sparks = s.sparks.filter((k) => !touching(p, PLAYER_R, k, SPARK_R));
  const picked = before - s.sparks.length;
  s.score += picked * 10 * s.level;

  // spark combo: the chain breaks if the window passes without a pickup
  if (p.combo > 0 && s.tick - p.lastPick > COMBO_WINDOW_TICKS) p.combo = 0;
  for (let i = 0; i < picked; i++) {
    p.combo++;
    p.lastPick = s.tick;
    if (p.combo >= COMBO_SIZE) { p.boost = BOOST_TICKS; p.combo = 0; } // refreshes, never stacks
  }
  if (!s.over && s.sparks.length === 0) startLevel(s, s.level + 1);
  s.danger = !s.over && inDanger(s);

  s.tick++;
  return s;
}

// Fingerprint of the whole state (FNV-1a over its JSON). Same seed + same inputs => same hash.
export function hash(s) {
  const str = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
