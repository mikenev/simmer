# Simmer

A small one-room browser game: calm a grumpy little monster named Thistle before the room boils over.

Static site with Phaser 3 vendored in `vendor/phaser/` (MIT, license included) and plain JavaScript modules. There is no build step and nothing loads from a CDN.

## Run it locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

Any static file server works. Opening `index.html` straight from disk won't, because browsers block ES modules on `file://`.

## How to play (M4)

Thistle's anger meter sits at the top (Calm, Grumpy from 30, Bristling from 60, Boiling from 85), and the room shows the mood too: the walls warm toward red and the furniture shakes once Thistle is bristling.

- **Irritants:** a dripping faucet, a buzzing lamp, and a bright window. Each one running slowly raises the meter until you fix it (tighten the tap, fix the lamp, draw the curtain). New ones crop up during the day.
- **Items:** a snack, a blanket, and a toy. Thistle shows what it wants with its posture and a small cue (a rumbling tummy, shivering, or bouncing with a sparkle), with a caption for the tell. The right item calms it a lot; the wrong one, or an item it didn't ask for, makes it grumpier.
- **Breathe with Thistle:** press Breathe (or Z or Space). After a short Get Ready countdown, take three slow breaths. A ring on Thistle's chest grows and shrinks; hold while it grows and let go while it shrinks. Each breath in step calms Thistle, and a missed breath costs nothing. Mashing the button makes it grumpier. While you breathe, Thistle tunes the room out: running irritants and wants don't add to the meter, nothing new starts, and Back stops the exercise.
- **Give it space:** now and then a grumpy Thistle turns its back, with a small "..." tell and a countdown ring above it. Leave it be until it turns around and it comes back calmer. A press in the first moment it turns (about 0.4 s) doesn't count, but fixing, offering, or breathing after that is impatience and raises the meter. The meter only falls while Thistle has its space, nothing new starts, and the Wait button is always safe to press.
- **Hum with Thistle:** press Hum (or H). Thistle hums a short tune on four colored note pads, then you hum it back with the arrow keys, 1 to 4, a tap on the pads, or the D-pad. Getting it right calms Thistle; a wrong note just ends the round with no penalty. Phrases are three notes, four from day 4, and there's a short rest after a good round.
- **The room has a temper too:** wrong items, impatience and mashing stack up. When Thistle is upset, the screen gives a small shake, buttons sometimes dodge a press (never twice in a row, and never the gear or mute), and the pause menu mutters something mild. With Reduced shake and flash on, nothing shakes and nothing dodges. When Thistle falls asleep, the room calms down too.
- **Getting sleepy:** near the white line, a little "z" drifts up and the caption says Thistle is getting sleepy. Offering an item when Thistle doesn't want anything is a gentle no, with no penalty.
- **The day:** the light moves from morning through midday and afternoon to dusk while you play, the window view changes with it, and the lamp glows as it gets dark. When Thistle falls asleep, night falls and a short lullaby plays. Each fix opens a quiet spell of about 16 s with nothing new cropping up, and when nothing is bugging Thistle it settles a little faster on its own, so slower players still get there. Later in a long day (after about 110 s) irritants and wants bite less and the idle settling speeds up, so a less attentive player still lands near 3 minutes. Night falls in play once Thistle is drowsy (or after the day length), before it falls asleep.
- **Mood mixes:** from day 2, each morning has a small twist: Thistle wakes up peckish, chilly or playful (and asks for that item more often), or a noisy or glary morning starts with the lamp or the window bugging it.
- **Sleep:** once the meter is below the white line and nothing is bugging Thistle for a few seconds, it falls asleep. That's a calm day, and the next morning starts.
- **Blow-up:** if the meter fills, Thistle lets off steam for a moment and a fresh morning begins. There is no game over, and your calm-day count is kept.

## Controls

| Action | Keyboard / mouse | Touch | Gamepad | Fire TV remote |
| --- | --- | --- | --- | --- |
| Choose something | Click it, or move the focus ring with arrows / WASD | Tap it | D-pad or left stick | D-pad |
| Fix / offer / confirm | Click or Enter (Space confirms on cards and menus) | Tap | A | Select |
| Breathe (start) | Z or Space, or the Breathe button | Tap Breathe | Focus Breathe, then A | Focus Breathe, then Select |
| Breathe (hold in time) | Hold Z, Space, Enter, or the mouse button | Hold a finger anywhere | Hold A | Hold Select |
| Wait during "needs space" | Do nothing, or the Wait button | Tap Wait | Focus Wait, then A | Focus Wait, then Select |
| Hum (start) | H, or the Hum button | Tap Hum | Focus Hum, then A | Focus Hum, then Select |
| Hum the notes | Arrow keys or 1-4 | Tap the note pads | D-pad | D-pad |
| Stop breathing or humming | Esc or Backspace | | B | Back |
| Pause and settings | Esc or Backspace, or the gear | Tap the gear | B or Start | Back (or Menu, Play/Pause) |
| Mute | M, or the speaker icon | Tap the speaker | | |

