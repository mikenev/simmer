import { unlockAudio } from './sfx.js';

// Turns keyboard, Fire TV remote and gamepad input into a queue of actions:
// 'up' 'down' 'left' 'right' 'act' 'back' 'mute' 'breathe' 'hum' and hum notes 'n0'..'n3'. Mouse and touch go through Phaser hotspots instead.
// It also tracks whether a "hold" input is down (Space, Enter, Z, Fire TV Select, gamepad A, or a held
// pointer) for the breathing mini-game.
const CODES = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'act', NumpadEnter: 'act', Space: 'space', // M5: Space breathes in play; it still acts on cards and menus
  Escape: 'back', Backspace: 'back', KeyM: 'mute', KeyZ: 'breathe', KeyH: 'hum',
  Digit1: 'n0', Digit2: 'n1', Digit3: 'n2', Digit4: 'n3', Numpad1: 'n0', Numpad2: 'n1', Numpad3: 'n2', Numpad4: 'n3',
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
  if (a && e.repeat && a !== 'up' && a !== 'down' && a !== 'left' && a !== 'right') return { action: a, swallow: true };
  return a ? { action: a } : null;
}

export class Controls {
  constructor(scene) {
    this.queue = [];
    this.pad = { held: {}, dir: null, next: 0 };
    this.holds = new Set();
    this.pointerHeld = false;
    const holdId = (e) => e.code && e.code !== 'Unidentified' ? e.code : `k${e.keyCode}`;
    this.onKey = (e) => {
      const m = mapKey(e);
      if (!m) return;
      e.preventDefault();
      if (m.action === 'act' || m.action === 'breathe' || m.action === 'space') this.holds.add(holdId(e));
      if (!m.swallow) this.queue.push(m.action);
    };
    this.onKeyUp = (e) => { this.holds.delete(holdId(e)); };
    this.onBlur = () => { this.holds.clear(); this.pointerHeld = false; };
    this.onPointerUp = () => { this.pointerHeld = false; };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    // A real context menu can swallow pointerup; the game's own (suppressed) one must not drop a hold.
    this.onMenu = (e) => { if (!e.defaultPrevented) this.pointerHeld = false; };
    window.addEventListener('contextmenu', this.onMenu);
    const off = () => {
      window.removeEventListener('keydown', this.onKey);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
      window.removeEventListener('pointerup', this.onPointerUp);
      window.removeEventListener('pointercancel', this.onPointerUp);
      window.removeEventListener('contextmenu', this.onMenu);
    };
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

  // True while any hold input is down.
  held() { return this.holds.size > 0 || this.pointerHeld || !!this.pad.held[0]; }

  poll(time) {
    this.pollPad(time);
    const out = this.queue;
    this.queue = [];
    return out;
  }
}
