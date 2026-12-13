// Deterministic screenshot states (?shot=cover|bite|catch-log|shop).
// Each one sets up real game state — logged catches, earned coins, a fish
// genuinely on the line — and freezes the clock, so the four hand-in
// screenshots are honest renders of the game itself.
import { byId } from './species.js';
import { coinValue, WEATHERS } from './state.js';
import { showMeter, showToast, showCatchCard, renderPanel } from './ui-panels.js';

function logCatch(state, speciesId, kg, minutes, spot) {
  const sp = byId(speciesId);
  const coins = coinValue(sp, kg);
  state.catches.push({ speciesId, kg, coins, minutes, spot });
  const entry = state.codex[speciesId] ?? { count: 0, bestKg: 0 };
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, kg);
  state.codex[speciesId] = entry;
  state.earned += coins;
  state.coins += coins;
  return { sp, kg, coins, minutes, spot, isNew: entry.count === 1 };
}

function seedDay(state, rows, startCoins) {
  state.coins = startCoins;
  state.earned = 0;
  let last = null;
  for (const [id, kg, minutes, spot] of rows) last = logCatch(state, id, kg, minutes, spot);
  return last;
}

const MORNING = [
  ['reed-darter', 0.32, 402, 0],
  ['silver-shiner', 0.44, 438, 0],
  ['pier-perch', 0.81, 502, 1],
  ['lantern-goby', 0.52, 561, 1],
  ['mossback-carp', 2.9, 633, 0],
  ['rain-trout', 1.35, 704, 2],
  ['amber-koi', 1.9, 762, 1],
];

export function applyShot(state, name) {
  state.shot = name;
  state.particles = state.particles ?? [];
  state.ripples = state.ripples ?? [];
  if (name === 'cover') {
    // Dusk at Lantern Pier: the golden king airborne on a taut line.
    seedDay(state, MORNING, 40);
    state.minutes = 19 * 60 + 6;
    state.weather = WEATHERS[1];
    state.spot = 1;
    state.rod = 1; state.ownedRods[1] = true;
    state.bait = 2; state.ownedBaits[2] = true;
    state.phase = 'fight';
    state.time = 12.4;
    const sp = byId('lantern-king');
    state.fight = {
      sp, kg: 5.8, coins: coinValue(sp, 5.8),
      distance: 42, tension: 64, stamina: 62, maxStamina: 175,
      surge: 0, surgeTimer: 3, surgeWarned: false, slackTimer: 0, overTimer: 0,
      jumpTimer: 2, airborne: 0.55, jumpDur: 0.95,
      castX: 1010, baseY: 612, x: 826, y: 468, angle: -0.44, reeling: true,
    };
    state.ripples.push(
      { x: 838, y: 614, r: 58, alpha: 0.85 },
      { x: 838, y: 614, r: 34, alpha: 1 },
      { x: 700, y: 640, r: 40, alpha: 0.5 },
    );
    showToast('👑 The Lantern King is on the line!');
    showMeter('Line tension', 64, [35, 78], 'Hold to reel · release when it runs 💨');
  } else if (name === 'bite') {
    // Dawn in the Reed Shallows: the bobber plunges.
    seedDay(state, MORNING.slice(0, 2), 40);
    state.minutes = 7 * 60 + 12;
    state.weather = WEATHERS[0];
    state.spot = 0;
    state.phase = 'bite';
    state.time = 6.2;
    state.wait = { bobX: 848, bobY: 600, dip: 1, biteAt: 0, nibbles: [], window: 0.8 };
    state.ripples.push(
      { x: 848, y: 604, r: 46, alpha: 1 },
      { x: 848, y: 604, r: 26, alpha: 0.9 },
      { x: 848, y: 604, r: 72, alpha: 0.45 },
    );
    showToast('The bobber plunges — press SPACE to hook!');
    showMeter('Hook window', 78, null, 'Now! Before it spits the bait');
  } else if (name === 'catch-log') {
    // Midday: an Amber Koi just landed, log open beside the catch card.
    const last = seedDay(state, [...MORNING, ['storm-bass', 3.1, 812, 2]], 40);
    state.minutes = 13 * 60 + 42;
    state.weather = WEATHERS[2];
    state.spot = 2;
    state.phase = 'caught';
    state.time = 9.7;
    state.lastCatch = { ...last, sp: byId('storm-bass'), isNew: true };
    state.panel = 'log';
    renderPanel(state);
    showCatchCard(state);
    document.getElementById('catch-card').style.transform = 'translate(-78%, -50%)';
    state.quests[0].progress = 2;
  } else if (name === 'shop') {
    // Morning tackle-shop stop, coins saved up, quests under way.
    seedDay(state, MORNING.slice(0, 5), 300);
    state.minutes = 9 * 60 + 24;
    state.weather = WEATHERS[0];
    state.spot = 1;
    state.phase = 'idle';
    state.time = 4.3;
    state.rod = 1; state.ownedRods[1] = true;
    state.ownedBaits[1] = true; state.bait = 1;
    state.quests[0].progress = 1;
    state.quests[1].progress = Math.min(2, state.quests[1].need - 1);
    state.panel = 'shop';
    renderPanel(state);
    showToast('Spend the morning catch wisely 🛒');
  }
}
