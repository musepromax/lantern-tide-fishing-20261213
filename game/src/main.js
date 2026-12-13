// Lantern Tide Fishing — the day loop and state machine.
// idle → charging → flying → waiting → bite → fight → caught → idle …
// until 22:00, when the lanterns go out and the day is scored.
import {
  createState, SPOTS, RODS, BAITS, WEATHERS, DAY_END, GOAL_COINS,
  timeOfDay, rodOf, baitOf, pickSpecies, rollWeight, coinValue, goalMet,
} from './state.js';
import { RARITY_LABEL } from './species.js';
import { render } from './render.js';
import { rodTip } from './scene-art.js';
import { bindInput } from './input.js';
import { ensureAudio, setMuted, sfx } from './audio.js';
import {
  updateHud, showToast, hideToast, showMeter, hideMeter,
  positionBiteMark, hideBiteMark, renderPanel,
  showCatchCard, hideCatchCard, showEndScreen, hideEndScreen, hideTitle,
} from './ui-panels.js';
import { applyShot } from './shot-states.js';

const params = new URLSearchParams(location.search);
const seedText = params.get('seed') ?? 'lantern-tide';
const shotName = params.get('shot');

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');

let state = createState(seedText);
let dayCount = 1;
state.particles = [];
state.ripples = [];
state.power = 0;
state.muted = false;

const CLOCK_RATE = 2.15; // game-minutes per real second (~7.5 min day)

function toast(text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = state.time + seconds;
  showToast(text);
}
function splash(x, y, n = 16, power = 1) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, vx: (state.rng.next() - 0.5) * 190 * power,
      vy: -(60 + state.rng.next() * 190) * power,
      life: 0.55 + state.rng.next() * 0.4, maxLife: 0.9,
      r: 1.8 + state.rng.next() * 2.8, color: 'rgba(238,250,255,A)',
    });
  }
  state.ripples.push({ x, y: y + 4, r: 8, alpha: 0.95 });
}

// ---------- casting ----------
function startCharge() {
  state.phase = 'charging';
  state.power = 0;
  state.powerDir = 1;
}
function releaseCast() {
  const rod = rodOf(state);
  const power = state.power;
  const targetX = Math.min(1185, 545 + (power / 100) * 575 * rod.cast);
  const targetY = 512 + (power / 100) * 118 + (state.spot === 2 ? 26 : state.spot === 0 ? 34 : 0);
  const { tipX, tipY } = rodTip(0.15, -0.35);
  state.cast = {
    t: 0, dur: 0.8, fromX: tipX, fromY: tipY,
    targetX, targetY, x: tipX, y: tipY, power,
    quality: Math.max(0, 1 - Math.abs(power - 86) / 70),
  };
  state.phase = 'flying';
  hideMeter();
  sfx.castWhoosh();
  if (power > 78 && power < 96) toast('Sweet-spot cast! 🎯', 1.4);
}
function landCast() {
  const c = state.cast;
  splash(c.targetX, c.targetY, 14, 0.8);
  sfx.splash();
  const waitScale = SPOTS[state.spot].bite * baitOf(state).bite * state.weather.bite;
  const biteIn = state.rng.range(2.4, 6.8) / waitScale;
  const nibbles = [];
  const nibbleCount = state.rng.int(0, 3);
  for (let i = 0; i < nibbleCount; i++) nibbles.push(state.rng.range(0.7, Math.max(0.9, biteIn - 0.5)));
  state.wait = {
    bobX: c.targetX, bobY: c.targetY, dip: 0,
    biteAt: state.time + biteIn, nibbles: nibbles.sort((a, b) => a - b).map((d) => state.time + d),
    window: 0,
  };
  state.pending = pickSpecies(state, c.quality);
  state.phase = 'waiting';
}

