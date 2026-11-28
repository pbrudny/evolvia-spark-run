// Rule tests for the sample game. Plain node script: prints PASS/FAIL per check, exits 1 on any failure.
// When an AI change adds or changes a rule, it adds a check here.
import { create, step, hash, reachedMilestones, next, W, H, PLAYER_R, PLAYER_SPEED, START_LIVES, INVULNERABLE_TICKS, SPARK_R, SPARK_MAX_AXIS, sparkTurnTicks } from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const clone = (s) => JSON.parse(JSON.stringify(s));

{
  const a = create(42), b = create(42), c = create(43);
  check("same seed gives the same start", hash(a) === hash(b));
  check("a different seed gives a different start", hash(a) !== hash(c));
  check("level 1 starts with 6 sparks and 1 drifter", a.sparks.length === 6 && a.enemies.length === 1);
  check("player starts in the middle with full lives", a.player.x === W / 2 && a.player.y === H / 2 && a.lives === START_LIVES);
}
{
  const s = create(1);
  s.enemies = [];
  for (let i = 0; i < 500; i++) step(s, { dx: -1, dy: -1 });
  check("player stays inside the arena", s.player.x === PLAYER_R && s.player.y === PLAYER_R);
  const before = s.tick; step(s, { dx: 7, dy: -9 });
  check("inputs outside -1..1 are clamped to a normal diagonal step", s.player.x === PLAYER_R + Math.round(PLAYER_SPEED * 0.7071) && s.player.y === PLAYER_R && s.tick === before + 1);
}
{
  const s = create(1);
  s.enemies = [];
  s.sparks = [{ x: s.player.x, y: s.player.y }, { x: 2000, y: 2000 }];
  step(s);
  check("touching a spark collects it and scores 10 x level", s.sparks.length === 1 && s.score === 10);
  s.sparks = [{ x: s.player.x, y: s.player.y }];
  step(s);
  check("collecting the last spark starts the next level", s.level === 2 && s.sparks.length === 8 && s.enemies.length === 2);
}
{
  const s = create(1);
  s.player.inv = 0;
  s.enemies = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0 }];
  step(s);
  check("touching a drifter costs a life and gives a short shield", s.lives === START_LIVES - 1 && s.player.inv === INVULNERABLE_TICKS);
  step(s);
  check("the shield stops a second hit right away", s.lives === START_LIVES - 1);
  s.lives = 1; s.player.inv = 0; s.enemies = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0 }];
  step(s);
  check("losing the last life ends the game", s.over === true);
  const t = s.tick; step(s, { dx: 1, dy: 0 });
  check("nothing moves after game over", s.tick === t);
}
{
  const s = create(5);
  check("no milestone at level 1", reachedMilestones(s).length === 0);
  s.level = 3; check("level 3 milestone", reachedMilestones(s).join() === "level3");
  s.level = 5; check("level 5 milestone (and level 3)", reachedMilestones(s).join() === "level3,level5");
}
{
  const s = create(9), copy = clone(s);
  const a = [next(s), next(s)], b = [next(copy), next(copy)];
  check("the random generator lives in the state (a copy continues identically)", a.join() === b.join());
}
{
  // Moving sparks
  const s = create(7);
  s.enemies = [];
  const start = s.sparks.map((k) => k.x + "," + k.y).join();
  for (let i = 0; i < 30; i++) step(s);
  check("sparks move over time on level 1", s.sparks.map((k) => k.x + "," + k.y).join() !== start);

  const t = create(11);
  let allInt = true, inside = true, slow = true;
  const playerSlowest = Math.round(PLAYER_SPEED * 0.7071);
  for (const level of [1, 4, 9]) {
    t.level = level; t.enemies = []; t.lives = 99;
    t.sparks = Array.from({ length: 10 }, (_, i) => ({ x: 3000 + i * 5000, y: 3000 + i * 3000, vx: 0, vy: 0, turn: 0 }));
    for (let i = 0; i < 600; i++) {
      step(t, { dx: i % 120 < 60 ? 1 : -1, dy: i % 80 < 40 ? 1 : -1 });
      if (t.level !== level) break;
      for (const k of t.sparks) {
        if (![k.x, k.y, k.vx, k.vy].every(Number.isInteger)) allInt = false;
        if (k.x < SPARK_R || k.x > W - SPARK_R || k.y < SPARK_R || k.y > H - SPARK_R) inside = false;
        if (Math.abs(k.vx) > SPARK_MAX_AXIS || Math.abs(k.vy) > SPARK_MAX_AXIS || Math.hypot(k.vx, k.vy) >= playerSlowest) slow = false;
      }
    }
  }
  check("spark positions and speeds stay integers", allInt);
  check("sparks stay inside the play area", inside);
  check("a spark never moves faster than the player", slow && Math.hypot(SPARK_MAX_AXIS, SPARK_MAX_AXIS) < playerSlowest);

  const turns = (level) => {
    const u = create(3);
    u.level = level; u.enemies = [];
    u.sparks = Array.from({ length: 8 }, (_, i) => ({ x: 5000 + i * 7000, y: 4000, vx: 0, vy: 0, turn: 1 }));
    let n = 0;
    for (let i = 0; i < 900; i++) {
      u.player.x = PLAYER_R; u.player.y = H - PLAYER_R; // keep the player parked in a corner
      const before = u.sparks.map((k) => k.turn), count = u.sparks.length;
      step(u);
      if (u.sparks.length !== count) break;
      u.sparks.forEach((k, j) => { if (k.turn > before[j] - 1) n++; }); // timer was reset: a new heading
    }
    return n;
  };
  check("higher levels change direction more often than level 1", sparkTurnTicks(5) < sparkTurnTicks(1) && turns(5) > turns(1));

  const r1 = create(21), r2 = create(21);
  for (let i = 0; i < 300; i++) { const inp = { dx: (i >> 4) % 3 - 1, dy: (i >> 5) % 3 - 1 }; step(r1, inp); step(r2, inp); }
  check("same seed and inputs give identical spark positions", JSON.stringify(r1.sparks) === JSON.stringify(r2.sparks) && hash(r1) === hash(r2));
}
process.exit(ok ? 0 : 1);
