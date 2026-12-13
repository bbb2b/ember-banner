// Synthesized sound: every effect is a tiny WebAudio envelope, no audio files.
// The context wakes on the first click or keypress, as browsers require.
let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) ctx = new AudioCtor();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  if (muted || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(t0);
}

export const sfx = {
  unlock() { ensureContext(); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
  select() { tone(660, 0.07, 'triangle', 0.06); },
  step() { noise(0.05, 0.025); },
  swing() { noise(0.14, 0.09); tone(320, 0.12, 'sawtooth', 0.03, 140); },
  bow() { tone(900, 0.16, 'triangle', 0.07, 380); },
  hit() { noise(0.16, 0.16); tone(150, 0.18, 'square', 0.08, 70); },
  crit() { noise(0.22, 0.2); tone(1180, 0.24, 'triangle', 0.12, 2400); tone(180, 0.25, 'square', 0.1, 60); },
  miss() { noise(0.12, 0.05); tone(520, 0.14, 'sine', 0.05, 300); },
  fireball() { noise(0.5, 0.2); tone(110, 0.5, 'sawtooth', 0.09, 45); },
  heal() { tone(523, 0.22, 'sine', 0.09); tone(659, 0.24, 'sine', 0.09, null, 0.1); tone(784, 0.34, 'sine', 0.1, null, 0.2); },
  shield() { tone(240, 0.2, 'triangle', 0.11, 360); },
  death() { tone(300, 0.45, 'sawtooth', 0.08, 55); noise(0.3, 0.08); },
  turn() { tone(440, 0.1, 'triangle', 0.06); tone(587, 0.14, 'triangle', 0.06, null, 0.09); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.1, null, i * 0.17)); },
};
