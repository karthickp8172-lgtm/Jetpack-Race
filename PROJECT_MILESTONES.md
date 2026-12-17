# JETPACK RACE — Project Documentation & Development Milestones

---

## 1. Project Overview

**JETPACK RACE** is a futuristic neon 2D HTML5 Canvas aerial racing game built with vanilla **HTML**, **CSS**, and **JavaScript ES Modules**—requiring zero external libraries, package managers, or build steps. Players pilot a jetpack-equipped racer through neon orbital courses, balancing thrust, horizontal momentum, and finite fuel reserves to thread every checkpoint ring, avoid arena hazards, adapt to environmental wind/gravity fields, and cross the unlocked finish gate.

### Key Characteristics
- **Zero Dependencies:** Pure browser-native Canvas 2D rendering, ES modules (`<script type="module">`), and procedural Web Audio API sound synthesis.
- **Responsive Virtual Arena:** Logic runs in a consistent `1280 × 720` virtual coordinate space (`ARENA_BOUNDS` with `LEFT: 18`, `RIGHT: 1262`, `CEILING: 18`, `FLOOR: 692`) while `Renderer` scales cleanly to any viewport with `devicePixelRatio` capped at `2`.
- **Delta-Time Simulation:** Frame updates clamp delta time (`MAX_DELTA_TIME: 0.05` seconds) so physics, particles, hazards, and background scrolling behave consistently across frame rates.

---

## 2. Architecture Notes

### Directory & Module Layout
- `index.html`: Viewport container (`#app`, `#game-canvas`), top HUD bar (`#hud-overlay`), dismissible tutorial panel (`#tutorial-panel`), Start / Level Selection dialog (`#start-screen`), Pause (`#pause-screen`), Level Completion (`#complete-screen`), Game Over (`#gameover-screen`), and error fallback (`#error-screen`).
- `styles/main.css`: Neon cyberpunk UI theme, frosted HUD badges, compositor-friendly `scaleX` fuel gauge transitions, responsive breakpoints (`<= 960px` and `<= 720px`), scrollable level cards grid, and victory highlight styling.
- `src/main.js`: Application entry point (`bootstrapGame`, `init`) attaching `Game` to `#game-canvas` and surfacing initialization failures cleanly in `#error-screen`.
- `src/config.js`: Frozen configuration objects (`GAME_CONFIG`, `GAME_STATES`, `COLORS`, `STARFIELD_LAYERS`, `PLATFORM_CONFIG`, `ARENA_BOUNDS`, `PLAYER_PHYSICS`, `FUEL_CONFIG`, `PLAYER_CONFIG`, `CHECKPOINT_CONFIG`, `HAZARD_CONFIG`, `AUDIO_CONFIG`).
- `src/game.js`: Central `Game` controller managing:
  - Single `requestAnimationFrame` loop guarded by `isLoopRunning`
  - State machine (`loading`, `main_menu`, `playing`, `paused`, `level_completed`, `game_over`)
  - Window `resize` and `visibilitychange` auto-pause handlers
  - Coordinated `update(dt)` and `render()` phases across all subsystems
- `src/player.js`: `Player` entity handling thrust/gravity physics, wind/gravity zone integration (`evaluateZones`), AABB bounds and swept platform landing (`resolveCollisions`), fuel consumption & recharge pad regeneration, hazard hit stun/invulnerability, articulated flight animation (`idle`, `flying`, `falling`), and exhaust particles (`MAX_PARTICLES = 160`).
- `src/checkpoints.js`: `CheckpointManager` implementing continuous line-segment-to-circle swept collision checks (`distanceToSegmentSq`) so fast movement never tunnels past rings, single-collection guards, pulse/rotation animations, shockwaves, particle bursts, and floating score popups.
- `src/hazards.js`: `HazardManager` supporting linear sine patrols (`axis: 'x' | 'y'`), circular orbits (`motion: 'orbit'`), rotating dual-blade spinners (`kind: 'spinner'` with exact segment-to-AABB collision `segmentToBoxDistSq`), thermal heat columns/bars (`kind: 'thermal'`), optional speed modulation (`speedModAmp`/`speedModFreq`), global `speedScale`, and hit spark/shockwave effects.
- `src/renderer.js`: `Renderer` managing DPR resizing, theme gradient caching (`ensureThemeCaches` preventing per-frame gradient allocations in background passes), atmospheric nebulae and celestial landmarks, parallax starfield, multi-layer parallax skylines/canyon ridges, wind/gravity zone overlays (`drawZones`), platforms, finish gate, checkpoints, hazards, additive particle blending, and articulated character drawing.
- `src/input.js`: `InputManager` tracking keyboard state (`Set` of active `event.code` values), `Space` / Arrow scroll prevention (`shouldPreventDefault`), blur key clearing, and edge-triggered pause callbacks (`Escape` / `KeyP`).
- `src/audio.js`: `SoundManager` using Web Audio API (`AudioContext`, bandpass noise + sawtooth thruster hum, triangle/sine/sawtooth sound cues) with safe autoplay unlocking on user interaction and master mute control.
- `src/ui.js`: `UIManager` handling DOM lookups with defensive missing-element checks, dirty-checked HUD updates (fuel `scaleX` + mode classes, score, ring counters), dynamic level card rendering, notifications, and overlay transitions.
- `src/progress.js`: `ProgressManager` persisting campaign unlocks, completed levels, best scores, and selected circuit to `localStorage` (`jetpack_race_progress_v1`).
- `src/level1.js` – `src/level7.js` & `src/levels.js`: Declarative frozen configurations for Levels 1–7 (`LEVELS_LIST`, `LEVELS_BY_ID`, `TOTAL_LEVELS`, `getLevelById`).

