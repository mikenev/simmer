// Turns keyboard, Fire TV remote and gamepad input into a queue of actions:
// 'up' 'down' 'left' 'right' 'act' 'back' 'mute'. Mouse and touch go through Phaser hotspots instead.
const CODES = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'act', NumpadEnter: 'act', Space: 'act',
  Escape: 'back', Backspace: 'back', KeyM: 'mute',
};
// Fire TV / Android keyCodes: 4 Back, 23 D-pad center (Select), 82 Menu, 179 Play/Pause.
const KEYCODES = { 4: 'back', 23: 'act', 82: 'back', 179: 'back', 13: 'act', 27: 'back', 8: 'back',
  37: 'left', 38: 'up', 39: 'right', 40: 'down' };

export function mapKey(e) {
  const a = CODES[e.code] || KEYCODES[e.keyCode] || null;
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
    scene.events.once('shutdown', () => window.removeEventListener('keydown', this.onKey));
  }

  pollPad(time) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) return;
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
