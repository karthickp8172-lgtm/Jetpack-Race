# JETPACK RACE — Technical Architecture

This document describes the technical architecture, module responsibilities, HTML/CSS structure, subsystem interactions, game loop, and rendering pipeline of **JETPACK RACE**, based directly on the current codebase.

---

## 1. Architectural Overview

**JETPACK RACE** is a dependency-free, client-side HTML5 browser game structured around a clean separation between:
- **DOM & CSS Shell (`index.html`, `styles/main.css`, `src/ui.js`)**: Responsive HUD telemetry, menus, overlays, and accessibility attributes.
- **Game Simulation & State Orchestration (`src/game.js`, `src/player.js`, `src/checkpoints.js`, `src/hazards.js`, `src/progress.js`)**: Delta-time physics, entity state, collision detection, progression persistence, and finite-state transitions inside a `1280 × 720` virtual coordinate system.
- **Canvas 2D Presentation (`src/renderer.js`)**: Viewport-aware DPR scaling, gradient-cached parallax backgrounds, vector character animation, hazards, checkpoints, and additive particle effects.
- **Declarative Level Data (`src/config.js`, `src/levels.js`, `src/level1.js`–`src/level7.js`)**: Frozen configuration objects separating tuning constants and circuit layouts from simulation code.
- **Procedural Audio & Input (`src/audio.js`, `src/input.js`)**: Zero-asset Web Audio API synthesizer and scroll-safe keyboard state tracking.

---

## 2. Project Folder Structure

```text
Jetpack Race/
├── index.html                  # Application shell, HUD overlay, menus, and module script entry
├── README.md                   # Project overview, local launch instructions, and deployment notes
├── GAMEPLAY_CONTROLS.md        # Keyboard controls, flight mechanics, HUD, and menu navigation guide
├── PROJECT_MILESTONES.md       # Chronological feature and commit milestone record
├── TECHNICAL_ARCHITECTURE.md   # System architecture, module contracts, loop, and render pipeline
├── assets/
│   └── README.md               # Reserved folder for optional external assets (currently procedural-only)
├── styles/
│   └── main.css                # Neon arcade styling, HUD fuel tiers, overlays, and responsive breakpoints
└── src/
    ├── main.js                 # DOM bootstrap and top-level initialization error boundary
    ├── config.js               # Frozen engine constants (virtual dimensions, physics, fuel, audio, colors)
    ├── game.js                 # Core Game controller, single rAF loop, and state machine
    ├── input.js                # Keyboard listener, scroll prevention, and pause callback emitter
    ├── player.js               # Jetpack physics, zone forces, fuel burn/refill, animation, and exhaust
    ├── checkpoints.js          # Swept ring collision detection, animations, and collection bursts
    ├── hazards.js              # Linear, orbiting, rotating spinner, and thermal hazard patrols/collisions
    ├── renderer.js             # DPR-aware Canvas 2D renderer and theme gradient caching
    ├── audio.js                # Web Audio API sound effects synthesizer and continuous thruster loop
    ├── ui.js                   # DOM controller for HUD updates, dynamic level cards, and modals
    ├── progress.js             # localStorage campaign unlock, completion, and best-score persistence
    ├── levels.js               # Registry exporting LEVELS_LIST, LEVELS_BY_ID, TOTAL_LEVELS, getLevelById
    ├── level1.js               # Level 1: Rookie Flight configuration + tutorial instructions
    ├── level2.js               # Level 2: Turbo Tunnel configuration + canyon hazards
    ├── level3.js               # Level 3: Neon Rush configuration (1.8x scroll, tight passages)
    ├── level4.js               # Level 4: Sky Fortress configuration (rotating spinners & orbiter)
    ├── level5.js               # Level 5: Gravity Storm configuration (gravity/wind atmospheric zones)
    ├── level6.js               # Level 6: Inferno Run configuration (thermal hazards + progressive speed)
    └── level7.js               # Level 7: Ultimate Jetpack Challenge configuration (combined mechanics + finale)
```

