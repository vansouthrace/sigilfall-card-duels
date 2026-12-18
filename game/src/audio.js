// audio.js — every sound in Sigilfall is synthesized with WebAudio: soft
// card snaps, a low clash thud, and little major/minor flourishes for the
// win and loss screens. No audio files, nothing loaded.

let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

// One shaped oscillator note: frequency, start offset, length, waveform.
function tone(freq, delay, length, type = 'sine', volume = 0.16) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

// A short filtered noise burst, for card snaps and clash impacts.
function noise(delay, length, cutoff, volume = 0.12) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(ctx.currentTime + delay);
}

export const sounds = {
  select() { tone(660, 0, 0.08, 'triangle', 0.08); },
  deal() { noise(0, 0.09, 2400, 0.10); tone(440, 0.02, 0.07, 'triangle', 0.05); },
  play() { noise(0, 0.12, 1600, 0.16); tone(196, 0, 0.16, 'triangle', 0.14); tone(392, 0.05, 0.12, 'sine', 0.10); },
  rivalPlay() { noise(0, 0.12, 1100, 0.14); tone(147, 0, 0.18, 'triangle', 0.13); },
  clash() { noise(0, 0.28, 700, 0.22); tone(82, 0, 0.32, 'sine', 0.22); tone(123, 0.03, 0.24, 'triangle', 0.12); },
  heal() { tone(523, 0, 0.14, 'sine', 0.10); tone(784, 0.09, 0.18, 'sine', 0.10); },
  kindle() { noise(0, 0.16, 900, 0.10); tone(330, 0, 0.12, 'sawtooth', 0.05); tone(660, 0.07, 0.16, 'triangle', 0.10); },
  synergy() { tone(740, 0, 0.10, 'triangle', 0.09); tone(1108, 0.07, 0.14, 'triangle', 0.09); },
  draw() { noise(0, 0.07, 3200, 0.08); tone(880, 0.03, 0.08, 'triangle', 0.06); },
  error() { tone(160, 0, 0.14, 'square', 0.06); },
  turn() { tone(392, 0, 0.10, 'triangle', 0.09); tone(587, 0.08, 0.12, 'triangle', 0.09); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.15)); noise(0.1, 0.5, 5000, 0.05); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.36, 'sine', 0.14)); },
};
