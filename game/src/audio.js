// Tiny synthesized sound: every noise is a WebAudio oscillator or filtered
// noise burst made here — no audio files, nothing fetched.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function setMuted(m) { muted = m; }
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.1, freq = 900, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  castWhoosh() { noise(0.35, { gain: 0.06, freq: 1400 }); },
  splash(big = false) { noise(big ? 0.5 : 0.28, { gain: big ? 0.16 : 0.09, freq: 700 }); },
  nibble() { tone(660, 0.07, { type: 'triangle', gain: 0.05 }); },
  bite() { tone(1180, 0.12, { type: 'square', gain: 0.07 }); tone(1560, 0.16, { type: 'square', gain: 0.07, delay: 0.09 }); },
  hook() { tone(320, 0.14, { slideTo: 720, gain: 0.12, type: 'triangle' }); },
  reelClick() { noise(0.03, { gain: 0.035, freq: 2600 }); },
  surge() { tone(180, 0.3, { slideTo: 90, gain: 0.1, type: 'sawtooth' }); },
  creak() { tone(120, 0.18, { slideTo: 200, gain: 0.05, type: 'sawtooth' }); },
  snap() { noise(0.12, { gain: 0.2, freq: 3200 }); tone(900, 0.25, { slideTo: 200, gain: 0.08 }); },
  escape() { tone(520, 0.35, { slideTo: 240, gain: 0.09, type: 'triangle' }); },
  catchJingle(rare = false) {
    const notes = rare ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
    notes.forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.11, delay: i * 0.09 }));
  },
  coin() { tone(1568, 0.09, { type: 'square', gain: 0.05 }); tone(2093, 0.16, { type: 'square', gain: 0.05, delay: 0.07 }); },
  buy() { sfx.coin(); tone(784, 0.18, { type: 'triangle', gain: 0.09, delay: 0.14 }); },
  quest() { [659, 880, 1108].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.1, delay: i * 0.08 })); },
  ui() { tone(840, 0.05, { type: 'triangle', gain: 0.04 }); },
};
