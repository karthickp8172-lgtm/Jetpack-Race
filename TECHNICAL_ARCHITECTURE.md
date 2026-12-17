# JETPACK RACE — Technical Architecture

This document describes the technical architecture of **JETPACK RACE** based strictly on the existing workspace files. No features, files, or external runtime dependencies outside the codebase are assumed.

---

## 1. Project Architecture Overview

**JETPACK RACE** is a pure client-side HTML5 browser game written in vanilla **HTML**, **CSS**, and **JavaScript ES Modules** (`<script type="module">`), with no bundler, package manager, or external third-party libraries.

The application follows a **central-coordinator architecture** anchored by `Game` (`src/game.js`):
- **Presentation Shell (`index.html`, `styles/main.css`, `src/ui.js`)**: Renders the full-viewport `<canvas>`, top HUD telemetry bar, dismissible tutorial panel, and modal overlays (`#start-screen`, `#pause-screen`, `#complete-screen`, `#gameover-screen`, `#error-screen`).
- **Fixed-Virtual-Coordinate Simulation (`src/game.js`, `src/player.js`, `src/checkpoints.js`, `src/hazards.js`)**: Simulates physics, collisions, fuel consumption, and entity state in a fixed `1280 × 720` virtual arena using clamped delta time (`MAX_DELTA_TIME: 0.05`s).
- **Canvas 2D Renderer (`src/renderer.js`)**: Maps the `1280 × 720` virtual space onto any viewport using uniform letterboxing (`scale`, `offsetX`, `offsetY`) and capped DPR scaling (`Math.min(window.devicePixelRatio || 1, 2)`).
- **Declarative Level & Engine Configs (`src/config.js`, `src/levels.js`, `src/level1.js`–`src/level7.js`)**: Separates immutable physics/UI constants and level definitions (`Object.freeze`) from engine logic.
- **Standalone Subsystems (`src/input.js`, `src/audio.js`, `src/progress.js`)**: Encapsulate keyboard state, procedural Web Audio SFX synthesis, and `localStorage` persistence independently of rendering.

```text
  [index.html + styles/main.css]
        │
        ▼
  src/main.js ──▶ new Game(canvas) ──▶ startLoop() [requestAnimationFrame]
                        │
        ┌───────────────┼───────────────────┬───────────────────┐
        ▼               ▼                   ▼                   ▼
  InputManager    Player / Zones     HazardManager       CheckpointManager
  (Keyboard)    (Physics & Fuel)   (Linear/Orbit/Spin)  (Swept Ring Checks)
        │               │                   │                   │
        └───────────────┴─────────┬─────────┴───────────────────┘
                                  ▼
         UIManager (DOM HUD/Modals) + ProgressManager (localStorage)
                                  │
                                  ▼
         SoundManager (Web Audio) + Renderer (Canvas 2D Virtual Scene)
```

---

## 2. Folder and File Structure