---

## 3. Existing Feature Inventory

### Flight Physics & Character Animation
- Smooth jetpack thrust (`thrustPower: 2350`, `upAssistFactor: 0.85`), gravity (`1180`), horizontal acceleration (`1850`), exponential air damping (`friction: 6.5`), and clamped velocity bounds (`maximumSpeed: 460`, `maximumFallSpeed: 680`, `maximumRiseSpeed: 540`).
- Articulated character animation with smooth frame-rate-independent `damp(...)` transitions across `idle` (subtle hover bob), `flying` (velocity-based forward/backward tilt up to `MAX_TILT_ANGLE: 0.28`, articulated legs/arms, thruster glow), and `falling` poses.
- Multi-tone thruster exhaust stream (`THRUST_BLUE`, `NEON_CYAN`, `THRUST_ORANGE`, `NEON_AMBER`) that spawns proportionally to `thrustIntensity` and clears cleanly upon reset.

### Fuel Management & HUD Feedback
- Fixed tank capacity (`maxFuel: 100`) draining at `burnRate: 18`/s on `SPACE` thrust (or scaled by `0.85` on `W`/`ArrowUp` assist).
- One-way top-surface landing on `SAFE PAD` platforms pauses fuel burn without refilling; landing on `isRechargePad: true` pads (`START PAD` / `RELAY PAD` / `ANCHOR PAD` / etc.) refills fuel at `platformRegenRate: 28`/s after `regenDelay: 1.0`s.
- Stranded out-of-fuel check triggers **Game Over** after `strandedGraceDuration: 0.45`s when grounded with `0%` fuel off a recharge pad.
- Segmented neon HUD fuel gauge with GPU-composited `transform: scaleX(...)` width updates, percentage readout, and 5 visual tiers (`is-sufficient`, `is-medium`, `is-low` with `lowFuelThreshold: 0.25`, `is-empty`, `is-recharging`).

### Checkpoints, Hazards, & Environmental Zones
- **Checkpoints:** Pulsing cyan rings with rotating dashes, order numbers, point popups, lime collected state, shockwaves, and confetti sparks. Finish gate unlocks (`FINISH • OPEN`) strictly after all checkpoints in the level are collected (`getRemainingCount() === 0`).
- **Hazards:** `drone` (spinning crimson/amber sentinel), `barrier` (plasma beam), `spinner` (rotating dual-blade obstacle), `thermal` (molten heat hazard), plus `orbit` and variable-speed patrol patterns. Collisions deduct `penaltyPoints: 50` (floored at `0`), apply knockback (`210` X / `165` Y) and brief control stun (`0.35s`), flash HUD warning + screen shake, and grant `1.4s` invulnerability cooldown.
- **Gravity & Wind Zones:** Levels 5 and 7 include rendered forcefield zones altering `gravityScale` and applying aerodynamic `forceX`/`forceY` impulses.

