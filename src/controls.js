import { unlockAudio } from './sfx.js';

// Turns keyboard, Fire TV remote and gamepad input into a queue of actions:
// 'up' 'down' 'left' 'right' 'act' 'back' 'mute'. Mouse and touch go through Phaser hotspots instead.
const CODES = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'act', NumpadEnter: 'act', Space: 'act',
  Escape: 'back', Backspace: 'back', KeyM: 'mute',
};
// Fire TV / Android remotes. Some report a DOM code, some only a keyCode or a key name.
// keyCodes are only trusted when the browser gives no usable code, so a plain R (keyCode 82) is not "Menu".
const KEYNAMES = { GoBack: 'back', BrowserBack: 'back', Select: 'act', MediaPlayPause: 'back', ContextMenu: 'back' };
const KEYCODES = { 4: 'back', 23: 'act', 82: 'back', 179: 'back', 13: 'act', 27: 'back', 8: 'back',
  37: 'left', 38: 'up', 39: 'right', 40: 'down', 19: 'up', 20: 'down', 21: 'left', 22: 'right' };

export function mapKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null; // leave browser shortcuts alone
  const noCode = !e.code || e.code === 'Unidentified';
  let a = CODES[e.code] || KEYNAMES[e.key] || null;
  if (!a && (noCode || e.keyCode === 4 || e.keyCode === 179)) a = KEYCODES[e.keyCode] || null;
  if (a && e.repeat && (a === 'act' || a === 'back' || a === 'mute')) return { action: a, swallow: true };
  return a ? { action: a } : null;
}

export class Controls {
  constructor(scene) {
    this.queue = [];
    this.pad = { held: {}, dir: null, next: 0 };
    this.onKey = (e) => {
      const m = mapKey(e);
      if (!m) return;
      e.preventDefault();
      if (!m.swallow) this.queue.push(m.action);
    };
    window.addEventListener('keydown', this.onKey);
    const off = () => window.removeEventListener('keydown', this.onKey);
    scene.events.once('shutdown', off);
    scene.events.once('destroy', off);
  }

  pollPad(time) {
    let pads = [];
    try { pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch (e) { pads = []; }
    const live = pads.filter((p) => p && p.connected);
    // Prefer a pad that is actually being used, so an idle device in slot 0 doesn't hide the real one.
    const busy = (p) => p.buttons.some((b) => b && b.pressed) || p.axes.some((v) => Math.abs(v) > 0.6);
    const gp = live.find(busy) || live[0] || null;
    if (!gp) { this.pad.held = {}; this.pad.dir = null; return; }
    if (busy(gp)) unlockAudio();
    const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    // Edge-triggered buttons: A acts, B or Start goes back.
    for (const [i, a] of [[0, 'act'], [1, 'back'], [9, 'back']]) {
      const down = btn(i);
      if (down && !this.pad.held[i]) this.queue.push(a);
      this.pad.held[i] = down;
    }
    // D-pad or left stick steps the focus ring, with a slow auto-repeat.
    const ax = gp.axes[0] || 0;
    const ay = gp.axes[1] || 0;
    let dir = null;
    if (btn(12) || ay < -0.6) dir = 'up';
    else if (btn(13) || ay > 0.6) dir = 'down';
    else if (btn(14) || ax < -0.6) dir = 'left';
    else if (btn(15) || ax > 0.6) dir = 'right';
    if (dir !== this.pad.dir) {
      this.pad.dir = dir;
      if (dir) { this.queue.push(dir); this.pad.next = time + 380; }
    } else if (dir && time >= this.pad.next) {
      this.queue.push(dir);
      this.pad.next = time + 160;
    }
  }

  poll(time) {
    this.pollPad(time);
    const out = this.queue;
    this.queue = [];
    return out;
  }
}
