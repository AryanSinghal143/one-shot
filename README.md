# One-Shot

A browser physics game. Drag back, release, one shot to reach the goal.
Built with [Phaser 3](https://phaser.io/) and Matter.js. No build step required.

Pick **Easy, Normal or Hard**, play a **20-level hand-made campaign**, then
**endless generated levels** that never run out. Every generated level is
guaranteed to have a winning shot. There is also a **Daily Challenge** --
one level, the same for everyone in the world, every day.

**Status:** playable prototype. Grey-box art, generated sound, no
monetisation yet.

---

## Run it

You need a local web server. Opening `index.html` by double-clicking works,
but a server is closer to how portals will serve it.

```bash
# any one of these, from this folder
npx serve .
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Controls

| Action | Input |
|---|---|
| Aim and set power | Drag back from the ball (mouse or finger) |
| Shoot | Release |
| Restart | `R`, or tap after a miss |
| Sound on/off | `M` |
| Back to menu | `Esc` |
| Copy daily result | `C` |

## Files

```
index.html    page shell, loads Phaser from vendor/
game.js       all game logic. Tuning knobs are in CFG at the top.
levels.js     the 20 campaign levels. Data only, no logic.
generator.js  difficulty presets + endless level builder. Guarantees each
              level is winnable. Also builds the Daily Challenge.
menu.js       title screen: difficulty picker and daily challenge.
portal.js     safe wrapper around the CrazyGames SDK. Works unchanged
              when no SDK is present.
theme.js      every colour and visual effect. Art is drawn in code;
              there are no image files. Restyle the game from here.
security-audit.js  static security check. Run before every submission.
test-levels.js    proves generated levels are winnable.
test-handmade.js  solves the campaign levels and rates their difficulty.
build.js      bundles everything into dist/ (portal-ready, no CDN)
vendor/       Phaser 3.80.1, committed so a fresh clone just works
DESIGN.md     the rules of the game. Read before changing anything.
```

## Builds

```bash
node build.js                  # dist/  -- no SDK, for itch.io and testing
node build.js crazygames       # dist-crazygames/       -- SDK, ads OFF
node build.js crazygames-full  # dist-crazygames-full/  -- SDK, ads ON
```

Use the plain build everywhere except CrazyGames. Use the basic build for
CrazyGames Basic Launch, where ads are forbidden. Only use the full build
after CrazyGames selects the game for Full Launch. Each folder contains a
`BUILD.txt` saying which it is.

## Making a portal-ready build

```bash
node build.js      # writes dist/
```

`dist/` holds `index.html` with the game inlined, plus `vendor/phaser.min.js`.
It makes zero external requests, which is what portals require. Zip the
contents of `dist/` (not the folder itself) when you submit.

## Features

- Three difficulties, each with its own level sequence and best score
- Endless levels, provably winnable
- Daily Challenge, same for everyone, with a copyable result
- Ghost replay of your last miss, so you can correct the shot
- Streak counter for levels cleared in one shot
- Sound generated in the browser, no audio files
- Hazards marked by spikes as well as colour, for colour-blind players
- All art drawn in code: no image files, nothing to license
- Zero network requests: the game works fully offline

## Devices

Tested at 844x390, 740x360, 1024x768, 1366x768 and 1920x1080. The play
area is a fixed 960x540 scaled to fit, so the layout is identical
everywhere and only the scale changes.

On a phone held upright the game would scale to an unusable strip, so a
CSS-only overlay asks for landscape instead. Every control is tappable
as well as keyed.

## Testing

```bash
node test-levels.js
```

It replays the intended solution for 2000 levels at each difficulty, plus
400 days of Daily Challenges, against real collision checks. Every single one
must be winnable. Run it after any change to `generator.js` or to the physics
values in `CFG`.

```bash
node test-handmade.js
```

Brute-forces thousands of shots at every campaign level and reports what
fraction win. Any level it reports as IMPOSSIBLE must be fixed. The
percentage is the difficulty: 12%+ is very forgiving, 3-12% normal,
0.5-3% hard, under 0.5% probably too fiddly.

```bash
node security-audit.js
```

Checks for code that could execute untrusted input, anything that sends data
off the device, unvalidated saved data, and that `vendor/phaser.min.js` still
matches the official Phaser 3.80.1 release by SHA-256. Run it before every
portal submission.

## Adding a hand-made level

Open `levels.js`, copy an existing block, change the numbers. The play area
is 960x540 and every `x, y` is the **centre** of a shape.

Every level must be winnable in one shot. Test it before you commit it.

## Before submitting to a portal

- [ ] Run `node build.js` and submit the contents of `dist/`.
- [ ] Test on a real phone in both portrait and landscape.
- [ ] Keep the total build under 10 MB.
- [ ] Add the portal's ad SDK (rewarded video + interstitial between levels).
      Never show an ad during an attempt.

## Licence

Code: MIT. Do what you like with it.