### Campaigns, Progression & Menus
- **7 Playable Levels:**
  1. `LEVEL 1: ROOKIE FLIGHT` (`EASY`) — 5 checkpoints, safe landing pads, dismissible Flight Briefing.
  2. `LEVEL 2: TURBO TUNNEL` (`CHALLENGING`) — 7 checkpoints, 5 moving drones & barriers.
  3. `LEVEL 3: NEON RUSH` (`FAST`) — 8 checkpoints, `1.8×` scroll speed, tighter passages, 6 moving hazards.
  4. `LEVEL 4: SKY FORTRESS` (`HARD`) — 8 checkpoints, rotating plasma spinners & orbiting sentinel.
  5. `LEVEL 5: GRAVITY STORM` (`STORM`) — 8 checkpoints, `LOW-G UPDRAFT`, `HEADWIND // 1.3G`, and `TAILWIND SURGE` zones.
  6. `LEVEL 6: INFERNO RUN` (`INTENSE`) — 9 checkpoints, thermal heat hazards, narrow corridors, progressive speed escalation.
  7. `LEVEL 7: ULTIMATE JETPACK CHALLENGE` (`EXTREME`) — 10 checkpoints combining wind zones, rotating spinners, thermal vents, variable-speed patrols, and grand victory fireworks celebration.
- **Menus & State Machine:** Loading progress bar, Main Menu, 7-card Level Selection showing `LOCKED` / `UNLOCKED` / `COMPLETED` states and `BEST` scores, Pause overlay (`RESUME`, `RESTART LEVEL`, `MAIN MENU`), Level Completed / Grand Victory screen, Game Over (`RETRY LEVEL`, `MAIN MENU`), and persistent `SOUND: ON / OFF` toggle.

---

## 4. Controls Documentation

| Control | Action | Notes |
| :--- | :--- | :--- |
| `SPACE` | Primary Jetpack Thrust | Propels upward (`thrustPower: 2350`); drains fuel (`18`/s); browser scroll prevented |
| `W` or `ArrowUp` | Upward Boost Assist | Optional upward thrust at `0.85×` power & `0.85×` fuel rate; does not stack with `SPACE` |
| `A` or `ArrowLeft` | Move Left | Horizontal flight acceleration (`1850`); leans character backward |
| `D` or `ArrowRight` | Move Right | Horizontal flight acceleration (`1850`); leans character forward |
| `P` or `ESC` | Pause / Resume | Ignored on key auto-repeat (`!event.repeat`); freezes gameplay updates while paused |
| Tab Hidden / Blur | Safety Handling | Switching browser tabs auto-pauses active gameplay; window blur releases held keys |
| UI Buttons | Navigation & Audio | `PLAY`, `LEVEL SELECTION`, `SOUND: ON/OFF`, `PAUSE`, `GOT IT`, `NEXT: LEVEL X`, `RESTART LEVEL`, `RETRY LEVEL`, `MAIN MENU` |

---

## 5. Testing Documentation

### Automated Verification Performed in Workspace
- **Static Integrity & DOM Binding Checks:**
  - Verified `19` JavaScript ES modules in `src/` with `0` broken relative imports and `0` brace/parenthesis mismatches.
  - Verified `index.html` (`63` unique element IDs, `0` duplicates) aligns with all `56` `UIManager.getElement(...)` calls (`0` missing DOM elements).
  - Verified `styles/main.css` balanced CSS braces (`157` open / `157` close) and background renderer methods perform `0` per-frame gradient allocations.
- **Level Geometry & Bounds Audit:**
  - Checked Levels 1–7 checkpoint counts (`5, 7, 8, 8, 8, 9, 10`), hazard counts, finish-deck alignment (`finishLine.y + finishLine.height === finishDeck.y`), and confirmed `0` out-of-bounds checkpoints.
- **Headless Browser Initialization Check:**
  - Served the project over a temporary local HTTP server and ran headless Chrome (`--headless=new --dump-dom`) to confirm clean module boot, canvas initialization, HUD initialization (`LEVEL 1 • ROOKIE FLIGHT`, `100%` fuel), and `#error-screen` remaining hidden.

### Manual Browser Verification Checklist
1. Serve the workspace root over HTTP (`npx serve .`, `python -m http.server 4173`, VS Code Live Server, or PowerShell `HttpListener`).
2. Confirm **Main Menu** loads cleanly with `SOUND: ON` toggle and `LEVEL SELECTION` showing Level 1 `UNLOCKED` and Levels 2–7 `LOCKED`.
3. Test **Level 1 – Rookie Flight**: dismiss tutorial briefing, test `SPACE` + `A/D`/Arrows, verify fuel consumption & `START PAD • REFUEL` regeneration, verify finish gate stays locked until all `5` checkpoints are cleared, and unlock Level 2 on victory.
4. Play through **Levels 2–7** verifying hazard cooldown/knockback, Level 4 spinners, Level 5 wind/gravity zones, Level 6 progressive thermal run, and Level 7 Grand Victory fireworks + `CAMPAIGN CLEARED` badge.
5. Refresh the browser mid-campaign to verify `localStorage` (`jetpack_race_progress_v1`) preserves unlocked circuits, completed badges, and best scores.
6. Test **Pause (`P` / `ESC`)**, **Restart**, **Game Over** (`0%` fuel off recharge pads), **Sound Mute**, and window resizing across desktop/narrow viewports.

