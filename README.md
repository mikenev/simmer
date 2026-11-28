# Simmer

A small one-room browser game: calm a grumpy little monster named Thistle before the room boils over.

Static site with Phaser 3 vendored in `vendor/phaser/` (MIT, license included) and plain JavaScript modules. There is no build step and nothing loads from a CDN.

## Run it locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

Any static file server works. Opening `index.html` straight from disk won't, because browsers block ES modules on `file://`.

## How to play (M1)

Thistle's anger meter sits at the top, and the room shows the mood too: the walls warm toward red and the furniture shakes once Thistle is bristling.

- **Irritants:** a dripping faucet, a buzzing lamp, and a bright window. Each one running slowly raises the meter until you fix it (tighten the tap, fix the lamp, draw the curtain). New ones crop up during the day.
- **Items:** a snack, a blanket, and a toy. Thistle shows what it wants with its posture and a small cue (a rumbling tummy, shivering, or bouncing with a sparkle), with a caption for the tell. The right item calms it a lot; the wrong one, or an item it didn't ask for, makes it grumpier.
- **Sleep:** once the meter is below the white line and nothing is bugging Thistle for a few seconds, it falls asleep. That's a calm day, and the next morning starts.
- **Blow-up:** if the meter fills, Thistle lets off steam for a moment and a fresh morning begins. There is no game over, and your calm-day count is kept.

## Controls

| Action | Keyboard / mouse | Touch | Gamepad | Fire TV remote |
| --- | --- | --- | --- | --- |
| Choose something | Click it, or move the focus ring with arrows / WASD | Tap it | D-pad or left stick | D-pad |
| Fix / offer / confirm | Click, Enter, or Space | Tap | A | Select |
| Pause and settings | Esc or Backspace, or the gear | Tap the gear | B or Start | Back (or Menu, Play/Pause) |
| Mute | M, or the speaker icon | Tap the speaker | | |

The pause menu has a **Reduced shake and flash** setting. It stops the furniture and screen shake, the lamp flicker and the blow-up flash, and softens the window glare. It starts on when your system asks for reduced motion, it can be changed from any screen (including the title card), and it and the mute choice are saved in `localStorage`.

## Status

M1: one room, Thistle, the meter, room mood, three irritants, three items, sleep, blow-up, settings. The room and Thistle use Art Dev's M1 pixel art from `assets/` (listed in `assets/manifest.json`, notes in `assets/ART.md`); if that folder is missing the game falls back to shapes drawn in code. Sounds are still synth placeholders until Audio Dev's files land. If Thistle's want goes unmet for about six seconds, a thought bubble shows the wanted item as a hint, so the posture tell stays the main clue.

## Credits

Phaser 3 by Photon Storm (MIT). Room and character pixel art by Art Dev, made for this project. Everything else is original to this project.
