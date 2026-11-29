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
  const again = s.sparks.map((k) => fruitFor({ ...k }));
  check("the same spark always shows the same fruit", first.join() === again.join());
  check("every fruit choice is a known fruit", first.every((f) => FRUITS.includes(f)));
  check("old sparks without a fruit still get a known fruit", FRUITS.includes(fruitFor({ x: 1234, y: 5678 })));
}
{
  // sparks wander every tick; each one must keep its fruit while it moves
  const s = create(11);
  const kinds = new Map(s.sparks.map((k) => [k, fruitFor(k)]));
  const start = s.sparks.map((k) => ({ x: k.x, y: k.y }));
  for (let i = 0; i < 40; i++) step(s, { dx: 0, dy: 0 });
  const moved = s.sparks.some((k) => start.some((p) => p.x !== k.x || p.y !== k.y));
  check("sparks moved during the fruit test", moved && s.level === 1);
  check("a moving spark keeps the same fruit", s.sparks.every((k) => kinds.get(k) === fruitFor(k)));
  check("a level has more than one kind of fruit", new Set(kinds.values()).size > 1);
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