---

## 3. HTML & CSS Architecture

### DOM Layering (`index.html`)
`index.html` wraps the entire application inside `<div id="app" class="app-shell">`, stacking the canvas beneath non-blocking telemetry and modal overlays:

| Layer (`z-index`) | Element ID(s) | Purpose |
| :--- | :--- | :--- |
| Base (`0` / flow) | `#game-canvas` | Full-viewport `<canvas>` filling `.app-shell` (`100% × 100%`) |
| Flash (`9`) | `#hud-hazard-flash` | Full-screen radial red flash (`pointer-events: none`) on hazard impact |
| HUD (`10`) | `#hud-overlay` | Top bar (`pointer-events: none` container, `pointer-events: auto` on buttons) holding fuel gauge, score, rings, circuit title, sound toggle, and pause button |
| Briefing (`11`) | `#tutorial-panel` | Dismissible Level 1 flight checklist (`#tutorial-list`, `#btn-dismiss-tutorial`) |
| Toast (`12`) | `#hud-notification` | Timed center banner for checkpoint bonuses, unlock notices, and hazard warnings |
| Modals (`20`) | `#start-screen`, `#pause-screen`, `#complete-screen`, `#gameover-screen`, `#error-screen` | Fullscreen blurred modal overlays (`role="dialog"` / `role="alert"`) toggled cleanly with `.hidden` |

### Styling & Performance Patterns (`styles/main.css`)
- **Theme Tokens (`:root`):** Centralizes `--bg-deep`, `--bg-panel`, `--border-neon`, `--neon-cyan`, `--neon-magenta`, `--neon-lime`, `--neon-amber`, `--text-primary`, `--text-muted`, `--font-display`, and `--font-mono`.
- **Compositor-Friendly Fuel Bar:** `.fuel-bar-fill` keeps `width: 100%` and animates via `transform: scaleX(...)` (`transform-origin: left center`, `will-change: transform`) instead of layout-triggering width mutations. State classes on `.fuel-badge` (`is-sufficient`, `is-medium`, `is-low`, `is-empty`, `is-recharging`) drive color gradients and calm `lowFuelBreath` animation.
- **Dynamic Level Selection Grid:** `.start-panel.is-levels-open` expands width to `min(920px, 100%)` and houses `.level-cards` (`grid-template-columns: repeat(auto-fit, minmax(240px, 1fr))` with bounded vertical scroll) styling `.is-locked`, `.is-unlocked`, `.is-completed`, and `.is-active` cards.
- **Responsive Breakpoints:**
  - `@media (max-width: 960px)`: Hides `.hud-center` (`#hud-phase`) to keep fuel/score/rings badges uncrowded.
  - `@media (max-width: 720px)`: Compact `.hud-badge` padding, narrower `.fuel-bar` (`92px`), single-column `.level-cards` and `.stats-grid`, and adjusted `.tutorial-panel`/`.hud-notification` vertical offsets.

---

## 4. JavaScript Module Responsibilities

