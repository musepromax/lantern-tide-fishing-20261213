// DOM chrome: HUD readouts, the log / shop / help panel, catch card and
// end screen. Buttons carry data-action attributes; main.js owns the clicks.
import { SPOTS, RODS, BAITS, GOAL_COINS, clockLabel, timeOfDay, TOD_LABEL } from './state.js';
import { SPECIES, RARITY_LABEL } from './species.js';
import { drawFish } from './fish-art.js';

const $ = (id) => document.getElementById(id);

export function updateHud(state) {
  $('hud-coins').textContent = `🪙 ${state.coins}`;
  $('hud-catches').textContent = `🐟 ${state.catches.length} caught`;
  $('hud-earned').textContent = `Day earnings ${state.earned} 🪙`;
  $('hud-clock').textContent = `${clockLabel(state.minutes)} · ${TOD_LABEL[timeOfDay(state.minutes)]}`;
  $('hud-weather').textContent = state.weather.label;
  $('hud-spot').textContent = SPOTS[state.spot].name;
  const pct = Math.min(100, (state.earned / GOAL_COINS) * 100);
  $('goal-fill').style.width = `${pct}%`;
  $('goal-label').textContent = state.legendaryLanded
    ? 'Goal met: a legendary landed! 🏆'
    : `Goal ${GOAL_COINS} 🪙 · earned ${state.earned}`;
  document.querySelectorAll('#spots button').forEach((b, i) => {
    b.classList.toggle('active', i === state.spot);
  });
  $('btn-mute').textContent = state.muted ? '🔇 (M)' : '🔊 (M)';
  $('btn-pause').textContent = state.paused ? '▶ (P)' : '⏸ (P)';
}

export function showToast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.remove('hidden');
}
export function hideToast() { $('toast').classList.add('hidden'); }

export function positionBiteMark(x, y, stageW, stageH) {
  const el = $('bite-mark');
  el.style.left = `${(x / 1280) * stageW}px`;
  el.style.top = `${(y / 800) * stageH}px`;
  el.classList.remove('hidden');
}
export function hideBiteMark() { $('bite-mark').classList.add('hidden'); }

// label, value 0..100, safe zone [lo,hi] or null, note line.
export function showMeter(label, value, safe, note) {
  $('meter').classList.remove('hidden');
  $('meter-label').textContent = label;
  $('meter-fill').style.width = `${100 - Math.min(100, Math.max(0, value))}%`;
  const safeEl = $('meter-safe');
  if (safe) {
    safeEl.style.display = 'block';
    safeEl.style.left = `${safe[0]}%`;
    safeEl.style.width = `${safe[1] - safe[0]}%`;
  } else safeEl.style.display = 'none';
  $('meter-note').textContent = note ?? '';
}
export function hideMeter() { $('meter').classList.add('hidden'); }

function questRows(state) {
  return state.quests.map((q) => {
    const shown = q.kind === 'weight' || q.kind === 'big'
      ? `${Math.min(q.progress, q.need).toFixed(1)} / ${q.need} kg`
      : `${Math.min(q.progress, q.need)} / ${q.need}`;
    return `<div class="row"><span class="grow ${q.done ? 'quest-done' : ''}">
      ${q.done ? '✅' : '🎯'} ${q.text}<div class="desc">${shown}</div></span>
      <span class="price">+${q.reward} 🪙</span></div>`;
  }).join('');
}

function shopHtml(state) {
  const rodRows = RODS.map((r, i) => {
    const owned = state.ownedRods[i], equipped = state.rod === i;
    const btn = equipped ? '<span class="owned">Equipped</span>'
      : owned ? `<button data-action="equip-rod" data-i="${i}">Equip</button>`
      : `<button data-action="buy-rod" data-i="${i}" ${state.coins < r.price ? 'disabled' : ''}>Buy ${r.price} 🪙</button>`;
    return `<div class="row"><span class="grow"><b>${r.name}</b>
      <div class="desc">${r.desc}</div></span>${btn}</div>`;
  }).join('');
  const baitRows = BAITS.map((b, i) => {
    const owned = state.ownedBaits[i], equipped = state.bait === i;
    const btn = equipped ? '<span class="owned">In use</span>'
      : owned ? `<button data-action="equip-bait" data-i="${i}">Use</button>`
      : `<button data-action="buy-bait" data-i="${i}" ${state.coins < b.price ? 'disabled' : ''}>Buy ${b.price} 🪙</button>`;
    return `<div class="row"><span class="grow"><b>${b.name}</b>
      <div class="desc">${b.desc}</div></span>${btn}</div>`;
  }).join('');
  return `<button class="close" data-action="close-panel">✕</button>
    <h2>🛒 Tackle Shop</h2>
    <div class="sub">You have <b>${state.coins} 🪙</b>. Better rods tame tension;
    better bait talks rarer fish into biting.</div>
    <h3>Rods</h3>${rodRows}<h3>Bait &amp; lures</h3>${baitRows}
    <h3>Today's quests</h3>${questRows(state)}`;
}

