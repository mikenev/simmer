// The one room: Thistle, the anger meter, room mood, irritants, items, cards and the pause/settings menu.
import { settings, progress, saveSettings, saveProgress } from '../settings.js';
import { sfx, setBuzz, toggleMute, audioState } from '../sfx.js';
import { Controls } from '../controls.js';
import { loadArt, buildArt, drawRoomArt, drawThistleArt, drawMeterArt, drawRingArt, ART_SPOTS, ART_THISTLE } from '../artmode.js';

const W = 960;
const H = 540;
const FONT = '"Trebuchet MS", Verdana, sans-serif';

// Balance knobs, per second unless noted. Exposed on window.__simmer for QA.
export const TUNE = {
  startBase: 55, startPerDay: 3, startMax: 70,
  irritantRate: 1.5,   // each running irritant
  wishRate: 0.6,       // while Thistle wants something
  calmRate: 0.8,       // drop when nothing is bothering Thistle
  rightItem: -18, wrongItem: 14, notNow: 8, fix: -3,
  sleepAt: 15, sleepHold: 3, drowsyAt: 25,
  spawnMin: 9, spawnMax: 15, spawnPerDay: 0.5, spawnFloor: 5,
  wishMin: 5, wishMax: 10,
  hintAfter: 6,        // seconds before the art's thought bubble spells out the want
};

const ITEMS = ['snack', 'blanket', 'toy'];
const IRRITANTS = ['faucet', 'lamp', 'window'];
const TELLS = {
  snack: "Thistle's tummy is rumbling.",
  blanket: 'Thistle is shivering.',
  toy: 'Thistle is bouncing and wants to play.',
};
const THANKS = {
  snack: 'Crunch. Thistle loved that snack.',
  blanket: 'Thistle snuggles into the blanket.',
  toy: 'Thistle bats the toy around happily.',
};
const FIXED = {
  faucet: 'Tap tightened. The drip is gone.',
  lamp: 'Click. The buzzing stops.',
  window: 'Curtain drawn. Much better.',
};
const STARTED = {
  faucet: 'Drip... drip... the faucet started again.',
  lamp: 'The lamp is buzzing.',
  window: 'The sun is glaring through the window.',
};

const rand = (a, b) => a + Math.random() * (b - a);
const C = Phaser.Display.Color;
function mix(a, b, t) {
  t = Math.max(0, Math.min(1, t));
  const c = C.Interpolate.ColorWithColor(C.ValueToColor(a), C.ValueToColor(b), 1000, Math.round(t * 1000));
  return C.GetColor(c.r, c.g, c.b);
}
export function moodName(m) {
  if (m >= 85) return 'Boiling';
  if (m >= 60) return 'Bristling';
  if (m >= 30) return 'Grumpy';
  return 'Calm';
}

export class Room extends Phaser.Scene {
  constructor() { super('room'); }

  preload() { this.art = loadArt(this); }

  reducedNow() { return settings.reduced; }

