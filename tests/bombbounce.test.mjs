// Rule tests: spiders bounce off ticking bombs. Plain node script: prints PASS/FAIL per check, exits 1 on any failure.
import { create, step, hash, ENEMY_R, BOMB_R } from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const WAIT = { dx: 0, dy: 0 };
const overlaps = (e, b) => (e.x - b.x) ** 2 + (e.y - b.y) ** 2 <= (ENEMY_R + BOMB_R) ** 2;

// A quiet arena: one far spark so the level does not change, a safe player, no drifters yet.
function quiet() {
  const s = create(1);
  s.sparks = [{ x: 2000, y: 2000 }];
  s.enemies = [];
  s.player.inv = 10000;
  return s;
}

{
  const s = quiet();
  const b = { x: 14000, y: 18000, t: 1000 };
  s.bombs = [b];
  s.enemies = [{ x: 10000, y: 18000, vx: 200, vy: 0 }];
  let flipped = false, everOverlap = false;
  for (let i = 0; i < 40; i++) {
    step(s, WAIT);
    const e = s.enemies[0];
    if (overlaps(e, b)) everOverlap = true;
    if (e.vx < 0) flipped = true;
  }
  const e = s.enemies[0];
  check("a spider walking into a bomb reverses its direction", flipped && e.vx === -200 && e.vy === 0);
  check("the spider never overlaps the bomb", !everOverlap);
  check("after bouncing the spider walks away from the bomb", e.x < 10000);
  check("positions stay integers", Number.isInteger(e.x) && Number.isInteger(e.y));
}
{
  const s = quiet();
  const b = { x: 20000, y: 14000, t: 1000 };
  s.bombs = [b];
  s.enemies = [{ x: 20000, y: 10000, vx: 0, vy: 200 }];
  let everOverlap = false;
  for (let i = 0; i < 40; i++) { step(s, WAIT); if (overlaps(s.enemies[0], b)) everOverlap = true; }
  check("a spider hitting a bomb from above bounces back up", s.enemies[0].vy === -200 && !everOverlap);
}
{
  const s = quiet();
  const b = { x: 20000, y: 18000, t: 1000 };
  s.bombs = [b];
  s.enemies = [{ x: 18000, y: 18000, vx: -200, vy: 0 }]; // bomb dropped on top of it
  step(s, WAIT);
  check("a spider a bomb lands on keeps walking off it", s.enemies[0].vx === -200 && s.enemies[0].x === 17800);
}
{
  const s = quiet();
  s.enemies = [{ x: 10000, y: 18000, vx: 200, vy: 0 }];
  for (let i = 0; i < 40; i++) step(s, WAIT);
  check("without a bomb the spider keeps going", s.enemies[0].vx === 200 && s.enemies[0].x === 18000);
}
{
  const play = () => {
    const s = create(3);
    for (let i = 0; i < 600; i++) step(s, { dx: (i >> 5) % 3 - 1, dy: (i >> 6) % 3 - 1, bomb: i % 23 === 0 });
    return hash(s);
  };
  check("same seed and same inputs give the same game with bouncing spiders", play() === play());
}
process.exit(ok ? 0 : 1);