// ---------- the fight ----------
function startFight() {
  const sp = state.pending;
  const kg = rollWeight(state, sp);
  const frac = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  state.fight = {
    sp, kg, coins: coinValue(sp, kg),
    distance: 46 + state.cast.power * 0.5,
    tension: 38,
    stamina: sp.fight.stamina * (0.75 + frac * 0.7),
    maxStamina: sp.fight.stamina * (0.75 + frac * 0.7),
    surge: 0, surgeTimer: state.rng.range(1.8, 3.4), surgeWarned: false,
    slackTimer: 0, overTimer: 0,
    jumpTimer: state.rng.range(1.2, 3), airborne: 0, jumpDur: 0.95,
    castX: state.wait.bobX, baseY: state.wait.bobY + 6,
    x: state.wait.bobX, y: state.wait.bobY, angle: 0, reeling: false,
  };
  state.phase = 'fight';
  hideBiteMark();
  splash(state.wait.bobX, state.wait.bobY, 22, 1.15);
  sfx.hook(); sfx.splash(true);
  toast(sp.rarity === 'legendary' ? `👑 ${sp.name} is on the line!`
    : sp.rarity === 'epic' || sp.rarity === 'rare' ? `A strong ${sp.name}!`
    : `Hooked a ${sp.name}!`, 2.2);
}

function updateFight(dt) {
  const f = state.fight;
  const control = rodOf(state).control;
  const tired = f.stamina <= 0;
  const staminaFrac = Math.max(0, f.stamina / f.maxStamina);

  // Surges: telegraphed, then the fish runs.
  if (!tired) {
    f.surgeTimer -= dt;
    if (f.surgeTimer < 0.55 && f.surge <= 0 && !f.surgeWarned) {
      f.surgeWarned = true;
      toast('It gathers itself… 💨', 1.1);
    }
    if (f.surgeTimer <= 0 && f.surge <= 0) {
      f.surge = state.rng.range(0.9, 1.5);
      f.surgeWarned = false;
      sfx.surge();
      toast('It runs — ease off! 💨', 1.2);
    }
  }
  const surging = f.surge > 0;
  if (surging) {
    f.surge -= dt;
    if (f.surge <= 0) f.surgeTimer = state.rng.range(2.0, 3.8) / f.sp.fight.surge;
  }

  if (f.reeling) {
    f.tension += (30 + (surging ? 52 * f.sp.fight.surge : 0)) / control * dt;
    if (f.tension >= 32 && f.tension <= 82) {
      f.distance -= (8.5 + 15 * (1 - staminaFrac) + (tired ? 9 : 0)) * dt;
      f.stamina -= 8 * dt;
    } else if (f.tension > 82) {
      f.distance -= 3.5 * dt;
      f.stamina -= 3 * dt;
      if (state.rng.chance(dt * 3)) sfx.creak();
    } else {
      f.distance -= 5 * dt;
      f.stamina -= 4 * dt;
    }
    if (state.rng.chance(dt * 9)) sfx.reelClick();
  } else {
    f.tension -= 40 * dt;
    f.distance += (surging ? 8.5 * f.sp.fight.surge : 1.1) * dt;
    if (surging) f.stamina -= 6.5 * dt; // running itself tired
  }
  f.tension = Math.max(0, Math.min(112, f.tension));
  f.stamina = Math.max(0, f.stamina);

  if (f.tension > 96) {
    f.overTimer += dt;
    if (f.overTimer > 0.65) return endFight('snap');
  } else f.overTimer = Math.max(0, f.overTimer - dt * 2);

  if (f.tension < 7 && !tired) {
    f.slackTimer += dt;
    if (f.slackTimer > 1.25) return endFight('shake');
  } else f.slackTimer = Math.max(0, f.slackTimer - dt * 2);

  if (f.distance >= 118) return endFight('spool');
  if (f.distance <= 0) return landFish();

  // Jumps: heavy, lively fish leave the water.
  if (f.airborne > 0) {
    f.airborne -= dt;
    const prog = 1 - f.airborne / f.jumpDur;
    f.y = f.baseY - Math.sin(prog * Math.PI) * (95 + f.kg * 9);
    f.angle = -0.75 + prog * 1.5;
    if (f.airborne <= 0) { splash(f.x, f.baseY, 26, 1.3); sfx.splash(true); }
  } else {
    f.y = f.baseY;
    f.angle = 0;
    f.jumpTimer -= dt;
    if (f.jumpTimer <= 0) {
      f.jumpTimer = state.rng.range(2.2, 4.6) / Math.max(0.25, f.sp.fight.jump);
      if (state.rng.chance(f.sp.fight.jump)) {
        f.airborne = f.jumpDur;
        splash(f.x, f.baseY, 18, 1.1);
        sfx.splash();
      }
    }
  }
  f.x = 505 + (f.castX - 505) * Math.max(0, Math.min(1.12, f.distance / 100));
  if (state.rng.chance(dt * 6)) {
    state.ripples.push({ x: f.x, y: f.baseY + 8, r: 10, alpha: 0.7 });
  }

  const note = surging ? '💨 It runs — RELEASE to ease!'
    : tired ? 'It is tired — reel it in!'
    : f.tension > 82 ? 'Too tight! Ease off!'
    : f.tension < 32 ? 'Too slack — it may shake free'
    : 'Hold to reel · release when it runs';
  showMeter(`Line tension · ${f.sp.name}`, f.tension, [32, 82], note);
}

