// Art Dev's M1, M2 and M3 sprites (assets/manifest.json, art space 480x270 shown at 2x).
// The room falls back to the shapes drawn in code when the manifest is missing.
const S = 2;

// Hotspot boxes in game pixels [cx, cy, w, h] for the art layout.
export const ART_SPOTS = {
  window: [528, 146, 164, 180],
  lamp: [358, 264, 90, 112],
  faucet: [784, 284, 72, 84],
  snack: [656, 496, 60, 60],
  blanket: [736, 496, 60, 60],
  toy: [816, 496, 60, 60],
  breathe: [96, 500, 128, 56],
  wait: [240, 500, 128, 56],
  hum: [384, 500, 128, 56],
};
export const ART_THISTLE = [528, 476];
const ITEM_KEY = { snack: 'itemSnack', blanket: 'itemBlanket', toy: 'itemToy' };

export function loadArt(scene) {
  const m = scene.cache.json.get('manifest');
  if (!m || !m.sprites) return null;
  for (const [k, v] of Object.entries(m.sprites)) {
    scene.load.spritesheet(k, `assets/${v.file}`, { frameWidth: v.frameWidth, frameHeight: v.frameHeight });
  }
  return m;
}

// Swap a sprite to a looping anim or a still frame without restarting it every frame.
function look(spr, key, animate, frame = 0) {
  if (animate && spr.scene.anims.exists(key)) {
    if (!spr.anims.isPlaying || spr.anims.currentAnim.key !== key) spr.play(key);
  } else if (spr.anims.isPlaying || spr.texture.key !== key || spr.frame.name !== frame) {
    spr.anims.stop();
    spr.setTexture(key, frame);
  }
}

