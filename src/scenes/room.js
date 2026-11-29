// The one room: Thistle, the anger meter, room mood, irritants, items, cards and the pause/settings menu.
import { settings, progress, saveSettings, saveProgress } from '../settings.js';
import { sfx, setBuzz, setLoop, hasLoop, allLoopsOff, toggleMute, audioState, music, musicRate, musicUpset } from '../sfx.js';
import { Controls } from '../controls.js';
import { loadArt, buildArt, drawRoomArt, drawThistleArt, drawMeterArt, drawRingArt, drawBreathRingArt, drawButtonsArt, drawNotesArt, drawGetReadyArt, menuPanelArt, menuBtnArt, titleArt, ART_SPOTS, ART_THISTLE } from '../artmode.js';

const W = 960;
const H = 540;
const FONT = '"Trebuchet MS", Verdana, sans-serif';

// Balance knobs, per second unless noted. Exposed on window.__simmer for QA.
// M2.1 cozy pacing: a careful player at human speed gets Thistle to sleep in about 2-4 minutes,
// and the meter only boils over when things are left alone for a long while.
export const TUNE = {
  startBase: 45, startPerDay: 2, startMax: 52,
  irritantRate: 0.22,  // each running irritant, per second
  wishRate: 0.1,       // while Thistle wants something
  calmRate: 0.15,      // Drop when nothing is bothering Thistle (M3: up from 0.05 so day 1 sleeps in ~1.5-3 min)
  // M3: smaller per-action calms balance the faster calmRate and the new hum; a not-yet offer costs nothing.
  rightItem: -3, wrongItem: 5, notNow: 0, fix: -1,
  sleepAt: 15, sleepHold: 3, drowsyAt: 25,
  spawnMin: 22, spawnMax: 32, spawnPerDay: 1, spawnFloor: 16,
  maxIrritantsEarly: 2, earlyDays: 4, // at most this many running at once before day earlyDays
  actionQuiet: 3,      // no new irritant within this many seconds of a player action
  wishMin: 12, wishMax: 20, wishFirstMin: 4, wishFirstMax: 8,
  hintAfter: 6,        // seconds before the art's thought bubble spells out the want
  // Breathing: hold while the ring grows, let go while it shrinks.
  breathReady: 3, breathIn: 2.4, breathOut: 2.4, breathCycles: 3, breathGrace: 0.45,
  // M4: mashing costs only +1 and no longer counts toward the room's temper.
  breathPass: 0.65, breathGood: -1, breathMiss: 0, breathMash: 1, mashPresses: 2,
  // Give it space: Thistle turns away; waiting it out calms, acting is impatience.
  spaceFirst: 20, spaceMin: 28, spaceMax: 42, spaceDur: 6, spaceAt: 25,
  spaceReward: -4, impatience: 5,
  spaceGrace: 0.4,     // seconds after the tell appears before acting counts as impatience
  // Humming Simon: Thistle hums a short phrase of colored notes; hum it back to calm it. A miss costs nothing.
  // M4: each note stays lit about a second (was 0.55 s) so it's easy to catch.
  humLen: 3, humLenLate: 4, humLongDay: 4, humLead: 0.9, humNote: 0.95, humGap: 0.25, humEcho: 0.45,
  humIdle: 7,          // seconds with no note pressed before the round quietly ends
  humGood: -4, humCooldown: 25,
  // The game's own temper: failures stack, and an upset room shakes, dodges presses and mutters.
  upsetAt: 60, temperUpset: 2, temperMax: 3, temperDecay: 20,
  grumbleEvery: 6,     // seconds between small screen grumbles while upset
  // M4: a softer upset room. Fewer, rarer dodges, and wrong items or impatience cost less while upset.
  dodgeBase: 0.15, dodgePerTemper: 0.05, dodgeMax: 0.3, dodgeGap: 6, upsetSoft: 0.6,
  // M4: slow players still reach sleep. After a fix, a right item, a good hum or waiting it out, nothing new
  // crops up for a quiet window, and the calm drift is stronger whenever nothing is bothering Thistle.
  // M5: calmIdle 0.18 -> 0.2, plus a late-day ease: after lateAfter s of the day, irritants and wishes bite less
  // (down to lateFloor of their rate by lateAfter + lateRamp s) and idle calm is up to lateIdle x faster.
  // Attentive players sleep before lateAfter and are unaffected; slower players land nearer 2-3 minutes.
  quietAfter: 16, calmIdle: 0.2, lateAfter: 110, lateRamp: 110, lateFloor: 0.45, lateIdle: 1.8,
  // M4 day cycle: the light runs from morning to dusk over about dayLen seconds (sooner as Thistle calms).
  // M5: night now falls in play too, once Thistle is drowsy (or after dayLen seconds), not only on the sleep card.
  dayLen: 200,
};

// M4: each new morning has a mood mix: a favoured want and/or a starting irritant.
const MIXES = [
  { id: 'peckish', text: 'Thistle woke up peckish.', wish: 'snack' },
  { id: 'chilly', text: 'Thistle woke up a little chilly.', wish: 'blanket' },
  { id: 'playful', text: 'Thistle woke up full of beans.', wish: 'toy' },
  { id: 'noisy', text: 'Every little noise bugs Thistle today.', irritant: 'lamp' },
  { id: 'sunny', text: 'A bright, glary morning. Thistle squints.', irritant: 'window' },
];
// Light across the day: [time 0..1, multiply colour, label].
const LIGHT = [
  // Art Dev's recommended room tints for each time of day (README, M4), with a touch of warmth in the afternoon.
  [0, 0xffe6c8, 'Morning'], [0.3, 0xffffff, 'Midday'], [0.62, 0xfff0dc, 'Afternoon'],
  [0.85, 0xffb082, 'Dusk'], [1, 0x8ca0d2, 'Night'],
];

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

const BREATH_MSG = {
  ready: 'Get ready... hold when the ring grows',
  in: 'Breathe in... hold',
  out: 'Breathe out... let go',
};

// Hum notes: index 0..3 = up, right, down, left (arrows, D-pad, 1-4 keys, or tap the pads).
const NOTE_DIRS = { up: 0, right: 1, down: 2, left: 3, n0: 0, n1: 1, n2: 2, n3: 3 };
const NOTE_COL = [0x8ee6a0, 0x7fb6ff, 0xffb86b, 0xe58fd8];
const NOTE_POS = [[0, -54], [54, 0], [0, 54], [-54, 0]];
const NOTE_KEY = ['\u2191 1', '\u2192 2', '\u2193 3', '\u2190 4'];
// Mild, kind grumbles from the game itself. Never at the player's expense.
const DODGE_LINES = ['Even this button needs a second.', 'The button scoots away. Try again.', 'Hmph. The room is a little touchy.', 'Not that fast. It\'s all right.'];
const MENU_LINES = ['Easy now.', 'Thistle would like a moment.', 'Even this menu needs a second.', 'Deep breaths, everyone. Menus too.'];

// Hand-made focus-ring moves for the art layout, so every arrow press goes somewhere sensible.
const ART_NAV = {
  window: { left: 'lamp', right: 'faucet', up: 'mute', down: 'snack' },
  lamp: { left: 'breathe', right: 'window', up: 'window', down: 'wait' },
  faucet: { left: 'window', right: 'settings', up: 'mute', down: 'blanket' },
  snack: { left: 'hum', right: 'blanket', up: 'window', down: 'hum' },
  blanket: { left: 'snack', right: 'toy', up: 'faucet', down: 'toy' },
  toy: { left: 'blanket', right: 'faucet', up: 'faucet', down: 'blanket' },
  mute: { left: 'window', right: 'settings', down: 'faucet', up: 'window' },
  settings: { left: 'mute', down: 'faucet', right: 'mute', up: 'mute' },
  breathe: { right: 'wait', up: 'lamp', left: 'hum', down: 'wait' },
  wait: { left: 'breathe', right: 'hum', up: 'lamp', down: 'breathe' },
  hum: { left: 'wait', right: 'snack', up: 'lamp', down: 'breathe' },
};

