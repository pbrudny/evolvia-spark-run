// Rule tests for the bomb limit: bombs never run out, but only as many can be ticking at once as the level number.
import { create, step, maxBombs, BOMB_TICKS, BOMB_COOLDOWN } from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const BOMB = { dx: 0, dy: 0, bomb: true }, WAIT = { dx: 0, dy: 0 };

// A quiet arena on the given level: one far spark so the level does not change, no drifters.
function quietLevel(level) {
  const s = create(3);
  s.level = level;
  s.sparks = [{ x: 2000, y: 2000 }];
  s.enemies = [];
  s.player.inv = 1000; // stay safe while standing on our own bombs
  return s;
}
{
  const s = quietLevel(1);
  let placed = 0;
  for (let n = 0; n < 50; n++) {
    s.player.inv = 1000;
    step(s, BOMB);
    if (s.bombs.length === 1) placed++;
    for (let i = 0; i < BOMB_TICKS + BOMB_COOLDOWN; i++) step(s, WAIT); // explode, then cool down
  }
  check("bombs never run out over many placements", placed === 50 && !s.over);
}
for (const level of [1, 2, 3, 5]) {
  const s = quietLevel(level);
  check(`level ${level} allows ${level} bombs at once`, maxBombs(s) === level);
  let most = 0;
  for (let i = 0; i < level + 5; i++) { step(s, BOMB); most = Math.max(most, s.bombs.length); }
  check(`on level ${level} the player can chain exactly ${level} bombs, no more`, most === level);
}
{
  const s = quietLevel(2);
  step(s, BOMB); step(s, BOMB);
  step(s, BOMB);
  check("at the limit, pressing bomb does nothing", s.bombs.length === 2);
  while (s.bombs.length === 2) step(s, WAIT);
  check("an explosion frees a slot", s.bombs.length === 1);
  while (s.bombCooldown > 0 || s.bombs.length > 0) step(s, WAIT);
  step(s, BOMB);
  check("after a bomb explodes, a new one can be placed", s.bombs.length === 1 && s.bombs[0].t === BOMB_TICKS);
}
{
  const s = create(3);
  s.sparks = [{ x: s.player.x, y: s.player.y }]; s.enemies = [];
  step(s, WAIT);
  check("the limit grows with the level", s.level === 2 && maxBombs(s) === 2);
  check("the bomb counters are integers", Number.isInteger(s.bombs.length) && Number.isInteger(s.bombCooldown));
}
process.exit(ok ? 0 : 1);
