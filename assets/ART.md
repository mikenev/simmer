# Simmer — M1 art

Original pixel art for Simmer M1, in the same family as Deep Trouble: limited palette, 1 px ink outline (`#080c16`), no anti-aliasing, transparent RGBA sprites, horizontal strips with uniform frames and no padding, hand-placed shapes built in Python + Pillow (`/workspace/simmer-art/src/make_m1_art.py`; re-run it to regenerate everything). Nothing here is traced from or styled after any existing character or game.

**Resolution:** the design doc gives none, so I assumed Deep Trouble's convention: **art space 480×270, manifest `scale: 2`** (shown as 960×540). All coordinates below are in art pixels. If the game wants a different base, tell Art Dev; the room BG would need a redraw, the sprites would not.

Everything is a normal Phaser 3 spritesheet or image. `manifest.json` uses the Deep Trouble conventions (`frameWidth`/`frameHeight`/`frames`/`fps`/`origin`), plus `pos` (top-left of an overlay on the BG), `hit` (suggested click/focus rect inside the frame, `[x,y,w,h]`), `itemInset`, `fillRect`, and a `hotspots` block (BG pixel centres for the focus ring).

## Files

| Key (manifest) | File | Size | Frame | Frames | FPS | Origin | Notes |
|---|---|---|---|---|---|---|---|
| `thistleCalm` | `SM_Thistle_Calm.png` | 224×48 | 56×48 | 4 | 4 | 28,45 | Purple; prickles lie flat along the back; idle breathing. |
| `thistleBristle` | `SM_Thistle_Bristle.png` | 112×48 | 56×48 | 2 | 6 | 28,45 | Pink-warm body; prickles about half up, yellow-green; tense brows, wobbly mouth. |
| `thistleAngry` | `SM_Thistle_Angry.png` | 168×48 | 56×48 | 3 | 8 | 28,45 | Red body, dark-red prickles fully up with amber tips, V-brows, open snarl, arms up, steam clouds puffing off both sides (3-step loop). |
| `thistleFrown` | `SM_Thistle_Frown.png` | 112×48 | 56×48 | 2 | 4 | 28,45 | Wrong-item reaction: side-eye, one droopy brow, downturned mouth, sweat drop, prickles slightly up. Frame 0 alone works as a single "frown" frame. |
| `thistleAsleep` | `SM_Thistle_Asleep.png` | 224×48 | 56×48 | 4 | 3 | 28,45 | Squashed down, flat prickles, closed eyes, snore: nose bubble inflates and pops, mouth opens, Z speech bubble above, body breathes. |
| `roomBg` | `SM_Room_BG.png` | 480×270 | — | 1 | — | 0,0 | Striped wallpaper, teal wainscot, wood floor, oval rug, bed, nightstand, sink (basin with water, pedestal, tile backsplash), picture, mirror, plant. **No window, lamp or tap are baked in**: overlay them. |
| `faucetDrip` | `SM_Faucet_Drip.png` | 112×44 | 28×44 | 4 | 5 | 0,0 | pos **385,117**. Frames: bead at nozzle, hanging drop, falling drop, ripple on the water. Nozzle tip is at frame (7,17), so it lands at BG (392,134), over the basin centre. |
| `faucetFixed` | `SM_Faucet_Fixed.png` | 28×44 | 28×44 | 1 | — | 0,0 | pos 385,117. Tap tightened: no drip, handle square-on and blue. |
| `lampBuzz` | `SM_Lamp_Buzz.png` | 256×64 | 64×64 | 4 | 12 | 0,0 | pos **147,100**. Flicker: on, dim and shifted 1 px, off with sparks, flare with sparks. Loop it. |
| `lampFixed` | `SM_Lamp_Fixed.png` | 64×64 | 64×64 | 1 | — | 0,0 | pos 147,100. Steady warm light and halo. Base centre lands at BG (179,157), on the nightstand. |
| `windowBright` | `SM_Window_Bright.png` | 90×98 | 90×98 | 1 | — | 0,0 | pos **219,25**. Sun and glare burst, curtains tied back. |
| `windowDrawn` | `SM_Window_Drawn.png` | 90×98 | 90×98 | 1 | — | 0,0 | pos 219,25. Curtains drawn, dim glass, a thin light slit down the middle. |
| `itemSnack` | `SM_Item_Snack.png` | 24×24 | 24×24 | 1 | — | 12,12 | Cookie with a bite out of it. |
| `itemBlanket` | `SM_Item_Blanket.png` | 24×24 | 24×24 | 1 | — | 12,12 | Folded blue quilt with fringe. |
| `itemToy` | `SM_Item_Toy.png` | 24×24 | 24×24 | 1 | — | 12,12 | Striped toy ball with a little bell. |
| `wantBubble` | `SM_WantBubble.png` | 38×40 | 38×40 | 1 | — | 6,38 (tail tip) | **itemInset [7,4,24,24]**: a 24×24 item sprite drawn at bubble-top-left + (7,4) fits exactly. Tail points down-left toward Thistle. |
| `meterFrame` | `SM_Meter_Frame.png` | 104×16 | 104×16 | 1 | — | 0,0 | Dark-track frame with a flame icon on the left. **fillRect [16,4,84,8]**. |
| `meterFill` | `SM_Meter_Fill.png` | 84×8 | 84×8 | 1 | — | 0,0 | Full-meter strip, green → yellow → orange → red, 6 px segments. Draw it above the frame at fillRect, cropped from the left to `84 × level` (`setCrop(0,0,w,8)`). |
| `focusRing` | `SM_FocusRing.png` | 96×48 | 48×48 | 2 | 3 | 24,24 | Corner brackets only (pulse: inset gold, then outer bright). Use as a 9-slice with 14 px borders to wrap any hotspot, or as-is around a 24–40 px target. |
| — | `preview.png` | 960×2590 | — | — | — | — | Review only: mock scenes (2× and 1×), moods at 1×/2×/3×, every strip, overlays, items, UI. Not a game asset. |

