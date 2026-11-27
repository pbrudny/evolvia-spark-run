// Draws the state on a canvas. Reads the state, never changes it.
import { W, H, PLAYER_R, SPARK_R, ENEMY_R } from "./sim.js";

const K = 100; // milli-pixels per pixel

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
  for (const e of s.enemies) {
    ctx.fillStyle = "#ef476f";
    ctx.beginPath(); ctx.arc(e.x / K, e.y / K, ENEMY_R / K, 0, Math.PI * 2); ctx.fill();
  }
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
  ctx.fillText(`Level ${s.level}   Score ${s.score}   Lives ${"♥".repeat(Math.max(0, s.lives))}`, 10, 8);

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
