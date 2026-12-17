# JETPACK RACE — User Interface & Controls

This document describes every implemented screen, HUD indicator, keyboard control, mouse interaction, and UI gap observed directly in **JETPACK RACE** (`index.html`, `styles/main.css`, `src/input.js`, `src/ui.js`, `src/game.js`, `src/player.js`, `src/audio.js`, and `src/progress.js`).

---

## 1. Main Menu Layout and Available Buttons

The initial entry overlay (`#start-screen` / `#start-panel`) floats centered above the live animated arena and switches smoothly between two views (`menu-main-view` and `menu-levels-view`).

### Top Bar (Shared Across Both Start Views)
- **Eyebrow Label:** `NEON AERIAL CIRCUIT`
- **Sound Toggle Button (`#btn-sound-toggle`):** Displays `SOUND: ON` (lime neon styling) or `SOUND: OFF` (muted `.is-muted` styling). Toggles Web Audio output globally and stays synchronized with the in-game HUD sound button.
- **Game Title (`#game-title`):** `JETPACK RACE`

### Main Menu View (`#menu-main-view`)
- **Subtitle:** `Master orbital flight across neon circuits while balancing thrust and fuel.`
- **Active Circuit Pill (`#menu-selected-level-badge`):** Shows the currently highlighted unlocked level and its difficulty (e.g., `LEVEL 1: ROOKIE FLIGHT • EASY`).
- **System Initialization Bar (`#loading-block`):** Shown on startup for `0.55`s (`GAME_CONFIG.LOADING_DURATION`), updating `#loading-status` (`INITIALIZING ARENA SYSTEMS...` → `ARENA SYSTEMS READY`), `#loading-bar` width, and `#loading-percent` (`0%` → `100%`).
- **Controls Legend (`.controls-preview`):** Four compact key chips summarizing `SPACE` (`Jetpack Thrust`), `A / D` / `◀ / ▶` (`Horizontal Flight`), `W` / `▲` (`Boost Assist`), and `P` / `ESC` (`Pause`).
- **Primary & Secondary Buttons:**
  - `PLAY` (`#btn-start`, disabled showing `LOADING...` during startup, enabled once `100%`): Starts the currently selected circuit.
  - `LEVEL SELECTION` (`#btn-open-levels`): Switches to `#menu-levels-view` and widens `#start-panel` (`is-levels-open`) to display all 7 circuit cards.

### Level Selection View (`#menu-levels-view`)
- **Progress Summary Pill (`#levels-progress-summary`):** Displays `X / 7 UNLOCKED • Y / 7 CLEARED` dynamically from `ProgressManager`.
- **Level Cards Grid (`#level-cards-grid`):** Scrollable responsive grid rendering interactive buttons (`#btn-select-level-1` through `#btn-select-level-7`) for Levels 1–7. Each card displays:
  - Level number (`LEVEL 1`–`LEVEL 7`) and circuit name (`ROOKIE FLIGHT`, `TURBO TUNNEL`, `NEON RUSH`, `SKY FORTRESS`, `GRAVITY STORM`, `INFERNO RUN`, `ULTIMATE JETPACK CHALLENGE`).
  - Status pill: `COMPLETED` (green), `UNLOCKED` (cyan), or `LOCKED` (dimmed gray; button disabled until previous level is completed).
  - Difficulty pill: `EASY`, `CHALLENGING`, `FAST`, `HARD`, `STORM`, `INTENSE`, or `EXTREME`.
  - Description (or unlock hint `Complete Level N to unlock this circuit.` when locked), metadata tag (checkpoints + key feature), and `BEST: N` score when `> 0`.
  - Clicking an unlocked/completed card highlights it (`.is-active`), saves it as `selectedLevel`, and immediately updates the live background arena preview.
- **Action Buttons:**
  - `PLAY SELECTED` (`#btn-play-selected`, enabled after initialization): Launches the active selected circuit.
  - `BACK` (`#btn-close-levels`): Returns to `#menu-main-view`.

---

## 2. In-Game HUD Elements and Their Purpose

Once gameplay starts (`#hud-overlay` visible), HUD components sit in a non-blocking top header (`pointer-events: none` container with clickable action buttons on the right) plus situational overlays:

