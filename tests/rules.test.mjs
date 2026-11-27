// Rule tests for the sample game. Plain node script: prints PASS/FAIL per check, exits 1 on any failure.
// When an AI change adds or changes a rule, it adds a check here.
import { create, step, hash, reachedMilestones, next, W, H, PLAYER_R, PLAYER_SPEED, START_LIVES, INVULNERABLE_TICKS,
  COMBO_WINDOW_TICKS, BOOST_TICKS, BOOST_SPEED } from "../game/sim.js";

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
// Spark combo
{
  // drop a spark right under the player and step once so it is collected
  const pick = (s) => { s.sparks.push({ x: s.player.x, y: s.player.y }); step(s); };
  const wait = (s, n) => { for (let i = 0; i < n; i++) step(s); };
  const fresh = (seed = 1) => { const s = create(seed); s.enemies = []; s.sparks = [{ x: 2000, y: 2000 }]; return s; };
  const moveRight = (s) => { const x = s.player.x; step(s, { dx: 1, dy: 0 }); return s.player.x - x; };
  const combo = (s) => { pick(s); wait(s, 10); pick(s); wait(s, 10); pick(s); };

  const s = fresh();
  combo(s);
  check("three quick sparks trigger the boost and reset the combo", s.player.boost === BOOST_TICKS && s.player.combo === 0);
  let boosted = 0;
  for (let i = 0; i < BOOST_TICKS; i++) if (moveRight(s) === PLAYER_SPEED + BOOST_SPEED) boosted++;
  check("boost raises speed by BOOST_SPEED for exactly BOOST_TICKS", boosted === BOOST_TICKS);
  check("speed returns to normal after the boost", moveRight(s) === PLAYER_SPEED && s.player.boost === 0);

  const slow = fresh();
  pick(slow); wait(slow, COMBO_WINDOW_TICKS + 5); pick(slow); wait(slow, 5); pick(slow);
  check("a gap longer than the window does not trigger the boost", slow.player.boost === 0 && slow.player.combo === 2);

  const twice = fresh();
  combo(twice); wait(twice, 5); combo(twice);
  check("a combo during a boost refreshes it", twice.player.boost === BOOST_TICKS);
  check("a combo during a boost does not stack the speed", moveRight(twice) === PLAYER_SPEED + BOOST_SPEED);

  const a = fresh(7), b = fresh(7);
  combo(a); combo(b);
  for (let i = 0; i < 200; i++) { const inp = { dx: (i % 3) - 1, dy: ((i >> 2) % 3) - 1 }; step(a, inp); step(b, inp); }
  check("same seed and inputs give the same game with the boost in play", hash(a) === hash(b));
}
process.exit(ok ? 0 : 1);
