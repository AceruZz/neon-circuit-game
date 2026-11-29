# VOLTSHIFT

A 2.5D precision-flow platformer — the full rework of *Neon Circuit*. You are SPARK, a
courier-bot racing through a megacity that exists in two overlapping phases, **SIGNAL**
(cyan) and **NOISE** (magenta). One button flips the world.

> This is the **Canvas prototype** used to validate the mechanics before the Android
> (Kotlin) build. Design source of truth: the Figma file *VOLTSHIFT — Game Design*
> (pages: Foundations · Game Design · Components · Screens · Level Design · Mobile).

## Mechanics — every one is required to finish the game
| Mechanic | Keyboard | Touch | First mandatory gate |
|---|---|---|---|
| Run / jump (coyote time + jump buffer) | A/D, Space/W/↑ | floating stick, Jump | — |
| **Phase Shift** | Shift / L | ◆ button | 1-1 full-height SIGNAL wall |
| **Mid-air Phase** | Shift while airborne | ◆ while airborne | 1-2 landing pad in the other phase |
| **Volt Dash** (8-way, 3 charges, i-frames vs lasers) | K / X + direction | ⚡ + stick direction | 2-1 330px gap (max jump ≈ 290px) |
| **Rail Grind** | land on a rail, jump off | automatic | 2-2 1100px chasm |
| **Wall-run / Wall-jump** (conductive cyan walls) | hold toward wall + Jump | stick toward wall + Jump | 3-1 740px shaft |
| **Ground Pound** | S / ↓ in the air | flick stick down in the air | 4-1 cracked slab over the exit |

Volt recharges only on neutral (white) ground or from shards. Overcharge (×N) grows
with flips, dashes, grinds, shards and stomps, and resets after ~1s on neutral ground.

Other keys: `Esc`/`P` pause · `R` restart · `M` menu (from pause) · `1–7` pick a level.

## How to play
Open `index.html` in a browser. Touch controls appear automatically on phones; add
`?touch` to the URL to force them on desktop.

## Level verification
`tools/` contains a headless simulator that runs the real game code in Node:

```bash
node tools/verify-levels.js        # every level beatable + every gate needs its mechanic
node tools/verify-levels.js 4 --trace
node tools/measure-reach.js        # real jump/dash reach used to size the gates
```

## Architecture
- `config.js` – canvas, physics and mechanic tuning constants
- `state.js` – global game state (phase, volt, combo, best times)
- `input.js` – keyboard + touch (floating joystick, action buttons) → shared actions
- `audio.js` – Web Audio synth: music and SFX
- `camera.js` – two-axis follow camera, screen shake
- `particles.js` – particle effects
- `entities.js` – crumble blocks, lasers, rails, drones, shards (logic only)
- `levels.js` – level builder and the 7 prototype levels
- `player.js` – SPARK physics and all mechanics
- `drawing.js` – all rendering: 2.5D blocks, HUD, menus
- `main.js` – fixed 60 Hz game loop and state machine

## License
MIT License