| Module | Primary Class / Exports | Responsibilities |
| :--- | :--- | :--- |
| `src/main.js` | `bootstrapGame()`, `init()` | Resolves `#game-canvas`, instantiates `Game`, starts the loop on `DOMContentLoaded` (or immediately), and surfaces fatal boot errors via `#error-screen`. |
| `src/config.js` | `GAME_CONFIG`, `GAME_STATES`, `COLORS`, `STARFIELD_LAYERS`, `PLATFORM_CONFIG`, `ARENA_BOUNDS`, `PLAYER_PHYSICS`, `FUEL_CONFIG`, `PLAYER_CONFIG`, `CHECKPOINT_CONFIG`, `HAZARD_CONFIG`, `AUDIO_CONFIG` | Immutable `Object.freeze` constants governing virtual resolution (`1280 × 720`), delta clamp (`0.05`s), state keys, starfield layer speeds, physics forces, fuel capacity/burn/regen rates, and hazard penalties. |
| `src/game.js` | `Game` | Coordinates all subsystems, owns the `requestAnimationFrame` loop (`isLoopRunning` guard), handles level selection/loading/resets, computes progressive speed scaling (`getSpeedScale()`), enforces finish unlock and stranded Game Over rules, and drives Level 7 celebration bursts. |
| `src/input.js` | `InputManager` | Maintains active key set (`keys`), normalizes `WASD` / Arrow / `Space` axes in `getState()`, prevents browser scroll on arrow/space keys outside editable fields, clears keys on window blur, and dispatches pause callbacks on `!event.repeat` `Escape`/`KeyP`. |
| `src/player.js` | `Player` | Integrates acceleration/velocity/position, evaluates overlapping wind/gravity zones (`evaluateZones`), resolves arena walls and one-way top-surface platform landings (`resolveCollisions`), tracks fuel burn/recharge/stranded checks, runs `damp()`-smoothed animation blending (`idle`, `flying`, `falling`), and emits thruster/trail particles (`MAX_PARTICLES = 160`). |
| `src/checkpoints.js` | `CheckpointManager` | Tracks ring collection state, runs continuous line-segment-to-circle checks (`distanceToSegmentSq`) between previous and current player centers, advances rotation/pulse animations, and manages shockwaves, burst particles, and floating `+N` popups. |
| `src/hazards.js` | `HazardManager` | Instantiates and updates `linear` (`x`/`y`), `orbit` (`cos`/`sin`), and `spinner` (`angle` rotation) hazards with optional sinusoidal speed modulation and global `speedScale`; checks AABB or exact segment-to-AABB (`segmentToBoxDistSq`) collisions while respecting `player.isInvulnerable()`. |
| `src/renderer.js` | `Renderer` | Handles DPR-scaled canvas sizing (`Math.min(dpr, 2)`), letterboxed virtual-coordinate transform (`scale`, `offsetX`, `offsetY`) + screen shake, theme gradient caching (`ensureThemeCaches`), two-layer parallax skylines/ridges, zone visuals (`drawZones`), platforms, finish gate, checkpoints, hazards, additive particles, and articulated player rig. |
| `src/audio.js` | `SoundManager` | Lazily creates/resumes `AudioContext` on user interaction, enforces master mute (`setEnabled`), synthesizes continuous bandpass noise + sawtooth thruster loop (`setThrustActive`), and plays procedural tones for button clicks, checkpoints, hazard hits, level completion, Level 7 grand victory, and game over. |
| `src/ui.js` | `UIManager` | Validates required DOM elements at startup (`getElement`), registers tracked listeners (`_listeners` for `destroy()`), renders 7 progression-aware level cards (`renderLevelCards`), dirty-checks HUD updates (`_lastScore`, `_lastCollected`, `_lastFuelWidth`, `_lastFuelPercent`, `_lastFuelMode`), and controls overlay visibility. |
| `src/progress.js` | `ProgressManager` | Reads, sanitizes, and saves progression (`unlockedLevel`, `completedLevels`, `bestScores`, `selectedLevel`) to `localStorage` under `jetpack_race_progress_v1` with safe fallbacks for restricted browser storage. |
| `src/levels.js` & `src/level1.js`–`level7.js` | `LEVELS_LIST`, `LEVELS_BY_ID`, `TOTAL_LEVELS`, `getLevelById`, `LEVEL_1`..`LEVEL_7` | Pure declarative level definitions specifying `theme`, `modifiers`, `zones`, `startPosition`, `platforms`, `checkpoints`, `hazards`, `finishLine`, and UI strings. |

---

## 5. System Interaction Architecture

`Game` acts as the central coordinator; leaf modules (`Player`, `CheckpointManager`, `HazardManager`, `InputManager`, `SoundManager`, `UIManager`, `ProgressManager`, `Renderer`) do not hold references to one another directly—data flows cleanly through `Game`:

