// Sound: Audio Dev's music and SFX files (listed in assets/audio/audio.json) with the tiny WebAudio synth
// as a fallback for anything that has no file. Nothing plays before the first tap, click or key (browsers
// block audio until then), and the mute choice is saved in settings.
import { settings, saveSettings } from './settings.js';

const VOL = 0.5;
let ctx = null;
let master = null;
const loops = {};     // name -> { o, g, file } for beds that run while an irritant is on
let list = { music: {}, sfx: {} };
const buffers = {};   // 'music:room' / 'sfx:drip' -> AudioBuffer; null while loading, false if it failed
let asked = null;     // the music the game wants now
let current = null;   // { name, src, gain } playing now
let rate = 1;
let upset = 0;        // 0..1, how much of the room's upset layer is mixed in

// The list is tiny, so it is read at boot; the sound files themselves load after the first input.
export async function loadAudioList(url = 'assets/audio/audio.json') {
  try {
    const r = await fetch(url);
    if (r.ok) { const j = await r.json(); list = { music: j.music || {}, sfx: j.sfx || {} }; }
  } catch (e) { /* no list: synth only */ }
  if (ctx) fetchAll();
  startMusic();
}

const entry = (v) => (typeof v === 'string' ? { file: v } : v || {});
const ext = () => {
  const a = document.createElement('audio');
  return a.canPlayType && a.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
};

