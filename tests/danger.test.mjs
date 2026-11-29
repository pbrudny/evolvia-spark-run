// Rule tests: the incoming-danger warning. Plain node script: prints PASS/FAIL per check, exits 1 on any failure.
import { create, step } from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const WAIT = { dx: 0, dy: 0 };

// A quiet arena: one far spark so the level does not change, a safe player in the centre (32000, 18000).
function quiet(spider) {
  const s = create(1);
  s.sparks = [{ x: 2000, y: 2000 }];
  s.enemies = spider ? [spider] : [];
  s.player.inv = 10000;
  return s;
}

{
  const s = quiet({ x: 29000, y: 15000, vx: 200, vy: 200 });
  check("a new game starts without danger", create(1).danger === false);
  step(s, WAIT);
  check("a spider a few ticks away heading for the player sets danger", s.danger === true);
}
{
  const s = quiet({ x: 29000, y: 15000, vx: -200, vy: -200 });
  step(s, WAIT);
  check("the same spider moving away leaves danger off", s.danger === false);
}
{
  const s = quiet({ x: 10000, y: 2000, vx: 200, vy: 200 });
  step(s, WAIT);
  check("a spider far outside the look-ahead leaves danger off", s.danger === false);
}
{
  const s = quiet({ x: 29000, y: 15000, vx: 200, vy: 200 });
  for (let i = 0; i < 40; i++) step(s, WAIT);
  check("after the spider has passed, danger is off again", s.danger === false);
}
{
  const s = quiet({ x: 26000, y: 12000, vx: 200, vy: 200 });
  for (let i = 0; i < 16; i++) step(s, WAIT);
  const before = s.danger;
  for (let i = 0; i < 15; i++) step(s, { dx: -1, dy: 0 });
  check("stepping out of the spider's path turns danger off", before === true && s.danger === false);
  check("the warning does not change how the spider moves", s.enemies[0].x === 26000 + 31 * 200 && s.enemies[0].vx === 200);
}
{
  const play = () => {
    const s = create(5), seen = [];
    for (let i = 0; i < 900; i++) {
      step(s, { dx: (i >> 4) % 3 - 1, dy: (i >> 5) % 3 - 1, bomb: i % 29 === 0 });
      seen.push(s.danger ? 1 : 0);
    }
    return seen.join("");
  };
  const a = play();
  check("same seed and inputs give the same danger values", a === play());
  check("danger is a plain true/false flag", typeof create(2).danger === "boolean");
}
process.exit(ok ? 0 : 1);
