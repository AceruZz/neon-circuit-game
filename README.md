# Neon Circuit

Neon Circuit is a cyberpunk precision platformer game. Navigate a small robot through neon-lit cyberpunk levels, dodging spikes, lasers, and disappearing platforms.

## Features
- Smooth physics and movement (jump buffering, coyote time)
- Procedurally generated neon backgrounds and buildings
- Dynamic audio synthesis (music and sound effects)
- Multiple levels with increasing difficulty

## How to play
Simply open `index.html` in your web browser.

**Controls:**
- `WASD` / `Arrow Keys` — Move and Jump
- `ESC` / `P` — Pause
- `R` — Restart
- `M` — Main Menu

## Architecture
The source code has been structured into smaller logical modules inside the `js/` directory:
- `config.js` - Canvas and physics configuration
- `state.js` - Global game state
- `input.js` - Keyboard input handling
- `audio.js` - Web Audio API synthesizer and sound effects
- `camera.js` - Camera logic and screen shake
- `particles.js` - Particle system
- `entities.js` - Disappearing platforms, lasers, etc.
- `levels.js` - Level definitions
- `player.js` - Player logic and rendering
- `drawing.js` - Drawing helpers and UI screens
- `main.js` - Game loop and state machine

## License
MIT License
