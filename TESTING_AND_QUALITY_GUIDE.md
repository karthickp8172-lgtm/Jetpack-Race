# JETPACK RACE — Testing and Quality Guide

This document provides a structured QA, verification, and regression-testing guide for **JETPACK RACE**, covering only implemented features observed in the current project (`index.html`, `styles/main.css`, `src/main.js`, `src/config.js`, `src/game.js`, `src/input.js`, `src/player.js`, `src/checkpoints.js`, `src/hazards.js`, `src/renderer.js`, `src/audio.js`, `src/ui.js`, `src/progress.js`, `src/levels.js`, and `src/level1.js`–`src/level7.js`).

---

## 1. Testing Environment and Launch Instructions

### Requirements
- **Browser:** Modern desktop browser supporting **HTML5 Canvas 2D**, native **JavaScript ES Modules** (`<script type="module">`), `requestAnimationFrame`, **Web Audio API**, and `localStorage` (e.g., Google Chrome, Microsoft Edge, Mozilla Firefox, Apple Safari).
- **Input Hardware:** Physical keyboard (`SPACE`, `W`/`A`/`D` or Arrow keys, `P`/`ESC`) plus mouse/trackpad for menu buttons.
- **HTTP Server Required:** Opening `index.html` directly over `file://` is blocked by browser ES module CORS policies. Always serve the project root over HTTP.

### How to Launch Locally
From the `Jetpack Race` root folder, choose any static server:
- **VS Code Live Server:** Open the folder and click **Go Live** on `index.html`.
- **Node.js:**
  ```bash
  npx serve .
  ```
- **Python 3:**
  ```bash
  python -m http.server 4173
  ```
- **Windows PowerShell (`HttpListener`):** Serve the workspace root on `http://127.0.0.1:4173/` and open that URL in your browser with Developer Tools (**Console** tab) open.

---

## 2. Main Menu Testing Checklist

- [ ] **Initial Loading Sequence:** Confirm `#loading-block` animates `#loading-bar` from `0%` to `100%` over ~`0.55`s, `#loading-status` updates from `INITIALIZING ARENA SYSTEMS...` to `ARENA SYSTEMS READY`, `#btn-start` switches from disabled `LOADING...` to enabled `PLAY`, and `#btn-play-selected` unlocks.
- [ ] **Active Circuit Badge:** Confirm `#menu-selected-level-badge` displays the currently selected unlocked level and difficulty (e.g., `LEVEL 1: ROOKIE FLIGHT • EASY`).
- [ ] **Controls Preview:** Verify the Main Menu displays key badges for `SPACE` (Jetpack Thrust), `A / D` / `◀ / ▶` (Horizontal Flight), `W` / `▲` (Boost Assist), and `P` / `ESC` (Pause).
- [ ] **Sound Toggle Sync:** Click `#btn-sound-toggle` on the Main Menu and confirm the label toggles cleanly between `SOUND: ON` and `SOUND: OFF`, applies muted styling (`.is-muted`), plays a click tone only when sound is active, and stays synced with `#btn-hud-sound` in game.
- [ ] **Level Selection Opening & Closing:** Click `LEVEL SELECTION` (`#btn-open-levels`) to confirm `#menu-levels-view` opens, `.start-panel` expands smoothly (`is-levels-open`), `#levels-progress-summary` matches unlock/clear counts, and `BACK` (`#btn-close-levels`) returns to `#menu-main-view`.
- [ ] **Background Preview Integrity:** Confirm the canvas starfield, parallax skylines, and hovering idle player animate cleanly behind the menu overlay without layout overflow or console errors.

---

## 3. Player Movement and Jetpack Controls Testing

- [ ] **Primary Thrust (`SPACE`):** Hold `SPACE` and confirm the racer climbs upward (`thrustPower: 2350`), animated multi-layer exhaust flames appear at the nozzle, exhaust particles emit downward, thruster audio plays (when unmuted), and vertical speed caps at `-540` (`maximumRiseSpeed`).
- [ ] **Boost Assist (`W` / `ArrowUp`):** Hold `W` or `▲` without `SPACE` and confirm upward climb at reduced power (`0.85×`). Hold both `SPACE` and `W`/`▲` together and verify thrust does **not** double-stack.
- [ ] **Horizontal Movement (`A`/`D` & `ArrowLeft`/`ArrowRight`):** Confirm smooth acceleration (`1850`) up to `maximumSpeed: 460`, forward lean when moving right, backward lean when moving left (`MAX_TILT_ANGLE: 0.28`), and exponential deceleration (`friction: 6.5`) when released.
- [ ] **Page Scroll Prevention:** Press `SPACE`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, and `ArrowRight` while playing and verify the browser viewport does not scroll.
- [ ] **Window Focus Reset:** Hold a directional key or `SPACE`, click outside the browser window (`blur`), and confirm held keys clear cleanly instead of sticking.
- [ ] **Arena Boundaries & One-Way Platforms:**
  - Verify left/right edges stop horizontal motion cleanly at `ARENA_BOUNDS.LEFT` (`18`) and `RIGHT` (`1262`).
  - Verify ceiling (`18`) and floor (`692`) contain vertical motion cleanly.
  - Fly upward from underneath a floating safe pad (`SAFE PAD`, `TUNNEL DECK`, etc.) to confirm passing through from below, then land from above (`velocity.y >= 0`) to confirm solid top landing.