const rand = (a, b) => a + Math.random() * (b - a);
const QA = (() => { try { return new URLSearchParams(location.search).has('qa'); } catch (e) { return false; } })();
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
    this.sleepyHalo = null; // made lazily; a scene restart destroys the old one
    this.wishAge = 0;
    this.breath = null;
    this.space = null;
    this.hum = null;
    this.humReadyAt = 0;
    this.temper = 0;
    this.temperAt = 0;
    this.lastDodge = -99;
    this.dodgedLast = false;
    this.dodgeForce = null; // QA: null = random, 0 = never, 1 = always (still never twice in a row)
    this.dodgeCount = 0;
    this.shakeCount = 0;
    this.nextGrumble = 0;
    this.lastActionT = -99;
    this.waitPressAt = -99;
    this.ctl = new Controls(this);
    this.bg = this.add.graphics();
    this.furn = this.add.container(0, 0);
    this.furnG = this.add.graphics();
    this.fxG = this.add.graphics();
    this.furn.add([this.furnG, this.fxG]);
    if (this.art) buildArt(this);
    else this.drawFurniture();
    this.glareG = this.add.graphics().setDepth(5);
    this.breathG = this.add.graphics().setDepth(7);
    this.btnG = this.add.graphics().setDepth(24);
    this.breathText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#2a1a22', strokeThickness: 5, fontStyle: 'bold' }).setOrigin(0.5).setDepth(23);
    this.thG = this.add.graphics().setDepth(6);
    this.humG = this.add.graphics().setDepth(8);
    this.dodgeG = this.add.graphics().setDepth(26);
    // M4: the day's light is a multiply wash over the room and Thistle (under the HUD), plus a warm lamp glow at dusk.
    this.light = this.add.rectangle(W / 2, H / 2, W + 40, H + 40, 0xffffff).setDepth(9.5).setBlendMode(Phaser.BlendModes.MULTIPLY);
    // Lamp glow: one soft radial sprite drawn once (cheaper than redrawing rings every frame).
    if (!this.textures.exists('lampGlowTex')) {
      const tex = this.textures.createCanvas('lampGlowTex', 256, 256);
      const cx = tex.getContext();
      const grad = cx.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, 'rgba(255,184,96,0.32)');
      grad.addColorStop(0.45, 'rgba(255,184,96,0.12)');
      grad.addColorStop(1, 'rgba(255,184,96,0)');
      cx.fillStyle = grad; cx.fillRect(0, 0, 256, 256); tex.refresh();
    }
    this.lampGlow = this.add.image(0, 0, 'lampGlowTex').setDepth(9.6).setBlendMode(Phaser.BlendModes.ADD).setScale(1.4).setVisible(false);
    this.humGlow = this.add.graphics().setDepth(11).setBlendMode(Phaser.BlendModes.ADD);
    this.dusk = 0;
    this.dayT = 0;
    // M4: a bigger sleepy z (QA found the M3 one easy to miss), above the light wash.
    this.sleepyZ = this.add.text(0, 0, 'z', { fontFamily: FONT, fontSize: '30px', color: '#35285f', fontStyle: 'bold', stroke: '#fff4dc', strokeThickness: 7 }).setDepth(11).setVisible(false);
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
      // M4: wrap before x 400 so the Get Ready strip (from about x 428) never covers the end of a line.
      // M5: the caption and toasts stack in one column under the moon picture (it ends near y 172), each on
      // its own backing, so they never sit on the picture or on each other.
      this.caption.setOrigin(0, 0).setPosition(20, 182).setWordWrapWidth(276).setFontSize(18);
      this.toastText.setOrigin(0, 0).setPosition(20, 182).setWordWrapWidth(276).setFontSize(18)
        .setBackgroundColor('#1d1724b0').setPadding(10, 4, 10, 4).setStroke('#2a1a22', 0);
      this.zzz.setVisible(false);
    }
    this.muteText = this.add.text(876, 60, '', { fontFamily: FONT, fontSize: '22px' }).setOrigin(0.5).setDepth(21);
    this.gearText = this.add.text(930, 60, '\u2699', { fontFamily: FONT, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5).setDepth(21);
    // Time of day, left of the sound and gear icons.
    this.dayText = this.add.text(836, 60, '', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', stroke: '#2a1a22', strokeThickness: 4, fontStyle: 'bold' }).setOrigin(1, 0.5).setDepth(21);
    // M5: in the art layout it sits under the sound and gear icons, clear of the Get Ready strip.
    if (this.art) this.dayText.setPosition(952, 100);

    if (this.input.mouse) this.input.mouse.disableContextMenu();
    this.buildHotspots();
    this.buildNotes();
    this.buildPause();

    this.input.on('pointerdown', (pointer, over) => {
      if (this.paused || (over && over.some((o) => o === this.spotById('settings').zone))) return;
      if (pointer.button !== 0) return; // only the primary button or a touch counts as a breath hold
      this.ctl.pointerHeld = true; // a held tap or click is the breath "hold"
      if (this.card && this.cardReady()) this.closeCard();
    });
    this.events.once('shutdown', () => allLoopsOff());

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
      { id: 'window', dodge: true, x: 130, y: 190, w: 180, h: 170, label: () => on('window') ? 'Bright window: draw the curtain' : 'Window (curtain drawn)', act: () => this.fix('window') },
      { id: 'lamp', dodge: true, x: 300, y: 290, w: 100, h: 230, label: () => on('lamp') ? 'Buzzing lamp: fix it' : 'Lamp (quiet)', act: () => this.fix('lamp') },
      { id: 'faucet', dodge: true, x: 840, y: 300, w: 150, h: 120, label: () => on('faucet') ? 'Dripping faucet: tighten it' : 'Faucet (snug)', act: () => this.fix('faucet') },
      { id: 'snack', dodge: true, x: 625, y: 478, w: 80, h: 64, label: () => 'Offer the snack', act: () => this.offer('snack') },
      { id: 'blanket', dodge: true, x: 720, y: 478, w: 90, h: 64, label: () => 'Offer the blanket', act: () => this.offer('blanket') },
      { id: 'toy', dodge: true, x: 815, y: 478, w: 80, h: 64, label: () => 'Offer the toy', act: () => this.offer('toy') },
      { id: 'breathe', x: 100, y: 500, w: 160, h: 52, btn: true, dodge: true, label: () => 'Breathe with Thistle (hold Z or Space)', act: () => this.startBreath() },
      { id: 'hum', x: 404, y: 500, w: 120, h: 52, btn: true, plain: true, dodge: true, label: () => 'Hum with Thistle (H)', act: () => this.startHum() },
      { id: 'wait', x: 262, y: 500, w: 120, h: 52, btn: true, label: () => this.space ? 'Wait quietly' : 'Wait', act: () => this.waitQuietly() },
      { id: 'mute', x: 876, y: 60, w: 56, h: 60, label: () => settings.muted ? 'Sound is off (M)' : 'Sound is on (M)', act: () => this.toggleMute() },
      { id: 'settings', x: 930, y: 60, w: 60, h: 60, label: () => 'Settings (Esc)', act: () => this.openPause() },
    ];
    if (this.art) {
      for (const s of this.spots) if (ART_SPOTS[s.id]) [s.x, s.y, s.w, s.h] = ART_SPOTS[s.id];
    }
    // M4: start on Breathe, so the first focus never reads as a hint about what Thistle wants.
    this.focus = this.spots.findIndex((s) => s.id === 'breathe');
    this.spots.forEach((s, i) => {
      s.zone = this.add.zone(s.x, s.y, s.w, s.h).setInteractive({ useHandCursor: true }).setDepth(s.id === 'settings' || s.id === 'mute' ? 32 : 30);
      s.zone.on('pointerover', () => { if (!this.card && !this.paused && !this.breath && !this.hum) this.focus = i; });
      s.zone.on('pointerdown', () => {
        if (this.paused) return;
        if (s.id === 'settings') { this.openPause(); return; } // settings stay reachable from cards and while breathing
        // M5: one click on another control mid-breath ends the breath quietly and does that control's job.
        if (this.breath && !this.card && s.id !== 'breathe' && this.phase === 'play') {
          if (s.id === 'mute') { this.toggleMute(); return; } // muting doesn't need to stop the breath
          this.stopBreath(null);
          this.breathEndAt = -99; // the click is the action; don't treat it as a held breath spilling over
        }
        if (this.card || this.breath || this.hum) return;
        this.focus = i;
        if (this.tryDodge(i)) return;
        this.dodgedLast = false;
        s.act();
      });
    });
    this.btnText = {};
    for (const s of this.spots.filter((x) => x.btn)) {
      this.btnText[s.id] = this.art && this.artObj.btn && !s.plain
        ? this.add.text(s.x, s.y - s.h / 2 - 4, '', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', stroke: '#2a1a22', strokeThickness: 4, fontStyle: 'bold' }).setOrigin(0.5, 1).setDepth(25)
        : this.add.text(s.x, s.y, '', { fontFamily: FONT, fontSize: '19px', color: '#2e2238', fontStyle: 'bold' }).setOrigin(0.5).setDepth(25);
    }
  }

  // Four colored note pads around Thistle's head for Humming Simon; tappable while a round is on.
  buildNotes() {
    const [cx, cy] = this.art ? [ART_THISTLE[0], 300] : [480, 280];
    // With Art Dev's notes, the pads sit in a row on the wainscot; otherwise a drawn diamond around Thistle.
    const row = this.art && this.artObj.notes;
    this.notePads = NOTE_POS.map(([dx, dy], n) => {
      const x = row ? row[n].x : cx + dx;
      const y = row ? row[n].y : cy + dy;
      const zone = this.add.zone(x, y, 64, 64).setInteractive({ useHandCursor: true }).setDepth(36);
      zone.input.enabled = false;
      zone.on('pointerdown', () => { if (!this.paused && this.hum) this.humPress(n); });
      const label = row
        ? this.add.text(x, y + 42, NOTE_KEY[n], { fontFamily: FONT, fontSize: '14px', color: '#ffffff', fontStyle: 'bold', stroke: '#2a1a22', strokeThickness: 4 }).setOrigin(0.5).setDepth(9).setVisible(false)
        : this.add.text(x, y, NOTE_KEY[n], { fontFamily: FONT, fontSize: '14px', color: '#2e2238', fontStyle: 'bold' }).setOrigin(0.5).setDepth(9).setVisible(false);
      return { x, y, zone, label };
    });
  }

  spotById(id) { return this.spots.find((s) => s.id === id); }

  cardReady() { return performance.now() > this.cardShownAt + 250; }

  moveFocus(dir) {
    const nav = this.art && ART_NAV[this.spots[this.focus].id];
    if (nav && nav[dir]) {
      this.focus = this.spots.findIndex((s) => s.id === nav[dir]);
      sfx.nav();
      return;
    }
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
    const hidden = this.card || this.paused || this.breath || this.hum;
    const f = this.spots[this.focus];
    const off = this.hopOffset(f);
    if (this.art) drawRingArt(this, off ? { ...f, x: f.x + off } : f, !hidden);
    if (hidden) { this.ringLabel.setVisible(false); return; }
    const s = off ? { ...f, x: f.x + off } : f;
    if (!this.art) {
    const pulse = settings.reduced ? 0 : Math.sin(this.t * 6) * 2;
    this.ring.lineStyle(4, 0xffe36e, 1);
    this.ring.strokeRoundedRect(s.x - s.w / 2 - 4 - pulse, s.y - s.h / 2 - 4 - pulse, s.w + 8 + pulse * 2, s.h + 8 + pulse * 2, 10);
    }
    let ly = s.y + s.h / 2 + 8;
    this.ringLabel.setVisible(true).setText(s.label());
    if (ly > H - 30) {
      ly = s.y - s.h / 2 - 34;
      // M5: an art button carries its own caption above it; stack the tooltip above that caption, not on it.
      const cap = this.btnText[s.id];
      if (cap && cap.text && cap.originY === 1) ly = cap.y - cap.height - 4 - this.ringLabel.height;
    }
    // Keep the whole label on screen (M4: the first focus is Breathe, at the left edge).
    const half = this.ringLabel.width / 2 + 8;
    this.ringLabel.setPosition(Math.max(half, Math.min(W - half, s.x)), ly);
  }

  // ---------- day flow ----------
  newDay(first) {
    this.meter = Math.min(TUNE.startMax, TUNE.startBase + (progress.day - 1) * TUNE.startPerDay);
    this.irritants = { faucet: false, lamp: false, window: false };
    const startCount = progress.day >= 6 ? 2 : 1;
    // Day 1 has no mix; later days rotate through them in a shuffled order without repeating yesterday's.
    this.mix = progress.day > 1 ? MIXES[(progress.day * 3 + 1) % MIXES.length] : null;
    const first3 = Phaser.Utils.Array.Shuffle(IRRITANTS.slice());
    if (this.mix && this.mix.irritant) { first3.splice(first3.indexOf(this.mix.irritant), 1); first3.unshift(this.mix.irritant); }
    first3.slice(0, startCount).forEach((k) => { this.irritants[k] = true; });
    this.dayStartMeter = this.meter;
    this.dayT = 0;
    this.dusk = 0;
    this.quietUntil = 0;
    this.actLock = false;
    this.wish = null;
    this.lastWish = null;
    this.wishTimer = rand(TUNE.wishFirstMin, TUNE.wishFirstMax);
    this.spawnTimer = this.spawnGap();
    this.calmHold = 0;
    this.breath = null;
    this.space = null;
    this.hum = null;
    this.humReadyAt = 0;
    this.temper = 0;
    this.temperAt = 0;
    this.dodgedLast = false;
    this.lastDodge = -99;
    this.nextGrumble = 0;
    if (this.spots) for (const sp of this.spots) sp.hop = null;
    if (this.pauseMutter) this.pauseMutter.setText('');
    this.spaceTimer = progress.day === 1 ? TUNE.spaceFirst : rand(TUNE.spaceMin, TUNE.spaceMax) * 0.6;
    this.moodUntil = 0;
    this.mood = null;
    this.zzz.setText('');
    this.phase = 'card';
    if (first) {
      music('title');
      this.showCard('Simmer',
        // M5: a shorter title panel: one line of goal, the day, and one start line.
        `Help grumpy Thistle drift off to sleep.\nDay ${progress.day}  \u00b7  Calm days: ${progress.calmDays}`,
        'Press Enter or A, or tap Start', () => this.startPlay(), { title: true });
    } else {
      music('title');
      sfx.morning();
      this.showCard(`Day ${progress.day}`, `A fresh morning. ${this.mix ? this.mix.text : 'Thistle wakes up a little prickly.'}`,
        'Press Enter, Space, A, Select, or tap to begin', () => this.startPlay());
    }
  }

  startPlay() { this.phase = 'play'; music('room'); }

  spawnGap() {
    const shrink = (progress.day - 1) * TUNE.spawnPerDay;
    return Math.max(TUNE.spawnFloor, rand(TUNE.spawnMin, TUNE.spawnMax) - shrink);
  }

  fallAsleep() {
    this.phase = 'sleep';
    this.wish = null;
    this.breath = null;
    this.space = null;
    this.hum = null;
    this.temper = 0; // when Thistle sleeps, the game itself calms down too
    progress.calmDays += 1;
    progress.day += 1;
    saveProgress();
    music(null);
    sfx.dayEnd();
    // Night falls over a couple of seconds.
    this.tweens.add({ targets: this, dusk: 1, duration: settings.reduced ? 600 : 2400 });
    sfx.snore();
    this.time.delayedCall(1300, () => sfx.snore());
    this.time.delayedCall(2600, () => {
      if (this.phase === 'sleep') music('night'); // the lullaby sting under the sleep card
      this.showCard('Thistle is fast asleep', `Snore... The room settles down.\nCalm days so far: ${progress.calmDays}`,
        'Press Enter, Space, A, Select, or tap for the next morning', () => this.newDay(false));
    });
  }

  blowUp() {
    this.phase = 'blowup';
    this.meter = 100;
    this.wish = null;
    this.breath = null;
    this.space = null;
    this.hum = null;
    progress.day += 1;
    saveProgress();
    music(null);
    sfx.blowup();
    this.toast("Thistle lets it all out. That's okay.");
    if (!settings.reduced) {
      this.shakeCount += 1;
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
  // During a "needs space" moment, doing anything to Thistle's room counts as impatience.
  impatient() {
    if (!this.space) return false;
    // A press already on its way when Thistle turns isn't impatience: it's quietly dropped,
    // with no penalty, so nothing can start (or clobber the tell) while Thistle has its space.
    if (this.space.dur - this.space.left < TUNE.spaceGrace) return true;
    this.space.impatient = true;
    this.lastActionT = this.t;
    this.bump(this.soft(TUNE.impatience));
    sfx.wrong();
    this.toast('Easy now. Thistle would like a moment.');
    this.setMood('frown');
    this.fail();
    return true;
  }

  waitQuietly() {
    if (this.phase !== 'play') return;
    this.waitPressAt = this.t;
    if (this.space) this.toast('You wait quietly. Thistle can tell.');
    else this.toast('You wait a moment. Nothing needs waiting out right now.');
  }

  fix(id) {
    if (this.phase !== 'play') return;
    if (this.impatient()) return;
    if (!this.irritants[id]) { this.toast("That's fine now."); return; }
    this.lastActionT = this.t;
    this.irritants[id] = false;
    this.bump(TUNE.fix);
    this.quiet();
    if (id === 'window') sfx.curtain(); else sfx.fix();
    this.toast(FIXED[id]);
  }

  offer(item) {
    if (this.phase !== 'play') return;
    if (this.impatient()) return;
    this.lastActionT = this.t;
    sfx.pick();
    if (this.wish === item) {
      this.bump(TUNE.rightItem);
      this.quiet();
      sfx.right();
      this.toast(THANKS[item]);
      this.setMood('happy');
      this.lastWish = item;
      this.wish = null;
      this.wishTimer = rand(TUNE.wishMin, TUNE.wishMax);
    } else if (this.wish) {
      this.bump(this.soft(TUNE.wrongItem));
      sfx.wrong();
      this.toast("Not that one. It's all right.");
      this.setMood('frown');
      this.fail();
    } else {
      // Nothing wanted yet: a gentle no, with no penalty.
      this.bump(TUNE.notNow);
      sfx.nav();
      this.toast("Thistle doesn't want that right now. Maybe later.");
    }
  }

  // ---------- breathing ----------
  startBreath() {
    if (this.phase !== 'play' || this.breath) return;
    if (this.impatient()) return;
    this.lastActionT = this.t;
    this.breath = { stage: 'ready', left: TUNE.breathReady, count: Math.ceil(TUNE.breathReady), cycle: 0, good: 0, total: 0, presses: 0, mashed: false, wasHeld: this.ctl.held(), calmed: 0 };
    // M5: 'Get ready' is said once (the art strip, or the ring line without art), not three times.
    this.toast('Hold when the ring grows, let go when it shrinks.');
  }

  stopBreath(msg) {
    this.breath = null;
    this.lastActionT = this.t;
    // A hold that is still down when breathing ends must not fall through to the focused control (Wait).
    if (this.ctl.held()) this.actLock = true;
    this.breathEndAt = this.t;
    if (msg) this.toast(msg);
  }

  stepBreath(dt) {
    const b = this.breath;
    const held = this.ctl.held();
    if (held && !b.wasHeld) b.presses += 1;
    b.wasHeld = held;
    b.left -= dt;
    if (b.stage === 'ready' && b.left > 0 && Math.ceil(b.left) < b.count) { b.count = Math.ceil(b.left); sfx.tick(); }
    if (b.stage !== 'ready') {
      const dur = b.stage === 'in' ? TUNE.breathIn : TUNE.breathOut;
      if (dur - b.left > TUNE.breathGrace) {
        b.total += dt;
        if (held === (b.stage === 'in')) b.good += dt;
      }
      // Mashing: lots of separate presses inside one breath.
      if (b.presses > TUNE.mashPresses && !b.mashed) {
        b.mashed = true;
        this.bump(TUNE.breathMash);
        sfx.wrong();
        // M4: a gentle nudge only; it no longer feeds the room's temper.
        this.toast('Easy now. Slow, steady breaths.');
        this.setMood('frown');
      }
    }
    if (b.left > 0) return;
    if (b.stage === 'ready' || b.stage === 'out') {
      if (b.stage === 'out') {
        b.cycle += 1;
        const acc = b.total > 0 ? b.good / b.total : 0;
        if (acc >= TUNE.breathPass && !b.mashed) {
          this.bump(TUNE.breathGood);
          b.calmed += 1;
          sfx.breathGood();
          this.setMood('happy');
        } else if (!b.mashed) {
          // A missed breath costs nothing; it just doesn't help.
          this.bump(TUNE.breathMiss);
          this.toast('Out of step, and that is fine. Follow the ring.');
        }
        if (b.cycle >= TUNE.breathCycles) {
          this.stopBreath(b.calmed ? `Thistle breathes with you. ${b.calmed} calm breath${b.calmed > 1 ? 's' : ''}.` : 'That one was bumpy. Try again any time.');
          return;
        }
      }
      b.stage = 'in';
      b.left = TUNE.breathIn;
      sfx.breathIn();
      // One breath is the inhale and the exhale together, so the counts reset only when a new inhale starts.
      b.good = 0;
      b.total = 0;
      b.presses = 0;
      b.mashed = false;
    } else {
      b.stage = 'out';
      b.left = TUNE.breathOut;
      sfx.breathOut();
    }
  }

  // 0..1 size of the breath ring: grows while breathing in, shrinks while breathing out.
  breathK() {
    const b = this.breath;
    if (!b || b.stage === 'ready') return 0;
    if (b.stage === 'in') return 1 - b.left / TUNE.breathIn;
    return b.left / TUNE.breathOut;
  }

  // ---------- humming Simon ----------
  startHum() {
    if (this.phase !== 'play' || this.breath || this.hum) return;
    if (this.impatient()) return;
    if (this.t < this.humReadyAt) { this.toast('Thistle is still humming the last tune to itself. Soon.'); return; }
    this.lastActionT = this.t;
    const len = progress.day >= TUNE.humLongDay ? TUNE.humLenLate : TUNE.humLen;
    const seq = [];
    while (seq.length < len) {
      const n = Math.floor(Math.random() * 4);
      if (n !== seq[seq.length - 1]) seq.push(n);
    }
    this.hum = { stage: 'listen', seq, i: 0, left: TUNE.humLead, lit: -1, litLeft: 0, idle: 0 };
    this.toast('Thistle hums a little tune. Listen, then hum it back.');
  }

  stepHum(dt) {
    const h = this.hum;
    h.litLeft -= dt;
    if (h.litLeft <= 0) h.lit = -1;
    if (h.stage === 'listen') {
      h.left -= dt;
      if (h.left > 0) return;
      if (h.i < h.seq.length) {
        h.lit = h.seq[h.i];
        h.litLeft = TUNE.humNote;
        sfx.note(h.lit);
        h.i += 1;
        h.left = TUNE.humNote + TUNE.humGap;
      } else {
        h.stage = 'echo';
        h.i = 0;
        h.idle = 0;
      }
      return;
    }
    h.idle += dt;
    if (h.idle >= TUNE.humIdle) this.endHum(false, 'Thistle hums on by itself. Join in any time.');
  }

  humPress(n) {
    const h = this.hum;
    if (!h || h.stage !== 'echo' || this.phase !== 'play') return;
    h.idle = 0;
    h.lit = n;
    h.litLeft = TUNE.humEcho;
    if (n === h.seq[h.i]) {
      sfx.note(n);
      h.i += 1;
      if (h.i >= h.seq.length) this.endHum(true);
    } else {
      sfx.offNote();
      this.endHum(false, "Not quite, but Thistle liked the company.");
    }
  }

  endHum(ok, msg) {
    this.hum = null;
    this.lastActionT = this.t;
    this.humReadyAt = this.t + (ok ? TUNE.humCooldown : 1.5);
    if (ok) {
      this.bump(TUNE.humGood);
      this.quiet();
      this.temper = Math.max(0, this.temper - 1);
      sfx.echoOk();
      this.setMood('happy');
      this.toast('You hummed it back. Thistle sways along, calmer.');
    } else if (msg) this.toast(msg);
  }

  // ---------- the game's own temper ----------
  upset() { return this.phase === 'play' && (this.meter >= TUNE.upsetAt || this.temper >= TUNE.temperUpset); }

  fail() {
    this.temper = Math.min(TUNE.temperMax, this.temper + 1);
    this.temperAt = this.t;
    if (this.upset()) {
      this.shakeScreen(260, 0.003 + 0.0015 * this.temper);
      this.nextGrumble = this.t + TUNE.grumbleEvery;
    }
  }

  // Screen shake that reduced motion turns off completely.
  shakeScreen(ms, amt) {
    if (settings.reduced) return;
    this.shakeCount += 1;
    this.cameras.main.shake(ms, amt);
  }

  dodgeChance() {
    if (this.dodgeForce !== null) return this.dodgeForce;
    return Math.min(TUNE.dodgeMax, TUNE.dodgeBase + TUNE.dodgePerTemper * this.temper);
  }

  // When the room is upset, a press on a reversible control may "dodge": the control hops away and the
  // press lands on nothing. Never twice in a row, never on mute/settings, and never with reduced motion.
  tryDodge(i) {
    const s = this.spots[i];
    if (!s || !s.dodge || settings.reduced || !this.upset() || this.phase !== 'play' || this.space) return false;
    if (this.dodgedLast || this.t - this.lastDodge < TUNE.dodgeGap) return false;
    if (Math.random() >= this.dodgeChance()) return false;
    this.dodgedLast = true;
    this.lastDodge = this.t;
    this.dodgeCount += 1;
    s.hop = { t: this.t, dir: Math.random() < 0.5 ? -1 : 1 };
    sfx.dodge();
    this.toast(Phaser.Utils.Array.GetRandom(DODGE_LINES));
    // Focus stays put (the ring hops with the control), so the next press retries the same control.
    return true;
  }

  hopOffset(s) {
    if (!s || !s.hop) return 0;
    const k = (this.t - s.hop.t) / 0.4;
    if (settings.reduced || k < 0 || k >= 1) { s.hop = null; return 0; }
    return Math.sin(k * Math.PI) * 26 * s.hop.dir;
  }

  // ---------- give it space ----------
  startSpace() {
    this.space = { left: TUNE.spaceDur, dur: TUNE.spaceDur, impatient: false };
    sfx.away();
    this.toast('Shh. Thistle needs a moment to itself.');
  }

  endSpace() {
    const s = this.space;
    this.space = null;
    this.spaceTimer = rand(TUNE.spaceMin, TUNE.spaceMax);
    if (s.impatient) {
      this.toast('Thistle turns back around, still a bit ruffled.');
    } else {
      this.bump(TUNE.spaceReward);
      this.quiet();
      sfx.right();
      this.setMood('happy');
      this.toast('Thistle turns back around, calmer. Thanks for waiting.');
    }
  }

  toggleMute() {
    toggleMute();
    this.toast(settings.muted ? 'Sound off' : 'Sound on');
  }

  bump(d) { this.meter = Math.max(0, Math.min(100, this.meter + d)); }
  // Penalties shrink while the room is upset, so dodges plus rising anger don't snowball.
  soft(d) { return this.upset() ? d * TUNE.upsetSoft : d; }
  // A quiet window after a good move: nothing new crops up for a little while.
  // A mood mix with a favourite item asks for it about half the time.
  pickWish() {
    const pool = ITEMS.filter((i) => i !== this.lastWish);
    const fav = this.mix && this.mix.wish;
    this.wish = fav && pool.includes(fav) && Math.random() < 0.5 ? fav : Phaser.Utils.Array.GetRandom(pool);
    this.wishAge = 0;
  }
  quiet() { this.quietUntil = Math.max(this.quietUntil || 0, this.t + TUNE.quietAfter); }
  setMood(m) { this.mood = m; this.moodUntil = this.t + 1.4; }

  toast(msg) {
    this.toastText.setText(msg).setAlpha(1);
    this.toastUntil = this.t + 2.2;
  }

  // ---------- cards ----------
  showCard(title, body, prompt, onDone, opts = {}) {
    this.hideCard();
    if (opts.title) { this.showTitle(title, body, prompt, onDone); return; }
    const c = this.add.container(0, 0).setDepth(100);
    c.add(this.add.rectangle(W / 2, H / 2, W, H, 0x120c18, 0.72));
    const panel = this.art ? menuPanelArt(this, 640, 280) : null;
    if (panel) {
      // The blow-up card uses the grumpy panel; the others the calm one.
      const grumpy = this.phase === 'blowup';
      panel.normal.setVisible(!grumpy);
      panel.grumpy.setVisible(grumpy);
      c.add([panel.normal, panel.grumpy]);
    } else c.add(this.add.rectangle(W / 2, H / 2, 640, 280, 0x2e2238, 0.96).setStrokeStyle(4, 0xffe36e));
    c.add(this.add.text(W / 2, H / 2 - 90, title, { fontFamily: FONT, fontSize: '40px', color: '#ffe36e', fontStyle: 'bold' }).setOrigin(0.5));
    c.add(this.add.text(W / 2, H / 2 - 10, body, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', align: 'center', wordWrap: { width: 580 }, lineSpacing: 6 }).setOrigin(0.5));
    c.add(this.add.text(W / 2, H / 2 + 100, prompt, { fontFamily: FONT, fontSize: '17px', color: '#c9b8d8', align: 'center', lineSpacing: 4 }).setOrigin(0.5));
    this.card = { c, onDone, title };
    this.cardShownAt = performance.now();
  }

  // M4 title screen. Uses Art Dev's titleBg / logo when the manifest has them, else a drawn stand-in
  // over the softly dimmed room. It is still a card (same keys, tap and settings as before).
  showTitle(title, body, prompt, onDone) {
    const c = this.add.container(0, 0).setDepth(100);
    const ta = this.art ? titleArt(this) : {};
    const ink = { fontFamily: FONT, color: '#ffffff', align: 'center', stroke: '#2a1a22', strokeThickness: 4 };
    // Art Dev's title: the dusk room, the logo plaque over the window rod, and a Start button on the rug.
    if (ta.bg) { c.add(this.add.image(0, 0, ta.bg).setOrigin(0).setScale(2)); this.gearText.setDepth(101); this.muteText.setDepth(101); } // keep the gear and mute visible over the opaque title
    else {
      c.add(this.add.rectangle(W / 2, H / 2, W, H, 0x1d1724, 0.5));
      const v = this.add.graphics();
      v.fillStyle(0x120c18, 0.55).fillRect(0, 0, W, 70).fillRect(0, H - 120, W, 120);
      c.add(v);
    }
    let logo;
    const art = !!ta.bg && !!ta.logo;
    if (ta.logo) {
      const L = ta.logoAt;
      logo = this.add.image((L.pos ? L.pos[0] : 240) * 2, (L.pos ? L.pos[1] : 42) * 2, ta.logo).setOrigin(L.origin[0] / L.frameWidth, L.origin[1] / L.frameHeight).setScale(2);
    } else {
      logo = this.add.text(W / 2, 150, title, { fontFamily: FONT, fontSize: '92px', color: '#ffe36e', fontStyle: 'bold', stroke: '#5a2a3a', strokeThickness: 12 }).setOrigin(0.5);
      logo.setShadow(0, 6, '#120c18', 0, true, true);
    }
    c.add(logo);
    if (!settings.reduced) this.tweens.add({ targets: logo, y: logo.y + 8, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const ty = art ? 160 : 232;
    c.add(this.add.text(W / 2, ty, 'A cozy game about a very prickly roommate', { ...ink, fontSize: '22px', color: '#fff7e0', strokeThickness: 5, fontStyle: 'italic' }).setOrigin(0.5));
    const bodyT = this.add.text(W / 2, art ? 222 : 300, body, { ...ink, fontSize: art ? '21px' : '20px', wordWrap: { width: art ? 560 : 640 }, lineSpacing: 8 }).setOrigin(0.5);
    // With the art, the prompt sits under the instructions on one soft backing, so it never covers Thistle on the rug.
    const artPrompt = art && ta.start ? this.add.text(W / 2, bodyT.getBounds().bottom + 10, prompt, { ...ink, fontSize: '18px', color: '#ffe9b8', lineSpacing: 2 }).setOrigin(0.5, 0) : null;
    if (art) { // a soft backing so the instructions read over the busy room
      const b = bodyT.getBounds();
      const bottom = artPrompt ? artPrompt.getBounds().bottom : b.bottom;
      const w = Math.max(b.width, artPrompt ? artPrompt.width : 0);
      c.add(this.add.rectangle(W / 2, (b.top + bottom) / 2, w + 48, bottom - b.top + 24, 0x120c18, 0.7));
    }
    c.add(bodyT);
    let pr;
    if (ta.start) {
      const B = ta.startAt;
      const btn = this.add.sprite((B.pos ? B.pos[0] : 240) * 2, (B.pos ? B.pos[1] : 250) * 2, ta.start, 1).setOrigin(B.origin[0] / B.frameWidth, B.origin[1] / B.frameHeight).setScale(2);
      // It starts focused (frame 1); a slow idle/focus swap draws the eye unless reduced motion is on.
      if (!settings.reduced) this.titlePulse = this.time.addEvent({ delay: 700, loop: true, callback: () => btn.active && btn.setFrame(btn.frame.name === 1 ? 0 : 1) });
      c.add(btn);
      pr = artPrompt || this.add.text(W / 2, 446, prompt, { ...ink, fontSize: '15px', color: '#ffe9b8', lineSpacing: 2, backgroundColor: '#120c1899', padding: { x: 8, y: 3 } }).setOrigin(0.5);
    } else {
      pr = this.add.text(W / 2, H - 60, prompt, { ...ink, fontSize: '18px', color: '#ffe9b8', lineSpacing: 4 }).setOrigin(0.5);
      if (!settings.reduced) this.tweens.add({ targets: pr, alpha: 0.55, duration: 1100, yoyo: true, repeat: -1 });
    }
    c.add(pr);
    this.card = { c, onDone, title, isTitle: true, art: !!(ta.bg || ta.logo || ta.start) };
    this.cardShownAt = performance.now();
  }


  hideCard() {
    if (this.titlePulse) { this.titlePulse.remove(); this.titlePulse = null; }
    this.gearText.setDepth(21); this.muteText.setDepth(21);
    if (this.card) { this.tweens.killTweensOf(this.card.c.list); this.card.c.destroy(); this.card = null; }
  }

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
    this.pausePanel = this.art ? menuPanelArt(this, 520, 300) : null;
    if (this.pausePanel) c.add([this.pausePanel.normal, this.pausePanel.grumpy]);
    else c.add(this.add.rectangle(W / 2, H / 2, 520, 300, 0x2e2238, 0.97).setStrokeStyle(4, 0xffe36e));
    c.add(this.add.text(W / 2, H / 2 - 110, 'Paused', { fontFamily: FONT, fontSize: '34px', color: '#ffe36e', fontStyle: 'bold' }).setOrigin(0.5));
    this.pauseMutter = this.add.text(W / 2, H / 2 - 76, '', { fontFamily: FONT, fontSize: '16px', color: '#ffb8a8', fontStyle: 'italic' }).setOrigin(0.5);
    c.add(this.pauseMutter);
    this.pauseRows = [
      { text: () => 'Resume', act: () => this.closePause() },
      { text: () => `Reduced shake and flash: ${settings.reduced ? 'On' : 'Off'}`, act: () => { settings.reduced = !settings.reduced; if (settings.reduced) this.cameras.main.resetFX(); saveSettings(); } },
      { text: () => `Sound: ${settings.muted ? 'Off' : 'On'}  (M)`, act: () => toggleMute() },
    ];
    this.pauseRows.forEach((r, i) => {
      r.btn = this.art ? menuBtnArt(this, W / 2, H / 2 - 40 + i * 54, 440, 40) : null;
      if (r.btn) c.add([r.btn.idle, r.btn.focus, r.btn.gIdle, r.btn.gFocus]);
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
    // An upset room mutters a mild line on the menu too (text only; it never moves the menu).
    this.pauseGrumpy = this.upset() || this.temper > 0;
    this.pauseMutter.setText(this.pauseGrumpy ? Phaser.Utils.Array.GetRandom(MENU_LINES) : '');
    if (this.pauseGrumpy) sfx.mutter();
    if (this.pausePanel) { this.pausePanel.normal.setVisible(!this.pauseGrumpy); this.pausePanel.grumpy.setVisible(this.pauseGrumpy); }
    this.drawPause();
    this.pauseBox.setVisible(true);
    for (const p of this.notePads) p.zone.input.enabled = false;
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
      const f = i === this.pauseFocus;
      if (r.btn) {
        // Art rows: the nine-slice button carries the highlight (grumpy set when the room is upset).
        const g = !!this.pauseGrumpy;
        r.btn.idle.setVisible(!g && !f); r.btn.focus.setVisible(!g && f);
        r.btn.gIdle.setVisible(g && !f); r.btn.gFocus.setVisible(g && f);
        r.obj.setBackgroundColor('#00000000');
        r.obj.setColor(f && !g ? '#2e2238' : '#ffffff');
        return;
      }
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
      else if (a === 'act' || a === 'space') { sfx.select(); this.pauseRows[this.pauseFocus].act(); }
      return;
    }
    if (a === 'back' && !this.breath && !this.hum) { this.openPause(); return; }
    if (this.card) { if ((a === 'act' || a === 'space') && this.cardReady()) this.closeCard(); return; }
    if (this.breath) {
      // While breathing, act/Z are the hold input; Back leaves the exercise (Esc again pauses).
      if (a === 'back') this.stopBreath('Breathing stopped.');
      return;
    }
    if (this.hum) {
      // While humming, directions and 1-4 are the notes; Back leaves the round.
      if (a === 'back') this.endHum(false, 'Humming stopped.');
      else if (a in NOTE_DIRS) this.humPress(NOTE_DIRS[a]);
      return;
    }
    // M5: in play, Space is the Breathe key (as its label says), so it can never re-offer the last item clicked.
    if (a === 'space' && (this.actLock || this.t - (this.breathEndAt ?? -99) < 0.35)) return; // a late Space as a breath ends doesn't start another
    if (a === 'breathe' || a === 'space') { this.startBreath(); return; }
    if (a === 'hum') { this.startHum(); return; }
    if (a === 'act') {
      if (this.actLock || this.t - (this.breathEndAt ?? -99) < 0.35) return;
      if (this.tryDodge(this.focus)) return;
      this.dodgedLast = false;
      this.spots[this.focus].act();
      return;
    }
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') this.moveFocus(a);
  }

  // ---------- simulation ----------
  update(time, delta) {
    if (this.actLock && !this.ctl.held()) this.actLock = false;
    for (const a of this.ctl.poll(time)) this.handle(a);
    if (this.paused) { this.drawPause(); allLoopsOff(); return; }
    const dt = Math.min(delta / 1000, 0.1);
    this.t += dt;
    if (this.phase === 'play') this.simulate(dt);
    const live = this.phase === 'play' && !this.card;
    setBuzz(live && this.irritants.lamp);
    // The faucet runs Audio Dev's drip bed; without the file it falls back to a synth drip every 1.1 s.
    if (hasLoop('dripLoop')) setLoop('dripLoop', live && this.irritants.faucet);
    else if (live && this.irritants.faucet && this.t >= this.dripAt) { sfx.drip(); this.dripAt = this.t + 1.1; }
    this.render();
  }

  simulate(dt) {
    if (this.meter >= 100) { this.blowUp(); return; } // an item penalty can fill it between frames
    if (this.breath) this.stepBreath(dt);
    if (this.hum) this.stepHum(dt);
    if (this.meter >= 100) { this.blowUp(); return; }
    if (this.temper > 0 && this.t - this.temperAt > TUNE.temperDecay) { this.temper -= 1; this.temperAt = this.t; }
    if (this.upset() && this.t >= this.nextGrumble) {
      this.nextGrumble = this.t + TUNE.grumbleEvery;
      this.shakeScreen(220, 0.002 + 0.0012 * this.temper);
      sfx.mutter();
    }
    const running = IRRITANTS.filter((k) => this.irritants[k]).length;
    // M5: late-day ease (0 before lateAfter, 1 at lateAfter + lateRamp).
    const late = Math.min(1, Math.max(0, (this.dayT - TUNE.lateAfter) / TUNE.lateRamp));
    let rate = (running * TUNE.irritantRate + (this.wish ? TUNE.wishRate : 0)) * (1 - late * (1 - TUNE.lateFloor));
    // While Thistle has turned away, or is breathing with you, it tunes the room out and settles on its own.
    if (this.space || this.breath || this.hum) rate = -TUNE.calmRate;
    else if (rate === 0) rate = -TUNE.calmIdle * (1 + late * (TUNE.lateIdle - 1)); // M4: nothing pending, so Thistle settles faster on its own
    // Day clock: the light moves toward dusk with time and with how far Thistle has calmed today. It never goes back.
    this.dayT += dt;
    const calmK = (this.dayStartMeter - this.meter) / Math.max(1, this.dayStartMeter - TUNE.drowsyAt);
    this.dusk = Math.max(this.dusk, Math.min(1, Math.max(this.dayT / TUNE.dayLen, calmK)));
    this.bump(rate * dt);
    if (this.meter >= 100) { this.blowUp(); return; }

    if (this.space) {
      this.space.left -= dt;
      if (this.space.left <= 0) this.endSpace();
      this.calmHold = 0;
      return; // nothing new starts while Thistle wants space
    }

    const drowsy = this.meter < TUNE.drowsyAt;
    // Breathing is a focused moment: new irritants and wants wait for it to finish.
    const tick = this.breath || this.hum || this.t < this.quietUntil ? 0 : drowsy ? dt * 0.5 : dt;
    if (!this.breath && !this.hum && !this.wish && this.meter >= TUNE.spaceAt) {
      this.spaceTimer -= dt;
      if (this.spaceTimer <= 0) { this.startSpace(); return; }
    }
    this.spawnTimer -= tick;
    if (this.spawnTimer <= 0 && this.t - this.lastActionT < TUNE.actionQuiet) {
      this.spawnTimer = TUNE.actionQuiet; // don't pile a new irritant onto the player's last move
    }
    if (this.spawnTimer <= 0) {
      const cap = progress.day < TUNE.earlyDays ? TUNE.maxIrritantsEarly : IRRITANTS.length;
      const off = IRRITANTS.filter((k) => !this.irritants[k]);
      if (off.length && running < cap) {
        const k = Phaser.Utils.Array.GetRandom(off);
        this.irritants[k] = true;
        if (k === 'faucet') sfx.drip(); else if (k === 'lamp') sfx.flyStart(); else sfx.irritant();
        this.toast(STARTED[k]);
      }
      this.spawnTimer = this.spawnGap();
    }
    if (this.wish) this.wishAge += dt;
    if (!this.wish) {
      this.wishTimer -= tick;
      if (this.wishTimer <= 0 && this.t >= (this.quietUntil || 0)) { // no new wish during the quiet window after a fix
        this.pickWish();
      }
    }
    if (this.meter <= TUNE.sleepAt && running === 0 && !this.wish && !this.breath && !this.hum) {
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

    this.drawLight(); // before the room art, so every sprite uses this frame's light tint
    this.drawIrritants();
    this.drawThistle();
    this.drawBreath();
    this.drawHum();
    this.drawSleepy();
    this.drawDodges();
    this.drawButtons();
    this.drawHud();
    this.drawRing();
    this.muteText.setText(settings.muted ? '\ud83d\udd07' : '\ud83d\udd0a');
    if (this.t > this.toastUntil) this.toastText.setAlpha(Math.max(0, this.toastText.alpha - 0.05));
  }

  // The day's light: a multiply wash from warm morning through white midday to dusk, then night when asleep.
  dayPart() {
    let i = 0;
    while (i < LIGHT.length - 1 && this.dusk >= LIGHT[i + 1][0] - 0.0001) i++;
    return LIGHT[i][2];
  }

  lightColor(k) {
    for (let i = 0; i < LIGHT.length - 1; i++) {
      const [a, ca] = LIGHT[i];
      const [b, cb] = LIGHT[i + 1];
      if (k <= b) return mix(ca, cb, (k - a) / (b - a));
    }
    return LIGHT[LIGHT.length - 1][1];
  }

  drawLight() {
    const k = this.dusk;
    // Art mode tints the room sprites with the light (see artmode.js); the drawn room uses a multiply layer.
    this.lightTint = this.lightColor(k);
    this.light.setVisible(!this.art);
    if (!this.art) this.light.setFillStyle(this.lightTint);
    this.lightK = k;
    // The lamp comes on as the light fades (if it isn't the broken, buzzing one).
    const g = this.lampGlow;
    const on = Math.max(0, (k - 0.6) / 0.4);
    g.setVisible(on > 0);
    if (on > 0) {
      const [lx, ly] = this.art ? [ART_SPOTS.lamp[0], ART_SPOTS.lamp[1] - 20] : [300, 205];
      const flick = this.irritants && this.irritants.lamp && !settings.reduced ? 0.7 + 0.3 * Math.abs(Math.sin(this.t * 11)) : 1;
      g.setPosition(lx, ly).setAlpha(on * flick);
    }
    this.dayText.setText(this.phase === 'play' || this.phase === 'sleep' ? `${k >= 1 ? '\u263e' : '\u2600'} ${this.dayPart()}` : '');
    // The room bed speeds up a little as the meter rises.
    musicRate(this.phase === 'play' ? 1 + Math.max(0, this.meter - 30) / 70 * 0.06 : 1);
    musicUpset(this.phase === 'play' ? Math.max(0, Math.min(1, (this.meter - 50) / 40)) : 0);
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
    const away = !!this.space && this.phase === 'play';
    const chest = this.breath ? this.breathK() : 0;
    if (this.art) {
      const breathStage = this.breath && this.phase === 'play' ? this.breath.stage : null;
      const humming = !!this.hum && this.hum.stage === 'listen' && this.phase === 'play';
      drawThistleArt(this, { x: x + lean, y, lean, sleep, blow, mood, wish, away, chest, breathStage, humming, sleepy: this.sleepy() });
      this.drawCues(g, x + lean, y - 46, wish, reduced, t);
      const tell = this.artObj.tell;
      if (tell) tell.setVisible(away);
      if (away) this.drawAway(g, tell ? tell.x : x, tell ? tell.y - 22 : y - 100, !!tell);
      return;
    }
    // breathing (the breath exercise swells the chest in time with the ring)
    let breathe = sleep ? Math.sin(t * 1.6) * 3 : Math.sin(t * 2.4) * 1.5;
    if (this.breath) breathe = chest * 10;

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
    if (away) { // back view: no face, just prickles and a thought cloud
      g.fillStyle(dark);
      for (let i = 0; i < 5; i++) g.fillTriangle(bx - 30 + i * 15, y - 4, bx - 22 + i * 15, y - 4, bx - 26 + i * 15, y - 18);
      this.drawAway(g, x, y - 70);
      return;
    }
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

  // "Needs space" tell: a grey thought cloud with a countdown arc that empties as the moment passes.
  drawAway(g, x, y, artTell = false) {
    const s = this.space;
    if (!s) return;
    if (!artTell) g.fillStyle(0xdcd6e4, 0.95).fillCircle(x - 18, y, 14).fillCircle(x, y - 6, 18).fillCircle(x + 20, y, 14).fillRect(x - 18, y, 38, 14);
    g.fillStyle(0x6b5d7a);
    if (!artTell) for (let i = -1; i <= 1; i++) g.fillCircle(x + i * 11, y + 2, 3.5);
    const k = Math.max(0, s.left / s.dur);
    g.lineStyle(5, 0xffffff, 0.9);
    g.beginPath();
    g.arc(x + 1, y + 1, 32, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2, false);
    g.strokePath();
  }

  drawBreath() {
    const g = this.breathG;
    g.clear();
    const b = this.breath;
    const on = !!b && this.phase === 'play';
    if (this.art) drawGetReadyArt(this, on ? b.left : 0, on && b.stage === 'ready');
    if (!on) { this.breathText.setVisible(false); if (this.art) drawBreathRingArt(this, 0, true, false); return; }
    const [x, y] = this.art ? [ART_THISTLE[0], ART_THISTLE[1] - 46] : [480, 405];
    // During the lead-in the ring pulses gently so the player can find it before the first breath.
    const k = b.stage === 'ready' ? (settings.reduced ? 0.1 : 0.1 + 0.08 * Math.sin(this.t * 4)) : this.breathK();
    const want = b.stage === 'in';
    const ok = b.stage === 'ready' || this.ctl.held() === want;
    if (!(this.art && drawBreathRingArt(this, k, ok, true))) {
      // guide ring (target size) and the live ring
      g.lineStyle(3, 0xffffff, 0.35).strokeCircle(x, y, 128);
      g.lineStyle(7, ok ? 0x8ee6a0 : 0xffb86b, 0.95).strokeCircle(x, y, 58 + k * 70);
    }
    const strip = this.art && this.artObj.getReady;
    const label = b.stage === 'ready' ? (strip ? 'Hold when the ring grows' : `${BREATH_MSG.ready}  ${Math.max(1, Math.ceil(b.left))}`) : BREATH_MSG[b.stage];
    this.breathText.setVisible(true).setText(`${label}   (${Math.min(b.cycle + 1, TUNE.breathCycles)}/${TUNE.breathCycles})`).setPosition(x, y - 150);
  }

  // On-screen Breathe and Wait buttons (pills that don't shake with the furniture).
  drawButtons() {
    const g = this.btnG;
    g.clear();
    const pressed = { breathe: !!this.breath && this.ctl.held(), wait: this.t - this.waitPressAt < 0.18 };
    if (this.art && drawButtonsArt(this, pressed, this.phase === 'play' && this.upset())) {
      // Art buttons carry icons; a small label above says what they do.
      for (const s of this.spots.filter((x) => x.btn && !x.plain)) {
        let text = s.id === 'breathe' ? (this.breath ? 'Hold with the ring' : 'Breathe (Z / Space)') : (this.space ? 'Wait it out' : '');
        this.btnText[s.id].setText(text);
      }
      this.drawPill(this.spotById('hum'));
      return;
    }
    for (const s of this.spots.filter((x) => x.btn)) {
      if (s.plain) { this.drawPill(s); continue; }
      let fill = 0xf3e6c8;
      let text = s.id === 'breathe' ? 'Breathe' : 'Wait';
      if (s.id === 'breathe' && this.breath) { fill = this.ctl.held() ? 0x8ee6a0 : 0xffe9a8; text = 'Hold'; }
      if (s.id === 'wait' && this.space) fill = 0xd8d0f0;
      g.fillStyle(0x1d1724, 0.55).fillRoundedRect(s.x - s.w / 2 + 3, s.y - s.h / 2 + 4, s.w, s.h, 18);
      g.fillStyle(fill, 0.97).fillRoundedRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, 18);
      g.lineStyle(3, 0x2e2238, 0.9).strokeRoundedRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, 18);
      this.btnText[s.id].setText(text);
    }
  }

  // The Hum button: a drawn pill (no art for it yet), shifted while it dodges.
  drawPill(s) {
    const g = this.btnG;
    const x = s.x + this.hopOffset(s);
    const ready = this.t >= this.humReadyAt;
    const fill = this.hum ? 0xe8d4ff : ready ? 0xf3e6c8 : 0xcfc6b4;
    g.fillStyle(0x1d1724, 0.55).fillRoundedRect(x - s.w / 2 + 3, s.y - s.h / 2 + 4, s.w, s.h, 18);
    g.fillStyle(fill, 0.97).fillRoundedRect(x - s.w / 2, s.y - s.h / 2, s.w, s.h, 18);
    g.lineStyle(3, 0x2e2238, 0.9).strokeRoundedRect(x - s.w / 2, s.y - s.h / 2, s.w, s.h, 18);
    this.btnText[s.id].setText(this.hum ? 'Humming' : 'Hum (H)').setPosition(x, s.y);
  }

  // Humming Simon pads: Thistle lights them while humming, then you echo.
  drawHum() {
    const g = this.humG;
    g.clear();
    const h = this.phase === 'play' ? this.hum : null;
    for (const p of this.notePads) { p.label.setVisible(!!h); p.zone.input.enabled = !!h && !this.paused && h.stage === 'echo'; }
    const artNotes = this.art && drawNotesArt(this, !!h, h ? h.lit : -1);
    const glow = this.humGlow;
    glow.clear();
    if (!h) return;
    // M4: a bright halo on the lit note (Art Dev's glow sprite in art mode, else a drawn one).
    if (h.lit >= 0 && !(artNotes && this.artObj.glows)) {
      const p = this.notePads[h.lit];
      const fade = Math.min(1, h.litLeft / 0.2);
      glow.fillStyle(NOTE_COL[h.lit], 0.35 * fade).fillCircle(p.x, p.y, 46);
      glow.fillStyle(NOTE_COL[h.lit], 0.5 * fade).fillCircle(p.x, p.y, 34);
      glow.fillStyle(0xffffff, 0.45 * fade).fillCircle(p.x, p.y, 18);
    }
    if (!artNotes) this.notePads.forEach((p, n) => {
      const lit = h.lit === n;
      const r = lit ? 30 : 24;
      g.fillStyle(0x1d1724, 0.5).fillCircle(p.x + 2, p.y + 3, r);
      g.fillStyle(NOTE_COL[n], lit ? 1 : 0.5).fillCircle(p.x, p.y, r);
      g.lineStyle(3, lit ? 0xffffff : 0x2e2238, 0.9).strokeCircle(p.x, p.y, r);
    });
    const msg = h.stage === 'listen' ? 'Listen to Thistle hum...' : `Your turn: hum it back  (${h.i}/${h.seq.length})`;
    const mx = this.notePads.reduce((t, p) => t + p.x, 0) / this.notePads.length;
    const my = Math.min(...this.notePads.map((p) => p.y));
    this.breathText.setVisible(true).setText(msg).setPosition(artNotes ? mx : this.notePads[0].x, my - (artNotes ? 46 : 56));
  }

  // A visible "getting sleepy" cue as Thistle nears sleep: a slow drifting z and a softer caption.
  sleepy() {
    return this.phase === 'play' && this.meter <= TUNE.drowsyAt && !this.space && !this.breath && !this.hum;
  }

  drawSleepy() {
    const on = this.sleepy();
    const zArt = this.artObj && this.artObj.sleepyZ;
    if (zArt) { // Art Dev's big floating Z; the text z stays as the drawn fallback
      this.sleepyZ.setVisible(false);
      zArt.setVisible(on);
      if (!this.sleepyHalo) this.sleepyHalo = this.add.sprite(zArt.x, zArt.y, zArt.texture.key, 0).setOrigin(zArt.originX, zArt.originY).setScale(zArt.scaleX * 1.14).setDepth(zArt.depth - 0.05).setTintFill(0xfff4dc).setVisible(false);
      if (!on) { zArt.anims.stop(); this.sleepyHalo.setVisible(false); return; }
      const near = 1 - Math.max(0, (this.meter - TUNE.sleepAt) / (TUNE.drowsyAt - TUNE.sleepAt));
      if (this.reducedNow()) { zArt.anims.stop(); zArt.setFrame(0); } else if (!zArt.anims.isPlaying) zArt.play('sleepyZ');
      // M5: a deep indigo Z on a soft cream halo reads against the daytime wall (it was grey-white).
      zArt.setTint(0x35285f).setAlpha(0.85 + 0.15 * near);
      const halo = this.sleepyHalo;
      if (halo) halo.setVisible(true).setPosition(zArt.x, zArt.y).setFrame(zArt.frame.name).setAlpha(0.75 * zArt.alpha);
      this.sleepyFs = 56; // the art glyph is 28 art px tall, 56 at 2x
      return;
    }
    this.sleepyZ.setVisible(on);
    if (!on) return;
    const [x, y] = this.art ? [ART_THISTLE[0] + 34, ART_THISTLE[1] - 96] : [520, 330];
    const near = 1 - Math.max(0, (this.meter - TUNE.sleepAt) / (TUNE.drowsyAt - TUNE.sleepAt));
    const k = settings.reduced ? 0.5 : (this.t * 0.4) % 1;
    this.sleepyZ.setPosition(x + k * 10, y - k * 24).setAlpha((0.75 + 0.25 * near) * (settings.reduced ? 1 : 1 - k * 0.4))
;
    const fs = 30 + Math.round(near * 14);
    if (fs !== this.sleepyFs) { this.sleepyFs = fs; this.sleepyZ.setFontSize(fs); }
  }

  // Little whoosh marks where a control just dodged.
  drawDodges() {
    const g = this.dodgeG;
    g.clear();
    for (const s of this.spots) {
      const off = this.hopOffset(s);
      if (!off) continue;
      g.lineStyle(3, 0xffffff, 0.8);
      for (let i = -1; i <= 1; i++) g.lineBetween(s.x - Math.sign(off) * 10, s.y + i * 10, s.x - off * 0.6 - Math.sign(off) * 10, s.y + i * 10);
      if (this.art && this.artObj.items) {
        const idx = ITEMS.indexOf(s.id);
        if (idx >= 0) this.artObj.items[idx].x = s.x + off;
      }
    }
    if (this.art && this.artObj.items) ITEMS.forEach((id, idx) => { const s = this.spotById(id); if (!this.hopOffset(s)) this.artObj.items[idx].x = s.x; });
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
      if (this.space) cap = 'Thistle turned away. Give it space: wait it out.';
      else if (this.breath || this.hum) cap = '';
      else if (this.wish) cap = TELLS[this.wish];
      else if (this.calmHold > 0) cap = "Thistle's eyes are getting heavy...";
      else if (this.sleepy()) cap = 'Thistle is getting sleepy...';
    } else if (this.phase === 'sleep') cap = 'Snore...';
    this.caption.setText(cap).setVisible(!!cap);
    // In the art layout the toast sits under the caption, so a two-line caption pushes it down.
    if (this.art) this.toastText.setY(cap ? this.caption.y + this.caption.height + 8 : this.caption.y);
  }

  // ---------- QA hooks ----------
  // Only with ?qa in the URL, so the shipped page carries no test hooks.
  exposeHooks() {
    if (!QA) return;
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
        breath: scene.breath ? { stage: scene.breath.stage, cycle: scene.breath.cycle, left: scene.breath.left } : null,
        space: scene.space ? { left: scene.space.left, impatient: scene.space.impatient } : null,
        hum: scene.hum ? { stage: scene.hum.stage, seq: scene.hum.seq.slice(), i: scene.hum.i } : null,
        humReadyIn: Math.max(0, scene.humReadyAt - scene.t), temper: scene.temper, upset: scene.upset(),
        dodges: scene.dodgeCount, shakes: scene.shakeCount, sleepy: scene.sleepy(),
        pauseMutter: scene.pauseMutter.text,
        held: scene.ctl.held(), thistleKey: scene.artObj ? scene.artObj.thistle.texture.key : null,
        artM3: scene.artObj ? {
          notes: scene.artObj.notes ? scene.artObj.notes.map((n) => ({ v: n.visible, f: n.frame.name, x: n.x, y: n.y })) : null,
          getReady: scene.artObj.getReady ? { v: scene.artObj.getReady.visible, f: scene.artObj.getReady.frame.name } : null,
          btnBreath: scene.artObj.btn ? scene.artObj.btn.breathe.texture.key : null,
          pauseGrumpy: scene.pausePanel ? scene.pausePanel.grumpy.visible : null,
          menuArt: !!scene.pausePanel,
        } : null,
        m4: {
          dusk: scene.dusk, dayPart: scene.dayPart(), light: scene.lightTint, lightLayer: scene.light.visible, bgTint: scene.artObj ? scene.artObj.bg.tintTopLeft : null, dayT: scene.dayT,
          mix: scene.mix ? scene.mix.id : null, quietIn: Math.max(0, (scene.quietUntil || 0) - scene.t),
          actLock: !!scene.actLock, title: scene.card ? !!scene.card.isTitle : false, titleArt: scene.card ? !!scene.card.art : false,
          humLit: scene.hum ? scene.hum.lit : -1, sleepyFs: scene.sleepyZ.visible || (scene.artObj && scene.artObj.sleepyZ && scene.artObj.sleepyZ.visible) ? scene.sleepyFs : 0,
          sleepyArt: !!(scene.artObj && scene.artObj.sleepyZ), humGlowArt: !!(scene.artObj && scene.artObj.glows),
          humGlowLit: scene.artObj && scene.artObj.glows ? scene.artObj.glows.findIndex((g) => g.visible) : -1,
          window: scene.artObj ? scene.artObj.window.texture.key : null,
          dayText: scene.dayText.text,
        },
      }),
      setMeter: (v) => { scene.meter = v; },
      setWish: (w) => { scene.wish = w; },
      setIrritant: (k, on) => { scene.irritants[k] = on; },
      freeze: () => { scene.spawnTimer = 1e9; scene.wishTimer = 1e9; scene.spaceTimer = 1e9; },
      startSpace: () => scene.startSpace(),
      setSpaceTimer: (v) => { scene.spaceTimer = v; },
      setTemper: (v) => { scene.temper = v; scene.temperAt = scene.t; },
      setDodge: (p) => { scene.dodgeForce = p; scene.lastDodge = -99; scene.dodgedLast = false; },
      startHum: () => scene.startHum(),
      humPress: (n) => scene.humPress(n),
      setDusk: (v) => { scene.dusk = v; },
      setDayT: (v) => { scene.dayT = v; },
    };
  }
}
