// Tiny WebAudio synth for placeholder sounds. Audio Dev's real cues replace these later.
import { settings, saveSettings } from './settings.js';

const VOL = 0.5;
let ctx = null;
let master = null;
let buzz = null;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = settings.muted ? 0 : VOL;
    master.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

export function toggleMute() {
  settings.muted = !settings.muted;
  saveSettings();
  if (master) master.gain.value = settings.muted ? 0 : VOL;
  return settings.muted;
}

function tone(freq, dur, { type = 'sine', vol = 0.2, to = null, delay = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  nav: () => tone(660, 0.04, { vol: 0.05 }),
  drip: () => tone(1500, 0.1, { to: 700, vol: 0.12 }),
  fix: () => { tone(520, 0.07, { type: 'square', vol: 0.06 }); tone(780, 0.12, { delay: 0.07, vol: 0.12 }); },
  right: () => [523, 659, 784].forEach((f, i) => tone(f, 0.25, { delay: i * 0.09, vol: 0.14 })),
  wrong: () => tone(230, 0.3, { type: 'sawtooth', to: 150, vol: 0.08 }),
  irritant: () => tone(340, 0.18, { type: 'triangle', to: 300, vol: 0.08 }),
  blowup: () => { tone(90, 0.9, { type: 'sawtooth', to: 40, vol: 0.22 }); tone(300, 0.6, { type: 'square', to: 80, vol: 0.06 }); },
  snore: () => tone(110, 1.1, { type: 'triangle', to: 80, vol: 0.12 }),
  breathIn: () => tone(262, 1.6, { to: 330, vol: 0.05 }),
  breathOut: () => tone(330, 1.6, { to: 247, vol: 0.05 }),
  breathGood: () => [392, 494].forEach((f, i) => tone(f, 0.3, { delay: i * 0.12, vol: 0.1 })),
  away: () => tone(294, 0.5, { type: 'triangle', to: 247, vol: 0.07 }),
  // Humming Simon notes (a soft pentatonic set) and a gentle off-note that isn't a buzzer.
  note: (n) => tone([784, 659, 523, 587][n] || 523, 0.42, { type: 'triangle', vol: 0.12 }),
  offNote: () => tone(330, 0.35, { type: 'triangle', to: 294, vol: 0.06 }),
  tick: () => tone(880, 0.06, { vol: 0.05 }),
  dodge: () => tone(500, 0.12, { type: 'square', to: 900, vol: 0.04 }),
  morning: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, { delay: i * 0.12, vol: 0.1 })),
};

// The buzzing lamp hums continuously while it is broken.
export function setBuzz(on) {
  if (!ctx) return;
  if (on && !buzz) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 118;
    g.gain.value = 0.02;
    o.connect(g);
    g.connect(master);
    o.start();
    buzz = { o, g };
  } else if (!on && buzz) {
    buzz.o.stop();
    buzz.o.disconnect();
    buzz.g.disconnect();
    buzz = null;
  }
}

export function audioState() {
  return { ctx: ctx ? ctx.state : 'none', muted: settings.muted, buzz: !!buzz };
}

// Don't leave the lamp hum running in a hidden tab (the game loop stops updating there).
document.addEventListener('visibilitychange', () => { if (document.hidden) setBuzz(false); });
