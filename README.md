# Neon Drift GP 🏁

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Dansam97/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Dansam97/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A 3-lap night-circuit racer, built for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Six cars, one neon circuit, and a drift button that actually matters.

## The race

You are VOLT on the grid of a floodlit street circuit. Three laps against five rivals — NOVA, ORION, JUNO, VEGA and LYRA — each with their own pace. First across the chequered line wins.

- **Corners reward braking early.** Carry too much speed into the hairpin and you slide wide onto the runoff, losing time; brake before the kerbs and you carry the corner.
- **Drift to boost.** Hold Space through a corner and the tail steps out, leaving skid marks and charging your boost meter. A full meter fires a surge — and the yellow chevron pads on the straights do the same.
- **The field stays close.** Rivals rubber-band gently, so a mistake costs you places but never the race, and a good lap always puts you back in the fight.
- **Three cars to pick from** on the title screen: VOLT (balanced), EMBER (top speed, loose) and MOSS (grippy, brakes late).

## How to play

Open `game/index.html` in a desktop browser — no build step, no network, everything is static files.

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space / Shift | Drift (handbrake) |
| P | Pause |
| R | Restart |
| M | Mute |
| 1 / 2 / 3 | Pick a car on the title screen |
| Mouse | Click a car card or START RACE |

The HUD shows your lap, position, race time, best lap, speed in km/h and your boost meter, with live standings down the right edge.

## Under the hood

An original game, written for this bounty — no commercial cars, tracks, names or art.

- `game/src/config.js` — every tuning number: the circuit, the cars, the rules
- `game/src/track.js` — the circuit as a Catmull-Rom spline, and "where am I on it?"
- `game/src/physics.js` — arcade car physics with a real drift model and collisions
- `game/src/ai.js` — the rivals' racing line, corner braking and rubber-banding
- `game/src/render.js` — the neon circuit, the cars, the HUD, title and results screens
- `game/src/audio.js` — synthesised engine, skid and countdown sounds (WebAudio, no files)
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/main.js` — the loop and the screen state machine
- `main.ts` — hands the game in: copies `game/` and `screenshots/` and writes `dossier.json`

Screenshots are real renders of the game's own code (`?shot=start|race|drift|finish&seed=1`).

## Screenshots

1. `1-start.jpg` — the title screen over the full circuit, cars on the grid
2. `2-race.jpg` — mid-pack on lap 2, duelling for position
3. `3-drift.jpg` — the player sliding through the hairpin, skid marks behind
4. `4-finish.jpg` — the results table after the chequered flag

---

Built with [make.fun](https://make.fun/bounty/best-racing-game-20261202-2000) — referral code `p62m1pd8`