- [ ] **Environmental Zones (Levels 5 & 7):**
  - Inside **Level 5** `LOW-G UPDRAFT`, confirm lighter gravity (`0.52×`) and upward drift (`forceY: -120`).
  - Inside **Level 5** `HEADWIND // 1.3G`, confirm heavier fall speed (`1.28×`) and leftward push (`forceX: -240`) requiring sustained rightward input.
  - Inside **Level 5** `TAILWIND SURGE` and **Level 7** `SOLAR GALE` / `APEX JETSTREAM`, verify expected wind drift and expanded velocity headroom.

---

## 4. Fuel Management Testing

Fuel management is **implemented** (`FUEL_CONFIG`: `maxFuel: 100`, `burnRate: 18`/s, `lowFuelThreshold: 0.25`, `platformRegenRate: 28`/s, `regenDelay: 1.0`s, `strandedGraceDuration: 0.45`s):

- [ ] **HUD Initial Readout:** Verify fuel starts at `100%` (`#hud-fuel-text`), `.fuel-bar-fill` fills `scaleX(1)`, and `.fuel-badge` has `.is-sufficient`.
- [ ] **Consumption on Thrust Only:** Confirm fuel decreases only while `SPACE` (`18`/s) or `W`/`▲` (`15.3`/s) is actively thrusting; hovering off-thrust or moving horizontally while falling/resting consumes `0` fuel.
- [ ] **HUD Tier Transitions:**
  - `> 55%`: `.is-sufficient` cyan/lime neon fill and glow.
  - `26%–55%`: `.is-medium` cyan-to-amber transition with `#ffe28a` text.
  - `1%–25%`: `.is-low` breathing amber border glow and `LOW FUEL` pill visible without obstructing the arena.
  - `0%`: `.is-empty` crimson highlight and `EMPTY FUEL` pill; jetpack thrust cuts off completely while horizontal drift continues.
- [ ] **Platform Refueling (`• REFUEL` Pads):** Drain fuel partially, land on a recharge pad (`START PAD`, `RELAY PAD`, `CITADEL PAD`, `ANCHOR PAD`, `STORM DECK`, `COOLANT PAD`, `HEAT SHIELD`, `OMEGA PAD A/B`), wait `1.0`s off thrust, and confirm `REFILL` badge appears while fuel smoothly restores to `100%`.
- [ ] **Non-Recharge Safe Pads:** Land on a regular `SAFE PAD` / `FINISH DECK` with partial fuel and confirm fuel stays steady without recharging.

---

## 5. Checkpoint and Scoring Testing

Checkpoints and scoring are **implemented** (`CheckpointManager` in `src/checkpoints.js`):

- [ ] **HUD Ring Counter Accuracy:** Confirm `#hud-checkpoints-collected` / `#hud-checkpoints-total` / `#hud-checkpoints-remaining` match each level (`5, 7, 8, 8, 8, 9, 10` total rings).
- [ ] **Swept Ring Collection:** Fly through checkpoints at high horizontal or vertical velocity and confirm rings reliably trigger without tunneling (`distanceToSegmentSq`).
- [ ] **Single-Collection Enforcement:** Re-fly through an already-collected ring (green dashed circle with checkmark) and confirm it does not award duplicate points or decrement remaining rings again.
- [ ] **Visual & Audio Feedback:** Confirm checkpoint collection spawns expanding green/cyan shockwaves, confetti sparks, floating `+N` point text (`+100` in L1 up to `+250` in L7), top banner notification, and positive chime audio (when sound is enabled).
- [ ] **Score Floor on Hazard Hit:** In Levels 2–7, hit a hazard when score is `0` and confirm score stays at `0` (never goes negative); hit a hazard with score `>= 50` and confirm `50` points are deducted cleanly with HUD update.
- [ ] **Locked Finish Gate Guard:** Fly into the finish gate **before** collecting all checkpoints and verify completion does **not** trigger, `FINISH • LOCKED` remains amber, and warning toast `COLLECT ALL CHECKPOINTS FIRST! (N LEFT)` appears cleanly on a cooldown.

---

