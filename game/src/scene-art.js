// The place itself: sky, hills, water, pier, lanterns and the fisher.
// Palettes are keyframed across the day and interpolated by the clock, so
// dawn melts into noon, dusk and lantern-lit night without a cut.
export const W = 1280, H = 800, HORIZON = 428;
export const DECK_Y = 566, FISHER_X = 372;

// [minutes, skyTop, skyMid, skyLow, waterTop, waterDeep, hillFar, hillNear, sun]
const KEYS = [
  [360, '#7d9cc4', '#e8b48a', '#ffd9a0', '#7fa8b8', '#3d6a7d', '#6d87a0', '#42586e', '#fff0c0'],
  [510, '#5fa8d8', '#a8d4ec', '#e8f4f2', '#5d9db8', '#2e6a8a', '#7fa3b8', '#4a6e7d', '#fff7d6'],
  [780, '#4a9bd8', '#9fd0ee', '#eaf6f4', '#4f97b5', '#256282', '#7ba7bd', '#466e7a', '#fffbe8'],
  [1020, '#5d8fc4', '#c4c4d8', '#f2d8ae', '#5d90a8', '#2c5f7a', '#6d87a0', '#3d5a6b', '#ffe9b0'],
  [1140, '#3d4a7d', '#b06a7d', '#f29a5c', '#4a6d8a', '#1f4560', '#4a5578', '#2c3a52', '#ffb84d'],
  [1230, '#141d3d', '#2c3a63', '#5c4a6b', '#24455e', '#122c42', '#232f4a', '#16223a', '#f4ecd8'],
  [1320, '#0d1530', '#1f2c52', '#3d3a5c', '#1c3a52', '#0d2438', '#1a2742', '#101c30', '#f4ecd8'],
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
export function paletteAt(minutes) {
  let i = 0;
  while (i < KEYS.length - 2 && minutes > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = Math.min(1, Math.max(0, (minutes - a[0]) / (b[0] - a[0])));
  const names = ['skyTop', 'skyMid', 'skyLow', 'waterTop', 'waterDeep', 'hillFar', 'hillNear', 'sun'];
  const out = {};
  names.forEach((n, k) => { out[n] = mix(a[k + 1], b[k + 1], t); });
  out.night = Math.min(1, Math.max(0, (minutes - 1140) / 110));       // lantern/star strength
  out.duskGlow = Math.exp(-Math.pow((minutes - 1145) / 85, 2));       // sunset warmth
  return out;
}

// Deterministic scatter so hills/stars/sparkles never shimmer between frames.
function scatter(seed, n) {
  let a = seed;
  const out = [];
  for (let i = 0; i < n; i++) {
    a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff;
    const x = a / 0x7fffffff;
    a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff;
    out.push([x, a / 0x7fffffff]);
  }
  return out;
}
const STARS = scatter(12345, 130);
const SPARKLES = scatter(67890, 90);
const PINES_FAR = scatter(24680, 46);
const PINES_NEAR = scatter(13579, 30);
const REEDS = scatter(97531, 60);

export function sunPos(minutes) {
  const t = Math.min(1, Math.max(0, (minutes - 360) / (1200 - 360)));
  return { x: 180 + t * 920, y: HORIZON - Math.sin(t * Math.PI) * 300 - 24, t };
}

export function drawSky(ctx, state, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, pal.skyTop); g.addColorStop(0.62, pal.skyMid); g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 2);

  if (pal.night > 0.03) {
    for (const [sx, sy] of STARS) {
      const tw = 0.55 + 0.45 * Math.sin(state.time * 2 + sx * 40);
      ctx.fillStyle = `rgba(255,250,230,${(pal.night * tw * (1 - sy * 0.6)).toFixed(3)})`;
      const r = sy < 0.12 ? 2.1 : 1.3;
      ctx.fillRect(sx * W, sy * (HORIZON - 90), r, r);
    }
  }

  const sun = sunPos(state.minutes);
  if (state.minutes < 1210) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 190);
    halo.addColorStop(0, 'rgba(255,224,150,0.75)');
    halo.addColorStop(0.35, `rgba(255,190,100,${0.28 + pal.duskGlow * 0.3})`);
    halo.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 190, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 34 - pal.duskGlow * 4, 0, Math.PI * 2); ctx.fill();
  }
  if (pal.night > 0.05) { // moon rises opposite
    const mx = 1090, my = 118;
    const halo = ctx.createRadialGradient(mx, my, 6, mx, my, 110);
    halo.addColorStop(0, `rgba(240,244,255,${0.5 * pal.night})`);
    halo.addColorStop(1, 'rgba(240,244,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(mx, my, 110, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath(); ctx.arc(mx, my, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,196,205,0.55)';
    for (const [cx, cy, r] of [[-8, -4, 6], [7, 8, 4.5], [11, -9, 3.5]]) {
      ctx.beginPath(); ctx.arc(mx + cx, my + cy, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Drifting clouds, tinted by the hour.
  ctx.fillStyle = state.weather.id === 'rain' ? 'rgba(84,100,122,0.66)'
    : pal.duskGlow > 0.3 ? 'rgba(255,214,196,0.62)' : 'rgba(255,252,246,0.60)';
  const cloudCount = state.weather.id === 'rain' ? 8 : 5;
  for (let i = 0; i < cloudCount; i++) {
    const cx = ((i * 317 + state.time * (6 + i * 1.7)) % (W + 360)) - 180;
    const cy = 62 + (i % 4) * 44 + Math.sin(i * 7) * 10;
    const s = 0.8 + (i % 3) * 0.35;
    ctx.beginPath();
    for (const [ox, oy, r] of [[-72, 8, 30], [-38, -4, 40], [0, -14, 48], [42, -6, 42], [78, 8, 30], [8, 10, 44]]) {
      ctx.moveTo(cx + (ox + r) * s, cy + oy * s);
      ctx.arc(cx + ox * s, cy + oy * s, r * s, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // Birds at dawn and dusk.
  if (state.minutes < 560 || (state.minutes > 1020 && state.minutes < 1200)) {
    ctx.strokeStyle = 'rgba(30,42,58,0.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 260 + state.time * 26) % (W + 200)) - 100;
      const by = 120 + i * 26 + Math.sin(state.time * 1.3 + i * 2) * 8;
      const flap = Math.sin(state.time * 7 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + flap);
      ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
      ctx.stroke();
    }
  }
}

function hillPath(ctx, baseY, amp, seedOff) {
  ctx.beginPath(); ctx.moveTo(0, HORIZON + 2);
  for (let x = 0; x <= W; x += 32) {
    const y = baseY - Math.abs(Math.sin(x * 0.0038 + seedOff)) * amp
      - Math.sin(x * 0.011 + seedOff * 2) * amp * 0.32;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, HORIZON + 2); ctx.closePath();
}
function pine(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 1.6, y - h * 0.22, 3.2, h * 0.22);
  for (let i = 0; i < 3; i++) {
    const wdt = h * (0.42 - i * 0.1), yy = y - h * (0.18 + i * 0.27);
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, yy); ctx.lineTo(x, yy - h * 0.42); ctx.lineTo(x + wdt / 2, yy);
    ctx.closePath(); ctx.fill();
  }
}
export function drawHills(ctx, pal) {
  ctx.fillStyle = pal.hillFar; hillPath(ctx, HORIZON - 46, 120, 1.7); ctx.fill();
  for (const [px, py] of PINES_FAR) {
    const x = px * W;
    const y = HORIZON - 46 - Math.abs(Math.sin(x * 0.0038 + 1.7)) * 120 - Math.sin(x * 0.011 + 3.4) * 38;
    pine(ctx, x, y + 6 + py * 26, 26 + py * 22, pal.hillFar);
  }
  ctx.fillStyle = pal.hillNear; hillPath(ctx, HORIZON - 8, 74, 4.2); ctx.fill();
  for (const [px, py] of PINES_NEAR) {
    const x = px * W;
    const y = HORIZON - 8 - Math.abs(Math.sin(x * 0.0038 + 4.2)) * 74 - Math.sin(x * 0.011 + 8.4) * 24;
    pine(ctx, x, y + 8 + py * 18, 34 + py * 30, pal.hillNear);
  }
  // A far shore lantern hut, lit after dusk.
  const hx = 1128, hy = HORIZON - 34;
  ctx.fillStyle = pal.hillNear;
  ctx.fillRect(hx, hy, 44, 30);
  ctx.beginPath(); ctx.moveTo(hx - 6, hy); ctx.lineTo(hx + 22, hy - 18); ctx.lineTo(hx + 50, hy); ctx.fill();
  if (pal.night > 0.05 || pal.duskGlow > 0.25) {
    ctx.fillStyle = `rgba(255,196,92,${Math.max(pal.night, pal.duskGlow)})`;
    ctx.fillRect(hx + 16, hy + 10, 11, 13);
  }
}

export function drawWater(ctx, state, pal) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, pal.waterTop); g.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Sun / moon glitter path.
  const sun = sunPos(state.minutes);
  const glitterX = state.minutes < 1210 ? sun.x : 1090;
  const strength = state.minutes < 1210 ? 0.5 + pal.duskGlow * 0.5 : 0.55;
  for (let i = 0; i < 46; i++) {
    const y = HORIZON + 8 + i * 8.2;
    const spread = 26 + i * 3.4;
    const wob = Math.sin(state.time * 1.8 + i * 1.7) * 14;
    const len = spread * (0.5 + 0.5 * Math.abs(Math.sin(i * 12.9898)));
    ctx.fillStyle = `rgba(255,${state.minutes < 1210 ? '214,140' : '240,244'},${(strength * (1 - i / 60) * 0.34).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(glitterX + wob, y, len, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Rolling wave lines, faster in breeze, chopped in rain.
  const speed = state.weather.id === 'breeze' ? 2.2 : state.weather.id === 'rain' ? 1.4 : 1;
  for (let row = 0; row < 9; row++) {
    const y = HORIZON + 26 + row * 42;
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + row * 0.016})`;
    ctx.lineWidth = 1.6 + row * 0.22;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 26) {
      const yy = y + Math.sin(x * 0.016 + state.time * speed + row * 1.9) * (2.4 + row * 0.5);
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  for (const [sx, sy] of SPARKLES) {
    const tw = Math.sin(state.time * 3 + sx * 60 + sy * 30);
    if (tw < 0.55) continue;
    ctx.fillStyle = `rgba(255,255,255,${((tw - 0.55) * 0.9).toFixed(3)})`;
    const x = sx * W, y = HORIZON + 16 + sy * (H - HORIZON - 40);
    ctx.fillRect(x, y, 7 + sy * 12, 1.8);
  }

  if (state.spot === 0) drawReeds(ctx, state, pal);
  if (state.spot === 2) drawBuoy(ctx, state);
  if (state.weather.id === 'rain') drawRain(ctx, state);
}

function drawReeds(ctx, state, pal) {
  for (const [rx, ry] of REEDS) {
    const x = 860 + rx * 400, baseY = 640 + ry * 130, h = 90 + ry * 110;
    const sway = Math.sin(state.time * 1.4 + rx * 30) * 7;
    ctx.strokeStyle = pal.night > 0.5 ? '#1d3a2e' : '#3d6b46';
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.6, x + sway, baseY - h);
    ctx.stroke();
    if (ry > 0.55) { // cattail head
      ctx.fillStyle = pal.night > 0.5 ? '#3a2c1c' : '#6e4a26';
      ctx.beginPath();
      ctx.ellipse(x + sway, baseY - h + 12, 4.5, 15, sway * 0.02, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Lily pads.
  ctx.fillStyle = pal.night > 0.5 ? '#1f4636' : '#4a7d54';
  for (const [lx, ly, r] of [[920, 700, 34], [1030, 742, 44], [1140, 688, 28], [980, 640, 22]]) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.arc(lx, ly, r, 0.35, Math.PI * 2 - 0.35);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f2b8c6';
  ctx.beginPath(); ctx.arc(1030, 736, 8, 0, Math.PI * 2); ctx.fill();
}

function drawBuoy(ctx, state) {
  const x = 1052, y = 520 + Math.sin(state.time * 1.6) * 5;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 26, 40, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c94f38';
  ctx.beginPath();
  ctx.moveTo(x - 30, y + 18); ctx.lineTo(x - 16, y - 22); ctx.lineTo(x + 16, y - 22); ctx.lineTo(x + 30, y + 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4ecd8'; ctx.fillRect(x - 22, y - 4, 44, 10);
  ctx.fillStyle = '#7a2e1e'; ctx.fillRect(x - 3, y - 48, 6, 27);
  const blink = Math.sin(state.time * 2.6) > 0.35;
  if (blink) {
    const halo = ctx.createRadialGradient(x, y - 54, 2, x, y - 54, 42);
    halo.addColorStop(0, 'rgba(255,120,80,0.85)'); halo.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y - 54, 42, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = blink ? '#ffd166' : '#8a4a3a';
  ctx.beginPath(); ctx.arc(x, y - 54, 7, 0, Math.PI * 2); ctx.fill();
}

function drawRain(ctx, state) {
  ctx.strokeStyle = 'rgba(205,225,245,0.5)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = ((i * 173 + state.time * 620) % (W + 120)) - 60;
    const y = (i * 97 + state.time * 980) % H;
    ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 26);
  }
  ctx.stroke();
  // Rain rings on the water.
  ctx.strokeStyle = 'rgba(230,242,252,0.4)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const phase = (state.time * 0.9 + i * 0.37) % 1;
    const x = (i * 211) % W, y = HORIZON + 30 + ((i * 83) % 320);
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + phase * 17, (4 + phase * 17) * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function lanternGlow(ctx, x, y, strength, t) {
  if (strength <= 0.02) return;
  const flicker = 0.9 + 0.1 * Math.sin(t * 11 + x);
  const halo = ctx.createRadialGradient(x, y, 3, x, y, 105 * flicker);
  halo.addColorStop(0, `rgba(255,205,105,${0.75 * strength})`);
  halo.addColorStop(0.4, `rgba(255,170,70,${0.30 * strength})`);
  halo.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, 105 * flicker, 0, Math.PI * 2); ctx.fill();
  // Reflection streak under the lantern.
  for (let i = 0; i < 7; i++) {
    const yy = DECK_Y + 46 + i * 26;
    const wob = Math.sin(t * 2.4 + i * 2.1 + x) * 9;
    ctx.fillStyle = `rgba(255,190,90,${(0.30 * strength * (1 - i / 8)).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x + wob, yy, 15 + i * 3.4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLantern(ctx, x, y, pal, t) {
  lanternGlow(ctx, x, y, Math.max(pal.night, pal.duskGlow * 0.85), t);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(x - 11, y - 17, 22, 4);
  ctx.fillRect(x - 11, y + 13, 22, 4);
  const lit = Math.max(pal.night, pal.duskGlow);
  ctx.fillStyle = lit > 0.15 ? '#ffd98a' : '#e8dcc0';
  ctx.beginPath(); ctx.ellipse(x, y, 10.5, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(122,74,26,0.8)'; ctx.lineWidth = 1.4;
  for (const off of [-6, 0, 6]) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.abs(off) + 3.5, 15, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#c94f38';
  ctx.fillRect(x - 2, y + 17, 4, 13); // tassel
}

// Pier, posts, lanterns, crates — and the fisher with a bending rod.
// rodBend 0..1, rodAngle in radians from horizontal.
export function drawPierAndFisher(ctx, state, pal, { rodBend = 0.12, rodAngle = -0.62, reeling = false } = {}) {
  const wood = pal.night > 0.5 ? '#4a3826' : '#7a5a38';
  const woodDark = pal.night > 0.5 ? '#33261a' : '#5d4429';
  // Posts into the water.
  ctx.fillStyle = woodDark;
  for (const px of [36, 150, 264, 378, 452]) {
    ctx.fillRect(px, DECK_Y, 17, 190);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath(); ctx.ellipse(px + 8, DECK_Y + 118 + Math.sin(state.time * 2 + px) * 3, 26, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = woodDark;
  }
  // Deck planks with a slight perspective lip.
  ctx.fillStyle = wood;
  ctx.fillRect(0, DECK_Y - 16, 486, 17);
  ctx.fillStyle = woodDark;
  ctx.fillRect(0, DECK_Y + 1, 486, 7);
  ctx.strokeStyle = 'rgba(40,26,14,0.55)'; ctx.lineWidth = 2;
  for (let x = 24; x < 486; x += 38) {
    ctx.beginPath(); ctx.moveTo(x, DECK_Y - 16); ctx.lineTo(x - 5, DECK_Y + 1); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,230,190,0.20)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, DECK_Y - 15); ctx.lineTo(486, DECK_Y - 15); ctx.stroke();

  // Lantern posts.
  for (const px of [86, 300, 462]) {
    ctx.fillStyle = woodDark;
    ctx.fillRect(px - 4, DECK_Y - 148, 8, 134);
    ctx.fillRect(px - 4, DECK_Y - 152, 40, 7);
    drawLantern(ctx, px + 30, DECK_Y - 122, pal, state.time);
  }
  // String of small lanterns between the posts.
  ctx.strokeStyle = 'rgba(40,30,20,0.7)'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(90, DECK_Y - 148);
  ctx.quadraticCurveTo(196, DECK_Y - 104, 304, DECK_Y - 148);
  ctx.quadraticCurveTo(386, DECK_Y - 112, 466, DECK_Y - 148);
  ctx.stroke();
  const lit = Math.max(pal.night, pal.duskGlow * 0.9);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const seg = t < 0.5 ? [90, 196, 304] : [304, 386, 466];
    const lt = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    const x = (1 - lt) * (1 - lt) * seg[0] + 2 * (1 - lt) * lt * seg[1] + lt * lt * seg[2];
    const yTop = DECK_Y - 148, yMid = DECK_Y - (t < 0.5 ? 104 : 112);
    const y = (1 - lt) * (1 - lt) * yTop + 2 * (1 - lt) * lt * yMid + lt * lt * yTop;
    if (lit > 0.05) lanternGlow(ctx, x, y + 13, lit * 0.55, state.time + i);
    ctx.fillStyle = i % 2 ? '#e86a4a' : '#f2b84d';
    ctx.beginPath(); ctx.ellipse(x, y + 13, 8, 10.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(90,50,20,0.85)';
    ctx.fillRect(x - 5, y + 1, 10, 3.4); ctx.fillRect(x - 5, y + 21.5, 10, 3.4);
  }

  // Crates, bucket, coiled rope.
  ctx.fillStyle = wood;
  ctx.fillRect(150, DECK_Y - 52, 52, 37);
  ctx.strokeStyle = woodDark; ctx.lineWidth = 3;
  ctx.strokeRect(150, DECK_Y - 52, 52, 37);
  ctx.beginPath(); ctx.moveTo(150, DECK_Y - 52); ctx.lineTo(202, DECK_Y - 15);
  ctx.moveTo(202, DECK_Y - 52); ctx.lineTo(150, DECK_Y - 15); ctx.stroke();
  ctx.fillStyle = '#8a97a5';
  ctx.beginPath();
  ctx.moveTo(226, DECK_Y - 40); ctx.lineTo(262, DECK_Y - 40);
  ctx.lineTo(257, DECK_Y - 15); ctx.lineTo(231, DECK_Y - 15); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b9c9d4';
  ctx.beginPath(); ctx.ellipse(244, DECK_Y - 40, 18, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(120, DECK_Y - 18, 22, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(120, DECK_Y - 22, 15, 4.4, 0, 0, Math.PI * 2); ctx.stroke();

  drawFisher(ctx, state, pal, rodBend, rodAngle, reeling);
}

export function rodTip(rodBend, rodAngle) {
  const handX = FISHER_X + 34, handY = DECK_Y - 96;
  const len = 235;
  const tipX = handX + Math.cos(rodAngle) * len;
  const tipY = handY + Math.sin(rodAngle) * len + rodBend * 74;
  return { handX, handY, tipX, tipY, len };
}

function drawFisher(ctx, state, pal, rodBend, rodAngle, reeling) {
  const x = FISHER_X, feetY = DECK_Y - 15;
  const dark = pal.night > 0.45;
  const coat = dark ? '#2e4a63' : '#3d6b8a';
  const coatDark = dark ? '#22394e' : '#2f5570';
  const skin = '#e8b48a';
  const bob = Math.sin(state.time * 1.8) * 1.6;
  const lean = rodBend * 10;

  // Legs & boots.
  ctx.fillStyle = dark ? '#26313d' : '#3a4a5a';
  ctx.fillRect(x - 13, feetY - 52, 11, 50);
  ctx.fillRect(x + 4 + lean * 0.4, feetY - 52, 11, 50);
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(x - 16, feetY - 5, 19, 6);
  ctx.fillRect(x + 2 + lean * 0.4, feetY - 5, 20, 6);
  // Coat body, leaning into the fight.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 17, feetY - 46);
  ctx.quadraticCurveTo(x - 20, feetY - 104 + bob, x - 6 + lean, feetY - 118 + bob);
  ctx.lineTo(x + 16 + lean, feetY - 114 + bob);
  ctx.quadraticCurveTo(x + 21, feetY - 78, x + 17, feetY - 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = coatDark;
  ctx.fillRect(x - 17, feetY - 52, 35, 8); // belt
  ctx.fillStyle = '#f2b84d';
  ctx.fillRect(x - 3, feetY - 51, 9, 6);    // buckle
  // Scarf.
  ctx.fillStyle = '#c94f38';
  ctx.beginPath(); ctx.ellipse(x + 5 + lean, feetY - 116 + bob, 13, 6, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 6 + lean, feetY - 112 + bob);
  ctx.quadraticCurveTo(x - 22, feetY - 92 + bob + Math.sin(state.time * 3) * 3, x - 14, feetY - 74 + bob);
  ctx.lineTo(x - 2 + lean, feetY - 92 + bob);
  ctx.closePath(); ctx.fill();
  // Head + wide straw hat.
  const headX = x + 6 + lean, headY = feetY - 132 + bob;
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(headX, headY, 13.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9b96a';
  ctx.beginPath(); ctx.ellipse(headX, headY - 8, 27, 7.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX, headY - 13, 15, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c94f38';
  ctx.fillRect(headX - 15, headY - 12, 30, 4.5);
  // Eye looking out at the water.
  ctx.fillStyle = '#22303d';
  ctx.beginPath(); ctx.arc(headX + 8, headY + 1, 2.1, 0, Math.PI * 2); ctx.fill();

  // Arms to the rod grip; reel hand circles while reeling.
  const { handX, handY, tipX, tipY } = rodTip(rodBend, rodAngle);
  ctx.strokeStyle = coat; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 10 + lean, feetY - 106 + bob);
  ctx.quadraticCurveTo(x + 30, feetY - 104 + bob, handX, handY + 4);
  ctx.stroke();
  const reelA = reeling ? state.time * 14 : 0.6;
  const reelHandX = handX - 12 + Math.cos(reelA) * (reeling ? 8 : 0);
  const reelHandY = handY + 16 + Math.sin(reelA) * (reeling ? 8 : 0);
  ctx.beginPath();
  ctx.moveTo(x + 4 + lean, feetY - 100 + bob);
  ctx.quadraticCurveTo(x + 22, feetY - 84 + bob, reelHandX, reelHandY);
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(handX, handY + 4, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(reelHandX, reelHandY, 6, 0, Math.PI * 2); ctx.fill();

  // Rod: quadratic curve, bending toward the fish.
  ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(handX - Math.cos(rodAngle) * 34, handY - Math.sin(rodAngle) * 34 + 6);
  ctx.quadraticCurveTo(
    handX + Math.cos(rodAngle) * 150, handY + Math.sin(rodAngle) * 150 + rodBend * 26,
    tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#6e4f2c'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(handX, handY + 2);
  ctx.quadraticCurveTo(
    handX + Math.cos(rodAngle) * 160, handY + Math.sin(rodAngle) * 160 + rodBend * 30,
    tipX, tipY);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#8a97a5';
  ctx.beginPath(); ctx.arc(handX - 6, handY + 14, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a5a68';
  ctx.beginPath(); ctx.arc(handX - 6, handY + 14, 4, 0, Math.PI * 2); ctx.fill();
}