function endFight(kind) {
  const name = state.fight.sp.name;
  state.fight = null;
  state.phase = 'idle';
  hideMeter();
  if (kind === 'snap') { sfx.snap(); toast(`💥 The line snaps! The ${name} is gone.`); }
  if (kind === 'shake') { sfx.escape(); toast(`The ${name} shakes the hook free…`); }
  if (kind === 'spool') { sfx.escape(); toast(`The ${name} spools you and is gone!`); }
  maybeEndDay();
}

function landFish() {
  const f = state.fight;
  const isNew = !state.codex[f.sp.id];
  const entry = state.codex[f.sp.id] ?? { count: 0, bestKg: 0 };
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, f.kg);
  state.codex[f.sp.id] = entry;
  const record = { speciesId: f.sp.id, kg: f.kg, coins: f.coins, minutes: state.minutes, spot: state.spot };
  state.catches.push(record);
  state.coins += f.coins;
  state.earned += f.coins;
  if (f.sp.rarity === 'legendary') state.legendaryLanded = true;
  state.lastCatch = { ...record, sp: f.sp, isNew };
  splash(520, f.baseY, 30, 1.4);
  state.fight = null;
  state.phase = 'caught';
  hideMeter();
  sfx.catchJingle(f.sp.rarity === 'rare' || f.sp.rarity === 'epic' || f.sp.rarity === 'legendary');
  setTimeout(() => sfx.coin(), 320);
  updateQuests(record);
  showCatchCard(state);
  if (goalMet(state)) toast('🏆 Day goal met! Keep fishing till dark.', 3);
  updateHud(state);
}

function updateQuests(record) {
  const sp = state.lastCatch.sp;
  const totalKg = state.catches.reduce((s, c) => s + c.kg, 0);
  for (const q of state.quests) {
    if (q.done) continue;
    if (q.kind === 'species' && record.speciesId === q.target) q.progress += 1;
    if (q.kind === 'weight') q.progress = totalKg;
    if (q.kind === 'rare' && ['rare', 'epic', 'legendary'].includes(sp.rarity)) q.progress += 1;
    if (q.kind === 'night' && timeOfDay(record.minutes) === 'night') q.progress += 1;
    if (q.kind === 'variety') q.progress = Object.keys(state.codex).length;
    if (q.kind === 'big') q.progress = Math.max(q.progress, record.kg);
    if (q.progress >= q.need) {
      q.done = true;
      state.coins += q.reward;
      state.earned += q.reward;
      sfx.quest();
      toast(`🎯 Quest done: ${q.text} (+${q.reward} 🪙)`, 3.4);
    }
  }
}