| Region | Element ID(s) | Purpose |
| :--- | :--- | :--- |
| **Top-Left** | `#hud-fuel-badge`, `#hud-fuel-fill`, `#hud-fuel-text`, `#hud-fuel-status` | Fuel reserve progress bar, numeric percentage, and status pill (`LOW FUEL`, `EMPTY FUEL`, `REFILL`). |
| **Top-Left** | `#hud-score` | Current level score (`0` minimum), updating on checkpoint collection and hazard penalties. |
| **Top-Left** | `#hud-checkpoints-collected`, `#hud-checkpoints-total`, `#hud-checkpoints-remaining` | Rings collected vs. total rings (`0/5` up to `0/10`) and remaining count (`N LEFT`). |
| **Top-Center** | `#hud-phase` | Displays `JETPACK RACE` title and active circuit label (e.g., `LEVEL 1 • ROOKIE FLIGHT`). Automatically hidden at viewport widths `<= 960px` to preserve header readability. |
| **Top-Right** | `#btn-hud-sound`, `#btn-pause` | Mouse-clickable `SOUND: ON / OFF` mute button and `PAUSE` button. |
| **Upper-Center Toast** | `#hud-notification` | Timed status pill announcing checkpoint points (`CHECKPOINT CLEARED! +100`), unlocked finish (`ALL RINGS CLEARED! HEAD TO FINISH`), hazard penalties (`HAZARD HIT! -50 PTS`), or early finish warnings (`COLLECT ALL CHECKPOINTS FIRST! (N LEFT)`). |
| **Upper-Left Card** | `#tutorial-panel`, `#tutorial-list`, `#btn-dismiss-tutorial` | Level 1–only `FLIGHT BRIEFING // LEVEL 1` displaying 5 starter instructions and a `GOT IT` dismiss button. |
| **Full-Viewport Edge** | `#hud-hazard-flash` | Brief crimson border radial vignette (`0.38`s animation) triggered when hitting a hazard. |

In addition to DOM HUD elements, the Canvas renders **in-arena world indicators**:
- **Platform Labels:** `START PAD • REFUEL` (and mid-course `• REFUEL` pads), `SAFE PAD` / `TUNNEL DECK` / `BASTION A`, and `FINISH DECK`.
- **Finish Gate Banner:** Displays `FINISH • LOCKED` (amber laser barriers) or `FINISH • OPEN` (green rising chevrons and motes).
- **Atmospheric Zone Banners (Levels 5 & 7):** Dashed forcefield borders labeled `LOW-G UPDRAFT`, `HEADWIND // 1.3G`, `TAILWIND SURGE`, `SOLAR GALE`, and `APEX JETSTREAM`.

---

## 3. Player Movement and Jetpack Controls

Flight physics (`Player` in `src/player.js`) combine vertical thruster lift, gravity, horizontal acceleration, and zone forces inside the `1280 × 720` arena:

- **Primary Vertical Thrust (`SPACE`):** Applies upward acceleration (`thrustPower: 2350` vs. downward gravity `1180`) up to `-540` px/s (`maximumRiseSpeed`) while burning `18` fuel/sec. Releasing thrust lets gravity pull the racer downward up to `+680` px/s (`maximumFallSpeed`).
- **Boost Assist (`W` or `▲`):** Applies `0.85×` upward thrust and `0.85×` fuel burn rate (`15.3`/s) when `SPACE` is not held. Holding both `SPACE` and `W`/`▲` gives standard `SPACE` thrust without stacking.
- **Horizontal Steering (`A` / `◀` and `D` / `▶`):** Accelerates horizontally at `1850` up to `460` px/s (`maximumSpeed`, or up to `+160` extra in wind zones), tilting the character body dynamically into motion and damping smoothly via air friction (`6.5`) when released.
- **One-Way Platform Landing & Refueling:** Landing from above (`velocity.y >= 0`) rests safely on any platform top surface (`0` fuel burn), while thrusting upward passes cleanly through platforms from below. Waiting off-thrust for `1.0`s on any `• REFUEL` pad regenerates fuel at `28`/s.
- **Stun Behavior:** Colliding with a hazard locks thrust and horizontal inputs for `0.35`s (`stunDuration`) while knockback (`210` X / `165` Y) resolves.

---

## 4. Fuel and Score Indicators

Both **fuel** and **score** indicators are implemented and optimized in `UIManager` (`src/ui.js`) using dirty-checking so DOM mutations happen only when values change:

### Fuel Indicator (`#hud-fuel-badge`)
- Uses a `role="progressbar"` track (`0`–`100`) with 25%/50%/75% divider ticks and a GPU-composited `transform: scaleX(...)` fill bar (`#hud-fuel-fill`) paired with exact percentage text (`#hud-fuel-text`).
- Transitions smoothly across **five visual states**:
  - **Sufficient (`> 55%`):** Cyan-to-lime gradient with subtle cyan/lime outer glow (`.is-sufficient`).
  - **Medium (`26%–55%`):** Smooth color shift toward cyan/amber (`.is-medium`).
  - **Low (`1%–25%`, `lowFuelThreshold: 0.25`):** Gentle breathing amber border animation (`lowFuelBreath`, `2.4`s cycle) and `LOW FUEL` status pill (`.is-low`).
  - **Empty (`0%`):** Crimson alert bar, `#ff6b86` readout, and `EMPTY FUEL` status pill (`.is-empty`).
  - **Recharging (on `• REFUEL` pad):** Cyan glow and `REFILL` status pill (`.is-recharging`).

