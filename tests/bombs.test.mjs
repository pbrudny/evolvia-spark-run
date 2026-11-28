// Rule tests for bombs. Plain node script: prints PASS/FAIL per check, exits 1 on any failure.
import { create, step, hash, START_LIVES, BOMB_TICKS, BOMB_RADIUS, BOMB_COOLDOWN, PLAYER_R } from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const BOMB = { dx: 0, dy: 0, bomb: true }, WAIT = { dx: 0, dy: 0 };

// A quiet arena: one far spark so the level does not change, drifters placed by hand and standing still.
function quiet(seed = 1) {
  const s = create(seed);
  s.sparks = [{ x: 2000, y: 2000 }];
  s.enemies = [];
  return s;
}

{
  const s = quiet();
  const { x, y } = s.player;
  step(s, BOMB);
  const b = s.bombs[0];
  check("pressing bomb drops a bomb where the player stands", s.bombs.length === 1 && b.x === x && b.y === y && b.t === BOMB_TICKS);
  check("bomb has integer position and countdown", Number.isInteger(b.x) && Number.isInteger(b.y) && Number.isInteger(b.t));
  step(s, WAIT);
  check("the countdown goes down by one each tick", s.bombs[0].t === BOMB_TICKS - 1);
}
{
  const s = quiet();
  const { x, y } = s.player;
  s.enemies = [
    { x: x + BOMB_RADIUS - 1000, y, vx: 0, vy: 0 }, // inside the radius
    { x, y: y + BOMB_RADIUS + 1000, vx: 0, vy: 0 }, // outside the radius
  ];
  step(s, BOMB);
  for (let i = 0; i < BOMB_TICKS - 1; i++) step(s, WAIT);
  check("the bomb has not gone off before the countdown ends", s.bombs.length === 1 && s.bombs[0].t === 1 && s.enemies.length === 2);
  step(s, WAIT);
  check("the bomb explodes when the countdown reaches zero and disappears", s.bombs.length === 0 && s.blasts.length === 1);
  check("the blast clears drifters inside its radius but not outside", s.enemies.length === 1 && s.enemies[0].y === y + BOMB_RADIUS + 1000);
}
{
  const s = quiet();
  s.player.inv = 0;
  step(s, BOMB);
  for (let i = 0; i < BOMB_TICKS - 1; i++) step(s, WAIT);
  check("the fuse gives time: no hit before the bomb explodes", s.lives === START_LIVES && s.bombs.length === 1);
  step(s, WAIT);
  check("the blast hits a player standing on the bomb", s.lives === START_LIVES - 1 && s.bombs.length === 0 && s.player.inv > 0);
}
{
  const s = quiet();
  s.player.inv = 0;
  s.bombs = [{ x: s.player.x + BOMB_RADIUS + PLAYER_R + 5000, y: s.player.y, t: 1 }];
  step(s, WAIT);
  check("a bomb exploding far away does not hit the player", s.lives === START_LIVES && s.bombs.length === 0 && s.blasts.length === 1);
}
{
  const s = quiet();
  s.player.inv = 0;
  step(s, BOMB);
  for (let i = 0; i < BOMB_TICKS; i++) step(s, { dx: 1, dy: 0 });
  check("running away from the bomb before it explodes keeps the player safe", s.lives === START_LIVES && s.bombs.length === 0);
}
{
  const s = quiet();
  s.player.inv = 0;
  s.lives = 1;
  s.bombs = [{ x: s.player.x, y: s.player.y, t: 1 }];
  step(s, WAIT);
  check("a blast on the last life ends the game", s.over);
}
{
  const s = quiet(); // level 1: one bomb at a time
  step(s, BOMB);
  const first = { ...s.bombs[0] };
  step(s, { dx: 1, dy: 0, bomb: true });
  check("on level 1 only one bomb can be active at a time", s.bombs.length === 1 && s.bombs[0].x === first.x && s.bombs[0].t === BOMB_TICKS - 1);
  for (let i = 0; i < BOMB_TICKS - 1; i++) step(s, WAIT);
  check("the bomb has exploded and the cooldown has started", s.bombs.length === 0 && s.bombCooldown === BOMB_COOLDOWN);
  for (let i = 0; i < BOMB_COOLDOWN - 1; i++) step(s, BOMB);
  check("pressing bomb during the cooldown does nothing", s.bombs.length === 0);
  step(s, BOMB);
  check("after the cooldown a new bomb can be dropped", s.bombs.length === 1 && s.bombs[0].t === BOMB_TICKS);
}
{
  const play = () => {
    const s = create(7);
    for (let i = 0; i < 600; i++) step(s, { dx: (i >> 5) % 3 - 1, dy: (i >> 6) % 3 - 1, bomb: i % 37 === 0 });
    return hash(s);
  };
  check("same seed and same inputs (with bombs) give the same game", play() === play());
}
process.exit(ok ? 0 : 1);
