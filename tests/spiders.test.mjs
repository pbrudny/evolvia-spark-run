// Checks that drifters are drawn as spiders without errors, and that drawing never changes the game.
import { create, step, hash, ENEMY_R } from "../game/sim.js";
import { draw, drawSpider } from "../game/render.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };

// A stub canvas context: every method is a no-op that counts calls, properties can be set.
function stubCtx() {
  const calls = {};
  const target = { calls };
  return new Proxy(target, {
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
  try { drawSpider(ctx, 100, 100, ENEMY_R / 100, 7); } catch { threw = true; }
  check("a spider draws without errors", !threw);
  check("a spider has eight legs", ctx.calls.stroke === 8);
  check("a spider has a body, a head, a shine and two eyes with pupils", ctx.calls.arc === 7);
}
{
  const a = create(42), b = create(42);
  for (let i = 0; i < 300; i++) {
    step(a, { dx: 1, dy: i % 3 - 1 });
    step(b, { dx: 1, dy: i % 3 - 1 });
    if (i % 50 === 0) draw(stubCtx(), b);
  }
  check("drawing spiders does not change the game for a fixed seed", hash(a) === hash(b));
  check("drifter size is unchanged", ENEMY_R === 1400);
}
process.exit(ok ? 0 : 1);
