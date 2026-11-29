// Rule tests: energy barriers. Plain node script: prints PASS/FAIL per check, exits 1 on any failure.
import {
  create, step, hash, touchesBarrier, ENEMY_R, PLAYER_R, SPARK_R,
  BARRIER_TICKS, MAX_BARRIERS, BARRIERS_PER_LEVEL,
} from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const WAIT = { dx: 0, dy: 0 };
const PLACE = { dx: 0, dy: 0, barrier: true };

// A quiet arena: one far spark so the level does not change, a safe player, no spiders.
function quiet() {
  const s = create(1);
  s.sparks = [{ x: 2000, y: 2000 }];
  s.enemies = [];
  s.player.inv = 10000;
  return s;
}

{
  const s = quiet();
  step(s, PLACE);
  const b = s.barriers[0], p = s.player;
  check("pressing the barrier key places a barrier", s.barriers.length === 1);
  check("placing a barrier uses one of the level's placements", s.barriersLeft === BARRIERS_PER_LEVEL - 1);
  check("the barrier stands in front of the player, not on them", b && b.x > p.x && !touchesBarrier(p, PLAYER_R, b));
  check("barrier position and lifetime are integers", b && [b.x, b.y, b.hw, b.hh, b.t].every(Number.isInteger));
  step(s, PLACE);
  step(s, PLACE);
  check("a third barrier while two stand is ignored", s.barriers.length === MAX_BARRIERS && s.barriersLeft === BARRIERS_PER_LEVEL - 2);
}
{
  const s = quiet();
  step(s, PLACE);
  for (let i = 0; i < BARRIER_TICKS - 1; i++) step(s, WAIT);
  check("a barrier is still there just before its lifetime ends", s.barriers.length === 1);
  step(s, WAIT);
  check("a barrier disappears after about 6 seconds", s.barriers.length === 0 && BARRIER_TICKS === 180);
}
{
  const s = quiet();
  s.barriersLeft = 0;
  step(s, PLACE);
  check("no barrier is placed when the level's count is used up", s.barriers.length === 0 && s.barriersLeft === 0);
  s.barriers = [{ x: 10000, y: 10000, hw: 400, hh: 3000, t: 100 }];
  s.sparks = []; // last fruit gone: the next step starts a new level
  step(s, WAIT);
  check("a new level resets the barrier count and clears barriers", s.level === 2 && s.barriersLeft === BARRIERS_PER_LEVEL && s.barriers.length === 0);
}
{
  const s = quiet();
  const b = { x: 20000, y: 18000, hw: 400, hh: 3000, t: 1000 };
  s.barriers = [b];
  s.enemies = [{ x: 10000, y: 18000, vx: 200, vy: 0 }];
  let flipped = false, inside = false;
  for (let i = 0; i < 120; i++) {
    step(s, WAIT);
    if (touchesBarrier(s.enemies[0], ENEMY_R, b)) inside = true;
    if (s.enemies[0].vx < 0) flipped = true;
  }
  const e = s.enemies[0];
  check("a spider walking into a barrier reverses like at a wall", flipped && e.vx === -200 && e.vy === 0);
  check("the spider never ends up inside the barrier", !inside && e.x < 10000);
}
{
  const s = quiet();
  const b = { x: 20000, y: 14000, hw: 3000, hh: 400, t: 1000 };
  s.barriers = [b];
  s.enemies = [{ x: 20000, y: 8000, vx: 0, vy: 200 }];
  let inside = false;
  for (let i = 0; i < 60; i++) { step(s, WAIT); if (touchesBarrier(s.enemies[0], ENEMY_R, b)) inside = true; }
  check("a spider hitting a flat barrier from above bounces back up", s.enemies[0].vy === -200 && !inside);
}
{
  const s = quiet();
  s.player.x = 30000; s.player.y = 18000;
  s.barriers = [{ x: 32000, y: 18000, hw: 400, hh: 3000, t: 1000 }];
  for (let i = 0; i < 20; i++) step(s, { dx: 1, dy: 0 });
  check("the player walks straight through a barrier", s.player.x === 30000 + 20 * 320);
}
{
  const s = quiet();
  const p = s.player; // centre of the arena, facing right
  s.sparks = [{ x: p.x + 4000, y: p.y + 1000, vx: 0, vy: 0, turn: 1000 }];
  step(s, PLACE);
  const b = s.barriers[0];
  check("a barrier is shifted away from a fruit in front of the player", b && b.x < s.player.x);
  check("a fruit is never covered by a barrier", b && s.sparks.every((k) => !touchesBarrier(k, SPARK_R, b)));

  const t = quiet();
  const q = t.player;
  t.sparks = [{ x: q.x + 4000, y: q.y, vx: 0, vy: 0, turn: 1000 }, { x: q.x - 4000, y: q.y, vx: 0, vy: 0, turn: 1000 }];
  step(t, PLACE);
  check("with fruits on both sides the placement is refused and not used up", t.barriers.length === 0 && t.barriersLeft === BARRIERS_PER_LEVEL);
}
{
  const s = quiet();
  for (let i = 0; i < 5; i++) step(s, { dx: 0, dy: 1 });
  step(s, PLACE);
  const b = s.barriers[0];
  check("moving down places a flat barrier below the player", b && b.hw > b.hh && b.y > s.player.y);
}
{
  const play = () => {
    const s = create(5);
    for (let i = 0; i < 900; i++) step(s, { dx: (i >> 5) % 3 - 1, dy: (i >> 6) % 3 - 1, barrier: i % 37 === 0 });
    return hash(s);
  };
  check("same seed and same inputs give the same game with barriers", play() === play());
}
process.exit(ok ? 0 : 1);
