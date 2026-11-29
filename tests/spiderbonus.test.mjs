// Rule tests for the extra life given for blowing up every spider of a level.
import { create, step, hash, START_LIVES, BOMB_RADIUS, LIFE_CUE_TICKS } from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const WAIT = { dx: 0, dy: 0 };

// A quiet arena: one far spark so the level does not change, spiders placed by hand and standing still.
// The player is safe (inv) so the blast itself does not take a life.
function quiet(enemies) {
  const s = create(1);
  s.sparks = [{ x: 2000, y: 2000 }];
  s.enemies = enemies;
  s.player.inv = 1000;
  return s;
}
const near = (s) => ({ x: s.player.x + 1000, y: s.player.y, vx: 0, vy: 0 });
const far = (s) => ({ x: s.player.x, y: s.player.y + BOMB_RADIUS + 3000, vx: 0, vy: 0 });

{
  const s = quiet([]);
  s.enemies = [near(s)];
  s.bombs = [{ x: s.player.x, y: s.player.y, t: 1 }];
  step(s, WAIT);
  check("killing the last spider gives exactly one extra life", s.enemies.length === 0 && s.lives === START_LIVES + 1);
  check("the +1 LIFE cue is shown", s.lifeCue === LIFE_CUE_TICKS);
}
{
  const s = quiet([]);
  s.enemies = [near(s), far(s)];
  s.bombs = [{ x: s.player.x, y: s.player.y, t: 1 }];
  step(s, WAIT);
  check("killing a spider while others remain gives nothing", s.enemies.length === 1 && s.lives === START_LIVES && s.lifeCue === 0);
}
{
  const s = quiet([]);
  s.enemies = [near(s)];
  s.bombs = [{ x: s.player.x, y: s.player.y, t: 1 }];
  step(s, WAIT);
  s.enemies = [near(s)]; // a spider shows up again in the same level
  s.bombs = [{ x: s.player.x, y: s.player.y, t: 1 }];
  s.bombCooldown = 0;
  step(s, WAIT);
  check("the bonus is not given twice in the same level", s.enemies.length === 0 && s.lives === START_LIVES + 1);
}
{
  const s = quiet([]);
  s.bombs = [{ x: s.player.x, y: s.player.y, t: 1 }];
  step(s, WAIT);
  check("a blast with no spiders at all gives nothing", s.lives === START_LIVES);
}
{
  const s = quiet([]);
  s.enemies = [near(s)];
  s.bombs = [{ x: s.player.x, y: s.player.y, t: 1 }];
  step(s, WAIT);
  for (let i = 0; i < LIFE_CUE_TICKS; i++) step(s, WAIT);
  check("the +1 LIFE cue goes away after a short time", s.lifeCue === 0);
}
{
  const play = () => {
    const s = create(11);
    for (let i = 0; i < 900; i++) step(s, { dx: (i >> 5) % 3 - 1, dy: (i >> 6) % 3 - 1, bomb: i % 29 === 0 });
    return hash(s) + ":" + s.lives;
  };
  check("same seed and same inputs give the same game (with the spider bonus)", play() === play());
}
process.exit(ok ? 0 : 1);
