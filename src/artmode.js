// Art Dev's M1 sprites (assets/manifest.json, art space 480x270 shown at 2x).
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
  a.ring = scene.add.nineslice(0, 0, 'focusRing', 0, 48, 48, 14, 14, 14, 14).setDepth(40).setScale(S);
  scene.artObj = a;
}

export function drawRoomArt(scene, live) {
  const a = scene.artObj;
  const reduced = scene.reducedNow();
  const ir = scene.irritants;
  const m = scene.meter / 100;
  // Wall tint: the flattened BG multiplies toward a warm red as the meter rises.
  const C = Phaser.Display.Color;
  const tint = C.Interpolate.ColorWithColor(C.ValueToColor(0xffffff), C.ValueToColor(0xff8a7a), 1000, Math.round(Math.min(1, m * 0.9) * 1000));
  const tc = C.GetColor(tint.r, tint.g, tint.b);
  // Same room-mood tint on the background and the overlays sitting on it.
  for (const o of [a.bg, a.window, a.lamp, a.faucet]) o.setTint(tc);
  look(a.window, ir.window ? 'windowBright' : 'windowDrawn', false);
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
  else if (p.blow || scene.meter >= 65) key = 'thistleAngry';
  else if (scene.meter >= 30) key = 'thistleBristle';
  look(a.thistle, key, !scene.paused);
  a.thistle.setPosition(p.x, p.y).setAngle(p.lean ? 7 : 0);
  if (p.wish === 'blanket') a.thistle.setTint(0xb8ccff);
  else a.thistle.clearTint();
  // After a while, a thought bubble spells out the want for anyone who missed the posture tell.
  const showBubble = !!p.wish && scene.wishAge >= scene.tune.hintAfter;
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
