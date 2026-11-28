// Draws the state on a canvas. Reads the state, never changes it.
import { W, H, PLAYER_R, SPARK_R, ENEMY_R, BOMB_RADIUS, BLAST_TICKS, maxBombs } from "./sim.js";

const K = 100; // milli-pixels per pixel

// A sphere-like fill: light near the top-left, dark at the edge.
// Falls back to the dark colour if the context cannot make gradients.
function sphere(ctx, x, y, r, light, mid, dark) {
  const g = ctx.createRadialGradient(x - 0.35 * r, y - 0.4 * r, 0.1 * r, x, y, r);
  if (!g) return dark;
  g.addColorStop(0, light); g.addColorStop(0.5, mid); g.addColorStop(1, dark);
  return g;
}

// A soft oval shadow on the floor under a character of radius r.
function shadow(ctx, x, y, r) {
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(x, y + 0.85 * r, 0.8 * r, 0.25 * r, 0, 0, Math.PI * 2); ctx.fill();
}

// The player: a glowing teal orb with big eyes and a little spark on top.
// Same radius as the hitbox; tick only makes the spark twinkle.
export function drawPlayer(ctx, x, y, r, tick = 0, faded = false) {
  ctx.save();
  if (faded) ctx.globalAlpha = 0.35;
  shadow(ctx, x, y, r);
  // soft teal aura so the player stands out
  ctx.fillStyle = "rgba(6,214,160,0.18)";
  ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, Math.PI * 2); ctx.fill();
  // shaded body and a shiny highlight
  ctx.fillStyle = sphere(ctx, x, y, r, "#b8ffe9", "#06d6a0", "#03664d");
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(x - 0.38 * r, y - 0.45 * r, 0.22 * r, 0.13 * r, -0.6, 0, Math.PI * 2); ctx.fill();
  // eyes with pupils and a tiny shine
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x + side * 0.3 * r, y - 0.05 * r, 0.22 * r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#101826";
    ctx.beginPath(); ctx.arc(x + side * 0.3 * r, y, 0.11 * r, 0, Math.PI * 2); ctx.fill();
  }
  // the spark: a small four-point star above the head that twinkles
  const s = r * (0.32 + 0.06 * Math.sin(tick * 0.4));
  const sx = x + 0.15 * r, sy = y - r * 1.05;
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(sx, sy - s); ctx.lineTo(sx + 0.3 * s, sy - 0.3 * s);
  ctx.lineTo(sx + s, sy); ctx.lineTo(sx + 0.3 * s, sy + 0.3 * s);
  ctx.lineTo(sx, sy + s); ctx.lineTo(sx - 0.3 * s, sy + 0.3 * s);
  ctx.lineTo(sx - s, sy); ctx.lineTo(sx - 0.3 * s, sy - 0.3 * s);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// A friendly cartoon spider that fits inside a circle of radius r around (x, y).
// tick only makes the legs wiggle a little; it never changes the game.
export function drawSpider(ctx, x, y, r, tick = 0) {
  shadow(ctx, x, y, r);
  // eight legs: four per side, bent at the knee
  ctx.strokeStyle = "#ef476f";
  ctx.lineWidth = Math.max(1, r * 0.12);
  for (let i = 0; i < 4; i++) {
    const sy = y + (-0.25 + 0.2 * i) * r;
    const wiggle = Math.sin(tick * 0.3 + i * 1.5) * 0.05 * r;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * 0.3 * r, sy);
      ctx.lineTo(x + side * 0.65 * r, sy - 0.2 * r);
      ctx.lineTo(x + side * 0.75 * r, sy + 0.25 * r + wiggle * side);
      ctx.stroke();
    }
  }
  // round shaded body and a smaller head, with a shine on the body
  ctx.fillStyle = sphere(ctx, x, y + 0.15 * r, 0.45 * r, "#9a6fc0", "#5a3478", "#22122f");
  ctx.beginPath(); ctx.arc(x, y + 0.15 * r, 0.45 * r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = sphere(ctx, x, y - 0.4 * r, 0.3 * r, "#9a6fc0", "#5a3478", "#22122f");
  ctx.beginPath(); ctx.arc(x, y - 0.4 * r, 0.3 * r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath(); ctx.arc(x - 0.16 * r, y + 0.0 * r, 0.1 * r, 0, Math.PI * 2); ctx.fill();
  // two small white eyes with dark pupils
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x + side * 0.12 * r, y - 0.45 * r, 0.11 * r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#101826";
    ctx.beginPath(); ctx.arc(x + side * 0.12 * r, y - 0.43 * r, 0.05 * r, 0, Math.PI * 2); ctx.fill();
  }
}