  create() {
    this.tune = TUNE;
    this.wishAge = 0;
    this.ctl = new Controls(this);
    this.bg = this.add.graphics();
    this.furn = this.add.container(0, 0);
    this.furnG = this.add.graphics();
    this.fxG = this.add.graphics();
    this.furn.add([this.furnG, this.fxG]);
    if (this.art) buildArt(this);
    else this.drawFurniture();
    this.glareG = this.add.graphics().setDepth(5);
    this.thG = this.add.graphics().setDepth(6);
    this.zzz = this.add.text(540, 330, '', { fontFamily: FONT, fontSize: '28px', color: '#ffffff', fontStyle: 'bold' }).setDepth(7);
    this.hud = this.add.graphics().setDepth(20);
    this.meterText = this.add.text(48, 58, '', { fontFamily: FONT, fontSize: '18px', color: '#ffffff', fontStyle: 'bold' }).setDepth(21);
    this.caption = this.add.text(W / 2, 110, '', { fontFamily: FONT, fontSize: '20px', color: '#fff7e0', backgroundColor: '#00000066', padding: { x: 10, y: 4 } }).setOrigin(0.5).setDepth(21);
    this.toastText = this.add.text(W / 2, 150, '', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', stroke: '#2a1a22', strokeThickness: 5 }).setOrigin(0.5).setDepth(22).setAlpha(0);
    this.flash = this.add.rectangle(W / 2, H / 2, W, H, 0xff5544).setDepth(60).setAlpha(0);
    this.ring = this.add.graphics().setDepth(40);
    this.ringLabel = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', backgroundColor: '#1d1724dd', padding: { x: 6, y: 3 } }).setOrigin(0.5, 0).setDepth(41);
    if (this.art) {
      // Art layout: meter top-left, text under it, so nothing covers the window.
      this.meterText.setPosition(24, 64).setFontSize(16).setWordWrapWidth(400);
      this.caption.setOrigin(0, 0.5).setPosition(24, 108).setWordWrapWidth(400);
      this.toastText.setOrigin(0, 0.5).setPosition(24, 146).setWordWrapWidth(400);
      this.zzz.setVisible(false);
    }
    this.muteText = this.add.text(882, 62, '', { fontFamily: FONT, fontSize: '22px' }).setOrigin(0.5).setDepth(21);
    this.gearText = this.add.text(934, 62, '\u2699', { fontFamily: FONT, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5).setDepth(21);

    this.buildHotspots();
    this.buildPause();

    this.input.on('pointerdown', (pointer, over) => {
      if (this.paused || (over && over.some((o) => o === this.spotById('settings').zone))) return;
      if (this.card && this.cardReady()) this.closeCard();
    });
    this.events.once('shutdown', () => setBuzz(false));

    this.t = 0;
    this.dripAt = 0;
    this.toastUntil = 0;
    this.newDay(true);
    this.exposeHooks();
  }

  // ---------- hotspots and focus ring ----------
  buildHotspots() {
    const on = (id) => this.irritants && this.irritants[id];
    this.spots = [
      { id: 'window', x: 130, y: 190, w: 180, h: 170, label: () => on('window') ? 'Bright window: draw the curtain' : 'Window (curtain drawn)', act: () => this.fix('window') },
      { id: 'lamp', x: 300, y: 290, w: 100, h: 230, label: () => on('lamp') ? 'Buzzing lamp: fix it' : 'Lamp (quiet)', act: () => this.fix('lamp') },
      { id: 'faucet', x: 840, y: 300, w: 150, h: 120, label: () => on('faucet') ? 'Dripping faucet: tighten it' : 'Faucet (snug)', act: () => this.fix('faucet') },
      { id: 'snack', x: 625, y: 478, w: 80, h: 64, label: () => 'Offer the snack', act: () => this.offer('snack') },
      { id: 'blanket', x: 720, y: 478, w: 90, h: 64, label: () => 'Offer the blanket', act: () => this.offer('blanket') },
      { id: 'toy', x: 815, y: 478, w: 80, h: 64, label: () => 'Offer the toy', act: () => this.offer('toy') },
      { id: 'mute', x: 882, y: 62, w: 48, h: 48, label: () => settings.muted ? 'Sound is off (M)' : 'Sound is on (M)', act: () => this.toggleMute() },
      { id: 'settings', x: 934, y: 62, w: 48, h: 48, label: () => 'Settings (Esc)', act: () => this.openPause() },
    ];
    if (this.art) {
      for (const s of this.spots) if (ART_SPOTS[s.id]) [s.x, s.y, s.w, s.h] = ART_SPOTS[s.id];
    }
    this.focus = 3;
    this.spots.forEach((s, i) => {
      s.zone = this.add.zone(s.x, s.y, s.w, s.h).setInteractive({ useHandCursor: true }).setDepth(30);
      s.zone.on('pointerover', () => { if (!this.card && !this.paused) this.focus = i; });
      s.zone.on('pointerdown', () => {
        if (this.paused) return;
        if (this.card) { if (s.id === 'settings') this.openPause(); return; } // settings stay reachable from cards
        this.focus = i;
        s.act();
      });
    });
  }

  spotById(id) { return this.spots.find((s) => s.id === id); }

  cardReady() { return performance.now() > this.cardShownAt + 250; }

  moveFocus(dir) {
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    const cur = this.spots[this.focus];
    // Prefer hotspots inside a cone in the pressed direction; fall back to anything on that side.
    const pick = (cone) => {
      let best = -1;
      let bestScore = Infinity;
      this.spots.forEach((s, i) => {
        if (i === this.focus) return;
        const vx = s.x - cur.x;
        const vy = s.y - cur.y;
        const along = vx * dx + vy * dy;
        const perp = Math.abs(vx * dy - vy * dx);
        if (along <= 4 || (cone && perp > along * 1.7)) return;
        const score = along + perp * 2;
        if (score < bestScore) { bestScore = score; best = i; }
      });
      return best;
    };
    let best = pick(true);
    if (best < 0) best = pick(false);
    if (best >= 0) { this.focus = best; sfx.nav(); }
  }

  drawRing() {
    this.ring.clear();
    const hidden = this.card || this.paused;
    if (this.art) drawRingArt(this, this.spots[this.focus], !hidden);
    if (hidden) { this.ringLabel.setVisible(false); return; }
    const s = this.spots[this.focus];
    if (!this.art) {
    const pulse = settings.reduced ? 0 : Math.sin(this.t * 6) * 2;
    this.ring.lineStyle(4, 0xffe36e, 1);
    this.ring.strokeRoundedRect(s.x - s.w / 2 - 4 - pulse, s.y - s.h / 2 - 4 - pulse, s.w + 8 + pulse * 2, s.h + 8 + pulse * 2, 10);
    }
    let ly = s.y + s.h / 2 + 8;
    if (ly > H - 30) ly = s.y - s.h / 2 - 34;
    const lx = Math.max(110, Math.min(W - 110, s.x));
    this.ringLabel.setVisible(true).setText(s.label()).setPosition(lx, ly);
  }

  // ---------- day flow ----------
  newDay(first) {
    this.meter = Math.min(TUNE.startMax, TUNE.startBase + (progress.day - 1) * TUNE.startPerDay);
    this.irritants = { faucet: false, lamp: false, window: false };
    const startCount = progress.day === 1 ? 1 : 2;
    Phaser.Utils.Array.Shuffle(IRRITANTS.slice()).slice(0, startCount).forEach((k) => { this.irritants[k] = true; });
    this.wish = null;
    this.lastWish = null;
    this.wishTimer = rand(3, 6);
    this.spawnTimer = this.spawnGap();
    this.calmHold = 0;
    this.moodUntil = 0;
    this.mood = null;
    this.zzz.setText('');
    this.phase = 'card';
    if (first) {
      this.showCard('Simmer',
        `Thistle is having a grumpy morning. Fix what bugs it, offer what it wants, and help it drift off to sleep.\nDay ${progress.day}  \u00b7  Calm days: ${progress.calmDays}`,
        'Press Enter, Space, A, Select, or tap to begin\nEsc, Back, B, or the gear: settings', () => this.startPlay());
    } else {
      sfx.morning();
      this.showCard(`Day ${progress.day}`, 'A fresh morning. Thistle wakes up a little prickly.',
        'Press Enter, Space, A, Select, or tap to begin', () => this.startPlay());
    }
  }

  startPlay() { this.phase = 'play'; }

  spawnGap() {
    const shrink = (progress.day - 1) * TUNE.spawnPerDay;
    return Math.max(TUNE.spawnFloor, rand(TUNE.spawnMin, TUNE.spawnMax) - shrink);
  }

  fallAsleep() {
    this.phase = 'sleep';
    this.wish = null;
    progress.calmDays += 1;
    progress.day += 1;
    saveProgress();
    sfx.snore();
    this.time.delayedCall(1300, () => sfx.snore());
    this.time.delayedCall(2600, () => {
      this.showCard('Thistle is fast asleep', `Snore... The room settles down.\nCalm days so far: ${progress.calmDays}`,
        'Press Enter, Space, A, Select, or tap for the next morning', () => this.newDay(false));
    });
  }

  blowUp() {
    this.phase = 'blowup';
    this.meter = 100;
    this.wish = null;
    progress.day += 1;
    saveProgress();
    sfx.blowup();
    this.toast("Thistle lets it all out. That's okay.");
    if (!settings.reduced) {
      this.cameras.main.shake(900, 0.012);
      this.flash.setAlpha(0.45);
      this.tweens.add({ targets: this.flash, alpha: 0, duration: 700 });
    }
    this.time.delayedCall(2200, () => {
      this.phase = 'card'; // stop the blow-up shake behind the card
      this.showCard('That was a big one', 'Everyone needs to let off steam sometimes. Tomorrow is a fresh start.',
        'Press Enter, Space, A, Select, or tap for a new morning', () => this.newDay(false));
    });
  }

  // ---------- actions ----------
  fix(id) {
    if (this.phase !== 'play') return;
    if (!this.irritants[id]) { this.toast("That's fine now."); return; }
    this.irritants[id] = false;
    this.bump(TUNE.fix);
    sfx.fix();
    this.toast(FIXED[id]);
  }

  offer(item) {
    if (this.phase !== 'play') return;
    if (this.wish === item) {
      this.bump(TUNE.rightItem);
      sfx.right();
      this.toast(THANKS[item]);
      this.setMood('happy');
      this.lastWish = item;
      this.wish = null;
      this.wishTimer = rand(TUNE.wishMin, TUNE.wishMax);
    } else if (this.wish) {
      this.bump(TUNE.wrongItem);
      sfx.wrong();
      this.toast("Not that one. It's all right.");
      this.setMood('frown');
    } else {
      this.bump(TUNE.notNow);
      sfx.wrong();
      this.toast("Thistle doesn't want that right now.");
      this.setMood('frown');
    }
  }

  toggleMute() {
    toggleMute();
    this.toast(settings.muted ? 'Sound off' : 'Sound on');
  }

  bump(d) { this.meter = Math.max(0, Math.min(100, this.meter + d)); }
  setMood(m) { this.mood = m; this.moodUntil = this.t + 1.4; }

  toast(msg) {
    this.toastText.setText(msg).setAlpha(1);
    this.toastUntil = this.t + 2.2;
  }

  // ---------- cards ----------
  showCard(title, body, prompt, onDone) {
    this.hideCard();
    const c = this.add.container(0, 0).setDepth(100);
    c.add(this.add.rectangle(W / 2, H / 2, W, H, 0x120c18, 0.72));
    c.add(this.add.rectangle(W / 2, H / 2, 640, 280, 0x2e2238, 0.96).setStrokeStyle(4, 0xffe36e));
    c.add(this.add.text(W / 2, H / 2 - 90, title, { fontFamily: FONT, fontSize: '40px', color: '#ffe36e', fontStyle: 'bold' }).setOrigin(0.5));
    c.add(this.add.text(W / 2, H / 2 - 10, body, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', align: 'center', wordWrap: { width: 580 }, lineSpacing: 6 }).setOrigin(0.5));
    c.add(this.add.text(W / 2, H / 2 + 100, prompt, { fontFamily: FONT, fontSize: '17px', color: '#c9b8d8', align: 'center', lineSpacing: 4 }).setOrigin(0.5));
    this.card = { c, onDone, title };
    this.cardShownAt = performance.now();
  }

  hideCard() { if (this.card) { this.card.c.destroy(); this.card = null; } }

  closeCard() {
    if (!this.card) return;
    const done = this.card.onDone;
    this.hideCard();
    if (done) done();
  }

  // ---------- pause / settings ----------
  buildPause() {
    const c = this.add.container(0, 0).setDepth(110).setVisible(false);
    c.add(this.add.rectangle(W / 2, H / 2, W, H, 0x120c18, 0.75).setInteractive());
    c.add(this.add.rectangle(W / 2, H / 2, 520, 300, 0x2e2238, 0.97).setStrokeStyle(4, 0xffe36e));
    c.add(this.add.text(W / 2, H / 2 - 110, 'Paused', { fontFamily: FONT, fontSize: '34px', color: '#ffe36e', fontStyle: 'bold' }).setOrigin(0.5));
    this.pauseRows = [
      { text: () => 'Resume', act: () => this.closePause() },
      { text: () => `Reduced shake and flash: ${settings.reduced ? 'On' : 'Off'}`, act: () => { settings.reduced = !settings.reduced; saveSettings(); } },
      { text: () => `Sound: ${settings.muted ? 'Off' : 'On'}  (M)`, act: () => toggleMute() },
    ];
    this.pauseRows.forEach((r, i) => {
      r.obj = this.add.text(W / 2, H / 2 - 40 + i * 54, '', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', padding: { x: 14, y: 6 } })
        .setOrigin(0.5).setInteractive({ useHandCursor: true });
      r.obj.on('pointerover', () => { this.pauseFocus = i; });
      r.obj.on('pointerdown', () => { this.pauseFocus = i; r.act(); });
      c.add(r.obj);
    });
    c.add(this.add.text(W / 2, H / 2 + 122, 'Esc, Back, or B to resume', { fontFamily: FONT, fontSize: '15px', color: '#c9b8d8' }).setOrigin(0.5));
    this.pauseBox = c;
    this.pauseFocus = 0;
    this.paused = false;
  }

  openPause() {
    if (this.paused) return;
    this.paused = true;
    this.pauseFocus = 0;
    this.drawPause();
    this.pauseBox.setVisible(true);
    this.tweens.pauseAll();
    this.time.paused = true;
  }

  closePause() {
    this.paused = false;
    this.pauseBox.setVisible(false);
    this.tweens.resumeAll();
    this.time.paused = false;
  }

  drawPause() {
    this.pauseRows.forEach((r, i) => {
      r.obj.setText(r.text());
      r.obj.setBackgroundColor(i === this.pauseFocus ? '#ffe36e' : '#00000000');
      r.obj.setColor(i === this.pauseFocus ? '#2e2238' : '#ffffff');
    });
  }

  // ---------- input ----------
  handle(a) {
    if (a === 'mute') { if (this.paused) toggleMute(); else this.toggleMute(); return; }
    if (this.paused) {
      if (a === 'back') this.closePause();
      else if (a === 'up' || a === 'left') { this.pauseFocus = (this.pauseFocus + this.pauseRows.length - 1) % this.pauseRows.length; sfx.nav(); }
      else if (a === 'down' || a === 'right') { this.pauseFocus = (this.pauseFocus + 1) % this.pauseRows.length; sfx.nav(); }
      else if (a === 'act') this.pauseRows[this.pauseFocus].act();
      return;
    }
    if (a === 'back') { this.openPause(); return; }
    if (this.card) { if (a === 'act' && this.cardReady()) this.closeCard(); return; }
    if (a === 'act') { this.spots[this.focus].act(); return; }
    this.moveFocus(a);
  }

  // ---------- simulation ----------
  update(time, delta) {
    for (const a of this.ctl.poll(time)) this.handle(a);
    if (this.paused) { this.drawPause(); setBuzz(false); return; }
    const dt = Math.min(delta / 1000, 0.1);
    this.t += dt;
    if (this.phase === 'play') this.simulate(dt);
    setBuzz(this.phase === 'play' && this.irritants.lamp && !this.card);
    if (this.phase === 'play' && this.irritants.faucet && this.t >= this.dripAt) { sfx.drip(); this.dripAt = this.t + 1.1; }
    this.render();
  }

  simulate(dt) {
    if (this.meter >= 100) { this.blowUp(); return; } // an item penalty can fill it between frames
    const running = IRRITANTS.filter((k) => this.irritants[k]).length;
    let rate = running * TUNE.irritantRate + (this.wish ? TUNE.wishRate : 0);
    if (rate === 0) rate = -TUNE.calmRate;
    this.bump(rate * dt);
    if (this.meter >= 100) { this.blowUp(); return; }

    const drowsy = this.meter < TUNE.drowsyAt;
    const tick = drowsy ? dt * 0.5 : dt;
    this.spawnTimer -= tick;
    if (this.spawnTimer <= 0) {
      const off = IRRITANTS.filter((k) => !this.irritants[k]);
      if (off.length) {
        const k = Phaser.Utils.Array.GetRandom(off);
        this.irritants[k] = true;
        sfx.irritant();
        this.toast(STARTED[k]);
      }
      this.spawnTimer = this.spawnGap();
    }
    if (this.wish) this.wishAge += dt;
    if (!this.wish) {
      this.wishTimer -= tick;
      if (this.wishTimer <= 0) {
        this.wish = Phaser.Utils.Array.GetRandom(ITEMS.filter((i) => i !== this.lastWish));
        this.wishAge = 0;
      }
    }
    if (this.meter <= TUNE.sleepAt && running === 0 && !this.wish) {
      this.calmHold += dt;
      if (this.calmHold >= TUNE.sleepHold) this.fallAsleep();
    } else {
      this.calmHold = 0;
    }
  }

  // ---------- drawing ----------
  render() {
    const m = this.meter / 100;
    const reduced = settings.reduced;
    // Wall tint follows the meter.
    const wall = mix(0xe9dcbc, 0xc9574f, m * 0.85);
    this.bg.clear();
    // In art mode the room image shakes with the furniture; this dark fill hides the edge it uncovers.
    if (this.art) this.bg.fillStyle(0x5a3428).fillRect(0, 0, W, H);
    else this.bg.fillStyle(wall).fillRect(0, 0, W, 380);
    if (!this.art) {
      this.bg.fillStyle(mix(wall, 0x000000, 0.12)).fillRect(0, 0, W, 16);
      this.bg.fillStyle(0x7a5a43).fillRect(0, 380, W, 160);
      this.bg.fillStyle(0x5e4231).fillRect(0, 376, W, 8);
    }

    // Furniture shakes once Thistle is bristling (off with reduced shake).
    let amp = 0;
    if (!reduced && this.phase === 'play') amp = this.meter > 60 ? ((this.meter - 60) / 40) * 4 : 0;
    if (this.phase === 'blowup' && !reduced) amp = 6;
    this.furn.setPosition(Math.sin(this.t * 37) * amp, Math.cos(this.t * 29) * amp * 0.6);
    this.shakeAmp = amp;

    this.drawIrritants();
    this.drawThistle();
    this.drawHud();
    this.drawRing();
    this.muteText.setText(settings.muted ? '\ud83d\udd07' : '\ud83d\udd0a');
    if (this.t > this.toastUntil) this.toastText.setAlpha(Math.max(0, this.toastText.alpha - 0.05));
  }

  drawFurniture() {
    const g = this.furnG;
    // window frame and sky
    g.fillStyle(0x6b4a32).fillRect(40, 105, 180, 170);
    g.fillStyle(0x9fd8ff).fillRect(52, 117, 156, 146);
    g.fillStyle(0x6b4a32).fillRect(127, 117, 6, 146).fillRect(52, 187, 156, 6);
    g.fillStyle(0x4a3222).fillRect(30, 98, 200, 7);
    // bed
    g.fillStyle(0x8a5a3c).fillRect(30, 400, 210, 70).fillRect(30, 360, 16, 110);
    g.fillStyle(0xe6e0f0).fillRect(46, 392, 194, 22);
    g.fillStyle(0xffffff).fillEllipse(80, 388, 60, 22);
    g.fillStyle(0x7c6aa8).fillRect(120, 396, 120, 30);
    // lamp pole and base
    g.fillStyle(0x4a4450).fillRect(296, 200, 8, 200);
    g.fillStyle(0x3a3440).fillEllipse(300, 402, 64, 14);
    // rug
    g.fillStyle(0x9c6b8f).fillEllipse(480, 450, 280, 46);
    g.fillStyle(0xb889aa).fillEllipse(480, 450, 230, 32);
    // sink cabinet and basin
    g.fillStyle(0xb08d6a).fillRect(780, 305, 120, 95);
    g.lineStyle(2, 0x7d5f44).strokeRect(788, 315, 50, 76).strokeRect(842, 315, 50, 76);
    g.fillStyle(0xdfe7ee).fillRect(770, 292, 140, 14);
    g.fillStyle(0xaab4be).fillRect(832, 258, 14, 34).fillRect(832, 258, 32, 9);
    g.fillStyle(0x8892a0).fillRect(824, 252, 30, 7);
    // item table
    g.fillStyle(0x8a5a3c).fillRect(575, 508, 290, 12).fillRect(585, 520, 10, 20).fillRect(845, 520, 10, 20);
    // snack: bowl of crunchy bites
    g.fillStyle(0xe2a65a).fillCircle(612, 488, 7).fillCircle(626, 484, 7).fillCircle(638, 489, 7);
    g.fillStyle(0x4f8fbf).fillRect(600, 492, 50, 16);
    g.fillStyle(0x3d7aa8).fillEllipse(625, 492, 54, 8);
    // blanket: folded stack
    g.fillStyle(0x5c84c4).fillRect(682, 472, 76, 36);
    g.fillStyle(0x7fa6e0).fillRect(682, 484, 76, 6).fillRect(682, 498, 76, 4);
    g.fillStyle(0xf2e6c9).fillRect(705, 472, 6, 36).fillRect(730, 472, 6, 36);
    // toy: ball with a star
    g.fillStyle(0xe2504c).fillCircle(815, 488, 20);
    g.fillStyle(0xffe36e).fillCircle(815, 488, 7);
    g.fillStyle(0xffffff).fillCircle(808, 480, 4);
  }

  drawIrritants() {
    const g = this.fxG;
    const gl = this.glareG;
    const reduced = settings.reduced;
    const t = this.t;
    g.clear();
    gl.clear();
    const live = this.phase === 'play' || this.phase === 'blowup';
    if (this.art) {
      drawRoomArt(this, live && !this.paused);
      if (this.irritants.window) {
        const a = reduced ? 0.08 : 0.1 + (live ? Math.sin(t * 3) * 0.04 : 0);
        gl.fillStyle(0xfff6a0, a);
        gl.fillPoints([{ x: 452, y: 236 }, { x: 604, y: 236 }, { x: 680, y: 540 }, { x: 400, y: 540 }], true);
      }
      return;
    }
    // window: sun glare when open, curtains when fixed
    if (this.irritants.window) {
      g.fillStyle(0xfff27a).fillCircle(175, 148, 18);
      g.fillStyle(0xc85a6a).fillRect(44, 105, 14, 170).fillRect(202, 105, 14, 170);
      const a = reduced ? 0.12 : 0.18 + (live ? Math.sin(t * 3) * 0.06 : 0);
      gl.fillStyle(0xfff6a0, a);
      gl.fillPoints([{ x: 208, y: 117 }, { x: 208, y: 263 }, { x: 640, y: 540 }, { x: 390, y: 540 }], true);
    } else {
      g.fillStyle(0xc85a6a).fillRect(44, 105, 86, 170).fillRect(130, 105, 86, 170);
      g.lineStyle(2, 0xa84858);
      for (let x = 60; x < 216; x += 18) g.lineBetween(x, 108, x, 272);
    }
    // lamp: shade, glow, buzz
    let glow = 0.25;
    if (this.irritants.lamp) glow = reduced || !live ? 0.18 : (Math.floor(t * 11) % 3 === 0 ? 0.04 : 0.32);
    g.fillStyle(0xffe9a8, glow).fillCircle(300, 205, 70);
    g.fillStyle(0xd9a441).fillPoints([{ x: 272, y: 172 }, { x: 328, y: 172 }, { x: 342, y: 206 }, { x: 258, y: 206 }], true);
    if (this.irritants.lamp) {
      g.lineStyle(3, 0x3a3440);
      for (const side of [-1, 1]) {
        const bx = 300 + side * 52;
        const w = live && !reduced ? Math.sin(t * 30) * 3 : 0;
        g.beginPath();
        g.moveTo(bx, 170);
        g.lineTo(bx + side * 8, 178 + w);
        g.lineTo(bx, 186 - w);
        g.lineTo(bx + side * 8, 194 + w);
        g.strokePath();
      }
    }
    // faucet drip
    if (this.irritants.faucet) {
      const p = live ? (t * 1.0) % 1 : 0.5;
      g.fillStyle(0x5fb4ff).fillEllipse(860, 270 + p * 22, 6, 9);
      if (p > 0.8) g.fillStyle(0x5fb4ff, 0.6).fillEllipse(860, 293, 18, 4);
    }
  }

  drawThistle() {
    const g = this.thG;
    g.clear();
    const t = this.t;
    const reduced = settings.reduced;
    const sleep = this.phase === 'sleep';
    const blow = this.phase === 'blowup';
    const a = blow ? 1 : this.meter / 100;
    const wish = this.phase === 'play' ? this.wish : null;
    const mood = this.t < this.moodUntil ? this.mood : null;
    let [x, y] = this.art ? ART_THISTLE : [480, 405];
    let lean = 0;
    if (wish === 'snack') lean = 12;
    if (wish === 'blanket' && !reduced) x += Math.sin(t * 45) * 2.2;
    if (wish === 'toy') y -= Math.abs(Math.sin(t * 5)) * (reduced ? 4 : 10);
    if (sleep) y += 6;
    if (blow && !reduced) x += Math.sin(t * 60) * 4;
    if (this.art) {
      drawThistleArt(this, { x: x + lean, y, lean, sleep, blow, mood, wish });
      this.drawCues(g, x + lean, y - 46, wish, reduced, t);
      return;
    }
    // breathing
    const breathe = sleep ? Math.sin(t * 1.6) * 3 : Math.sin(t * 2.4) * 1.5;

    let body = mix(0x86c98a, 0xd2524c, a);
    if (wish === 'blanket') body = mix(body, 0x8fb8e8, 0.45);
    const dark = mix(body, 0x2b1d1d, 0.35);
    const bx = x + lean * 0.5;

    g.fillStyle(mix(body, 0x000000, 0.25)).fillEllipse(x - 22, y + 36, 26, 12).fillEllipse(x + 22, y + 36, 26, 12);
    // prickles rise with the meter and lie flat in sleep
    const sp = sleep ? 3 : 6 + a * 22;
    g.fillStyle(dark);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ang = Math.PI * (1.08 + 0.84 * i / (n - 1));
      const wdt = 0.17;
      const rx = 46;
      const ry = 35 + breathe * 0.5;
      g.fillTriangle(
        bx + Math.cos(ang - wdt) * rx * 0.92, y + Math.sin(ang - wdt) * ry * 0.92,
        bx + Math.cos(ang + wdt) * rx * 0.92, y + Math.sin(ang + wdt) * ry * 0.92,
        bx + Math.cos(ang) * (rx + sp), y + Math.sin(ang) * (ry + sp));
    }
    g.fillStyle(body).fillEllipse(bx, y, 96, 74 + breathe);
    g.fillStyle(mix(body, 0xffffff, 0.35)).fillEllipse(bx, y + 12, 54, 38);

    const hx = x + lean;
    const ink = 0x2b1d1d;
    // eyes
    if (sleep) {
      g.lineStyle(3, ink);
      g.beginPath(); g.arc(hx - 18, y - 12, 7, 0.2, Math.PI - 0.2); g.strokePath();
      g.beginPath(); g.arc(hx + 18, y - 12, 7, 0.2, Math.PI - 0.2); g.strokePath();
    } else {
      let px = 0;
      let py = 0;
      if (wish === 'toy') { px = 4; py = 3; }
      if (wish === 'snack') { px = 4; py = 2; }
      g.fillStyle(0xffffff).fillEllipse(hx - 18, y - 12, 18, blow ? 12 : 20).fillEllipse(hx + 18, y - 12, 18, blow ? 12 : 20);
      g.fillStyle(ink).fillCircle(hx - 18 + px, y - 11 + py, 4.5).fillCircle(hx + 18 + px, y - 11 + py, 4.5);
      // brows tilt down with the meter
      let d = a < 0.25 ? -3 : a * 11;
      if (mood === 'frown') d = Math.max(d, 8);
      if (mood === 'happy') d = -4;
      g.lineStyle(4, ink);
      g.lineBetween(hx - 30, y - 28, hx - 9, y - 28 + d);
      g.lineBetween(hx + 30, y - 28, hx + 9, y - 28 + d);
    }
    // mouth
    g.lineStyle(3, ink);
    if (sleep) {
      g.fillStyle(ink).fillCircle(hx, y + 10, 3);
    } else if (wish === 'snack' && mood !== 'frown') {
      g.fillStyle(ink).fillEllipse(hx, y + 10, 16, 12);
      g.fillStyle(0xe87a8a).fillEllipse(hx + 2, y + 13, 8, 5);
    } else if (mood === 'happy' || (a < 0.3 && mood !== 'frown')) {
      g.beginPath(); g.arc(hx, y + 4, 9, 0.3, Math.PI - 0.3); g.strokePath();
    } else if (a < 0.6 && mood !== 'frown') {
      g.lineBetween(hx - 8, y + 10, hx + 8, y + 10);
    } else {
      g.beginPath(); g.arc(hx, y + 18, 9, Math.PI + 0.4, -0.4); g.strokePath();
    }

    this.drawCues(g, x + lean * 0.5, y, wish, reduced, t);
    // steam puffs when boiling
    this.drawSteam(g, x, y, a, sleep, t);
    // snore Zs
    if (sleep) {
      const k = (t * 0.6) % 1;
      this.zzz.setText('z Z').setPosition(x + 40, y - 70 - k * 30).setAlpha(1 - k);
    }
  }

  // Small cues that go with the posture tells, centred on Thistle's body.
  drawCues(g, bx, y, wish, reduced, t) {
    const ink = 0x2b1d1d;
    const x = bx;
    const hx = bx;
    if (wish === 'snack') {
      g.lineStyle(2, ink, 0.8);
      const o = reduced ? 0 : Math.sin(t * 8) * 2;
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.arc(bx + 34 + i * 7 + o, y + 14, 5 + i * 3, -0.9, 0.9); g.strokePath();
      }
    } else if (wish === 'blanket') {
      g.lineStyle(2, 0x5c84c4);
      for (const s of [-1, 1]) {
        g.lineBetween(x + s * 56, y - 6, x + s * 64, y - 2);
        g.lineBetween(x + s * 56, y + 6, x + s * 64, y + 10);
      }
      g.fillStyle(0xffffff, 0.8).fillCircle(hx + 12, y + 24 + (reduced ? 0 : Math.sin(t * 4) * 2), 3);
    } else if (wish === 'toy') {
      const sy = y - 72 + (reduced ? 0 : Math.sin(t * 6) * 3);
      g.fillStyle(0xffe36e);
      g.fillTriangle(hx + 40, sy - 10, hx + 36, sy + 2, hx + 44, sy + 2);
      g.fillTriangle(hx + 40, sy + 10, hx + 36, sy - 2, hx + 44, sy - 2);
      g.fillTriangle(hx + 30, sy, hx + 40, sy - 4, hx + 40, sy + 4);
      g.fillTriangle(hx + 50, sy, hx + 40, sy - 4, hx + 40, sy + 4);
    }
  }

  drawSteam(g, x, y, a, sleep, t) {
    if (a >= 0.85 && !sleep) {
      g.fillStyle(0xffffff, 0.55);
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.8 + i / 3) % 1;
        g.fillCircle(x - 30 + i * 30, y - 60 - k * 40, 6 + k * 8);
      }
    }
  }

  drawHud() {
    const g = this.hud;
    g.clear();
    if (this.art) drawMeterArt(this);
    else this.drawMeterBar(g);
    this.drawHudText();
  }

  drawMeterBar(g) {
    const x = 40;
    const y = 22;
    const w = 760;
    const h = 28;
    g.fillStyle(0x1d1724, 0.85).fillRoundedRect(x - 6, y - 6, w + 12, h + 12, 10);
    g.fillStyle(0x3a2e44).fillRoundedRect(x, y, w, h, 7);
    const m = this.meter / 100;
    const col = m < 0.5 ? mix(0x6cc070, 0xf0c44c, m * 2) : mix(0xf0c44c, 0xe0483f, (m - 0.5) * 2);
    if (m > 0) g.fillStyle(col).fillRoundedRect(x, y, Math.max(14, w * m), h, 7);
    // sleepy marker
    const sx = x + w * (TUNE.sleepAt / 100);
    g.fillStyle(0xffffff, 0.9).fillRect(sx - 1, y - 4, 3, h + 8);
    // mood band ticks
    g.fillStyle(0x1d1724, 0.6);
    for (const v of [30, 60, 85]) g.fillRect(x + w * v / 100 - 1, y, 2, h);
  }

  drawHudText() {
    this.meterText.setText(`Thistle is ${moodName(this.meter)}  (${Math.round(this.meter)}/100)   \u00b7   white line = sleepy`);

    let cap = '';
    if (this.phase === 'play') {
      if (this.wish) cap = TELLS[this.wish];
      else if (this.calmHold > 0) cap = "Thistle's eyes are getting heavy...";
    } else if (this.phase === 'sleep') cap = 'Snore...';
    this.caption.setText(cap).setVisible(!!cap);
  }

  // ---------- QA hooks ----------
  exposeHooks() {
    const scene = this;
    window.__simmer = {
      TUNE,
      scene,
      state: () => ({
        phase: scene.phase, meter: scene.meter, mood: moodName(scene.meter), wish: scene.wish,
        irritants: { ...scene.irritants }, paused: scene.paused, card: scene.card ? scene.card.title : null,
        focus: scene.spots[scene.focus].id, reduced: settings.reduced, muted: settings.muted,
        day: progress.day, calmDays: progress.calmDays, shakeAmp: scene.shakeAmp, audio: audioState(),
        spots: scene.spots.map((s) => ({ id: s.id, x: s.x, y: s.y })),
        art: !!scene.art, wishAge: scene.wishAge,
      }),
      setMeter: (v) => { scene.meter = v; },
      setWish: (w) => { scene.wish = w; },
      setIrritant: (k, on) => { scene.irritants[k] = on; },
      freeze: () => { scene.spawnTimer = 1e9; scene.wishTimer = 1e9; },
    };
  }
}
