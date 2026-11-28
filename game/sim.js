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

// Goals the platform knows about. Reaching one unlocks "What if…?" suggestions for this version.
// minSeconds: the platform rejects a milestone reached faster than this after the session starts.
// Keep it at about half of the bot's fastest time (the gates check this), so a fast human is never rejected.
export const milestones = [
  { id: "level3", name: "Reach level 3", minSeconds: 6 },
  { id: "level5", name: "Reach level 5", minSeconds: 18 },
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
    player: { x: W / 2, y: H / 2, inv: INVULNERABLE_TICKS },
    sparks: [], enemies: [],
  };
  startLevel(s, 1);
  return s;
}

function startLevel(s, level) {
  s.level = level;
  s.sparks = [];
  for (let i = 0; i < 4 + 2 * level; i++) {
    const k = { x: randInt(s, 3000, W - 3000), y: randInt(s, 3000, H - 3000), vx: 0, vy: 0, turn: 0 };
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
}

const touching = (a, ar, b, br) => {
  const dx = a.x - b.x, dy = a.y - b.y, r = ar + br;
  return dx * dx + dy * dy <= r * r;
};
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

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

// input: { dx: -1|0|1, dy: -1|0|1 }
export function step(s, input = { dx: 0, dy: 0 }) {
  if (s.over) return s;
  const p = s.player;
  const dx = clamp(input.dx | 0, -1, 1), dy = clamp(input.dy | 0, -1, 1);
  const diag = dx !== 0 && dy !== 0;
  const sp = diag ? Math.round(PLAYER_SPEED * 0.7071) : PLAYER_SPEED;
  p.x = clamp(p.x + dx * sp, PLAYER_R, W - PLAYER_R);
  p.y = clamp(p.y + dy * sp, PLAYER_R, H - PLAYER_R);
  if (p.inv > 0) p.inv--;

  for (const e of s.enemies) {
    e.x += e.vx; e.y += e.vy;
    if (e.x < ENEMY_R || e.x > W - ENEMY_R) { e.vx = -e.vx; e.x = clamp(e.x, ENEMY_R, W - ENEMY_R); }
    if (e.y < ENEMY_R || e.y > H - ENEMY_R) { e.vy = -e.vy; e.y = clamp(e.y, ENEMY_R, H - ENEMY_R); }
    if (p.inv === 0 && touching(p, PLAYER_R, e, ENEMY_R)) {
      s.lives--;
      p.x = W / 2; p.y = H / 2; p.inv = INVULNERABLE_TICKS;
      if (s.lives <= 0) { s.over = true; break; }
    }
  }

  for (const k of s.sparks) moveSpark(s, k, p);
  const before = s.sparks.length;
  s.sparks = s.sparks.filter((k) => !touching(p, PLAYER_R, k, SPARK_R));
  s.score += (before - s.sparks.length) * 10 * s.level;
  if (!s.over && s.sparks.length === 0) startLevel(s, s.level + 1);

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
