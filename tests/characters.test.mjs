// Checks the shaded 3D-style characters: they draw without errors, use gradients and shadows,
// and drawing them never changes the game (rendering only).
import { create, step, hash, PLAYER_R, ENEMY_R } from "../game/sim.js";
import { draw, drawPlayer, drawSpider } from "../game/render.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };

// A stub canvas context: every method is a no-op that counts calls, properties can be set.
function stubCtx() {
  const calls = {};
  return new Proxy({ calls }, {
    get(t, key) {
      if (key in t) return t[key];
      return () => { calls[key] = (calls[key] || 0) + 1; };
    },
    set(t, key, value) { t[key] = value; return true; },
  });
}

{
  const ctx = stubCtx();
  let threw = false;
  try { drawPlayer(ctx, 100, 100, PLAYER_R / 100, 3, false); drawPlayer(ctx, 100, 100, PLAYER_R / 100, 4, true); } catch { threw = true; }
  check("the player draws without errors (normal and blinking)", !threw);
  check("the player has a shaded body and a drop shadow", ctx.calls.createRadialGradient >= 2 && ctx.calls.ellipse >= 2);
  check("the player keeps its look inside save/restore", ctx.calls.save === ctx.calls.restore);
}
{
  const ctx = stubCtx();
  drawSpider(ctx, 100, 100, ENEMY_R / 100, 0);
  check("a spider has a shaded body and a drop shadow", ctx.calls.createRadialGradient === 2 && ctx.calls.ellipse === 1);
}
{
  // fixed seed and inputs: the game is identical whether or not it is drawn
  const a = create(123), b = create(123);
  for (let i = 0; i < 400; i++) {
    const inp = { dx: (i % 3) - 1, dy: ((i >> 3) % 3) - 1 };
    step(a, inp); step(b, inp);
    draw(stubCtx(), b);
  }
  check("drawing the new characters does not change the game for a fixed seed", hash(a) === hash(b));
  check("character sizes are unchanged", PLAYER_R === 1200 && ENEMY_R === 1400);
}
process.exit(ok ? 0 : 1);
