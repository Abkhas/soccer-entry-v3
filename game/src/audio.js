// audio.js — original synthesised sounds only (WebAudio): a whistle, a kick
// thump and a crowd swell. No samples, no commercial music, no copied chants.
// Audio never blocks loading: everything is created lazily on first user input.

let ctx = null;

function ac() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  return ctx;
}

function tone(freq, dur, type, gain, when = 0) {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain, a.currentTime + when);
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + when + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start(a.currentTime + when);
  o.stop(a.currentTime + when + dur);
}

export function playWhistle(long = false) {
  tone(2200, long ? 0.9 : 0.25, 'square', 0.08);
  if (long) {
    tone(2200, 0.5, 'square', 0.08, 1.0);
    tone(2200, 0.9, 'square', 0.08, 1.6);
  }
}

export function playKick() {
  tone(120, 0.12, 'sine', 0.25);
  tone(70, 0.15, 'triangle', 0.2, 0.02);
}

export function playCrowdSwell() {
  const a = ac();
  if (!a) return;
  const len = a.sampleRate * 1.2;
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.25;
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 900;
  src.connect(f);
  f.connect(a.destination);
  src.start();
}
