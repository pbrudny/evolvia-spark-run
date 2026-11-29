// Rule tests: bombs are 1.5x bigger, and their hit areas match. Plain node script: prints PASS/FAIL per check, exits 1 on any failure.
import { create, step, START_LIVES, BOMB_R, BOMB_RADIUS, PLAYER_R, ENEMY_R } from "../game/sim.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };
const WAIT = { dx: 0, dy: 0 };

function quiet() {
  const s = create(1);
  s.sparks = [{ x: 2000, y: 2000 }];
  s.enemies = [];
  return s;
}

check("the bomb is 1.5 times its old size (700 -> 1050)", BOMB_R === 1050);
check("the blast radius is 1.5 times its old size (6000 -> 9000)", BOMB_RADIUS === 9000);
check("bomb sizes are whole numbers", Number.isInteger(BOMB_R) && Number.isInteger(BOMB_RADIUS));

{
  const s = quiet();
  s.player.inv = 0;
  s.bombs = [{ x: s.player.x - (BOMB_RADIUS + PLAYER_R), y: s.player.y, t: 1 }];
  step(s, WAIT);
  check("a player just inside the bigger blast gets hit", s.lives === START_LIVES - 1);
}
{
  const s = quiet();
  s.player.inv = 0;
  s.bombs = [{ x: s.player.x - (BOMB_RADIUS + PLAYER_R + 1), y: s.player.y, t: 1 }];
  step(s, WAIT);
  check("a player just outside the bigger blast is safe", s.lives === START_LIVES);
}
{
  const s = quiet();
  s.player.inv = 10000;
  const b = { x: 20000, y: 18000, t: 1000 };
  s.bombs = [b];
  s.enemies = [
    { x: b.x - BOMB_RADIUS, y: b.y, vx: 0, vy: 0 },     // on the edge: cleared
    { x: b.x, y: b.y + BOMB_RADIUS + 1, vx: 0, vy: 0 }, // just outside: stays
  ];
  b.t = 1;
  step(s, WAIT);
  check("the bigger blast clears a spider at its edge but not one just outside", s.enemies.length === 1 && s.enemies[0].y === b.y + BOMB_RADIUS + 1);
}
{
  // a spider 2500 away moves 100 closer: it would miss the old bomb (2100) but touches the new one (2450)
  const s = quiet();
  s.player.inv = 10000;
  const b = { x: 20000, y: 18000, t: 1000 };
  s.bombs = [b];
  s.enemies = [{ x: b.x + 2500, y: b.y, vx: -100, vy: 0 }];
  step(s, WAIT);
  const e = s.enemies[0];
  check("spiders bounce off the bigger bomb body", ENEMY_R + BOMB_R === 2450 && e.vx === 100 && e.x === b.x + 2500);
}
process.exit(ok ? 0 : 1);
