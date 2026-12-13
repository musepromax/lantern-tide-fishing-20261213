// One frame of Lantern Tide: sky → hills → water → fish → pier → line.
// Gameplay numbers live in main.js; this file only turns state into pixels.
import { W, H, HORIZON, paletteAt, drawSky, drawHills, drawWater, drawPierAndFisher, rodTip } from './scene-art.js';
import { drawFish, fishPixels } from './fish-art.js';

export function rodPose(state) {
  switch (state.phase) {
    case 'charging': return { rodBend: 0.1 + state.power * 0.004, rodAngle: -0.62 - state.power * 0.004 };
    case 'flying': return { rodBend: 0.05, rodAngle: -0.28 };
    case 'waiting': case 'bite': return { rodBend: 0.16, rodAngle: -0.55 };
    case 'fight': return {
      rodBend: 0.25 + (state.fight.tension / 100) * 0.75,
      rodAngle: -0.72 + (state.fight.tension / 100) * 0.3,
      reeling: state.fight.reeling,
    };
    default: return { rodBend: 0.12 + Math.sin(state.time * 1.8) * 0.02, rodAngle: -0.62 };
  }
}

function drawLine(ctx, fromX, fromY, toX, toY, sag, taut) {
  ctx.strokeStyle = taut ? 'rgba(255,246,220,0.95)' : 'rgba(240,246,252,0.75)';
  ctx.lineWidth = taut ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.quadraticCurveTo((fromX + toX) / 2, Math.max(fromY, toY) + sag, toX, toY);
  ctx.stroke();
}

function drawBobber(ctx, x, y, dip, t) {
  const bobY = y + Math.sin(t * 2.6 + x * 0.01) * 2.4 + dip * 13;
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(x, y + 7, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, bobY); ctx.rotate(Math.sin(t * 2.2) * 0.14 + dip * 0.5);
  ctx.fillStyle = '#f4ecd8';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c94f38';
  ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-1.6, -21, 3.2, 13);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, -23, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  return bobY;
}

function drawRipples(ctx, state) {
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(240,250,255,${(r.alpha * 0.75).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(240,250,255,${(r.alpha * 0.4).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color.replace('A', a.toFixed(3));
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

// A shadow cruising under the bobber while you wait — something is deciding.
function drawWaitingShadow(ctx, state) {
  if (state.phase !== 'waiting' && state.phase !== 'bite') return;
  const { bobX, bobY } = state.wait;
  const orbit = state.time * 0.9;
  const sx = bobX + Math.cos(orbit) * 66;
  const sy = bobY + 26 + Math.sin(orbit * 2) * 7;
  ctx.fillStyle = 'rgba(16,38,52,0.30)';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 38, 9, Math.sin(orbit) * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  const dir = Math.cos(orbit) > 0 ? 1 : -1;
  ctx.moveTo(sx - dir * 40, sy);
  ctx.lineTo(sx - dir * 62, sy - 11);
  ctx.lineTo(sx - dir * 62, sy + 11);
  ctx.closePath(); ctx.fill();
}

function drawFightFish(ctx, state) {
  const f = state.fight;
  const len = fishPixels(f.sp, f.kg, 1.05);
  if (f.airborne > 0) {
    // Mid-jump: whole fish out of the water, droplets flying.
    drawFish(ctx, f.sp, f.x, f.y, len, {
      angle: f.angle, flip: true, t: state.time, thrash: 1,
    });
    ctx.fillStyle = 'rgba(240,250,255,0.85)';
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + state.time * 3;
      const d = len * 0.42 + (i % 4) * 13;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * d, f.y + Math.abs(Math.sin(a)) * d * 0.55 + 8, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // In the water: shadow, back and dorsal fin breaking the surface.
    ctx.fillStyle = 'rgba(14,34,48,0.42)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + 16, len * 0.52, len * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, f.y + 9); ctx.clip();
    drawFish(ctx, f.sp, f.x, f.y + 13 + Math.sin(state.time * 9) * 3, len, {
      angle: Math.sin(state.time * 7) * 0.09, flip: true, t: state.time, thrash: 0.85,
    });
    ctx.restore();
    // Bow wave where it pulls.
    ctx.strokeStyle = 'rgba(245,252,255,0.8)'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(f.x - len * 0.42, f.y + 8, 30 + Math.sin(state.time * 10) * 6, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function render(ctx, state) {
  const pal = paletteAt(state.minutes);
  drawSky(ctx, state, pal);
  drawHills(ctx, pal);
  drawWater(ctx, state, pal);
  drawWaitingShadow(ctx, state);
  drawRipples(ctx, state);
  if (state.phase === 'fight') drawFightFish(ctx, state);

  const pose = rodPose(state);
  drawPierAndFisher(ctx, state, pal, pose);
  const { tipX, tipY } = rodTip(pose.rodBend, pose.rodAngle);

  if (state.phase === 'flying' && state.cast) {
    const c = state.cast;
    drawLine(ctx, tipX, tipY, c.x, c.y, 26, false);
    drawBobber(ctx, c.x, c.y, 0, state.time);
  } else if ((state.phase === 'waiting' || state.phase === 'bite') && state.wait) {
    const bobY = drawBobber(ctx, state.wait.bobX, state.wait.bobY, state.wait.dip, state.time);
    drawLine(ctx, tipX, tipY, state.wait.bobX, bobY - 16, 34, state.phase === 'bite');
  } else if (state.phase === 'fight' && state.fight) {
    const f = state.fight;
    const flen = fishPixels(f.sp, f.kg, 1.05);
    const mouthX = f.x - Math.cos(f.angle) * flen * 0.5;
    const mouthY = f.y - Math.sin(f.angle) * flen * 0.5 + (f.airborne > 0 ? 4 : -2);
    drawLine(ctx, tipX, tipY, mouthX, mouthY, Math.max(0, 18 - f.tension * 0.28), f.tension > 45);
  } else if (state.phase === 'idle' || state.phase === 'charging' || state.phase === 'title') {
    // Line dangles from the rod tip, bobber swinging gently.
    const sway = Math.sin(state.time * 1.7) * 9;
    const bx = tipX + 26 + sway, by = tipY + 92 + Math.cos(state.time * 1.7) * 4;
    drawLine(ctx, tipX, tipY, bx, by - 18, 4, false);
    drawBobber(ctx, bx, by, 0, state.time);
  }

  drawParticles(ctx, state);

  // Soft vignette to seat the scene.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.52, W / 2, H / 2, H * 0.98);
  v.addColorStop(0, 'rgba(6,12,22,0)');
  v.addColorStop(1, 'rgba(6,12,22,0.30)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  void HORIZON;
}