function logHtml(state) {
  const totalKg = state.catches.reduce((s, c) => s + c.kg, 0);
  const rows = SPECIES.map((sp) => {
    const entry = state.codex[sp.id];
    if (!entry) {
      return `<tr><td class="unknown">? ? ?</td>
        <td class="rarity-${sp.rarity}">${RARITY_LABEL[sp.rarity]}</td>
        <td class="unknown">—</td><td class="unknown">not yet landed</td></tr>`;
    }
    return `<tr><td><b>${sp.name}</b></td>
      <td class="rarity-${sp.rarity}">${RARITY_LABEL[sp.rarity]}</td>
      <td>× ${entry.count}</td><td>best ${entry.bestKg.toFixed(2)} kg</td></tr>`;
  }).join('');
  const recent = [...state.catches].slice(-5).reverse().map((c) => {
    const sp = SPECIES.find((s) => s.id === c.speciesId);
    return `<div class="row"><span class="grow">${clockLabel(c.minutes)} · ${sp.name}
      <span class="desc">at ${SPOTS[c.spot].name}</span></span>
      <span>${c.kg.toFixed(2)} kg · <span class="price">${c.coins} 🪙</span></span></div>`;
  }).join('') || '<div class="sub">Nothing yet. The water is patient; be patient back.</div>';
  return `<button class="close" data-action="close-panel">✕</button>
    <h2>📖 Fishing Log</h2>
    <div class="sub">${state.catches.length} fish · ${totalKg.toFixed(1)} kg ·
    ${state.earned} 🪙 earned today · ${Object.keys(state.codex).length} of ${SPECIES.length} species</div>
    <table><tr><th>Species</th><th>Rarity</th><th>Count</th><th>Best</th></tr>${rows}</table>
    <h3>Latest catches</h3>${recent}
    <h3>Today's quests</h3>${questRows(state)}`;
}

function helpHtml() {
  return `<button class="close" data-action="close-panel">✕</button>
    <h2>How to fish</h2>
    <div class="sub">Dawn to 22:00. Earn ${GOAL_COINS} 🪙 or land a legendary.</div>
    <div class="row"><span class="grow"><b>Cast</b><div class="desc">
      Hold SPACE or the mouse to charge, release to throw. Landing in the
      far sweet-spot tempts rarer fish.</div></span></div>
    <div class="row"><span class="grow"><b>Hook</b><div class="desc">
      Little dips are nibbles — ignore them. When the bobber plunges and
      “!” pops, press at once. Too early scares the fish.</div></span></div>
    <div class="row"><span class="grow"><b>Fight</b><div class="desc">
      Hold to reel, release to ease. Keep tension in the white band.
      When the fish runs (💨), let go or the line snaps; when it tires,
      reel hard. Watch it jump — heavy fish tire slowly.</div></span></div>
    <div class="row"><span class="grow"><b>Spots &amp; hours</b><div class="desc">
      1 Reed Shallows · 2 Lantern Pier · 3 Deep Channel. Species feed at
      different hours; rain wakes the trout and bass; legends keep
      appointments at dawn, dusk and deep night.</div></span></div>
    <div class="row"><span class="grow"><b>Keys</b><div class="desc">
      B shop · L log · H help · P pause · M mute · R new day (at day's end)</div></span></div>`;
}

export function renderPanel(state) {
  const panel = $('panel');
  if (!state.panel) { panel.classList.add('hidden'); return; }
  panel.innerHTML = state.panel === 'shop' ? shopHtml(state)
    : state.panel === 'log' ? logHtml(state) : helpHtml();
  panel.classList.remove('hidden');
}

export function showCatchCard(state) {
  const c = state.lastCatch;
  const card = $('catch-card');
  const rarityEl = $('catch-rarity');
  rarityEl.textContent = RARITY_LABEL[c.sp.rarity];
  rarityEl.className = `rarity-${c.sp.rarity}`;
  $('catch-name').textContent = c.sp.name;
  $('catch-detail').innerHTML =
    `${c.kg.toFixed(2)} kg · sold for <b>${c.coins} 🪙</b><br>` +
    `<span style="color:#b9cddd">${SPOTS[c.spot].name} · ${clockLabel(c.minutes)} · ` +
    `${state.catches.length} fish today · ${state.earned} 🪙 earned</span>`;
  $('catch-new').classList.toggle('hidden', !c.isNew);
  const art = $('catch-art').getContext('2d');
  art.clearRect(0, 0, 360, 150);
  const grad = art.createLinearGradient(0, 0, 0, 150);
  grad.addColorStop(0, 'rgba(140,195,228,0.55)');
  grad.addColorStop(1, 'rgba(46,102,140,0.65)');
  art.fillStyle = grad;
  art.beginPath(); art.roundRect(0, 0, 360, 150, 14); art.fill();
  drawFish(art, c.sp, 185, 78, Math.min(252, 128 + c.kg * 20), { t: 1.2, thrash: 0.25 });
  card.classList.remove('hidden');
}
export function hideCatchCard() { $('catch-card').classList.add('hidden'); }

export function showEndScreen(state, won) {
  const totalKg = state.catches.reduce((s, c) => s + c.kg, 0);
  const best = [...state.catches].sort((a, b) => b.coins - a.coins)[0];
  const bestSp = best ? SPECIES.find((s) => s.id === best.speciesId) : null;
  $('end-title').textContent = won ? '🏮 A day to remember!' : '🌙 The lanterns go out';
  $('end-text').textContent = won
    ? (state.legendaryLanded
      ? 'You landed a legend before dark. The pier will talk about this for years.'
      : `You earned ${state.earned} coins — the day's goal, met with light to spare.`)
    : `You earned ${state.earned} of ${GOAL_COINS} coins. The fish keep their secrets tonight — tomorrow, then.`;
  $('end-stats').innerHTML =
    `${state.catches.length} fish · ${totalKg.toFixed(1)} kg · ${Object.keys(state.codex).length} species logged<br>` +
    (bestSp ? `Best catch: ${bestSp.name}, ${best.kg.toFixed(2)} kg (${best.coins} 🪙)<br>` : '') +
    `Quests done: ${state.quests.filter((q) => q.done).length} of ${state.quests.length} · Coins in pocket: ${state.coins} 🪙`;
  $('end-screen').classList.remove('hidden');
}
export function hideEndScreen() { $('end-screen').classList.add('hidden'); }
export function hideTitle() { $('title-card').classList.add('hidden'); }