export function draw(ctx, s) {
  ctx.fillStyle = "#101826";
  ctx.fillRect(0, 0, W / K, H / K);

  // faint grid
  ctx.strokeStyle = "rgba(255,255,255,0.04)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W / K; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H / K); ctx.stroke(); }
  for (let y = 0; y <= H / K; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W / K, y); ctx.stroke(); }

  for (const k of s.sparks) {
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(k.x / K, k.y / K, SPARK_R / K, 0, Math.PI * 2); ctx.fill();
  }
  for (const e of s.enemies) drawSpider(ctx, e.x / K, e.y / K, ENEMY_R / K, s.tick);
  for (const b of s.bombs) drawBomb(ctx, b);
  for (const b of s.blasts) drawBlast(ctx, b);
  const p = s.player;
  if (p.boost > 0) {
    // spark combo: a golden glow and a short "COMBO!" pop above the player
    ctx.fillStyle = "rgba(255,209,102,0.35)";
    ctx.beginPath(); ctx.arc(p.x / K, p.y / K, (PLAYER_R / K) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("COMBO!", p.x / K, p.y / K - PLAYER_R / K - 6);
    ctx.textAlign = "left";
  }
  const blink = p.inv > 0 && Math.floor(p.inv / 5) % 2 === 0;
  drawPlayer(ctx, p.x / K, p.y / K, PLAYER_R / K, s.tick, blink);

  ctx.fillStyle = "#e6edf3";
  ctx.font = "14px system-ui, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText(`Level ${s.level}   Score ${s.score}   Lives ${"♥".repeat(Math.max(0, s.lives))}   Bombs ${s.bombs.length}/${maxBombs(s)}`, 10, 8);

  if (s.over) {
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, W / K, H / K);
    ctx.fillStyle = "#e6edf3";
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Game over", W / K / 2, H / K / 2 - 24);
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(`Level ${s.level} · Score ${s.score} · press Enter to play again`, W / K / 2, H / K / 2 + 14);
    ctx.textAlign = "left";
  }
}

// A round cartoon bomb with a fuse; the fuse spark blinks faster as the countdown runs out.
function drawBomb(ctx, b) {
  const x = b.x / K, y = b.y / K;
  const period = b.t > 30 ? 8 : b.t > 15 ? 4 : 2;
  const lit = Math.floor(b.t / period) % 2 === 0;
  // danger zone: step outside this ring before the fuse runs out
  ctx.strokeStyle = lit ? "rgba(255,140,60,0.6)" : "rgba(255,140,60,0.25)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, BOMB_RADIUS / K, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = lit ? "#5a5a6e" : "#2b2b36";
  ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath(); ctx.arc(x - 2.5, y - 2.5, 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#c9a26b"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 4, y - 5); ctx.quadraticCurveTo(x + 8, y - 11, x + 11, y - 9); ctx.stroke();
  if (lit) {
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(x + 11, y - 9, 3, 0, Math.PI * 2); ctx.fill();
  }
}

// A quick cartoon flash: a bright disc that fades and a ring that grows to the blast radius.
function drawBlast(ctx, b) {
  const x = b.x / K, y = b.y / K, f = b.t / BLAST_TICKS, r = BOMB_RADIUS / K;
  ctx.fillStyle = `rgba(255,209,102,${0.5 * f})`;
  ctx.beginPath(); ctx.arc(x, y, r * (1 - 0.5 * f), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(255,140,60,${f})`; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r * (1.1 - 0.6 * f), 0, Math.PI * 2); ctx.stroke();
}