export function buildArt(scene) {
  const m = scene.art;
  for (const [k, v] of Object.entries(m.sprites)) {
    if (!scene.textures.exists(k)) continue;
    scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (v.frames > 1 && v.fps && !scene.anims.exists(k)) {
      scene.anims.create({ key: k, frames: scene.anims.generateFrameNumbers(k, { start: 0, end: v.frames - 1 }), frameRate: v.fps, repeat: -1 });
    }
  }
  const at = (k) => m.sprites[k].pos.map((p) => p * S);
  const a = {};
  a.bg = scene.add.image(0, 0, 'roomBg').setOrigin(0).setScale(S);
  a.window = scene.add.sprite(...at('windowBright'), 'windowBright').setOrigin(0).setScale(S);
  a.lamp = scene.add.sprite(...at('lampBuzz'), 'lampBuzz').setOrigin(0).setScale(S);
  a.faucet = scene.add.sprite(...at('faucetDrip'), 'faucetDrip').setOrigin(0).setScale(S);
  a.items = Object.entries(ITEM_KEY).map(([id, key]) => scene.add.image(ART_SPOTS[id][0], ART_SPOTS[id][1], key).setScale(S));
  scene.furn.addAt([a.bg, a.window, a.lamp, a.faucet, ...a.items], 0);

  const [tx, ty] = ART_THISTLE;
  a.thistle = scene.add.sprite(tx, ty, 'thistleCalm').setOrigin(28 / 56, 45 / 48).setScale(S).setDepth(6);
  a.bubble = scene.add.image(tx + 14 * S, ty - 62 * S, 'wantBubble').setOrigin(6 / 38, 38 / 40).setScale(S).setDepth(8).setVisible(false);
  a.bubbleItem = scene.add.image(0, 0, 'itemSnack').setScale(S).setDepth(9).setVisible(false);
  const bl = a.bubble.getTopLeft();
  a.bubbleItem.setPosition(bl.x + (7 + 12) * S, bl.y + (4 + 12) * S);

  // Meter: the art frame at 3x so it reads from the couch, fill cropped by the level.
  const MS = 3;
  a.meterX = 20;
  a.meterY = 12;
  a.meterFrame = scene.add.image(a.meterX, a.meterY, 'meterFrame').setOrigin(0).setScale(MS).setDepth(18);
  const [fx, fy, fw, fh] = m.sprites.meterFrame.fillRect;
  a.fill = { x: a.meterX + fx * MS, y: a.meterY + fy * MS, w: fw * MS, h: fh * MS, srcW: fw };
  a.meterFill = scene.add.image(a.fill.x, a.fill.y, 'meterFill').setOrigin(0).setScale(MS).setDepth(19);
  // M2: breathing poses, the breath ring on Thistle's chest, the "needs space" tell and the floor buttons.
  // Each is optional, so an older manifest still runs with the drawn fallbacks.
  const has = (k) => scene.textures.exists(k) && m.sprites[k];
  a.breathPoses = has('thistleInhale') && has('thistleExhale');
  if (has('thistleAway')) a.awayKey = 'thistleAway';
  if (has('breathRing')) a.breathRing = scene.add.sprite(tx, ty - 17 * S, 'breathRing', 0).setScale(S).setDepth(7).setVisible(false);
  if (has('tellSpace')) {
    const [ox, oy] = m.sprites.tellSpace.tellOffset || [0, -50];
    a.tell = scene.add.image(tx + ox * S, ty + oy * S, 'tellSpace').setOrigin(12 / 24, 23 / 24).setScale(S).setDepth(8).setVisible(false);
  }
  if (has('btnBreath') && has('btnWait')) {
    a.btn = {
      breathe: scene.add.sprite(...at('btnBreath'), 'btnBreath', 0).setOrigin(0).setScale(S).setDepth(24),
      wait: scene.add.sprite(...at('btnWait'), 'btnWait', 0).setOrigin(0).setScale(S).setDepth(24),
    };
  }
  // M3: hum notes on the wainscot, humming and sleepy Thistle, grumpy floor buttons, the Get Ready strip.
  if (has('humNotes')) {
    const pos = m.sprites.humNotes.positions || [[212, 138], [248, 138], [284, 138], [320, 138]];
    a.notes = pos.map(([x, y], n) => scene.add.sprite((x + 16) * S, (y + 16) * S, 'humNotes', 2 * n).setScale(S).setDepth(8).setVisible(false));
  }
  if (has('thistleHum')) a.humKey = 'thistleHum';
  if (has('thistleSleepy')) a.sleepyKey = 'thistleSleepy';
  a.grumpyBtns = has('btnBreathGrumpy') && has('btnWaitGrumpy');
  // M4: the bigger sleepy Z and a halo behind lit hum notes (each optional).
  if (has('sleepyZ')) a.sleepyZ = scene.add.sprite(tx + 16 * S, ty - 50 * S, 'sleepyZ', 0).setOrigin(16 / 32, 72 / 80).setScale(S).setDepth(11).setVisible(false);
  if (has('humGlow') && a.notes) a.glows = a.notes.map((n) => scene.add.sprite(n.x, n.y, 'humGlow', 0).setScale(S).setDepth(7.9).setVisible(false));
  a.dayWindows = ['windowMorning', 'windowAfternoon', 'windowDusk', 'windowNight'].every(has);
  if (has('getReady')) {
    const [gx, gy] = m.sprites.getReady.pos;
    a.getReady = scene.add.sprite(gx * S, gy * S, 'getReady', 0).setOrigin(100 / 200, 28 / 56).setScale(S).setDepth(23).setVisible(false);
  }
  a.menu = has('menuPanel') && has('menuPanelGrumpy') && has('menuBtn') && has('menuBtnGrumpy');
  a.ring = scene.add.nineslice(0, 0, 'focusRing', 0, 48, 48, 14, 14, 14, 14).setDepth(40).setScale(S);
  scene.artObj = a;
}