## 6. Level Progression Testing (Levels 1–7)

Level progression and `localStorage` persistence (`jetpack_race_progress_v1`) are **implemented** (`src/progress.js`, `src/levels.js`, `src/ui.js`):

- [ ] **Fresh Save Lock State:** Clear `localStorage` (`localStorage.removeItem('jetpack_race_progress_v1')`) and reload. Confirm Level 1 card shows `UNLOCKED` and Levels 2–7 show `LOCKED` (`disabled = true`) and cannot be clicked or launched.
- [ ] **Sequential Unlocking (Levels 1 → 7):**
  - Complete **Level 1 (Rookie Flight)** (`5` checkpoints) → confirm victory screen offers `NEXT: LEVEL 2`, and Level Selection updates Level 1 to `COMPLETED` (with `BEST` score) and Level 2 to `UNLOCKED`.
  - Complete **Level 2 (Turbo Tunnel)** (`7` checkpoints, `5` hazards) → confirm Level 3 unlocks.
  - Complete **Level 3 (Neon Rush)** (`8` checkpoints, `1.8×` scroll, `6` hazards) → confirm Level 4 unlocks.
  - Complete **Level 4 (Sky Fortress)** (`8` checkpoints, `3` rotating `spinner` blades, `1` orbiting drone) → confirm Level 5 unlocks.
  - Complete **Level 5 (Gravity Storm)** (`8` checkpoints, `3` wind/gravity zones, `6` hazards) → confirm Level 6 unlocks.
  - Complete **Level 6 (Inferno Run)** (`9` checkpoints, `thermal` hazards, progressive speed ramp) → confirm Level 7 unlocks.
  - Complete **Level 7 (Ultimate Jetpack Challenge)** (`10` checkpoints, mixed rotating/thermal/variable-speed hazards, wind zones) → confirm `ULTIMATE VICTORY!` screen displays with `CAMPAIGN CLEARED • 7 / 7 CIRCUITS CONQUERED`, fireworks particles, and `playFinalVictory()` fanfare.
- [ ] **Replay Unlocked Levels:** Select previously completed levels (e.g., Level 1 or Level 4) from Level Selection and confirm replay works cleanly without locking higher levels or lowering saved higher `BEST` scores.
- [ ] **Refresh Persistence:** Reload the page (`F5`) mid-campaign and after campaign completion; verify unlocked/completed badges, `BEST` scores, and last selected circuit persist across browser restarts.

---

## 7. Pause, Resume, Restart, Win, Lose & Hazard Testing

- [ ] **Pause & Resume (`P`, `ESC`, `PAUSE` Button):**
  - Trigger pause mid-air while moving and burning fuel; verify `#pause-screen` opens, thruster sound stops immediately, and player position, fuel, score, and hazards remain completely frozen.
  - Click `RESUME` (or press `P`/`ESC` again) and verify gameplay resumes seamlessly from exact paused position/velocity/fuel with no speed spike or duplicate animation loop.
  - Switch browser tabs while playing (`visibilitychange`) and verify the game auto-pauses cleanly.
- [ ] **Restart (`RESTART LEVEL` from Pause or Completion):** Confirm player resets to `level.startPosition`, velocity resets to `(0, 0)`, fuel resets to `100%`, score resets to `0`, all checkpoints return to uncollected, hazards reset to starting phase/positions, Level 6/7 progressive speed ramp (`levelElapsed`) resets to `0`, and notifications/flash effects clear.
- [ ] **Main Menu Return (`MAIN MENU` from Pause, Complete, Game Over):** Confirm HUD hides, start screen appears, entities reset cleanly, and selecting another level works without stale timers or active sound loops.
- [ ] **Hazard Collision & Cooldown (`Levels 2–7`):**
  - Collide with a linear `drone`/`barrier`, rotating `spinner`, and `thermal` hazard; confirm `-50` points, knockback impulse, `0.35`s stun lock, crimson flash + screen shake, and `1.4`s invulnerability flicker ring where subsequent overlaps do **not** trigger stacked penalties.
- [ ] **Lose Condition (Game Over) & Retry:** Drain fuel to `0%` and land on the arena floor or a non-recharge platform for `0.45`s; verify `#gameover-screen` appears with `FINAL SCORE` and `CHECKPOINTS`, thruster audio stops, and `RETRY LEVEL` starts a clean fresh attempt.

---

## 8. Browser Compatibility Checks

Verify across desktop browsers (Chrome, Edge, Firefox, Safari) and multiple window dimensions:

