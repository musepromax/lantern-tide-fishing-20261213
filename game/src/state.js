// Game state and the day's rules: spots, gear, quests, the clock, and how
// a bite decides which species is on the line. Pure data + helpers; the
// state machine that animates it lives in main.js.
import { makeRng } from './rng.js';
import { SPECIES, RARITY_WEIGHT } from './species.js';

export const DAY_START = 6 * 60;    // 06:00
export const DAY_END = 22 * 60;     // 22:00, lanterns out
export const GOAL_COINS = 600;

export const SPOTS = [
  { name: 'Reed Shallows', depth: 'shallow', bite: 1.25,
    blurb: 'Warm, weedy, quick bites. Dawn brings something rare.' },
  { name: 'Lantern Pier', depth: 'mid', bite: 1.0,
    blurb: 'Lantern light draws night fish — and one golden king.' },
  { name: 'Deep Channel', depth: 'deep', bite: 0.72,
    blurb: 'Slow, heavy water. The big ones live out here.' },
];

export const RODS = [
  { id: 'bamboo', name: 'Bamboo Rod', price: 0, cast: 1.0, control: 1.0,
    desc: 'Your grandfather\u2019s. Honest, bendy.' },
  { id: 'willow', name: 'Willow Rod', price: 90, cast: 1.12, control: 1.25,
    desc: 'Longer casts, gentler tension spikes.' },
  { id: 'carbon', name: 'Carbon Rod', price: 220, cast: 1.25, control: 1.55,
    desc: 'Feather-light; surges barely move the needle.' },
  { id: 'lanternwood', name: 'Lanternwood Rod', price: 450, cast: 1.4, control: 2.0,
    desc: 'Carved from pier timber. Fish respect it.' },
];

export const BAITS = [
  { id: 'worm', name: 'Garden Worms', price: 0, rare: 1.0, bite: 1.0,
    desc: 'Free, wriggly, dependable.' },
  { id: 'shrimp', name: 'River Shrimp', price: 60, rare: 1.5, bite: 1.1,
    desc: 'Rarer fish come sniffing.' },
  { id: 'firefly', name: 'Firefly Lure', price: 150, rare: 2.1, bite: 1.0, night: 1.8,
    desc: 'Glows. Night fish cannot resist.' },
  { id: 'gold-spoon', name: 'Golden Spoon', price: 320, rare: 3.0, bite: 0.9,
    desc: 'Flashy. Legends have been seen circling it.' },
];

export const WEATHERS = [
  { id: 'clear', label: '☀ Clear', bite: 1.0 },
  { id: 'breeze', label: '🍃 Breeze', bite: 1.15 },
  { id: 'rain', label: '🌧 Rain', bite: 1.3 },
];

export function timeOfDay(minutes) {
  if (minutes < 8.5 * 60) return 'dawn';
  if (minutes < 17 * 60) return 'day';
  if (minutes < 20 * 60) return 'dusk';
  return 'night';
}
export const TOD_LABEL = { dawn: 'Dawn', day: 'Daytime', dusk: 'Dusk', night: 'Night' };

export function clockLabel(minutes) {
  const h = Math.floor(minutes / 60), m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function makeQuests(rng) {
  const pool = [
    { id: 'q-perch', text: 'Land 3 Pier Perch', reward: 60, kind: 'species', target: 'pier-perch', need: 3 },
    { id: 'q-weight', text: 'Land 12 kg of fish in total', reward: 90, kind: 'weight', need: 12 },
    { id: 'q-rare', text: 'Land 2 rare-or-better fish', reward: 120, kind: 'rare', need: 2 },
    { id: 'q-night', text: 'Land 2 fish after dark', reward: 80, kind: 'night', need: 2 },
    { id: 'q-variety', text: 'Log 6 different species', reward: 100, kind: 'variety', need: 6 },
    { id: 'q-big', text: 'Land a single fish over 3 kg', reward: 110, kind: 'big', need: 3 },
  ];
  // Seeded shuffle, take three for the day.
  const shuffled = [...pool].sort(() => rng.next() - 0.5);
  return shuffled.slice(0, 3).map((q) => ({ ...q, progress: 0, done: false }));
}

export function createState(seedText) {
  const rng = makeRng(seedText);
  return {
    seedText, rng,
    phase: 'title',           // title|idle|charging|flying|waiting|bite|fight|caught|ended
    paused: false, panel: null, // panel: 'log'|'shop'|'help'|null
    minutes: DAY_START,
    weather: WEATHERS[0], nextWeatherAt: DAY_START + 130,
    spot: 1,
    coins: 40, earned: 0, spent: 0,
    rod: 0, bait: 0, ownedRods: [true, false, false, false],
    ownedBaits: [true, false, false, false],
    catches: [],              // {speciesId, kg, coins, minutes, spot}
    codex: {},                // speciesId -> {count, bestKg}
    quests: makeQuests(rng),
    legendaryLanded: false,
    cast: null,               // {power, x, y, t, fromX, fromY}
    wait: null,               // {biteAt, nibbles:[], hooked}
    fight: null,              // see main.js startFight
    lastCatch: null,
    message: '', messageUntil: 0,
    time: 0,                  // ambient animation clock (seconds)
    shot: null,
  };
}

export const rodOf = (s) => RODS[s.rod];
export const baitOf = (s) => BAITS[s.bait];

// Which species takes the bait: spot table × time affinity × weather ×
// gear rarity bonus. Off-time fish still bite, just seldom.
export function pickSpecies(state, castQuality) {
  const tod = timeOfDay(state.minutes);
  const bait = baitOf(state);
  const items = [];
  for (const sp of SPECIES) {
    if (!sp.spots.includes(state.spot)) continue;
    let w = RARITY_WEIGHT[sp.rarity];
    if (sp.spots[0] === state.spot) w *= 1.5;               // home water
    w *= sp.times.includes(tod) ? 2.6 : 0.22;               // feeding time
    if (sp.rain && state.weather.id === 'rain') w *= 3.2;   // rain feeders
    if (sp.rarity !== 'common') w *= bait.rare;             // better bait
    if (bait.night && tod === 'night' && sp.rarity !== 'common') w *= bait.night;
    if (castQuality > 0.85 && sp.rarity !== 'common') w *= 1.6; // sweet-spot cast
    items.push({ w, sp });
  }
  return state.rng.weighted(items).sp;
}

export function rollWeight(state, sp) {
  const [lo, hi] = sp.kg;
  const t = Math.pow(state.rng.next(), 1.6); // big ones are rare
  return Math.round((lo + (hi - lo) * t) * 100) / 100;
}

export function coinValue(sp, kg) {
  const frac = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  return Math.max(1, Math.round(sp.coins * (0.55 + frac * 1.1)));
}

export function goalMet(state) {
  return state.earned >= GOAL_COINS || state.legendaryLanded;
}