// Multiplies two 0xRRGGBB tints channel by channel (the day light on top of a mood tint).
export function mulTint(a, b) {
  const ch = (sh) => Math.round((((a >> sh) & 255) * ((b >> sh) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const DAY_WINDOW = { Morning: 'windowMorning', Midday: 'windowBright', Afternoon: 'windowAfternoon', Dusk: 'windowDusk', Night: 'windowNight' };

export function drawRoomArt(scene, live) {
  const a = scene.artObj;
  const reduced = scene.reducedNow();
  const ir = scene.irritants;
  const m = scene.meter / 100;
  // Wall tint: the flattened BG multiplies toward a warm red as the meter rises.
  const C = Phaser.Display.Color;
  const tint = C.Interpolate.ColorWithColor(C.ValueToColor(0xffffff), C.ValueToColor(0xff8a7a), 1000, Math.round(Math.min(1, m * 0.9) * 1000));
  // M4: the day's light is folded into the same tint (cheaper than a full-screen multiply layer).
  const tc = mulTint(C.GetColor(tint.r, tint.g, tint.b), scene.lightTint ?? 0xffffff);
  // Same room-mood tint on the background and the overlays sitting on it.
  for (const o of [a.bg, a.lamp, a.faucet]) o.setTint(tc);
  // M4: the open window shows the time of day (its own colours, so it only takes the mood tint).
  const open = ir.window ? (a.dayWindows ? DAY_WINDOW[scene.dayPart()] || 'windowBright' : 'windowBright') : 'windowDrawn';
  look(a.window, open, false);
  a.window.setTint(open === 'windowBright' || open === 'windowDrawn' ? tc : C.GetColor(tint.r, tint.g, tint.b));
  // The lamp flicker is a flash, so reduced mode holds the dim frame instead.
  if (ir.lamp) look(a.lamp, 'lampBuzz', live && !reduced, 1);
  else look(a.lamp, 'lampFixed', false);
  if (ir.faucet) look(a.faucet, 'faucetDrip', live);
  else look(a.faucet, 'faucetFixed', false);
}

export function drawThistleArt(scene, p) {
  const a = scene.artObj;
  let key = 'thistleCalm';
  if (p.sleep) key = 'thistleAsleep';
  else if (p.mood === 'frown') key = 'thistleFrown';
  else if (p.mood === 'happy') key = 'thistleCalm';
  // Same bands as the meter text: Calm, then bristling prickles, then angry only when Boiling.
  else if (p.blow || scene.meter >= 85) key = 'thistleAngry';
  else if (scene.meter >= 30) key = 'thistleBristle';
  let chest = p.chest || 0;
  // Breathing: the inhale strip runs with the growing ring and the exhale strip with the shrinking one.
  if (p.breathStage && a.breathPoses && !p.sleep && !p.blow) {
    const f = (k) => Math.min(5, Math.floor(k * 6));
    if (p.breathStage === 'in') look(a.thistle, 'thistleInhale', false, f(chest));
    else if (p.breathStage === 'out') look(a.thistle, 'thistleExhale', false, f(1 - chest));
    else look(a.thistle, 'thistleInhale', false, 0);
    chest = 0;
  } else if (p.humming && a.humKey && !p.sleep && !p.blow) {
    look(a.thistle, a.humKey, !scene.paused && !scene.reducedNow(), 0);
  } else if (p.sleepy && a.sleepyKey && !p.wish && !p.mood) {
    look(a.thistle, a.sleepyKey, !scene.paused && !scene.reducedNow(), 0);
  } else if (p.away && a.awayKey) {
    look(a.thistle, a.awayKey, !scene.paused && !scene.reducedNow());
  } else {
    look(a.thistle, key, !scene.paused);
  }
  a.thistle.setPosition(p.x, p.y).setAngle(p.lean ? 7 : 0);
  // Without the breathing poses the chest swells with the ring; without the away pose Thistle flips and greys.
  a.thistle.setScale(S * (1 + chest * 0.08), S * (1 + chest * 0.12));
  const flipAway = !!p.away && !a.awayKey;
  a.thistle.setFlipX(flipAway);
  const base = flipAway ? 0xb8b0c4 : p.wish === 'blanket' ? 0xb8ccff : 0xffffff;
  const lit = mulTint(base, scene.lightTint ?? 0xffffff);
  if (lit === 0xffffff) a.thistle.clearTint(); else a.thistle.setTint(lit);
  // After a while, a thought bubble spells out the want for anyone who missed the posture tell.
  // M5: hidden during a hum round, where it would sit on the note pads.
  const showBubble = !!p.wish && scene.wishAge >= scene.tune.hintAfter && !scene.hum;
  a.bubble.setVisible(showBubble);
  a.bubbleItem.setVisible(showBubble);
  if (showBubble) a.bubbleItem.setTexture(ITEM_KEY[p.wish]);
}

export function drawMeterArt(scene) {
  const a = scene.artObj;
  const lvl = Math.max(0, Math.min(1, scene.meter / 100));
  a.meterFill.setCrop(0, 0, a.fill.srcW * lvl, 8).setVisible(lvl > 0);
  const g = scene.hud;
  const sx = a.fill.x + a.fill.w * (scene.tune.sleepAt / 100);
  g.fillStyle(0xffffff, 0.95).fillRect(sx - 1, a.fill.y - 5, 3, a.fill.h + 10);
}

export function drawRingArt(scene, s, visible) {
  const a = scene.artObj;
  a.ring.setVisible(visible);
  if (!visible) return;
  const pad = scene.reducedNow() ? 6 : 6 + Math.sin(scene.t * 6) * 2;
  a.ring.setPosition(s.x, s.y);
  a.ring.setSize(Math.max(28, (s.w + pad * 2) / S), Math.max(28, (s.h + pad * 2) / S));
}

// Breath ring sprite: frame grows with k (0..1); orange tint when the hold is out of step.
// Returns false when the manifest has no ring, so the room draws its own.
export function drawBreathRingArt(scene, k, ok, visible) {
  const r = scene.artObj && scene.artObj.breathRing;
  if (!r) return false;
  r.setVisible(visible);
  if (visible) {
    r.setFrame(Math.min(7, Math.floor(k * 8)));
    if (ok) r.clearTint(); else r.setTint(0xffb86b);
  }
  return true;
}

// The floor buttons: frame 1 is the pressed look; the grumpy set shows while the room is upset.
export function drawButtonsArt(scene, pressed, grumpy) {
  const a = scene.artObj;
  const b = a && a.btn;
  if (!b) return false;
  const g = grumpy && a.grumpyBtns;
  const key = { breathe: g ? 'btnBreathGrumpy' : 'btnBreath', wait: g ? 'btnWaitGrumpy' : 'btnWait' };
  for (const id of ['breathe', 'wait']) {
    const f = pressed[id] ? 1 : 0;
    if (b[id].texture.key !== key[id]) b[id].setTexture(key[id], f);
    else b[id].setFrame(f);
  }
  return true;
}

// Hum note sprites: frame 2n idle, 2n+1 lit. Returns false when there are none, so the room draws pads.
export function drawNotesArt(scene, on, lit) {
  const notes = scene.artObj && scene.artObj.notes;
  if (!notes) return false;
  notes.forEach((spr, n) => spr.setVisible(on).setFrame(2 * n + (on && lit === n ? 1 : 0)));
  const glows = scene.artObj.glows;
  if (glows) {
    const pulse = scene.reducedNow() ? 0 : Math.floor(scene.t * 6) % 2;
    glows.forEach((g, n) => { g.setVisible(on && lit === n); if (lit === n) g.setFrame(2 * n + pulse); });
  }
  return true;
}

// Get Ready strip: frame 0 before the count, then 3, 2, 1. Returns false without the art.
export function drawGetReadyArt(scene, left, visible) {
  const r = scene.artObj && scene.artObj.getReady;
  if (!r) return false;
  r.setVisible(visible);
  if (visible) r.setFrame(left > 3 ? 0 : Math.max(1, Math.min(3, 4 - Math.ceil(left))));
  return true;
}

// Nine-slice menu panel (normal and grumpy), sized in game px; null without the art.
export function menuPanelArt(scene, w, h) {
  const a = scene.artObj;
  if (!a || !a.menu) return null;
  const mk = (k) => scene.add.nineslice(W2, H2, k, 0, w / S, h / S, 16, 16, 16, 16).setScale(S);
  return { normal: mk('menuPanel'), grumpy: mk('menuPanelGrumpy').setVisible(false) };
}

// Nine-slice menu row buttons: idle and focused, normal and grumpy.
export function menuBtnArt(scene, x, y, w, h) {
  const a = scene.artObj;
  if (!a || !a.menu) return null;
  const mk = (k, f) => scene.add.nineslice(x, y, k, f, w / S, h / S, 8, 8, 6, 6).setScale(S).setVisible(false);
  return { idle: mk('menuBtn', 0), focus: mk('menuBtn', 1), gIdle: mk('menuBtnGrumpy', 0), gFocus: mk('menuBtnGrumpy', 1) };
}
const W2 = 480;
const H2 = 270;

// M4 title screen art (optional): a full-screen titleBg (480x270) and/or a logo, drawn at 2x.
export function titleArt(scene) {
  const m = scene.art;
  const has = (k) => !!(m && m.sprites && m.sprites[k] && scene.textures.exists(k));
  const spr = (k) => (has(k) ? m.sprites[k] : null);
  return { bg: has('titleBg') ? 'titleBg' : null, logo: has('logo') ? 'logo' : null, start: has('btnStart') ? 'btnStart' : null,
    logoAt: spr('logo'), startAt: spr('btnStart') };
}