```text
Jetpack Race/
├── index.html                  # Root document: canvas element, HUD, and modal overlays
├── README.md                   # Project overview, local HTTP launch steps, and release notes
├── GAMEPLAY_CONTROLS.md        # Keyboard, flight, action, HUD, and navigation controls guide
├── PROJECT_MILESTONES.md       # Milestone history and feature inventory
├── TECHNICAL_ARCHITECTURE.md   # Technical architecture documentation (this file)
├── assets/
│   └── README.md               # Placeholder directory reserved for future visual/audio assets
├── styles/
│   └── main.css                # Arcade neon CSS tokens, overlays, HUD fuel bar, responsive media rules
└── src/
    ├── main.js                 # DOM bootstrapper and top-level initialization error handler
    ├── config.js               # Frozen engine constants (arena, physics, fuel, checkpoints, hazards, audio)
    ├── game.js                 # Game controller, single rAF loop, state machine, and orchestration
    ├── input.js                # Keyboard input tracker, scroll prevention, and pause key callbacks
    ├── player.js               # Player kinematics, zone evaluation, platform collision, fuel, and animations
    ├── checkpoints.js          # Checkpoint ring tracking, swept collision detection, and collection VFX
    ├── hazards.js              # Moving/orbiting/rotating/thermal hazards, collision cooldown, hit sparks
    ├── renderer.js             # DPR-scaled Canvas 2D renderer with theme gradient caching & parallax
    ├── audio.js                # Web Audio API procedural sound effects and thruster noise loop
    ├── ui.js                   # DOM bindings, dirty-checked HUD updates, dynamic 7-level card rendering
    ├── progress.js             # localStorage unlock, completion, selected circuit, and best-score persistence
    ├── levels.js               # Unified 7-level registry (LEVELS_LIST, LEVELS_BY_ID, TOTAL_LEVELS, getLevelById)
    ├── level1.js               # Level 1: Rookie Flight (5 checkpoints, safe pads, tutorial instructions)
    ├── level2.js               # Level 2: Turbo Tunnel (7 checkpoints, 5 moving drones/barriers)
    ├── level3.js               # Level 3: Neon Rush (8 checkpoints, 1.8x scroll multiplier, 6 hazards)
    ├── level4.js               # Level 4: Sky Fortress (8 checkpoints, 3 rotating spinners, 1 orbiting drone)
    ├── level5.js               # Level 5: Gravity Storm (8 checkpoints, 3 gravity/wind atmospheric zones)
    ├── level6.js               # Level 6: Inferno Run (9 checkpoints, thermal hazards, progressive speed)
    └── level7.js               # Level 7: Ultimate Jetpack Challenge (10 checkpoints, wind + mixed hazards + finale)
```

---

## 3. Responsibilities of the Existing JavaScript Modules

| Module | Exports | Core Responsibilities |
| :--- | :--- | :--- |
| `src/main.js` | Script entrypoint (`bootstrapGame`, `init`) | Locates `#game-canvas`, validates `HTMLCanvasElement`, constructs `Game`, starts the loop, and displays fatal startup errors in `#error-screen`. |
| `src/config.js` | `GAME_CONFIG`, `GAME_STATES`, `COLORS`, `STARFIELD_LAYERS`, `PLATFORM_CONFIG`, `ARENA_BOUNDS`, `PLAYER_PHYSICS`, `FUEL_CONFIG`, `PLAYER_CONFIG`, `CHECKPOINT_CONFIG`, `HAZARD_CONFIG`, `AUDIO_CONFIG` | Holds all immutable engine constants (`1280 × 720` virtual dimensions, gravity `1180`, thrust `2350`, fuel `100`, burn rate `18`/s, cooldown `1.4`s, default volume `0.35`, etc.). |
| `src/game.js` | `Game` | Orchestrates initialization, event listeners, single `requestAnimationFrame` loop, state transitions, delta-time updates, speed ramp calculation (`getSpeedScale`), collision responses, finish/loss detection, and render dispatch. |
| `src/input.js` | `InputManager` | Listens for `keydown`/`keyup`/`blur`, prevents scrolling on `Space` and Arrow keys outside editable fields, emits non-repeating `Escape`/`KeyP` pause events, and exposes `getState()`. |
| `src/player.js` | `Player` | Simulates player position/velocity, applies active zone forces (`evaluateZones`), resolves walls and one-way platforms (`resolveCollisions`), manages fuel burn/refill, tracks stun/invulnerability timers, interpolates pose angles (`damp`), and spawns exhaust/trail particles (`MAX_PARTICLES = 160`). |
| `src/checkpoints.js` | `CheckpointManager` | Resets per-level checkpoints, advances ring pulse/rotation animations, detects swept ring intersections (`distanceToSegmentSq`), and spawns dual shockwaves, particle bursts, and floating `+points` text. |
| `src/hazards.js` | `HazardManager` | Updates linear (`x`/`y`), circular (`orbit`), and rotating blade (`spinner`) hazards with optional `speedModAmp`/`speedModFreq` and global `speedScale`; resolves AABB and rotated segment-to-AABB (`segmentToBoxDistSq`) collisions when player is not invulnerable. |
| `src/renderer.js` | `Renderer` | Sizes physical canvas by viewport × capped DPR, transforms virtual `1280 × 720` space, caches gradients per theme (`ensureThemeCaches`), draws parallax skylines/ridges, zones, platforms, finish gate, checkpoints, hazards, additive particles, player character, shockwaves, and floating texts. |
| `src/audio.js` | `SoundManager` | Safely initializes/resumes Web Audio `AudioContext` on user interaction, toggles mute (`setEnabled`), maintains continuous filtered-noise + oscillator thruster loop (`setThrustActive`), and plays procedural tones (`playButtonClick`, `playCheckpoint`, `playHazardHit`, `playLevelComplete`, `playFinalVictory`, `playGameOver`). |
| `src/ui.js` | `UIManager` | Caches required DOM nodes via strict `getElement(id)`, renders all 7 level selection cards dynamically (`renderLevelCards`), dirty-checks HUD writes (`updateScore`, `updateCheckpoints`, `updateFuel` using CSS `scaleX`), and manages overlay state (`showStartScreen`, `showPauseScreen`, `showCompleteScreen`, `showGameOverScreen`, `showError`). |
| `src/progress.js` | `ProgressManager` | Persists and sanitizes `unlockedLevel`, `completedLevels`, `bestScores`, and `selectedLevel` under `localStorage` key `'jetpack_race_progress_v1'`. |
| `src/levels.js` | `LEVELS_LIST`, `TOTAL_LEVELS`, `LEVELS_BY_ID`, `getLevelById` | Aggregates `LEVEL_1` through `LEVEL_7` into an ordered readonly array (`TOTAL_LEVELS = 7`) and ID lookup table. |
| `src/level1.js`–`level7.js` | `LEVEL_1` .. `LEVEL_7` | Static, frozen level descriptors defining arena visuals (`theme`), scroll/speed `modifiers`, environmental `zones`, `startPosition`, `platforms`, `checkpoints`, `hazards`, `finishLine`, and UI labels. |