function fetchAll() {
  const e = ext();
  for (const kind of ['music', 'sfx']) {
    for (const [name, v] of Object.entries(list[kind])) {
      const id = `${kind}:${name}`;
      const f = entry(v).file;
      if (!f || buffers[id] !== undefined) continue;
      buffers[id] = null;
      const file = /\.(ogg|mp3|wav)$/.test(f) ? f : `${f}.${e}`;
      fetch(`assets/audio/${file}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
        .then((buf) => { buffers[id] = buf; if (kind === 'music') startMusic(); if (kind === 'sfx' && loops[name]) { setLoop(name, false); setLoop(name, true); } })
        .catch(() => { buffers[id] = false; if (kind === 'music') startMusic(); });
    }
  }
}

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = settings.muted ? 0 : VOL;
    master.connect(ctx.destination);
    fetchAll();
  }
  if (ctx.state !== 'running') ctx.resume().then(startMusic).catch(() => {});
  else startMusic();
}

export function toggleMute() {
  settings.muted = !settings.muted;
  saveSettings();
  if (master) master.gain.value = settings.muted ? 0 : VOL;
  return settings.muted;
}

// Ask for a music loop by name ('title', 'room', 'night'), or null for quiet.
export function music(name) { asked = name; startMusic(); }

// The room bed speeds up a little as the meter rises (1 = normal).
export function musicRate(r) {
  if (Math.abs(r - rate) < 1e-4) return; // called every frame; only schedule real changes
  rate = r;
  if (!current || !ctx || !entry(list.music[current.name]).rate) return;
  for (const v of [current, current.layer]) if (v) v.src.playbackRate.setTargetAtTime(r, ctx.currentTime, 0.5);
}

// The upset layer fades in (and the room loop ducks a little) as the room gets upset, 0..1.
export function musicUpset(k) {
  const u = Math.max(0, Math.min(1, k));
  if (Math.abs(u - upset) < 0.005) return; // called every frame; don't stomp the start fade with no-op ramps
  upset = u;
  if (current && ctx) setLevels(current, 1);
}

function setLevels(c, tc) {
  const e = entry(list.music[c.name]);
  const base = e.vol ?? 0.5;
  c.gain.gain.setTargetAtTime(c.layer ? Math.max(0, base - 0.1 * upset) : base, ctx.currentTime, tc);
  if (c.layer) c.layer.gain.gain.setTargetAtTime((entry(list.music[e.layer]).vol ?? 0.5) * upset, ctx.currentTime, tc);
}

function voice(buf, loop, t, r) {
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  src.loop = loop;
  src.playbackRate.value = r;
  gain.gain.setValueAtTime(0, t);
  src.connect(gain);
  gain.connect(master);
  return { src, gain };
}

function startMusic() {
  if (!ctx || ctx.state !== 'running') return;
  const wanted = asked && list.music[asked] ? asked : null;
  if (current && current.name === wanted) return;
  const buf = wanted && buffers[`music:${wanted}`];
  if (wanted && buf == null) return; // still loading
  const e = entry(list.music[wanted]);
  const layerBuf = e.layer && buffers[`music:${e.layer}`];
  if (e.layer && layerBuf == null && buffers[`music:${e.layer}`] !== false) return; // wait so both start on one tick
  const t = ctx.currentTime;
  if (current) {
    for (const v of [current, current.layer]) if (v) { v.gain.gain.setTargetAtTime(0, t, 0.3); try { v.src.stop(t + 1.5); } catch (er) { /* done */ } }
    current = null;
  }
  if (!buf) return;
  const loop = e.loop !== false;
  const r = e.rate ? rate : 1;
  current = { name: wanted, ...voice(buf, loop, t, r) };
  if (layerBuf) current.layer = voice(layerBuf, true, t, r);
  current.src.start(t);
  if (current.layer) current.layer.src.start(t); // same tick, so they stay in step
  setLevels(current, 0.4);
}

// Plays the named file if Audio Dev made one; returns false so the caller can use its synth stand-in.
function file(name, opts = {}) {
  if (!ctx || ctx.state !== 'running') return true; // nothing can play yet either way
  const buf = buffers[`sfx:${name}`];
  if (!buf) return false;
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = buf;
  if (opts.rate) src.playbackRate.value = opts.rate;
  g.gain.value = (entry(list.sfx[name]).vol ?? 1) * (opts.trim ?? 1);
  src.connect(g);
  g.connect(master);
  src.start();
  return true;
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

// Each cue tries Audio Dev's file first, then the synth stand-in.
const SYNTH = {
  nav: () => tone(660, 0.04, { vol: 0.05 }),
  drip: () => tone(1500, 0.1, { to: 700, vol: 0.12 }),
  fix: () => { tone(520, 0.07, { type: 'square', vol: 0.06 }); tone(780, 0.12, { delay: 0.07, vol: 0.12 }); },
  curtain: () => tone(900, 0.25, { type: 'triangle', to: 500, vol: 0.05 }),
  right: () => [523, 659, 784].forEach((f, i) => tone(f, 0.25, { delay: i * 0.09, vol: 0.14 })),
  wrong: () => tone(230, 0.3, { type: 'sawtooth', to: 150, vol: 0.08 }),
  irritant: () => tone(340, 0.18, { type: 'triangle', to: 300, vol: 0.08 }),
  blowup: () => { tone(90, 0.9, { type: 'sawtooth', to: 40, vol: 0.22 }); tone(300, 0.6, { type: 'square', to: 80, vol: 0.06 }); },
  snore: () => tone(110, 1.1, { type: 'triangle', to: 80, vol: 0.12 }),
  breathIn: () => tone(262, 1.6, { to: 330, vol: 0.05 }),
  breathOut: () => tone(330, 1.6, { to: 247, vol: 0.05 }),
  breathGood: () => [392, 494].forEach((f, i) => tone(f, 0.3, { delay: i * 0.12, vol: 0.1 })),
  away: () => tone(294, 0.5, { type: 'triangle', to: 247, vol: 0.07 }),
  offNote: () => tone(330, 0.35, { type: 'triangle', to: 294, vol: 0.06 }),
  tick: () => tone(880, 0.06, { vol: 0.05 }),
  dodge: () => tone(500, 0.12, { type: 'square', to: 900, vol: 0.04 }),
  mutter: () => tone(196, 0.25, { type: 'triangle', to: 175, vol: 0.05 }),
  select: () => tone(660, 0.06, { vol: 0.07 }),
  pick: () => tone(700, 0.05, { to: 900, vol: 0.05 }),
  echoOk: () => [784, 1047].forEach((f, i) => tone(f, 0.25, { delay: i * 0.1, vol: 0.1 })),
  dayEnd: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { delay: i * 0.15, vol: 0.08 })),
  flyStart: () => tone(240, 0.6, { type: 'sawtooth', to: 200, vol: 0.03 }),
  morning: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, { delay: i * 0.12, vol: 0.1 })),
};
const NOTE_HZ = [784, 659, 523, 587];

export const sfx = {};
for (const [name, fn] of Object.entries(SYNTH)) sfx[name] = () => { if (!file(name)) fn(); };
// Humming Simon notes: note0..note3 files if present, else a soft pentatonic synth set.
// M5: QA measured the hum notes 8-11 dB over the room music, so they play about 8 dB quieter (x0.4).
export const HUM_TRIM = Math.pow(10, -8 / 20);
sfx.note = (n) => { if (!file(`note${n}`, { trim: HUM_TRIM })) tone(NOTE_HZ[n] || 523, 0.42, { type: 'triangle', vol: 0.12 * HUM_TRIM }); };

// Irritant beds loop while the irritant runs: a looping file if Audio Dev made one, else (lamp only) a low
// saw wave. hasLoop says whether a file exists, so the faucet can fall back to its synth drips.
const LOOP_SYNTH = { buzz: 118 };
export function hasLoop(name) { return !!buffers[`sfx:${name}`]; }
export function setLoop(name, on) {
  if (!ctx) return;
  const cur = loops[name];
  if (on && !cur) {
    const buf = ctx.state === 'running' && buffers[`sfx:${name}`];
    if (!buf && !LOOP_SYNTH[name]) return;
    const g = ctx.createGain();
    let o;
    if (buf) {
      o = ctx.createBufferSource();
      o.buffer = buf;
      o.loop = true;
      g.gain.value = entry(list.sfx[name]).vol ?? 0.4;
    } else {
      o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = LOOP_SYNTH[name];
      g.gain.value = 0.02;
    }
    o.connect(g);
    g.connect(master);
    o.start();
    loops[name] = { o, g, file: !!buf };
  } else if (!on && cur) {
    try { cur.o.stop(); } catch (e) { /* already stopped */ }
    cur.o.disconnect();
    cur.g.disconnect();
    delete loops[name];
  }
}
export const setBuzz = (on) => setLoop('buzz', on);
export const allLoopsOff = () => Object.keys(loops).forEach((n) => setLoop(n, false));

export function audioState() {
  return {
    ctx: ctx ? ctx.state : 'none', muted: settings.muted, buzz: !!loops.buzz, buzzFile: !!(loops.buzz && loops.buzz.file),
    loops: Object.keys(loops), asked, playing: current ? current.name : null, layer: !!(current && current.layer), upset, rate,
    listed: { music: Object.keys(list.music), sfx: Object.keys(list.sfx) },
    loaded: Object.entries(buffers).filter(([, b]) => b).map(([k]) => k),
  };
}

// Don't leave the lamp hum running in a hidden tab (the game loop stops updating there).
document.addEventListener('visibilitychange', () => { if (document.hidden) allLoopsOff(); });
