// Ember Rush — sound.
// One clear job: every sound is synthesised live with WebAudio. No audio
// files, no network: an engine hum that follows speed, countdown beeps, a
// lap fanfare, a crash thud and a scrape hiss.
import { CONFIG } from './config.js';

let ctx = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;
let muted = false;
let started = false;

export function ensureAudio() {
  if (!CONFIG.audio || started) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Engine: two detuned saws through a low-pass filter.
    engineOsc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    osc2.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    osc2.frequency.value = 90;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 500;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    osc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    osc2.start();
    engineOsc._mate = osc2;
    started = true;
  } catch {
    ctx = null;
  }
}

export function resumeAudio() {
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

// Engine pitch + volume follow speed; call every frame while racing.
export function engineSound(speed, racing) {
  if (!ctx || !engineOsc || muted) return;
  const f = 55 + Math.abs(speed) * 0.32;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(f, t, 0.05);
  engineOsc._mate.frequency.setTargetAtTime(f * 1.5 + 3, t, 0.05);
  engineFilter.frequency.setTargetAtTime(320 + Math.abs(speed) * 1.1, t, 0.08);
  engineGain.gain.setTargetAtTime(racing ? 0.05 + Math.abs(speed) / 560 * 0.05 : 0, t, 0.1);
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function beep(final = false) {
  tone(final ? 880 : 440, final ? 0.5 : 0.16, 'square', 0.12);
}

export function lapFanfare() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.09));
}

export function overtakeChime() {
  tone(988, 0.12, 'sine', 0.1);
  tone(1319, 0.16, 'sine', 0.1, 0.07);
}

export function crashThud(hard) {
  tone(hard ? 70 : 110, 0.25, 'sawtooth', hard ? 0.3 : 0.16, 0, 45);
  // Noise burst for the scrape.
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * 0.18);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = hard ? 0.25 : 0.1;
  const filt = ctx.createBiquadFilter();
  filt.type = 'highpass';
  filt.frequency.value = 1200;
  src.connect(filt);
  filt.connect(g);
  g.connect(ctx.destination);
  src.start();
}

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = 0;
  return muted;
}

export function isMuted() {
  return muted;
}