### Score & Ring Indicators (`#hud-score`, `#hud-checkpoints-*`)
- **HUD Score:** Amber glowing numeric readout updated whenever checkpoints are collected (`+100` to `+250` per ring depending on level) or hazard penalties (`-50`, clamped to `>= 0`) occur.
- **In-World Score Popups:** Collecting a checkpoint floats an upward-drifting lime `+N` text sprite directly above the ring (`drawFloatingTexts`).
- **Best Score Display:** Completed level cards in **Level Selection** show your highest saved score (`BEST: N`) for that level.

---

## 5. Pause, Resume, and Restart Controls

- **Pausing Gameplay:** Press `P` or `ESC` (non-repeating press), click `PAUSE` (`#btn-pause`) in the top-right HUD, or switch away from the browser tab (`visibilitychange` auto-pause). Physics, fuel, hazards, notifications, and thruster audio freeze cleanly without resetting player coordinates or score.
- **Pause Overlay (`#pause-screen`, `PAUSED`):**
  - `RESUME` (`#btn-resume`) — or pressing `P`/`ESC` again — resumes from the exact paused position, fuel, and score.
  - `RESTART LEVEL` (`#btn-pause-restart`) — resets player position/velocity, fuel (`100%`), score (`0`), checkpoints, hazards, progressive speed timer, particles, and notifications for a clean run of the current level.
  - `MAIN MENU` (`#btn-pause-menu`) — resets level state, hides HUD, and returns to `#start-screen`.

---

## 6. Level-Completion and Game-Over Screens

### Level Completion / Grand Victory (`#complete-screen`)
Shown when all checkpoints in the active circuit are cleared and the player enters the unlocked Finish Gate:
- **Header:** Level-specific eyebrow (e.g., `ROOKIE FLIGHT CLEARED` or `OMEGA CIRCUIT CONQUERED • CAMPAIGN COMPLETE`) and title (`LEVEL N COMPLETE!` or `ULTIMATE VICTORY!` on Level 7).
- **Grand Victory Badge (`#complete-victory-badge`):** Shown only upon completing Level 7 (`CAMPAIGN CLEARED • X / 7 CIRCUITS CONQUERED`), paired with golden-amber panel glow (`.is-grand-victory`), celebratory fanfare (`playFinalVictory()`), and animated arena fireworks.
- **Summary Cards (`.stats-grid`):** `FINAL SCORE` (`#complete-score`), `REMAINING FUEL` (`#complete-fuel`), and `CHECKPOINTS` (`#complete-checkpoints`, e.g. `5 / 5`).
- **Buttons:**
  - `NEXT: LEVEL X` (`#btn-next-level`, primary style on Levels 1–6; hidden on Level 7): Unlocks and immediately launches the next level.
  - `RESTART LEVEL` (`#btn-restart`, becomes primary on Level 7): Resets and replays the current circuit.
  - `MAIN MENU` (`#btn-complete-menu`): Returns to `#start-screen`.

### Game Over (`#gameover-screen`)
Shown when fuel reaches `0%` while grounded off a recharge pad for `0.45`s (`strandedGraceDuration`):
- **Header:** `FLIGHT TERMINATED` / `GAME OVER` and `#gameover-reason` (`Fuel depleted away from a recharge pad. Manage thrust carefully to reach the finish!`).
- **Summary Cards (`.stats-grid-two`):** `FINAL SCORE` (`#gameover-score`) and `CHECKPOINTS` (`#gameover-checkpoints`).
- **Buttons:**
  - `RETRY LEVEL` (`#btn-retry`): Immediately resets and restarts the current level.
  - `MAIN MENU` (`#btn-gameover-menu`): Returns to `#start-screen`.

---

## 7. Keyboard and Mouse Interaction Details

- **Keyboard Handling (`src/input.js`):**
  - Uses `event.code` rather than character keys, so controls work consistently regardless of Caps Lock or keyboard layout.
  - Calls `event.preventDefault()` on `Space`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, and `ArrowRight` during play (except when typing inside an `<input>`, `<textarea>`, or `contentEditable` element).
  - Clears all active held keys automatically on `window` `blur`.
  - Pause hotkey ignores key hold auto-repeat (`!event.repeat`) so holding `P` or `ESC` does not flicker the pause screen.
