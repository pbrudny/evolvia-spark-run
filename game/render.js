// Draws the state on a canvas. Reads the state, never changes it.
import { W, H, PLAYER_R, SPARK_R, ENEMY_R, BOMB_RADIUS, BLAST_TICKS, maxBombs } from "./sim.js";

const K = 100; // milli-pixels per pixel

// A friendly cartoon spider that fits inside a circle of radius r around (x, y).
// tick only makes the legs wiggle a little; it never changes the game.
export function drawSpider(ctx, x, y, r, tick = 0) {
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
  // round dark body and a smaller head
  ctx.fillStyle = "#3b2350";
  ctx.beginPath(); ctx.arc(x, y + 0.15 * r, 0.45 * r, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 0.4 * r, 0.3 * r, 0, Math.PI * 2); ctx.fill();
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
  ctx.fillStyle = blink ? "rgba(6,214,160,0.35)" : "#06d6a0";
  ctx.beginPath(); ctx.arc(p.x / K, p.y / K, PLAYER_R / K, 0, Math.PI * 2); ctx.fill();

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