---

## 6. Development Milestone Records

### Committed Repository Milestones (`git log`)

| Milestone | Commit | Date | Summary |
| :--- | :--- | :--- | :--- |
| Phase 01 - Project Foundation | `d21f93c` | 2026-12-02 | Initial project skeleton, HTML5 canvas viewport shell, responsive DPR renderer, main loop, and UI overlays. |
| Phase 02 - Jetpack Flight Physics | `33a102a` | 2026-12-02 | Delta-time jetpack thrust, gravity, horizontal acceleration/friction, arena & platform collisions, and keyboard input handling. |
| Phase 03 - Checkpoint and Scoring System | `0db850f` | 2026-12-02 | Swept ring collision detection, sequential checkpoint counters, scoring logic, and HUD score/ring banners. |
| Phase 04 - Fuel Management and HUD | `5eb8e93` | 2026-12-02 | Finite fuel tank, burn rate on thrust, start-pad recharge delay/rate, out-of-fuel failure handling, and fuel HUD bar. |
| Phase 05 - Level 1 Tutorial Race | `d1fad6d` | 2026-12-02 | Structured Level 1 arena with start pad, safe pads, 5 checkpoints, finish line gate, and dismissible tutorial instructions. |
| Phase 06 - Level 2 Hazard Race | `47fe79c` | 2026-12-02 | Distinct Level 2 canyon arena, 7-checkpoint course, moving drones/barriers, impact cooldown, knockback, and HUD warning flash. |
| Phase 07 - Win Lose Restart and Pause | `3dbaf39` | 2026-12-02 | Reliable state machine for Main Menu, Playing, Paused (`ESC`/`P`), Level Completed, Game Over, and full entity resets. |
| Phase 08 - Menus Sound and Visual Effects | `d8a7731` | 2026-12-02 | Futuristic menu polish, Level Selection view, Web Audio synthesized SFX with master sound toggle, starfield, and glow effects. |
| Phase 09 - Testing Bug Fixing and Optimization | `72933dc` | 2026-12-02 | Stability fixes, single animation loop enforcement, DOM dirty-checking, gradient caching, and responsive layout testing. |
| Phase 10 - Final Polish and Release | `8b7c401` | 2026-12-02 | Visual cohesion across screens, comprehensive `README.md`, release verification, and deployment readiness. |
| Extra 01 - Player Animation Polish | `be4b890` | 2026-12-02 | Smooth `damp`-based character idle bobbing, flight/fall posture blending, velocity tilt, articulated limbs, and thruster glow. |
| Extra 02 - Jetpack Particle Effects | `0a7a946` | 2026-12-03 | Multi-palette blue/cyan/orange exhaust particle emitter scaled by thrust intensity with pooled additive rendering. |
| Extra 03 - Checkpoint Visual Polish | `0529196` | 2026-12-03 | Rotating neon dashed rings, pulsing collection animation, shockwaves, and confetti particle bursts. |
| Extra 04 - Fuel HUD Enhancement | `30697db` | 2026-12-03 | Segmented 25% tick fuel track, compositor `scaleX` bar transitions, tiered glow states, and calm low/empty indicators. |
| Extra 05 - Background Enhancement | `54b4acc` | 2026-12-03 | Cached theme sky/nebula/haze/floor gradients, level-specific celestial landmarks, and dual-layer parallax skylines/ridges. |

### Active Workspace & Documentation Milestones
- **7-Level Campaign Expansion (Current Working Tree):** Added Levels 3–7 (`src/level3.js`–`src/level7.js`), `src/levels.js`, persistent `ProgressManager` (`src/progress.js`), rotating spinners & thermal hazards (`src/hazards.js`), gravity/wind zones (`src/player.js`, `src/renderer.js`), 7-card locked/unlocked/completed level selector (`src/ui.js`, `index.html`, `styles/main.css`), and Level 7 Grand Victory celebration (`src/game.js`, `src/audio.js`).
- **Git Documentation Milestone (`PROJECT_MILESTONES.md`):** Established consolidated project documentation covering architecture, feature inventory, controls, testing verification, and full milestone traceability on `origin/main`.