- **Mouse / Pointer Handling (`src/ui.js`):**
  - All menus, level cards, tutorial dismissal (`GOT IT`), sound toggles, and HUD `PAUSE` rely on standard click events (`addEventListener('click', ...)`).
  - Interactive buttons call `.blur()` on click/screen transitions so pressing `SPACE` right after clicking a button triggers jetpack thrust instead of accidentally re-clicking the focused DOM button.
  - Hover and active states provide scale/glow feedback (`translateY(-2px)` / `scale(0.97)`), while locked level cards (`disabled`) suppress hover lift and show `cursor: not-allowed`.
  - Audio unlocks lazily via `SoundManager.unlock()` on the first user click/interaction to comply with browser autoplay policies.

---

## 8. Quick-Reference Controls Table

| Input | Context | Action |
| :--- | :--- | :--- |
| `SPACE` | In-Game (`PLAYING`) | Primary Jetpack Thrust (upward lift; drains fuel) |
| `W` or `▲` | In-Game (`PLAYING`) | Boost Assist (`0.85×` thrust & burn when `SPACE` not held) |
| `A` or `◀` | In-Game (`PLAYING`) | Steer / accelerate Left |
| `D` or `▶` | In-Game (`PLAYING`) | Steer / accelerate Right |
| `P` or `ESC` | In-Game / Pause | Toggle Pause / Resume |
| Click `PLAY` / `PLAY SELECTED` | Main Menu / Level Select | Start active unlocked level |
| Click `LEVEL SELECTION` / `BACK` | Start Screen | Open / close 7-level selection view |
| Click Level Card (`LEVEL 1`–`7`) | Level Selection | Select unlocked/completed level and preview arena |
| Click `SOUND: ON / OFF` | Menu or HUD | Mute / unmute all Web Audio SFX & thruster audio |
| Click `GOT IT` | Level 1 In-Game | Dismiss Level 1 Flight Briefing overlay |
| Click `PAUSE` / `RESUME` | HUD / Pause Screen | Pause or resume without resetting run state |
| Click `NEXT: LEVEL X` | Level Complete (L1–L6) | Advance immediately to the next unlocked level |
| Click `RESTART LEVEL` / `RETRY LEVEL` | Pause / Complete / Game Over | Full reset and replay of current level |
| Click `MAIN MENU` | Pause / Complete / Game Over | Reset level state and return to Start Screen |

---

## 9. Missing or Incomplete Interface Elements

Based strictly on inspection of `index.html`, `styles/main.css`, `src/input.js`, `src/ui.js`, `src/audio.js`, `src/progress.js`, and `src/game.js`:

- **No Touch / On-Screen Mobile Controls or Gamepad Support:** Only hardware keyboard + mouse click interactions are implemented; playing on touch-only phones/tablets is not supported.
- **Unused Downward Input Axis (`KeyS` / `ArrowDown`):** `InputManager.getState()` exposes `down` and `vertical`, and `ArrowDown` prevents scrolling, but `Player.update()` has no downward thruster/dive action wired to those keys.
- **No Global Keyboard Menu Shortcuts:** Aside from `P`/`ESC` for Pause/Resume and browser default Tab/Enter focus activation, modal dialogs do not bind dedicated hotkeys (e.g., `Enter` to start or `R` to quick-restart).
- **No Audio Settings / Volume Slider / Key Rebinding UI:** Only a binary `SOUND: ON / OFF` toggle exists; sound preference is also not persisted to `localStorage` across page reloads (always resets to `AUDIO_CONFIG.defaultEnabled: true`).
- **No In-UI Save Reset Control:** `ProgressManager` persists unlocks and best scores in `localStorage` (`jetpack_race_progress_v1`), and no button exists in the UI to clear or reset saved campaign progress.
- **No Dedicated HUD Badges for Timer or Active Wind/Gravity Zone:** `Game.levelElapsed` (used for speed ramping in Levels 6–7) and `player.activeZoneEffects.label` (Levels 5 & 7) are tracked internally—with zone labels drawn on the canvas—rather than displayed as HUD header badges.
- **No Re-Open Help Toggle for Briefing:** Once `GOT IT` dismisses `#tutorial-panel` in Level 1, there is no HUD help button to reopen the briefing without restarting Level 1.
- **No Recovery Button on Error Screen (`#error-screen`):** Displays `#error-message` on fatal boot failure without a Retry/Reload button.
