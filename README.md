# Simmer

A small one-room browser game: calm a grumpy little monster named Thistle before the room boils over.

Static site with Phaser 3 vendored in `vendor/phaser/` (MIT, license included) and plain JavaScript modules. There is no build step and nothing loads from a CDN.

## Run it locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

Any static file server works. Opening `index.html` straight from disk won't, because browsers block ES modules on `file://`.

## How to play (M3)

Thistle's anger meter sits at the top (Calm, Grumpy from 30, Bristling from 60, Boiling from 85), and the room shows the mood too: the walls warm toward red and the furniture shakes once Thistle is bristling.

- **Irritants:** a dripping faucet, a buzzing lamp, and a bright window. Each one running slowly raises the meter until you fix it (tighten the tap, fix the lamp, draw the curtain). New ones crop up during the day.
- **Items:** a snack, a blanket, and a toy. Thistle shows what it wants with its posture and a small cue (a rumbling tummy, shivering, or bouncing with a sparkle), with a caption for the tell. The right item calms it a lot; the wrong one, or an item it didn't ask for, makes it grumpier.
- **Breathe with Thistle:** press Breathe (or Z). After a short "Get ready" countdown, take three slow breaths. A ring on Thistle's chest grows and shrinks; hold while it grows and let go while it shrinks. Each breath in step calms Thistle, and a missed breath costs nothing. Mashing the button makes it grumpier. While you breathe, Thistle tunes the room out: running irritants and wants don't add to the meter, nothing new starts, and Back stops the exercise.
- **Give it space:** now and then a grumpy Thistle turns its back, with a small "..." tell and a countdown ring above it. Leave it be until it turns around and it comes back calmer. A press in the first moment it turns (about 0.4 s) doesn't count, but fixing, offering, or breathing after that is impatience and raises the meter. The meter only falls while Thistle has its space, nothing new starts, and the Wait button is always safe to press.
- **Hum with Thistle:** press Hum (or H). Thistle hums a short tune on four colored note pads, then you hum it back with the arrow keys, 1 to 4, a tap on the pads, or the D-pad. Getting it right calms Thistle; a wrong note just ends the round with no penalty. Phrases are three notes, four from day 4, and there's a short rest after a good round.
- **The room has a temper too:** wrong items, impatience and mashing stack up. When Thistle is upset, the screen gives a small shake, buttons sometimes dodge a press (never twice in a row, and never the gear or mute), and the pause menu mutters something mild. With Reduced shake and flash on, nothing shakes and nothing dodges. When Thistle falls asleep, the room calms down too.
- **Getting sleepy:** near the white line, a little "z" drifts up and the caption says Thistle is getting sleepy. Offering an item when Thistle doesn't want anything is a gentle no, with no penalty.
- **Sleep:** once the meter is below the white line and nothing is bugging Thistle for a few seconds, it falls asleep. That's a calm day, and the next morning starts.
- **Blow-up:** if the meter fills, Thistle lets off steam for a moment and a fresh morning begins. There is no game over, and your calm-day count is kept.

## Controls

| Action | Keyboard / mouse | Touch | Gamepad | Fire TV remote |
| --- | --- | --- | --- | --- |
| Choose something | Click it, or move the focus ring with arrows / WASD | Tap it | D-pad or left stick | D-pad |
| Fix / offer / confirm | Click, Enter, or Space | Tap | A | Select |
| Breathe (start) | Z, or the Breathe button | Tap Breathe | Focus Breathe, then A | Focus Breathe, then Select |
| Breathe (hold in time) | Hold Z, Space, Enter, or the mouse button | Hold a finger anywhere | Hold A | Hold Select |
| Wait during "needs space" | Do nothing, or the Wait button | Tap Wait | Focus Wait, then A | Focus Wait, then Select |
| Hum (start) | H, or the Hum button | Tap Hum | Focus Hum, then A | Focus Hum, then Select |
| Hum the notes | Arrow keys or 1-4 | Tap the note pads | D-pad | D-pad |
| Stop breathing or humming | Esc or Backspace | | B | Back |
| Pause and settings | Esc or Backspace, or the gear | Tap the gear | B or Start | Back (or Menu, Play/Pause) |
| Mute | M, or the speaker icon | Tap the speaker | | |

The pause menu has a **Reduced shake and flash** setting. It stops the furniture and screen shake, the lamp flicker and the blow-up flash, and softens the window glare. It starts on when your system asks for reduced motion, it can be changed from any screen (including the title card), and it and the mute choice are saved in `localStorage`.

## Status

M3 adds Humming Simon, the room's own temper (shake, dodging buttons, mild menu lines, all off with reduced motion), a getting-sleepy cue, a Get ready lead-in for breathing, free missed breaths and not-yet offers, and day 1 tuning so a careful player gets Thistle to sleep in about 1.5 to 3 minutes. It uses Art Dev's M3 art: four note glyphs on the wainscot, humming and sleepy Thistle poses, a Get Ready countdown strip, grumpy Breath and Wait buttons, and nine-slice card and pause panels with grumpy variants when the room is upset. The Hum button is still a drawn pill, and the hum notes are synth placeholders. Each M3 sprite is optional, so an older manifest still runs with drawn stand-ins.

M2.1 is a cozy-pacing pass. Pending irritants and wants raise the meter much more slowly, new ones crop up far less often, breathing pauses them, the needs-space tell has a short grace, and a wrong item only adds about 5. A careful player gets Thistle to sleep in about 2 to 4 minutes, and the meter only boils over when things are left alone for a couple of minutes. Reloading mid-day still starts that day over from its morning meter.

M2 adds breathing, giving Thistle space, an easier day-to-day ramp (later days start calmer, at most two irritants at once before day 4, and no new irritant right after you act), the Breathe and Wait buttons, and Art Dev's M2 art (breathing poses, breath ring, turned-away pose and tell, floor buttons). Each M2 sprite is optional, so an older manifest still runs with drawn stand-ins.

M1: one room, Thistle, the meter, room mood, three irritants, three items, sleep, blow-up, settings. The room and Thistle use Art Dev's M1 pixel art from `assets/` (listed in `assets/manifest.json`, notes in `assets/ART.md`); if that folder is missing the game falls back to shapes drawn in code. Sounds are still synth placeholders until Audio Dev's files land. If Thistle's want goes unmet for about six seconds, a thought bubble shows the wanted item as a hint, so the posture tell stays the main clue.

## Credits

Phaser 3 by Photon Storm (MIT). Room and character pixel art by Art Dev, made for this project. Everything else is original to this project.