The pause menu has a **Reduced shake and flash** setting. It stops the furniture and screen shake, the lamp flicker and the blow-up flash, and softens the window glare. It starts on when your system asks for reduced motion, it can be changed from any screen (including the title card), and it and the mute choice are saved in `localStorage`.

## Status

M5 is polish from M4 QA: the Breathe tooltip stacks above its caption, the day label moved clear of the Get Ready strip, notices stack in one column under the moon picture, Get ready is said once (by the strip), the thought bubble hides during a hum round, a simpler title text panel, a dark sleepy Z with a light halo, Space breathes in play instead of re-pressing the focused item, one click on another control mid-breath ends the breath and does that control's job, night reaches the room in play, the late-day pacing ease above, and Audio Dev's M5 audio: level-matched hum notes (re-rendered about 5-8 dB quieter, so they sit about 3 dB over the room music) and room and title loops with steadier loudness. In-game volumes are unchanged.

M4 adds the day cycle (Art Dev's morning, midday, afternoon, dusk and night tints and window views), Audio Dev's soundtrack and sound effects, a title screen with Art Dev's title art, mood mixes from day 2, and polish from M3 QA: a quiet spell after each fix, calmer drift when nothing is pending, brighter hum notes that stay lit about a second with a glow, a bigger sleepy Z, instruction text that wraps clear of the Get Ready strip, a held Space at the end of breathing no longer pressing Wait, the first focus on Breathe, softer penalties when the room is already upset, and cheaper mashing. Music is a title loop, a room loop with an upset layer that fades in as the meter rises (and the room loop speeds up slightly), and a lullaby at night; irritants have their own looping beds. Every sound falls back to the synth if its file is missing, and mute still works and is saved. In art mode the day light is multiplied into the sprite tints rather than drawn as a full-screen layer, which keeps it at 60 fps. The QA hooks (`window.__simmer`) are only there with `?qa` in the URL.

M3 adds Humming Simon, the room's own temper (shake, dodging buttons, mild menu lines, all off with reduced motion), a getting-sleepy cue, a Get ready lead-in for breathing, free missed breaths and not-yet offers, and day 1 tuning so a careful player gets Thistle to sleep in about 1.5 to 3 minutes. It uses Art Dev's M3 art: four note glyphs on the wainscot, humming and sleepy Thistle poses, a Get Ready countdown strip, grumpy Breath and Wait buttons, and nine-slice card and pause panels with grumpy variants when the room is upset. The Hum button is still a drawn pill, and the hum notes are synth placeholders. Each M3 sprite is optional, so an older manifest still runs with drawn stand-ins.

M2.1 is a cozy-pacing pass. Pending irritants and wants raise the meter much more slowly, new ones crop up far less often, breathing pauses them, the needs-space tell has a short grace, and a wrong item only adds about 5. A careful player gets Thistle to sleep in about 2 to 4 minutes, and the meter only boils over when things are left alone for a couple of minutes. Reloading mid-day still starts that day over from its morning meter.

M2 adds breathing, giving Thistle space, an easier day-to-day ramp (later days start calmer, at most two irritants at once before day 4, and no new irritant right after you act), the Breathe and Wait buttons, and Art Dev's M2 art (breathing poses, breath ring, turned-away pose and tell, floor buttons). Each M2 sprite is optional, so an older manifest still runs with drawn stand-ins.

M1: one room, Thistle, the meter, room mood, three irritants, three items, sleep, blow-up, settings. The room and Thistle use Art Dev's M1 pixel art from `assets/` (listed in `assets/manifest.json`, notes in `assets/ART.md`); if that folder is missing the game falls back to shapes drawn in code. Sounds were synth placeholders until M4. If Thistle's want goes unmet for about six seconds, a thought bubble shows the wanted item as a hint, so the posture tell stays the main clue.

## Credits

Phaser 3 by Photon Storm (MIT). Room and character pixel art by Art Dev, and music and sound effects by Audio Dev, made for this project (the audio mapping is in `assets/audio/audio.json`). Everything else is original to this project.