```text
  [DOM Events / Keyboard]
      ├── UIManager callbacks ─────────────────────────┐
      └── InputManager (getState / onPauseToggle) ─────┼──▶ [ Game (src/game.js) ]
                                                       │       ├── reads/saves ──▶ ProgressManager (localStorage)
                                                       │       ├── loads config ─▶ levels.js (LEVEL_1..LEVEL_7)
                                                       │       ├── drives SFX ───▶ SoundManager (Web Audio API)
                                                       │       ├── updates ──────▶ Player (physics + zones + fuel)
                                                       │       ├── updates ──────▶ HazardManager (patrols + hitboxes)
                                                       │       ├── updates ──────▶ CheckpointManager (swept rings)
                                                       │       └── passes state ─▶ UIManager (DOM HUD & overlays)
                                                       │                       └─▶ Renderer.render(sceneState) ──▶ Canvas 2D
```

### Key Cross-System Contracts
- **Level Data → Simulation & Rendering:** `Game` reads `this.level` from `levels.js`:
  - `level.platforms` and `level.zones` pass into `Player.update(...)` so platform refueling (`isRechargePad`) and zone forces (`gravityScale`, `forceX`, `forceY`) operate transparently per level.
  - `level.hazards` initializes `HazardManager.reset(...)`, and `level.modifiers` (`scrollMultiplier`, `progressiveSpeedRate`, `maxSpeedScale`) drives both background scroll speed and `HazardManager.update(dt, speedScale)`.
  - `level.checkpoints` initializes `CheckpointManager.reset(...)`, while `level.finishLine` is checked against `player.intersects(...)` only after `checkpoints.getRemainingCount() === 0`.
  - `level.theme` and `level.zones` pass into `Renderer.render(sceneState)` so visual sky gradients, parallax silhouettes, celestial landmarks, and forcefield zones adapt without extra code branches in `Game`.
- **Player ↔ Hazards & Checkpoints:**
  - Before stepping `Player.update(...)`, `Game.update(dt)` captures `prevPlayerCenter` so `CheckpointManager.checkPlayerCollisions(prevPlayerCenter, player)` evaluates swept line-segment intersections against the post-step player bounds.
  - `HazardManager.checkPlayerCollision(player)` checks `player.isInvulnerable()` first; on contact, `Game` subtracts points, invokes `player.applyHazardHit(...)` (setting `invulnerabilityTimer` and `stunTimer`), triggers `hazards.spawnHitEffect(...)`, activates `shakeTimer`, flashes `#hud-hazard-flash`, and plays `sound.playHazardHit()`.
- **Completion → Progression & Audio/UI:**
  - Crossing an unlocked finish gate calls `ProgressManager.recordCompletion(level.id, score)`, refreshes the 7-card selector via `UIManager.renderLevelCards(...)`, plays `playFinalVictory()` on `level.isFinalLevel` (Level 7) or `playLevelComplete()` on Levels 1–6, and switches `UIManager.showCompleteScreen(...)`.

---

## 6. Game Loop, State Machine, and Rendering Flow

### Initialization & Single Animation Loop
1. `main.js` resolves `#game-canvas` and constructs `new Game(canvas)`, which loads saved state via `ProgressManager`, builds the 3-layer starfield (`STARFIELD_LAYERS`), binds `resize`, `visibilitychange`, keyboard pause, and UI handlers, renders the level cards, and sets initial state to `GAME_STATES.LOADING`.
2. `game.startLoop()` guards against duplicate loops (`if (this.isLoopRunning) return;`) and requests the single `requestAnimationFrame(this.loop)` chain.
3. On every animation tick, `Game.loop(timestamp)`:
   - Computes `rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000)` and clamps `dt = Math.min(rawDt, GAME_CONFIG.MAX_DELTA_TIME)`.
   - Executes `this.update(dt)` followed by `this.render()`.