- [ ] **ES Modules & Web Audio Unlocks:** Confirm `index.html` loads all `src/*.js` modules cleanly over HTTP, and audio unlocks cleanly on first click/button press without pre-interaction console warnings blocking gameplay.
- [ ] **Responsive Viewport & Resize (`Renderer.resize`):** Resize the browser window before playing, while playing, and while paused (desktop `1920×1080`, laptop `1366×768`, narrow/mobile `< 960px` and `< 720px`):
  - Verify `1280 × 720` arena scales proportionally centered with letterbox backdrop and zero clipped checkpoints/platforms.
  - Confirm `#hud-phase` hides cleanly at `<= 960px`, `.fuel-bar` narrows cleanly (`92px`) at `<= 720px`, and `.level-cards` scrolls comfortably inside `#start-panel.is-levels-open`.
- [ ] **Canvas Rounded Rect Fallback (`Renderer.drawRoundedRect`):** Verify rounded hulls, bars, and hazards render cleanly even in environments lacking native `ctx.roundRect` (quadratic curve fallback).
- [ ] **Storage Resilience (`ProgressManager`):** Confirm normal gameplay still runs cleanly if `localStorage` is disabled or throws (safe `try/catch` fallback).

---

## 9. Known Issues, Limitations & Verification Status

### Observed Codebase Limitations (From Source Inspection)
- **Local HTTP Server Required:** Running `index.html` directly via `file://` fails in browsers because `<script type="module">` enforces CORS.
- **Keyboard-Only Gameplay Controls:** Touch/on-screen buttons and Gamepad API support are not implemented (`src/input.js`). Also, `KeyS`/`ArrowDown` is tracked in `InputManager.getState()`, but `Player.update()` does not bind a downward dive thruster.
- **Audio & Asset Scope:** `assets/README.md` is a placeholder; no background music track exists (`SoundManager` synthesizes SFX and thruster audio only).
- **Local-Only Progression & No UI Save Reset:** `localStorage` progress (`jetpack_race_progress_v1`) stays local to a single browser profile and has no in-UI "Reset Progress" button (must be cleared via browser storage/DevTools).
- **No Automated Test Suite in Repository:** No unit or browser E2E test harness is included in the workspace files.

### Verification Performed So Far vs. Pending Manual QA
- **Verified in Earlier Environment Checks (before creating this file):**
  - Static check of `19` ES modules in `src/` (`0` broken relative imports, balanced braces/parentheses), `index.html` ID matching (`56` `UIManager.getElement` bindings matched across `63` unique IDs), balanced CSS braces, and geometry/bounds checks across Levels 1–7.
  - Headless Chrome (`--headless=new --dump-dom`) initial boot verification against a temporary local server confirmed `#game-canvas`, `#hud-fuel-badge`, `#hud-phase`, and hidden `#error-screen`.
- **Not Yet Automated / Requires Interactive Manual Sign-Off:**
  - Live interactive keyboard playthroughs across Levels 1–7, Web Audio playback listening verification, `localStorage` refresh persistence in an interactive browser session, and multi-browser (`Firefox`/`Safari`/Edge) manual sign-off remain open to record in the table below.

---

## 10. Blank Test-Results Table

Use this template to record future QA test passes:

| Test Area / Case ID | Level(s) | Tester | Date | Browser & OS | Viewport Size | Result (`PASS` / `FAIL` / `BLOCKED`) | Console Errors (`Count`) | Notes / Defect Details |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `QA-01` Initial Load & Main Menu | Menu | | | | | | | |
| `QA-02` Level Selection Lock/Unlock UI | 1–7 | | | | | | | |
| `QA-03` Sound On/Off Toggle Sync | All | | | | | | | |
| `QA-04` Jetpack Thrust, Boost & Horizontal Flight | 1 | | | | | | | |
| `QA-05` Fuel Burn, Low/Empty States & Refuel Pads | 1–7 | | | | | | | |
| `QA-06` Swept Checkpoint Detection & Scoring | 1–7 | | | | | | | |
| `QA-07` Locked Finish Gate Blocking & Win Flow | 1–7 | | | | | | | |
| `QA-08` Hazard Collision, Knockback & Cooldown | 2–7 | | | | | | | |
| `QA-09` Rotating Spinners & Orbiting Drone | 4, 7 | | | | | | | |
| `QA-10` Gravity & Wind Zone Physics | 5, 7 | | | | | | | |
| `QA-11` Thermal Hazards & Progressive Speed Ramp | 6, 7 | | | | | | | |
| `QA-12` Level 7 Grand Victory & Fireworks | 7 | | | | | | | |
| `QA-13` Pause (`P`/`ESC`/Tab Switch) & Resume | Any | | | | | | | |
| `QA-14` Restart Level & Game Over (`Retry`) | Any | | | | | | | |
| `QA-15` `localStorage` Persistence After Refresh | 1–7 | | | | | | | |
| `QA-16` Desktop & Narrow Viewport Resizing | Any | | | | | | | |