// ---------- day flow ----------
function maybeEndDay() {
  if (state.minutes >= DAY_END && ['idle', 'caught'].includes(state.phase)) {
    state.phase = 'ended';
    hideCatchCard(); hideMeter(); hideBiteMark();
    showEndScreen(state, goalMet(state));
  }
}
function restartDay() {
  dayCount += 1;
  const muted = state.muted;
  state = createState(`${seedText}-day${dayCount}`);
  state.particles = []; state.ripples = []; state.power = 0; state.muted = muted;
  state.phase = 'idle';
  hideEndScreen(); hideCatchCard(); hideTitle();
  renderPanel(state);
  updateHud(state);
  toast('🌅 A new dawn on the water. Goal: 600 🪙 or a legendary.');
}

function updateClock(dt) {
  if (['title', 'ended'].includes(state.phase) || state.panel || state.paused) return;
  state.minutes += CLOCK_RATE * dt;
  if (state.minutes >= state.nextWeatherAt && state.minutes < DAY_END - 60) {
    state.nextWeatherAt = state.minutes + state.rng.range(110, 190);
    const next = state.rng.pick(WEATHERS);
    if (next.id !== state.weather.id) {
      state.weather = next;
      toast(next.id === 'rain' ? '🌧 Rain moves in — trout and bass wake up!'
        : next.id === 'breeze' ? '🍃 A breeze ruffles the water.'
        : '☀ The sky clears.', 2.8);
      updateHud(state);
    }
  }
  if (state.minutes >= DAY_END) {
    state.minutes = DAY_END;
    maybeEndDay();
  }
}

// ---------- input verbs ----------
function press() {
  ensureAudio();
  if (state.shot) return;
  if (state.phase === 'title') {
    state.phase = 'idle';
    hideTitle();
    toast('🌅 Dawn. Hold SPACE to charge your first cast.');
    return;
  }
  if (state.paused || state.panel) return;
  if (state.phase === 'caught') { hideCatchCard(); state.phase = 'idle'; maybeEndDay(); return; }
  if (state.phase === 'idle') startCharge();
  else if (state.phase === 'waiting') {
    // Struck at a nibble: the fish bolts.
    splash(state.wait.bobX, state.wait.bobY, 10, 0.7);
    sfx.escape();
    state.phase = 'idle';
    toast('Too soon — you scared it off! Wait for the plunge.');
  } else if (state.phase === 'bite') {
    startFight();
  } else if (state.phase === 'fight') {
    state.fight.reeling = true;
  }
}
function release() {
  if (state.shot || state.paused || state.panel) return;
  if (state.phase === 'charging') releaseCast();
  else if (state.phase === 'fight' && state.fight) state.fight.reeling = false;
}
function chooseSpot(i) {
  if (state.shot || state.phase !== 'idle' || state.spot === i) return;
  state.spot = i;
  sfx.ui();
  toast(`${SPOTS[i].name} — ${SPOTS[i].blurb}`, 3);
  updateHud(state);
}
function togglePanel(name) {
  state.panel = state.panel === name ? null : name;
  renderPanel(state);
  sfx.ui();
}
function key(k) {
  ensureAudio();
  if (k === 'b') togglePanel('shop');
  else if (k === 'l') togglePanel('log');
  else if (k === 'h') togglePanel('help');
  else if (k === 'p') { state.paused = !state.paused; toast(state.paused ? '⏸ Paused' : '▶ Fishing again', 1.2); updateHud(state); }
  else if (k === 'm') { state.muted = !state.muted; setMuted(state.muted); updateHud(state); }
  else if (k === 'r' && state.phase === 'ended') restartDay();
}