## Thistle

All five sheets share frame size **56×48** and origin **(28,45)**: the feet centre, one pixel below the feet (the ground line). Place every state at the same `x,y` and it stays planted, whatever the pose height. The default floor spot on the rug is **BG (264,238)**. Thistle faces the camera (symmetrical), so no flip is needed. Body width is about 26 px (calm) to 30 px (angry with prickles).

Mood reads by three things at once, so it holds at 1× and 2×: **colour** (lavender → warm pink → red), **prickle height** (flat / half / full) and **face** (smile / tense / snarl / side-eye / closed eyes).

For in-between mood, cross-fade or tint (`setTint`) the calm sheet toward red rather than needing more art. The calm sheet is also the sensible base for a "needs space" turn-away if M2 wants one (not drawn).

## Room overlays

Draw the BG first, then the overlays at `pos`. Overlays have a 1 px ink outline and are opaque except for the lamp's halo, which uses a few **semi-transparent glow pixels** (alpha 26–48). The fixed/drawn/tightened sprites replace the animated one at the same `pos`.

| Overlay | pos (BG px) | Suggested hit rect (in frame) | Focus-ring centre on BG |
|---|---|---|---|
| Faucet | 385,117 | 2,3,24,32 | 392,140 |
| Lamp | 147,100 | 14,10,36,50 | 179,130 |
| Window | 219,25 | 4,6,82,88 | 264,70 |

Item spots (suggestions on the rug, `hotspots.itemSpots`): snack (206,246), blanket (322,246), toy (236,252).

Bubble use: place the bubble so its tail tip (origin) sits near Thistle's head, for example at feet + (14,−62), then draw the item sprite at `bubbleTopLeft + (7,4)`.

## Phaser 3 example

```js
this.load.spritesheet('thistleCalm', 'assets/SM_Thistle_Calm.png', { frameWidth: 56, frameHeight: 48 });
this.anims.create({ key: 'thistle-calm', frames: this.anims.generateFrameNumbers('thistleCalm', { start: 0, end: 3 }), frameRate: 4, repeat: -1 });
const t = this.add.sprite(264, 238, 'thistleCalm').setOrigin(28 / 56, 45 / 48);
this.load.spritesheet('lampBuzz', 'assets/SM_Lamp_Buzz.png', { frameWidth: 64, frameHeight: 64 });
this.add.sprite(147, 100, 'lampBuzz').setOrigin(0, 0);
// meter: frame, then fill cropped by level (0..1)
const fill = this.add.image(mx + 16, my + 4, 'meterFill').setOrigin(0, 0).setCrop(0, 0, 84 * level, 8);
```

