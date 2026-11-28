// Rule tests for the bomb supply: as many bombs as the level number.
import { create, step, BOMB_TICKS, BOMB_COOLDOWN } from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const BOMB = { dx: 0, dy: 0, bomb: true }, WAIT = { dx: 0, dy: 0 };

// Finish the current level by putting its last spark under the player.
function clearLevel(s) {
  s.sparks = [{ x: s.player.x, y: s.player.y }];
  s.enemies = [];
  s.bomb = null; s.bombCooldown = 0;
  step(s, WAIT);
}

{
  const s = create(3);
  check("level 1 starts with 1 bomb", s.level === 1 && s.bombs === 1);
  clearLevel(s);
  check("level 2 starts with 2 bombs", s.level === 2 && s.bombs === 2);
  clearLevel(s);
  check("level 3 starts with 3 bombs", s.level === 3 && s.bombs === 3);
}
{
  const s = create(3);
  s.sparks = [{ x: 2000, y: 2000 }]; s.enemies = [];
  step(s, BOMB);
  check("using a bomb takes one away", s.bomb !== null && s.bombs === 0);
  for (let i = 0; i < BOMB_TICKS + BOMB_COOLDOWN + 5; i++) step(s, i % 2 ? BOMB : WAIT);
  check("with zero bombs left, pressing bomb does nothing", s.bombs === 0 && s.bomb === null);
  check("the bomb count never goes below zero", s.bombs >= 0 && Number.isInteger(s.bombs));
}
{
  const s = create(3);
  clearLevel(s); clearLevel(s);
  s.sparks = [{ x: 2000, y: 2000 }]; s.enemies = [];
  step(s, BOMB);
  check("bombs used during a level are not refilled", s.level === 3 && s.bombs === 2);
  clearLevel(s);
  check("the bomb count resets to the new level number", s.level === 4 && s.bombs === 4);
}
process.exit(ok ? 0 : 1);
