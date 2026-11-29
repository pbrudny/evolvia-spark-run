// Headless bot: plays the game with no browser. The gates use it to check that a change keeps the game playable
// and that milestones stay reachable. When the rules change, the bot may need to change too.
// usage: node bot.js [--games 20] [--minutes 5]
import { create, step, reachedMilestones, milestones, TICK_RATE, W, H } from "./game/sim.js";

// Greedy: chase the nearest spark (aiming a little ahead of where it drifts), steer away from drifters that come close.
export function botInput(s) {
  const p = s.player;
  let tx = W / 2, ty = H / 2, best = Infinity;
  for (const k of s.sparks) {
    const d = (k.x - p.x) ** 2 + (k.y - p.y) ** 2;
    if (d < best) { best = d; tx = k.x + (k.vx || 0) * 10; ty = k.y + (k.vy || 0) * 10; }
  }
  let vx = tx - p.x, vy = ty - p.y;
  const len = Math.hypot(vx, vy) || 1;
  vx /= len; vy /= len;
  for (const e of s.enemies) {
    const ex = p.x - e.x, ey = p.y - e.y, d = Math.hypot(ex, ey);
    if (d < 9000) { const w = (9000 - d) / 9000 * 2.5; vx += (ex / (d || 1)) * w; vy += (ey / (d || 1)) * w; }
  }
  // run out of a ticking bomb's blast zone
  for (const b of s.bombs) {
    const bx = p.x - b.x, by = p.y - b.y, d = Math.hypot(bx, by);
    if (d < 12000) { vx = bx / (d || 1) * 3 + vx * 0.2; vy = by / (d || 1) * 3 + vy * 0.2; if (d === 0) vx = 1; }
  }
  const dir = (v) => (v > 0.3 ? 1 : v < -0.3 ? -1 : 0);
  return { dx: dir(vx), dy: dir(vy) };
}

// Plays one game; records the inputs so the game can be replayed exactly.
export function playGame(seed, maxTicks) {
  const s = create(seed), inputs = [], firstReached = {};
  let maxStepMs = 0;
  const t0 = performance.now();
  while (!s.over && s.tick < maxTicks) {
    const inp = botInput(s);
    inputs.push(inp);
    const a = performance.now();
    step(s, inp);
    maxStepMs = Math.max(maxStepMs, performance.now() - a);
    for (const id of reachedMilestones(s)) if (!(id in firstReached)) firstReached[id] = s.tick;
  }
  return { seed, state: s, inputs, firstReached, avgStepMs: (performance.now() - t0) / Math.max(1, s.tick), maxStepMs };
}

// Command line: report how far the bot gets.
if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : Number(process.argv[i + 1]); };
  const games = arg("games", 20), maxTicks = arg("minutes", 5) * 60 * TICK_RATE;
  const results = Array.from({ length: games }, (_, i) => playGame(1000 + i * 7919, maxTicks));
  for (const m of milestones) {
    const hit = results.filter((r) => m.id in r.firstReached);
    const secs = hit.map((r) => r.firstReached[m.id] / TICK_RATE).sort((a, b) => a - b);
    console.log(`${m.id.padEnd(8)} reached in ${hit.length}/${games} games${secs.length ? `, median ${secs[secs.length >> 1].toFixed(0)} s` : ""}`);
  }
  const levels = results.map((r) => r.state.level).sort((a, b) => a - b);
  console.log(`levels: median ${levels[levels.length >> 1]}, best ${levels.at(-1)}; avg step ${(results.reduce((a, r) => a + r.avgStepMs, 0) / games).toFixed(4)} ms`);
}
