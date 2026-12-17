# JETPACK RACE — Gameplay & Controls Guide

This guide documents the actual keyboard controls, jetpack flight mechanics, player actions, HUD indicators, and menu/navigation controls implemented in **JETPACK RACE**.

---

## 1. Keyboard Controls

Keyboard input is handled by `InputManager` (`src/input.js`), which tracks pressed key codes (`event.code`), prevents unintended page scrolling for game keys (`Space`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`), clears held keys if the browser window loses focus, and triggers pause toggles cleanly on non-repeating presses.

| Key(s) | Event Code(s) | Function | Notes |
| :--- | :--- | :--- | :--- |
| `SPACE` | `Space` | Primary Jetpack Thrust | Fires upward thrust (`thrustPower: 2350`) and drains fuel (`18`/s) while held and fuel remains (`> 0`). |
| `W` or `▲` | `KeyW`, `ArrowUp` | Upward Boost Assist | Optional upward thrust at `0.85×` thrust power and `0.85×` fuel burn rate. Ignored when `SPACE` is already held (does not stack). |
| `A` or `◀` | `KeyA`, `ArrowLeft` | Fly Left | Applies leftward horizontal acceleration (`1850`). |
| `D` or `▶` | `KeyD`, `ArrowRight` | Fly Right | Applies rightward horizontal acceleration (`1850`). |
| `P` or `ESC` | `KeyP`, `Escape` | Pause / Resume | Edge-triggered (`!event.repeat`) toggle between active gameplay (`PLAYING`) and the Pause screen (`PAUSED`). |

> **Note on `S` / `▼` (`KeyS` / `ArrowDown`):** `ArrowDown` browser scrolling is suppressed by `InputManager`, and `S`/`ArrowDown` is tracked in `getState()`, but descending in flight is governed by gravity and releasing `SPACE` / `W` / `▲` rather than a downward thruster.

---

## 2. Jetpack Movement & Flight Physics

Flight simulation runs on clamped delta time (`MAX_DELTA_TIME: 0.05`s) in `Player` (`src/player.js`) using constants from `PLAYER_PHYSICS` and `FUEL_CONFIG` (`src/config.js`) within the virtual `1280 × 720` arena (`ARENA_BOUNDS: LEFT 18, RIGHT 1262, CEILING 18, FLOOR 692`):

- **Vertical Lift & Gravity:**
  - Constant downward gravity (`1180`) pulls the racer toward platforms or the arena floor.
  - Holding `SPACE` applies `2350` upward acceleration (yielding `+1170` net upward acceleration under normal gravity). Releasing thrust lets gravity return the racer smoothly downward.
  - Vertical speed is clamped between `-540` (`maximumRiseSpeed`) and `+680` (`maximumFallSpeed`).
  - Once fuel reaches `0%`, jetpack thrust stops immediately while horizontal steering remains active until stun/landing.
- **Horizontal Momentum & Damping:**
  - Pressing `A`/`◀` or `D`/`▶` accelerates horizontally at `1850` up to `maximumSpeed: 460` (temporarily expanded by up to `+160` inside wind zones).
  - Releasing horizontal keys slows the racer smoothly via exponential air friction (`friction: 6.5`, snapping to `0` below `2` px/s).
  - The character visually leans forward or backward up to `MAX_TILT_ANGLE: 0.28` rad proportionally to horizontal speed without shifting the `46 × 70` collision hitbox.
- **One-Way Platforms & Arena Boundaries:**
  - Arena edges stop horizontal movement at the left/right containment rails and cap ascent at the ceiling rail (`CEILING: 18`) and descent at the floor rail (`FLOOR: 692`).
  - Platforms (`START PAD`, `SAFE PAD`, `RELAY PAD`, `FINISH DECK`, etc.) support landing from above (`velocity.y >= 0`) while letting you thrust upward through them cleanly from below.
- **Gravity & Wind Zones (Levels 5 & 7):**
  - Certain levels include visible atmospheric forcefields (`src/level5.js`, `src/level7.js`) evaluated via `Player.evaluateZones()`:
    - **Gravity Zones (`LOW-G UPDRAFT`):** Scale effective gravity (`gravityScale: 0.52`) and add steady lift (`forceY: -120`).
    - **Wind Zones (`HEADWIND // 1.3G`, `TAILWIND SURGE`, `SOLAR GALE`, `APEX JETSTREAM`):** Apply steady horizontal/vertical aerodynamic forces (`forceX`, `forceY`) and/or modified gravity (`gravityScale`).

---

## 3. Player Actions

During active gameplay (`PLAYING`), the player performs the following core actions:

1. **Take Off & Feather Thrust:** Hold or pulse `SPACE` (or `W`/`▲`) to climb and hover while conserving fuel.
2. **Steer Through Aerial Passages:** Combine `A`/`D` or `◀`/`▶` with thrust pulses to weave around moving drones, plasma barriers, rotating spinners, and thermal hazards.
3. **Rest on Safe Platforms:** Land on any non-recharge platform (`SAFE PAD`, `TUNNEL DECK`, `BASTION A`, `FINISH DECK`, etc.) to halt falling and pause fuel consumption (`0` burn when not thrusting).
4. **Refuel on Recharge Pads:** Land on a pad marked `• REFUEL` (`isRechargePad: true`, such as `START PAD`, `RELAY PAD`, `CITADEL PAD`, `ANCHOR PAD`, `COOLANT PAD`, `OMEGA PAD`) and remain idle off thrust for `1.0`s (`regenDelay`) to refill fuel at `28`/s (`platformRegenRate`) up to `100%`.
5. **Collect Checkpoints:** Fly through every glowing cyan ring (`CheckpointManager.checkPlayerCollisions`). Continuous segment collision ensures fast flight never skips past rings. Each ring awards its displayed point bonus (`+100` to `+250`), triggers shockwave/particle bursts, and increments the ring counter.
6. **Unlock & Cross the Finish Line:** Once remaining checkpoints hit `0`, the Finish Gate shifts from amber (`FINISH • LOCKED`) to green (`FINISH • OPEN`). Fly into the open gate to complete the level. Reaching a locked finish gate triggers a warning (`COLLECT ALL CHECKPOINTS FIRST! (N LEFT)`).
7. **Recover From Hazard Hits:** Touching a hazard deducts `50` points (floored at `0`), pushes the racer back (`knockbackX: 210`, `knockbackY: 165`), applies a brief `0.35`s stun (temporarily locking thrust and horizontal input), triggers screen shake + crimson flash, and grants `1.4`s of invulnerability cooldown so damage does not stack continuously.
8. **Avoid Being Stranded:** If fuel reaches `0%` and the racer lands grounded off a recharge pad for `0.45`s (`strandedGraceDuration`), the run ends with **Game Over**.

---

## 4. HUD Indicators

During flight, the top overlay (`#hud-overlay` in `index.html`, managed by `UIManager` in `src/ui.js`) presents live telemetry without obstructing the arena:

| HUD Element | Location | What It Displays |
| :--- | :--- | :--- |
| **Fuel Gauge** (`#hud-fuel-badge`, `#hud-fuel-fill`, `#hud-fuel-text`, `#hud-fuel-status`) | Top-left | Neon segmented 25%-tick fuel bar (`scaleX`), exact integer fuel percentage (`0%–100%`), and conditional status pill across five states:<br>• **Sufficient (`> 55%`):** Cyan-to-lime gradient with soft outer glow.<br>• **Medium (`26%–55%`):** Smooth transition toward warm cyan/gold.<br>• **Low (`1%–25%`, `lowFuelThreshold: 0.25`):** Calm pulsing amber border + `LOW FUEL` pill.<br>• **Empty (`0%`):** Crimson alert styling + `EMPTY FUEL` pill.<br>• **Refilling (on recharge pad):** Cyan border glow + `REFILL` pill. |
| **Score Readout** (`#hud-score`) | Top-left | Current level score (`0` and up), updated on checkpoint collection and hazard penalties. |
| **Rings Counter** (`#hud-checkpoints-collected`, `#hud-checkpoints-total`, `#hud-checkpoints-remaining`) | Top-left | Collected vs. total checkpoints (e.g., `3/5`) alongside remaining count (`2 LEFT`). |
| **Circuit Title & Phase** (`#hud-phase`) | Top-center | Active level header (e.g., `LEVEL 1 • ROOKIE FLIGHT` through `LEVEL 7 • ULTIMATE CHALLENGE`). Automatically hidden on screens `<= 960px` wide to prevent crowding. |
| **HUD Action Buttons** (`#btn-hud-sound`, `#btn-pause`) | Top-right | Master audio toggle (`SOUND: ON` / `SOUND: OFF`) and mouse/click `PAUSE` button. |
| **Status Notification Banner** (`#hud-notification`) | Upper-center | Timed banner showing checkpoint bonuses (`CHECKPOINT CLEARED! +100`, `ALL RINGS CLEARED! HEAD TO FINISH`), hazard penalties (`HAZARD HIT! -50 PTS`), or locked finish warnings. |
| **Hazard Impact Flash** (`#hud-hazard-flash`) | Full-viewport overlay | Brief translucent red border pulse triggered on hazard collision. |
| **Flight Briefing** (`#tutorial-panel`) | Upper-left (Level 1 only) | Dismissible (`GOT IT`) checklist introducing basic controls, fuel awareness, checkpoints, and the finish line. |

---

## 5. Pause, Restart & Game Navigation Controls

All menu screens and state transitions are orchestrated by `Game` (`src/game.js`) and `UIManager` (`src/ui.js`):

### Main Menu & Level Selection (`#start-screen`)
- **Loading State:** Displays arena initialization progress (`#loading-bar`, `#loading-percent`) until ready, then enables `PLAY` and `LEVEL SELECTION`.
- **Main Menu (`#menu-main-view`):**
  - `PLAY` (`#btn-start`): Launches the currently selected unlocked level (`ACTIVE CIRCUIT` pill).
  - `LEVEL SELECTION` (`#btn-open-levels`): Opens the 7-circuit grid (`#menu-levels-view`).
  - `SOUND: ON / OFF` (`#btn-sound-toggle`): Mutes or unmutes all synthesized sound effects immediately and syncs with the HUD sound button.
- **Level Selection (`#menu-levels-view`):**
  - Displays campaign progress (`X / 7 UNLOCKED • Y / 7 CLEARED`) and interactive cards for **Levels 1–7**:
    - `UNLOCKED` / `COMPLETED` cards can be clicked to preview that circuit and select it; completed cards also show your saved `BEST` score (persisted in `localStorage` under `jetpack_race_progress_v1`).
    - `LOCKED` cards are disabled until the previous level is completed.
  - `PLAY SELECTED` (`#btn-play-selected`): Starts the highlighted circuit.
  - `BACK` (`#btn-close-levels`): Returns to the Main Menu view.

### Pause Controls (`#pause-screen`)
- **Triggering Pause:** Press `P`, press `ESC`, or click `PAUSE` (`#btn-pause`) during gameplay. Switching to another browser tab (`visibilitychange`) also pauses active flight automatically.
- **While Paused:** Player physics, fuel burn, hazards, timers, and thruster audio freeze cleanly without resetting position, fuel, or score.
- **Pause Menu Actions:**
  - `RESUME` (`#btn-resume`) — or press `P`/`ESC` again — continues from the exact paused state.
  - `RESTART LEVEL` (`#btn-pause-restart`) resets player position/velocity, fuel (`100%`), score (`0`), checkpoints, hazards, and temporary effects for the active level.
  - `MAIN MENU` (`#btn-pause-menu`) stops gameplay, resets level entities, and returns to `#start-screen`.

### Level Completion & Game Over Navigation
- **Level Completed (`#complete-screen`):**
  - Shows `FINAL SCORE`, `REMAINING FUEL`, and `CHECKPOINTS` collected.
  - `NEXT: LEVEL X` (`#btn-next-level`): Shown on Levels 1–6 to launch the newly unlocked next level directly.
  - On **Level 7**, displays the Grand Victory state (`ULTIMATE VICTORY!` and `CAMPAIGN CLEARED • 7 / 7 CIRCUITS CONQUERED`) alongside celebratory particle bursts.
  - `RESTART LEVEL` (`#btn-restart`): Replays the completed level from a full reset.
  - `MAIN MENU` (`#btn-complete-menu`): Returns to the Main Menu.
- **Game Over (`#gameover-screen`):**
  - Displays the failure reason, `FINAL SCORE`, and `CHECKPOINTS`.
  - `RETRY LEVEL` (`#btn-retry`): Immediately resets and restarts the current level.
  - `MAIN MENU` (`#btn-gameover-menu`): Returns to the Main Menu.