### State Machine Update Flow (`Game.update(dt)`)
- **`LOADING`:** Advances `loadingElapsed` toward `GAME_CONFIG.LOADING_DURATION` (`0.55`s), updating `#loading-bar` until `progress >= 1`, then transitions to `MAIN_MENU` while keeping the live background arena and idle player hovering cleanly behind the overlay.
- **`MAIN_MENU`:** Continues running background starfield/parallax scrolling (`updateEnvironment`), idle player bob animation (`isSimulatingPhysics = false`), and hazard/checkpoint preview animations for whichever unlocked circuit is selected.
- **`PLAYING`:** Increments `levelElapsed`, advances environment scroll & speed scaling, simulates `Player` physics + fuel + zones, advances `HazardManager` & checks collisions, updates `CheckpointManager` animations & swept pickups, checks finish-line entry (`checkFinishLine`), checks stranded out-of-fuel failure (`checkGameOver`), counts down HUD toast notifications, and decays screen-shake timers.
- **`PAUSED` & `GAME_OVER`:** `update(dt)` returns early immediately, freezing player movement, fuel burn, hazards, and timers while still allowing `render()` (and viewport resize repaints) to draw the frozen arena cleanly behind the modal.
- **`LEVEL_COMPLETED`:** Freezes gameplay updates; on Level 7 (`this.level.isFinalLevel`), updates `celebrationParticles` bursts (`updateCelebration(dt)`) for live victory fireworks behind `#complete-screen`.

### Ordered Rendering Pipeline (`Renderer.render(sceneState)`)
Each frame executes a deterministic layered draw sequence:

1. **Physical Viewport Backdrop (`drawBackdropFill`):** Sets identity DPR transform (`setTransform(dpr, 0, 0, dpr, 0, 0)`) and fills the full viewport with cached theme sky gradient.
2. **Virtual Arena Transform & Shake:** Saves context, translates to centered letterbox `(offsetX, offsetY)` + scaled hit `shakeOffset`, scales by uniform `this.scale`, and clips to `1280 × 720`.
3. **Atmospheric Sky & Celestial Landmark (`drawAtmosphericBackground`):** Uses cached gradients (`ensureThemeCaches`) for sky, pulsing nebulae, and level-variant landmark (ringed planet in `skyway`, eclipsed core in `canyon`).
4. **Animated Starfield (`drawStarfield`):** Draws twinkling 3-layer stars with soft halos and streaks on fast foreground stars (`speed > 50`).
5. **Parallax Arena Environment (`drawArenaEnvironment`):** Renders far parallax silhouettes/peaks (`0.08×` scroll), cached horizon haze band, soft diagonal ambient glow shafts, mid-distance skyline towers with pulsing beacons (`0.22×` scroll), dashed aerial lane lines (`1.4×`), theme-matched scrolling perspective floor grid (`1.0×`), neon horizon rail, and containment rails.
6. **Environmental Forcefields (`drawZones`):** Renders wind/gravity zone rectangles with animated directional chevrons or gravity wave bands and labels.
7. **Arena Structures (`drawPlatforms`, `drawFinishLine`):** Renders support pylons, chamfered hulls, chevrons, beacons, and the locked/unlocked finish gate.
8. **Interactive Course Entities (`drawCheckpoints`, `drawHazards`):** Renders active/collected checkpoint rings behind hazards and players, followed by patrol guides and `drone`/`barrier`/`spinner`/`thermal` hazards.
9. **Particles & Character (`drawParticles`, `drawPlayer`):** Draws thruster exhaust, checkpoint bursts, hazard sparks, and Level 7 celebration fireworks under additive `'lighter'` blending, then renders the dynamic platform/floor shadow, invulnerability indicator, articulated player suit/visor, and multi-layered thruster flames.
10. **Foreground Feedback (`drawShockwaves`, `drawFloatingTexts`):** Draws expanding impact/collection shockwave rings and floating `+N` checkpoint score popups, then restores the canvas state.