bindInput(stage, { press, release, spot: chooseSpot, key });
document.querySelectorAll('#spots button').forEach((b) => {
  b.addEventListener('click', () => { ensureAudio(); chooseSpot(Number(b.dataset.spot)); });
});
document.getElementById('btn-log').addEventListener('click', () => key('l'));
document.getElementById('btn-shop').addEventListener('click', () => key('b'));
document.getElementById('btn-help').addEventListener('click', () => key('h'));
document.getElementById('btn-mute').addEventListener('click', () => key('m'));
document.getElementById('btn-pause').addEventListener('click', () => key('p'));
document.getElementById('title-start').addEventListener('click', press);
document.getElementById('catch-ok').addEventListener('click', press);
document.getElementById('end-restart').addEventListener('click', restartDay);
document.getElementById('panel').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const i = Number(btn.dataset.i);
  const action = btn.dataset.action;
  if (action === 'close-panel') togglePanel(state.panel);
  else if (action === 'buy-rod' && state.coins >= RODS[i].price) {
    state.coins -= RODS[i].price; state.spent += RODS[i].price;
    state.ownedRods[i] = true; state.rod = i; sfx.buy();
    toast(`🎣 ${RODS[i].name} equipped!`);
  } else if (action === 'equip-rod') { state.rod = i; sfx.ui(); }
  else if (action === 'buy-bait' && state.coins >= BAITS[i].price) {
    state.coins -= BAITS[i].price; state.spent += BAITS[i].price;
    state.ownedBaits[i] = true; state.bait = i; sfx.buy();
    toast(`🪱 ${BAITS[i].name} on the hook!`);
  } else if (action === 'equip-bait') { state.bait = i; sfx.ui(); }
  renderPanel(state);
  updateHud(state);
});

// ---------- per-frame update ----------
function update(dt) {
  state.time += dt;
  updateClock(dt);
  if (state.message && state.time > state.messageUntil) { state.message = ''; hideToast(); }

  for (const p of state.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const r of state.ripples) { r.r += 46 * dt; r.alpha -= dt * 0.55; }
  state.ripples = state.ripples.filter((r) => r.alpha > 0);

  if (state.paused || state.panel) return;

  if (state.phase === 'charging') {
    state.power += state.powerDir * 88 * dt;
    if (state.power >= 100) { state.power = 100; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
    showMeter('Cast power', state.power, [78, 96],
      state.power >= 78 && state.power <= 96 ? 'Sweet spot — release!' : 'Release to cast · white band = sweet spot');
  } else if (state.phase === 'flying') {
    const c = state.cast;
    c.t += dt;
    const p = Math.min(1, c.t / c.dur);
    c.x = c.fromX + (c.targetX - c.fromX) * p;
    c.y = c.fromY + (c.targetY - c.fromY) * p - Math.sin(p * Math.PI) * 190;
    if (p >= 1) landCast();
  } else if (state.phase === 'waiting') {
    const w = state.wait;
    w.dip = Math.max(0, w.dip - dt * 2.6);
    while (w.nibbles.length && state.time >= w.nibbles[0]) {
      w.nibbles.shift();
      w.dip = 0.5;
      state.ripples.push({ x: w.bobX, y: w.bobY + 4, r: 7, alpha: 0.8 });
      sfx.nibble();
      toast('…a nibble. Wait for the plunge.', 1.3);
    }
    if (state.time >= w.biteAt) {
      state.phase = 'bite';
      w.dip = 1;
      const rarity = state.pending.rarity;
      w.window = rarity === 'legendary' ? 0.8 : rarity === 'epic' ? 0.9 : 1.05;
      w.biteEnds = state.time + w.window;
      splash(w.bobX, w.bobY, 12, 0.8);
      sfx.bite();
      toast('❗ Now — press to hook!', 1);
    }
  } else if (state.phase === 'bite') {
    const w = state.wait;
    w.dip = 1;
    const left = Math.max(0, (w.biteEnds - state.time) / w.window);
    showMeter('Hook window', left * 100, null, 'Press SPACE / click NOW!');
    if (state.time >= w.biteEnds) {
      state.phase = 'idle';
      hideMeter(); hideBiteMark();
      sfx.escape();
      toast('It spat the bait and slipped away…');
    }
  } else if (state.phase === 'fight') {
    updateFight(dt);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotName) {
    update(dt);
    updateHud(state);
  }
  render(ctx, state);
  if (state.phase === 'bite' && state.wait) {
    positionBiteMark(state.wait.bobX, state.wait.bobY - 52, stage.clientWidth, stage.clientHeight);
  } else hideBiteMark();
  requestAnimationFrame(frame);
}

if (shotName) {
  hideTitle();
  applyShot(state, shotName);
  updateHud(state);
} else {
  updateHud(state);
}
void GOAL_COINS; void RARITY_LABEL;
requestAnimationFrame(frame);
