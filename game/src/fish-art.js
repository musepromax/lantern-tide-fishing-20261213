// Drawing fish: one parametric painter, eighteen silhouettes. Length,
// body depth, tail size, palette and pattern come from species.js, so a
// ray, an eel, a pike and a koi genuinely look different on the line.
export function drawFish(ctx, sp, x, y, len, { angle = 0, flip = false, t = 0, thrash = 0 } = {}) {
  const depth = len * sp.depth * 0.62; // half-height; species depth is relative plumpness
  const wag = Math.sin(t * (6 + thrash * 10)) * (0.06 + thrash * 0.16);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + wag * 0.4);
  if (flip) ctx.scale(-1, 1);
  const c = sp.colors;

  if (sp.glow) {
    const glow = ctx.createRadialGradient(0, 0, len * 0.1, 0, 0, len * 0.85);
    glow.addColorStop(0, 'rgba(255, 205, 92, 0.40)');
    glow.addColorStop(1, 'rgba(255, 205, 92, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, len * 0.85, 0, Math.PI * 2); ctx.fill();
  }

  const noseX = len * 0.5, tailBaseX = -len * 0.34;
  const bodyPath = () => {
    ctx.beginPath();
    if (sp.ray) {
      ctx.moveTo(noseX, 0);
      ctx.bezierCurveTo(len * 0.2, -depth * 0.95, -len * 0.25, -depth * 0.8, tailBaseX, -depth * 0.1);
      ctx.bezierCurveTo(-len * 0.25, depth * 0.8, len * 0.2, depth * 0.95, noseX, 0);
    } else if (sp.eel) {
      const bend = Math.sin(t * 5) * depth * (0.5 + thrash);
      ctx.moveTo(noseX, 0);
      ctx.bezierCurveTo(len * 0.15, -depth, -len * 0.2, -depth * 0.4 + bend, tailBaseX - len * 0.12, bend);
      ctx.bezierCurveTo(-len * 0.2, depth * 0.6 + bend, len * 0.15, depth, noseX, depth * 0.25);
    } else if (sp.pike) {
      ctx.moveTo(noseX + len * 0.1, depth * 0.05);           // long jaw
      ctx.bezierCurveTo(len * 0.25, -depth * 0.75, -len * 0.15, -depth * 0.8, tailBaseX, -depth * 0.25);
      ctx.lineTo(tailBaseX, depth * 0.3);
      ctx.bezierCurveTo(-len * 0.1, depth * 0.85, len * 0.3, depth * 0.7, noseX + len * 0.1, depth * 0.05);
    } else {
      ctx.moveTo(noseX, 0);
      ctx.bezierCurveTo(len * 0.28, -depth, -len * 0.18, -depth * 0.92, tailBaseX, -depth * 0.28);
      ctx.lineTo(tailBaseX, depth * 0.3);
      ctx.bezierCurveTo(-len * 0.15, depth * 0.95, len * 0.3, depth * 0.9, noseX, 0);
    }
    ctx.closePath();
  };

  // Tail fin (behind body), wagging harder when thrashing.
  const tailLen = len * sp.tail * 0.82, tailSpread = depth * (sp.ray ? 0.25 : 0.82);
  ctx.save();
  ctx.translate(tailBaseX, 0); ctx.rotate(wag);
  ctx.fillStyle = c.fin; ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-tailLen * 0.7, -tailSpread, -tailLen, -tailSpread * (sp.ray ? 0.2 : 1.0));
  ctx.quadraticCurveTo(-tailLen * 0.72, 0, -tailLen, tailSpread * (sp.ray ? 0.2 : 1.0));
  ctx.quadraticCurveTo(-tailLen * 0.7, tailSpread, 0, 0);
  ctx.fill();
  if (sp.ray) { // whip tail
    ctx.strokeStyle = c.fin; ctx.lineWidth = Math.max(2, len * 0.012);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-tailLen * 0.8, depth * 0.3, -tailLen * 1.5, depth * 0.55 + wag * 40);
    ctx.stroke();
  }
  ctx.restore();

  // Dorsal fin.
  ctx.fillStyle = c.fin; ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(len * 0.14, -depth * 0.82);
  ctx.quadraticCurveTo(-len * 0.05, -depth * 1.22, -len * 0.24, -depth * 0.72);
  ctx.quadraticCurveTo(-len * 0.05, -depth * 0.6, len * 0.14, -depth * 0.82);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Body with vertical gradient, belly light.
  const grad = ctx.createLinearGradient(0, -depth, 0, depth);
  grad.addColorStop(0, c.body); grad.addColorStop(0.55, c.body); grad.addColorStop(1, c.belly);
  bodyPath(); ctx.fillStyle = grad; ctx.fill();

  // Pattern, clipped to the body.
  ctx.save(); bodyPath(); ctx.clip();
  ctx.fillStyle = c.mark; ctx.strokeStyle = c.mark;
  if (sp.pattern === 'bands') {
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i++) {
      const bx = len * (0.32 - i * 0.17);
      ctx.beginPath();
      ctx.moveTo(bx, -depth); ctx.lineTo(bx - len * 0.07, depth);
      ctx.lineTo(bx - len * 0.13, depth); ctx.lineTo(bx - len * 0.06, -depth);
      ctx.fill();
    }
  } else if (sp.pattern === 'stripe') {
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(noseX, -depth * 0.12);
    ctx.quadraticCurveTo(0, -depth * 0.3, tailBaseX, -depth * 0.05);
    ctx.lineTo(tailBaseX, depth * 0.22);
    ctx.quadraticCurveTo(0, depth * 0.05, noseX, depth * 0.2);
    ctx.fill();
  } else if (sp.pattern === 'spots') {
    ctx.globalAlpha = 0.8;
    const spots = [[0.3, -0.4], [0.12, -0.62], [-0.05, -0.35], [-0.2, -0.55], [0.2, 0.05],
      [0.0, 0.25], [-0.16, 0.1], [0.36, 0.18], [-0.28, -0.15], [0.08, -0.05]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(len * sx, depth * sy, len * 0.035, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === 'patches') {
    ctx.globalAlpha = 0.9;
    const patches = [[0.28, -0.35, 0.16], [-0.02, -0.5, 0.2], [-0.22, 0.05, 0.15], [0.1, 0.3, 0.13]];
    for (const [sx, sy, r] of patches) {
      ctx.beginPath();
      ctx.ellipse(len * sx, depth * sy, len * r, depth * r * 1.5, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === 'scales') {
    ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(1.2, len * 0.008);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const sx = len * (0.34 - col * 0.11) + (row % 2) * len * 0.05;
        const sy = depth * (-0.55 + row * 0.36);
        ctx.beginPath(); ctx.arc(sx, sy, len * 0.055, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      }
    }
  }
  // Sheen along the flank.
  ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(len * 0.05, -depth * 0.42, len * 0.3, depth * 0.16, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;

  // Pectoral fin, fluttering.
  ctx.save();
  ctx.translate(len * 0.16, depth * 0.32);
  ctx.rotate(0.7 + Math.sin(t * 9) * 0.25 * (0.4 + thrash));
  ctx.fillStyle = c.fin; ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-len * 0.16, depth * 0.35, -len * 0.2, depth * 0.75);
  ctx.quadraticCurveTo(-len * 0.04, depth * 0.55, len * 0.03, depth * 0.1);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;

  // Gill curve, eye, mouth, whiskers.
  ctx.strokeStyle = 'rgba(20,30,40,0.35)';
  ctx.lineWidth = Math.max(1.5, len * 0.01);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, depth * 0.72, -1.1, 1.1); ctx.stroke();
  const eyeX = len * 0.38, eyeY = -depth * 0.28, eyeR = Math.max(2.5, len * 0.028);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(eyeX, eyeY, eyeR * 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14202c'; ctx.beginPath(); ctx.arc(eyeX + eyeR * 0.3, eyeY, eyeR * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(eyeX + eyeR * 0.55, eyeY - eyeR * 0.35, eyeR * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,0.55)';
  ctx.beginPath();
  ctx.arc(noseX - len * 0.015, depth * 0.12, len * 0.045, 0.4, 2.4); ctx.stroke();
  if (sp.whiskers) {
    ctx.strokeStyle = c.mark; ctx.lineWidth = Math.max(1.4, len * 0.008);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(noseX - len * 0.02, depth * 0.18);
      ctx.quadraticCurveTo(noseX + len * 0.07, depth * (0.18 + s * 0.28), noseX + len * 0.02, depth * (0.26 + s * 0.55));
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Pixel length a caught fish is drawn at, from its weight.
export function fishPixels(sp, kg, scale = 1) {
  const frac = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  return (74 + frac * 118 + Math.min(54, kg * 8)) * scale;
}