---

## 4. Game Initialization and Main Loop

### Bootstrap Sequence
1. In `index.html`, `<script type="module" src="./src/main.js"></script>` loads the module graph.
2. `src/main.js` waits for `DOMContentLoaded` if `document.readyState === 'loading'`, otherwise invokes `init()` immediately.
3. `bootstrapGame()` retrieves `#game-canvas`, instantiates `new Game(canvas)`, and calls `game.startLoop()`. Any thrown error is caught and shown in `#error-screen`.
4. Inside `Game.constructor(canvas)` (`src/game.js`):
   - Initializes `ProgressManager(TOTAL_LEVELS)` and resolves starting level (`getLevelById(this.progress.getSelectedLevel()) ?? LEVELS_LIST[0]`).
   - Instantiates `Renderer`, `InputManager`, `SoundManager`, `Player`, `CheckpointManager`, `HazardManager`, and `UIManager`.
   - Generates the 3-layer starfield (`createStarfield()` from `STARFIELD_LAYERS`).
   - Resets player to `this.level.startPosition`, binds `window.resize`, `document.visibilitychange`, pause keys, and UI button handlers (`bindEvents()`), renders the 7 level cards (`refreshLevelSelectionUI()`), and displays the loading progress bar on `#start-screen`.

### Single-Loop Execution & State Machine
`Game.startLoop()` enforces a single `requestAnimationFrame` loop via `this.isLoopRunning`:

```javascript
loop(timestamp) {
  if (!this.isLoopRunning) {
    return;
  }

  const rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
  const dt = Math.min(rawDt, GAME_CONFIG.MAX_DELTA_TIME); // capped at 0.05s
  this.lastTimestamp = timestamp;

  this.update(dt);
  this.render();

  this.rafId = requestAnimationFrame(this.loop);
}
```