(All of the above are in art pixels; the camera or game scale of 2 does the enlarging.)

## Palette

Deep Trouble's family: dark ink line, 3–4 tones per material (shade / base / light / highlight), saturated small accent colours. Added for the cozy room: warm cream wallpaper, dusty teal wainscot, wood browns, rose rug, porcelain whites, brass and plum curtain tones. Thistle uses a per-mood palette (calm lavender and green prickles, bristle pink and lime, angry red and dark-crimson with amber tips).

## Notes and caveats

- **Wall tint / shake:** the doc has the walls tint red and the furniture shake as the mood rises. The BG is one flattened image, so tint it with a multiply-style tint (`setTint`) and shake the whole BG or the overlays; the furniture is not separate sprites. Say so if M3 wants split furniture.
- **Window** is overlay-only (the BG wall behind it is plain), so always draw `windowBright` or `windowDrawn`.
- **Hit rects** are suggestions; the game can use its own.
- Not drawn (not in the brief): menus and fonts, the "needs space" tell, the breath ring and hum-note art.

## M2 additions

Art Dev's M2 sprites were merged into `manifest.json` (originals in `/workspace/simmer-art/m2/`): `thistleInhale` and `thistleExhale` (6-frame breathing strips, stepped by the game in time with the breath ring rather than played by fps), `thistleAway` (the needs-space pose), `tellSpace` (placed at feet + (0,−50)), `breathRing` (8 frames, frame chosen from the ring size; tinted orange when the hold is out of step), and `btnBreath` / `btnWait` (frame 1 is the pressed look). The game's hit boxes for the buttons are their 64×28 frames at the suggested positions.

## M3 additions

Art Dev's M3 sprites were merged into `manifest.json` (originals and full notes in `/workspace/simmer-art/m3/`): `humNotes` (one 8-frame sheet; note i is frame 2i idle and 2i+1 lit, placed in a row on the wainscot, and the tap zones follow them), `thistleHum` (looped while Thistle hums a phrase), `thistleSleepy` (looped near the sleep line when nothing is wanted), `getReady` (frames 1 to 3 count down the 3 s breathing lead-in), `btnBreathGrumpy` / `btnWaitGrumpy` (swapped in while the room is upset), and the nine-slice `menuPanel`, `menuPanelGrumpy`, `menuBtn` and `menuBtnGrumpy` for the cards and pause menu (the grumpy set on the blow-up card and on the pause menu when the room is upset). The per-note `humNote0`-`humNote3` keys in Art Dev's manifest are left out because the game reads the shared sheet.

## M4 additions

Art Dev's M4 sprites were merged into `manifest.json` by hand (the README in `/workspace/simmer-art/m4/` mentions a `manifest_m4.json` that wasn't in the folder): `titleBg`, `logo` (origin 110,26 at 240,42) and `btnStart` (2 frames, swapped every 0.7 s unless reduced motion is on) for the title screen; `windowMorning`, `windowAfternoon`, `windowDusk` and `windowNight` (shown in the open window by time of day, with `windowBright` at midday); `sleepyZ` (4 frames at 5 fps, drifting above Thistle near the sleep line, held on frame 0 with reduced motion); and `humGlow` (behind the lit hum note, note i uses frames 2i and 2i+1 pulsing at 6 Hz).

Art Dev's day tints (morning `#ffe6c8`, midday white, afternoon `#fff0dc`, dusk `#ffb082`, night `#8ca0d2`) are used as the light colours, but they are multiplied into the room and Thistle sprite tints instead of using the full-screen tint PNGs. A full-screen overlay cost about 10 to 13 fps under software rendering; the tint approach holds 60. The tint PNGs are not copied in for that reason.
