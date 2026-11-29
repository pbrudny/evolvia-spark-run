// Rule tests: temporary energy barriers. Plain node script: prints PASS/FAIL per check, exits 1 on any failure.
import { create, step, hash, BARRIER_TICKS, MAX_BARRIERS, BARRIERS_PER_LEVEL, PLAYER_R, PLAYER_SPEED } from "../game/sim.js";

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
const overlapsPlayer = (b, p) =>
  Math.max(Math.abs(p.x - b.x) - b.hw, 0) ** 2 + Math.max(Math.abs(p.y - b.y) - b.hh, 0) ** 2 <= PLAYER_R * PLAYER_R;

{
  const s = quiet();
  const left = s.barrierLeft;
  step(s, PLACE);
  const b = s.barriers[0], p = s.player;
  check("a new level starts with the full barrier count", left === BARRIERS_PER_LEVEL);
  check("placing a barrier creates one", s.barriers.length === 1);
  check("the barrier is near the player but not on them", Math.abs(b.x - p.x) < 5000 && Math.abs(b.y - p.y) < 5000 && !overlapsPlayer(b, p));
  check("placing a barrier uses one placement", s.barrierLeft === BARRIERS_PER_LEVEL - 1);
  check("barrier positions are integers", [b.x, b.y, b.hw, b.hh, b.t].every(Number.isInteger));
}
{
  const s = quiet();
  for (let i = 0; i < MAX_BARRIERS; i++) step(s, PLACE);
  const left = s.barrierLeft;
  step(s, PLACE);
  check("a third barrier while two are up is ignored", s.barriers.length === MAX_BARRIERS && s.barrierLeft === left);
}
{
  const s = quiet();
  s.barrierLeft = 0;
  step(s, PLACE);
  check("no barrier is placed when none are left", s.barriers.length === 0 && s.barrierLeft === 0);
  s.sparks = []; // the next step clears the level
  step(s, WAIT);
  check("the barrier count resets on a new level", s.level === 2 && s.barrierLeft === BARRIERS_PER_LEVEL);
}
{
  const s = quiet();
  step(s, PLACE);
  for (let i = 0; i < BARRIER_TICKS - 1; i++) step(s, WAIT);
  const still = s.barriers.length === 1;
  step(s, WAIT);
  check("a barrier lasts its full lifetime", still);
  check("a barrier is removed after its lifetime", s.barriers.length === 0);
}
{
  const s = quiet();
  step(s, PLACE); // player faces right: an upright bar to the right of the player
  const b = s.barriers[0];
  s.enemies = [{ x: b.x + 6000, y: b.y, vx: -200, vy: 0 }];
  let flipped = false, crossed = false;
  for (let i = 0; i < 40; i++) {
    step(s, WAIT);
    const e = s.enemies[0];
    if (e && e.vx > 0) flipped = true;
    if (e && e.x <= b.x) crossed = true;
  }
  const e = s.enemies[0];
  check("a spider walking into a barrier is not destroyed", s.enemies.length === 1);
  check("a spider walking into a barrier reverses like off a wall", flipped && e.vx === 200 && e.vy === 0);
  check("the spider never passes through the barrier", !crossed);
}
{
  const s = quiet();
  step(s, PLACE);
  const b = s.barriers[0], x0 = s.player.x, lives = s.lives;
  for (let i = 0; i < 20; i++) step(s, { dx: 1, dy: 0 });
  check("the player walks straight through a barrier", s.player.x === x0 + 20 * PLAYER_SPEED && s.player.x > b.x + b.hw);
  check("the barrier does not hurt the player", s.lives === lives && s.barriers.length === 1);
}
{
  const play = () => {
    const s = create(5);
    for (let i = 0; i < 900; i++) step(s, { dx: (i >> 5) % 3 - 1, dy: (i >> 6) % 3 - 1, bomb: i % 37 === 0, barrier: i % 29 === 0 });
    return hash(s);
  };
  check("same seed and same inputs with barriers give the same game", play() === play());
}
process.exit(ok ? 0 : 1);