State behavior inside `Game.update(dt)`:
- `GAME_STATES.LOADING` (`'loading'`): Increments `loadingElapsed` toward `0.55`s (`GAME_CONFIG.LOADING_DURATION`); at `100%`, unlocks `PLAY` / `PLAY SELECTED` and transitions to `MAIN_MENU`.
- `GAME_STATES.MAIN_MENU` (`'main_menu'`): Animates background parallax (`updateEnvironment`), idle player hovering (`isSimulatingPhysics = false`), and level preview elements behind `#start-screen`.
- `GAME_STATES.PLAYING` (`'playing'`): Advances `levelElapsed`, environment scroll, `Player` physics/fuel/zones, `HazardManager` movement/collision, `CheckpointManager` swept checks, `checkFinishLine`, `checkGameOver`, `updateNotification`, and `shakeTimer`.
- `GAME_STATES.PAUSED` (`'paused'`) & `GAME_STATES.GAME_OVER` (`'game_over'`): Exits `update(dt)` early so positions, fuel, hazards, and timers remain frozen while `render()` continues drawing the frame (supporting clean browser resizing).
- `GAME_STATES.LEVEL_COMPLETED` (`'level_completed'`): Freezes gameplay; on Level 7 (`this.level.isFinalLevel`), runs `updateCelebration(dt)` to emit victory firework bursts behind `#complete-screen`.

---

## 5. Rendering and Player Movement Flow

### Player Movement & Physics Flow (`Player.update`)
When `isSimulatingPhysics === true` (during `PLAYING`), `Player.update(dt, inputState, true, platforms, zones)` executes each step in order:

1. **Cooldown & Stun Decay:** Decrements `invulnerabilityTimer` and `stunTimer`. When `stunTimer > 0`, directional and thrust inputs are locked (`isControlLocked = true`).
2. **Thrust & Fuel Update:** `SPACE` applies full thrust (`1.0×`, `burnRate: 18`/s); `W`/`ArrowUp` (when `SPACE` is not pressed) applies `upAssistFactor: 0.85` thrust and burn rate. When not thrusting and grounded on an `isRechargePad: true` platform past `regenDelay: 1.0`s, fuel recharges at `platformRegenRate: 28`/s.
3. **Zone & Horizontal Kinematics:** `evaluateZones(zones)` accumulates `gravityScale`, `forceX`, and `forceY` across any zones containing the player center `(position.x, position.y)`. Horizontal acceleration (`1850`), exponential air damping (`friction: 6.5`), and zone `forceX * dt` are applied and clamped to `maximumSpeed + min(160, |forceX| * 0.45)`.
4. **Vertical Kinematics:** Gravity (`1180 * gravityScale + forceY`) and upward thrust (`-2350 * factor`) update `velocity.y`, clamped to `[-540, +680]`.
5. **Integration & Collision Resolution:** Position advances (`position += velocity * dt`) and `resolveCollisions(prevBottom, platforms)` clamps walls/ceiling/floor and resolves one-way platform landings.
6. **Visual Animation & Particles:** `updateAnimation(dt)` blends `hoverOffset`, `breathingOffset`, `tiltAngle`, `legAngle`, `backLegAngle`, and `armAngle` via exponential smoothing (`damp`), then `emitParticles(dt)` / `updateParticles(dt)` manage exhaust and neon trail particles.

### Canvas 2D Rendering Flow (`Renderer.render`)
`Game.render()` passes a single `sceneState` snapshot to `Renderer.render(sceneState)`, which draws layers strictly back-to-front:

1. **`drawBackdropFill`:** Uses DPR identity transform (`setTransform(this.dpr, 0, 0, this.dpr, 0, 0)`) to fill the entire viewport with a cached vertical backdrop gradient.
2. **Virtual Space Transform:** Saves context, offsets to `(this.offsetX + shakeX * this.scale, this.offsetY + shakeY * this.scale)`, scales by `this.scale`, and clips to `1280 × 720`.
3. **`drawAtmosphericBackground`:** Draws cached sky gradient (`ensureThemeCaches`), pulsing cached nebulae, and level-specific celestial landmark (`skyway` ringed planet or `canyon` eclipsed core).
4. **`drawStarfield`:** Renders twinkling stars from `this.stars` with halos and streaks on foreground layer (`speed > 50`).
5. **`drawArenaEnvironment`:** Draws far parallax skylines/canyon ridges (`0.08×` scroll), cached horizon atmospheric haze, subtle light shafts, mid-distance parallax towers with pulsing spire beacons (`0.22×`), dashed aerial lane guides (`1.4×`), cached floor gradient + scrolling perspective grid (`1.0×`), glowing horizon rail, and arena containment lines.
6. **`drawZones`:** Renders wind and gravity zone rectangles with animated flow chevrons/waves and labels.
7. **`drawPlatforms` & `drawFinishLine`:** Renders platform pylons, chamfered hulls, deck chevrons, beacon lights, and the Finish Gate (`FINISH • LOCKED` or `FINISH • OPEN`).
8. **`drawCheckpoints` & `drawHazards`:** Renders glowing/collected checkpoint rings behind hazards (`drone`, `barrier`, rotating `spinner`, molten `thermal`) and their dashed patrol/orbit tracks.
9. **`drawParticles` & `drawPlayer`:** Renders player exhaust/trail, checkpoint bursts, hazard impact sparks, and celebration particles with `globalCompositeOperation = 'lighter'`, followed by dynamic surface shadow, invulnerability flicker ring, articulated suit/visor rig, and animated thruster flame cones.
10. **`drawShockwaves` & `drawFloatingTexts`:** Draws expanding ring shockwaves and floating `+N` point popups in the foreground before `ctx.restore()`.

---

## 6. Input and Collision Handling

### Input Handling (`src/input.js`)
`InputManager` maintains a `Set` of active `KeyboardEvent.code` strings:
- Prevents default scrolling (`event.preventDefault()`) for `Space`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, and `ArrowRight` unless focus is inside `<input>`, `<textarea>`, or `contentEditable`.
- Triggers pause callbacks on `!event.repeat && (event.code === 'Escape' || event.code === 'KeyP')`.
- Clears `this.keys` on `window` `blur` so keys do not remain stuck if the user alt-tabs.
- Normalizes `horizontal` (`-1 | 0 | 1`) and `vertical` (`-1 | 0 | 1`) axes in `getState()`.

### Collision Systems
1. **Arena Bounds & One-Way Platforms (`Player.resolveCollisions`):**
   - Left/right walls clamp `position.x` to `[ARENA_BOUNDS.LEFT + halfWidth, ARENA_BOUNDS.RIGHT - halfWidth]` (`18..1262`) and zero colliding horizontal velocity.
   - Ceiling (`18`) and floor (`692`) clamp vertical bounds (`FLOOR` sets `isGrounded = true`).
   - Platforms check horizontal overlap (`0.6 * halfWidth` margin) and downward crossing (`velocity.y >= 0 && prevBottom <= platform.y + 6 && position.y + halfHeight >= platform.y`), snapping the player onto the top edge without blocking upward flight from underneath.
2. **Swept Checkpoint Rings (`CheckpointManager.checkPlayerCollisions`):**
   - Prevents fast-moving racers from tunneling through rings between frames by measuring squared distance from each uncollected checkpoint `(cp.x, cp.y)` to the line segment `(prevCenter) -> (currCenter)` via `distanceToSegmentSq`:
     ```javascript
     const distSq = distanceToSegmentSq(cp.x, cp.y, prevX, prevY, currX, currY);
     if (distSq <= cp.radius * cp.radius) {
       cp.collected = true;
       this.collectedCount += 1;
       this.spawnCollectionEffect(cp);
     }
     ```
3. **Hazards (`HazardManager.checkPlayerCollision`):**
   - Skips detection whenever `player.isInvulnerable()` (`invulnerabilityTimer > 0`, `1.4`s after hit).
   - Standard rectangular/drone/thermal hazards test shrunk inner hitboxes (`HAZARD_CONFIG.hitboxInset: 4`px) via `player.intersects(hitbox)`.
   - Rotating blade hazards (`motion === 'spinner'`) calculate blade endpoints `(ax, ay)-(bx, by)` along `h.angle` and evaluate shortest distance squared against the player's AABB (`segmentToBoxDistSq`) using iterative segment-to-box projections within `bladeRadius²`, avoiding oversized axis-aligned bounding-box false hits.
