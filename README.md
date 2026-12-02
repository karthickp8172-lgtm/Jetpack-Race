# JETPACK RACE

A futuristic neon 2D HTML5 Canvas aerial racing game built with vanilla HTML, CSS, and JavaScript ES modules—zero external libraries or build tools required.

## Overview

Strap into a neon thruster rig, navigate orbital racing arenas, manage your fuel reserves, thread every glowing checkpoint ring, and cross the finish line across two handcrafted levels.

## Objectives

- Fly through **every checkpoint ring** in the arena to unlock the finish gate (`FINISH • OPEN`) and earn points.
- Manage your **jetpack fuel**: fuel drains only while thrusting, thrust stops at `0%`, and landing stranded away from a recharge pad triggers **Game Over**.
- Land on **START PAD • REFUEL** to recharge fuel, or rest safely on **SAFE PAD** platforms without spending fuel to hover.
- Cross the unlocked **Finish Line** to complete the level and record your final score and remaining fuel.

## Controls

| Key | Action |
| :--- | :--- |
| `SPACE` | Jetpack Thrust (fly upward; consumes fuel) |
| `A` / `D` or `←` / `→` | Horizontal acceleration & flight momentum |
| `W` or `↑` | Optional upward boost assist (consumes fuel; does not stack with `SPACE`) |
| `P` or `ESC` | Pause / Resume game |

## Levels

### Level 1: Tutorial Race (`EASY`)
- **Theme:** Deep indigo & electric cyan orbital circuit.
- **Route:** 5 open checkpoints (`100` pts each), `START PAD • REFUEL`, two `SAFE PAD` landing platforms, and a `FINISH DECK` gate.
- **Briefing:** Includes a readable, dismissible **Flight Briefing** covering controls, fuel management, checkpoints, and the finish line.

### Level 2: Hazard Race (`CHALLENGING`)
- **Theme:** Obsidian-crimson & solar-amber defense canyon.
- **Route:** 7 tighter checkpoints (`125` pts each), compact `SAFE PAD` resting platforms, and **5 moving hazards** (vertical and horizontal defense drones and plasma barriers along visible patrol rails).
- **Hazard Penalty:** Colliding with a hazard deducts `50` points (floored at `0`), triggers a brief stun/knockback + crimson impact shockwave & screen shake, and grants a `1.4s` invulnerability cooldown so repeated penalties never stack unfairly.

## Running Locally

Because **JETPACK RACE** uses native JavaScript ES modules (`<script type="module">`), browsers require serving the files over HTTP rather than opening `index.html` directly via `file://`.

Choose any local static server from the project root:

- **VS Code Live Server:** Open the project folder in VS Code and click **Go Live** on `index.html`.
- **Node.js:**
  ```bash
  npx serve .
  ```
- **Python 3:**
  ```bash
  python -m http.server 4173
  ```
- **Windows PowerShell (no extra tools required):** Serve the folder on `http://localhost:4173/` using `System.Net.HttpListener`, or use any static HTTP server of your choice.

Then open the local URL in a desktop browser and click **PLAY** (or **LEVEL SELECTION** to choose Level 1 or Level 2).

## Project Structure

```text
Jetpack Race/
├── index.html          # Viewport shell, HUD, menus, and dialog overlays
├── README.md           # Project documentation and release guide
├── assets/
│   └── README.md       # Reserved directory for future external sprites/audio
├── styles/
│   └── main.css        # Neon arcade theme, responsive HUD, and menu animations
└── src/
    ├── main.js         # Application bootstrap and error fallback
    ├── config.js       # Central constants (physics, fuel, checkpoints, hazards, audio, states)
    ├── game.js         # Core loop (single requestAnimationFrame), state machine, and orchestration
    ├── level1.js       # Level 1: Tutorial Race layout and briefing
    ├── level2.js       # Level 2: Hazard Race layout, theme, and moving hazards
    ├── player.js       # Delta-time flight physics, fuel, collisions, and thruster particles
    ├── checkpoints.js  # Checkpoint rings, swept collision checks, and collection bursts
    ├── hazards.js      # Moving hazard patrols, cooldown collision, and impact sparks
    ├── renderer.js     # Responsive DPR-scaled Canvas 2D renderer (1280×720 virtual space)
    ├── input.js        # Keyboard input manager with scroll prevention
    ├── ui.js           # DOM HUD, menus, notifications, and level selection controller
    └── audio.js        # Web Audio API sound synthesizer with master Sound On/Off toggle
```

## Browser Compatibility

- Designed for **modern desktop browsers** (Google Chrome, Microsoft Edge, Mozilla Firefox, Apple Safari) with support for **HTML5 Canvas 2D**, **JavaScript ES Modules**, `requestAnimationFrame`, and the **Web Audio API**.
- Audio is initialized only after user interaction to comply with browser autoplay policies, and can be muted/unmuted at any time via **SOUND: ON / OFF**.
- Gameplay requires a hardware keyboard (`SPACE`, `WASD`/Arrow keys, `P`/`ESC`).

## Credits & Third-Party Assets

- **Code, Graphics & Sound:** 100% custom-built for **JETPACK RACE**.
- **Third-Party Assets:** None. All visuals are rendered procedurally via HTML5 Canvas 2D, and all sound effects are synthesized in real time using the browser's built-in Web Audio API.

## Publishing Online

Because the game is a pure static HTML/CSS/JS site with no build step:
1. Upload the entire project directory (`index.html`, `styles/`, `src/`, `assets/`, `README.md`) to any static host such as **GitHub Pages**, **Netlify**, **Vercel**, or **Cloudflare Pages**.
2. Set the publish/root directory to `/` (no build command needed).
3. Ensure `index.html` is served at the site root.
