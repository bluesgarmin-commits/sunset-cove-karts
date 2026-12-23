// Synthesized sound: engine hum that follows speed, countdown beeps,
// pickup chime, boost whoosh, banana spin and a little finish fanfare.
// Everything is WebAudio oscillators and noise; no audio files.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 55;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 620;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(master);
  engineOsc.start();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

// speed01: 0 at rest, 1 at top speed. Called every frame while racing.
export function engineSound(speed01, racing) {
  if (!ctx || !engineOsc) return;
  const target = racing ? 0.045 + speed01 * 0.05 : 0;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(52 + speed01 * 165, ctx.currentTime, 0.06);
}

function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  countBeep() { tone(440, 0.16, 'square', 0.16); },
  goBeep() { tone(880, 0.42, 'square', 0.2); tone(1320, 0.42, 'sine', 0.12); },
  pickup() { tone(784, 0.1, 'sine', 0.2); tone(1175, 0.16, 'sine', 0.2, null, 0.07); },
  itemReady() { tone(1047, 0.12, 'triangle', 0.22); tone(1568, 0.2, 'triangle', 0.18, null, 0.08); },
  boost() { noiseBurst(0.55, 0.3, 900); tone(220, 0.5, 'sawtooth', 0.1, 660); },
  driftBoost() { noiseBurst(0.35, 0.22, 1400); tone(330, 0.32, 'sawtooth', 0.08, 880); },
  shield() { tone(523, 0.3, 'sine', 0.16, 784); },
  bananaDrop() { tone(392, 0.14, 'triangle', 0.16, 262); },
  spin() { tone(700, 0.7, 'square', 0.13, 140); noiseBurst(0.4, 0.14, 500); },
  bump() { noiseBurst(0.12, 0.22, 300); tone(120, 0.12, 'sine', 0.2, 70); },
  lap() { tone(659, 0.12, 'triangle', 0.2); tone(988, 0.22, 'triangle', 0.2, null, 0.09); },
  finalLap() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.2, null, i * 0.1)); },
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      tone(f, i === 5 ? 0.7 : 0.2, 'triangle', 0.24, null, i * 0.16));
  },
};