4. **Finish Gate (`Game.checkFinishLine`):**
   - Uses `this.player.intersects(this.level.finishLine)`. If `this.checkpoints.getRemainingCount() > 0`, completion is blocked and a throttled warning (`finishWarningCooldown: 2.0`s) notifies the player.

---

## 7. Level-Loading Approach

Levels are **statically bundled ES module data objects** rather than dynamically fetched JSON files:

1. **Level Registry (`src/levels.js`):** Imports `LEVEL_1` through `LEVEL_7` from `src/level1.js`–`src/level7.js` and freezes `LEVELS_LIST` (`length = 7`) and `LEVELS_BY_ID` (`{ 1: LEVEL_1, ..., 7: LEVEL_7 }`).
2. **Startup Selection (`Game` + `ProgressManager`):** On startup, `ProgressManager` loads `jetpack_race_progress_v1` from `localStorage`, sanitizes `unlockedLevel` (`1..7`), and supplies `getSelectedLevel()`. `Game` sets `this.level = getLevelById(selected) ?? LEVELS_LIST[0]` and passes `LEVELS_LIST` + progress snapshot into `UIManager.renderLevelCards(...)`.
3. **Level Switching & Resets (`Game.selectLevel` / `Game.resetRunState`):**
   ```javascript
   // Excerpt of level activation flow in src/game.js
   this.level = nextLevel;
   this.progress.setSelectedLevel(levelId);
   this.resetLevelEntities();      // Resets player startPosition, checkpoints, hazards, score, timers
   this.refreshLevelSelectionUI(); // Updates unlocked/completed/active badges across cards
   this.applyLevelUI();            // Updates HUD phase label & Level 1 tutorial briefing list
   this.syncHud();                 // Pushes reset 100% fuel, 0 score, 0/N rings to DOM
   ```
   When starting or retrying a level, `resetRunState()` calls `resetLevelEntities()`, swaps active state to `GAME_STATES.PLAYING`, hides modal screens, reveals `#hud-overlay`, and shows `#tutorial-panel` only if `this.level.tutorialInstructions` is non-empty (currently Level 1 only).

---

## 8. Current Limitations or Components Not Yet Implemented

Based strictly on inspection of the current codebase:

- **HTTP Server Required for Local Execution:** Because `index.html` uses `<script type="module" src="./src/main.js">`, opening `index.html` directly via the browser `file://` protocol fails under CORS/ES module security rules; a local static HTTP server is required.
- **Keyboard-Only Input (`src/input.js`):** Touch/mobile virtual controls and the Gamepad API are not implemented. In addition, `KeyS` / `ArrowDown` are tracked in `InputManager.getState()`, but `Player.update()` does not implement a downward dive thrust action.
- **Placeholder `assets/` Directory (`assets/README.md`):** No external image sprites, tilemaps, custom web fonts, or audio files exist yet; all graphics are drawn procedurally via Canvas 2D primitives and all sound effects are Web Audio API waveforms.
- **No Background Music Track (`src/audio.js`):** `SoundManager` synthesizes sound effects and the active thruster loop, but there is no looping background music track.
- **Single Fixed-Size Arena Camera (`GAME_CONFIG`):** Every level runs inside a static `1280 × 720` virtual arena with scrolling parallax backdrops rather than a scrolling camera across wider multi-screen worlds.
- **Local-Only Persistence (`src/progress.js`):** Progress, unlocks, and best scores are stored only in browser `localStorage` (`jetpack_race_progress_v1`). There are no user accounts, cloud saves, online leaderboards, or multiplayer modes.
- **No Built-In Progression Reset Button in UI:** `ProgressManager` handles saving and sanitization, and `Game` has no UI button to clear saved `localStorage` progress (clearing requires browser DevTools or site-data clearing).
- **No Automated Test Runner in Repository:** There is no `package.json`, CI configuration, or unit/E2E test suite committed in the project tree.
