// Checks the fruit look for sparks: the fruit choice is stable, every fruit draws,
// and drawing fruits never changes the game (rendering only).
import { create, step, hash, SPARK_R } from "../game/sim.js";
import { draw, drawFruit, fruitFor, FRUITS } from "../game/render.js";

let ok = true;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= !!cond; };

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
  const s = create(7);
  const first = s.sparks.map(fruitFor);
  const again = s.sparks.map((k) => fruitFor({ x: k.x, y: k.y }));
  check("the same spark always shows the same fruit", first.join() === again.join());
  check("every fruit choice is a known fruit", first.every((f) => FRUITS.includes(f)));
}
{
  let threw = false;
  const ctx = stubCtx();
  try { for (const f of FRUITS) drawFruit(ctx, 100, 100, SPARK_R / 100, f); } catch { threw = true; }
  check("every fruit draws without errors", !threw);
  check("fruits have a shaded round body", ctx.calls.createRadialGradient >= FRUITS.length);
}
{
  const a = create(321), b = create(321);
  for (let i = 0; i < 400; i++) {
    const inp = { dx: (i % 3) - 1, dy: ((i >> 2) % 3) - 1 };
    step(a, inp); step(b, inp);
    draw(stubCtx(), b);
  }
  check("drawing fruits does not change the game for a fixed seed", hash(a) === hash(b));
  check("spark size is unchanged", SPARK_R === 700);
}
process.exit(ok ? 0 : 1);
