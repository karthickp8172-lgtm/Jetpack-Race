# JETPACK RACE — Level Design Overview

This document details the level progression, individual circuit layouts, objectives, obstacle mechanics, checkpoint and fuel systems, difficulty curve, inter-level differences, and implementation status across **JETPACK RACE**, derived strictly from the existing source files (`src/levels.js`, `src/level1.js`–`src/level7.js`, `src/config.js`, `src/player.js`, `src/checkpoints.js`, `src/hazards.js`, and `src/progress.js`).

---

## 1. Overview of Level Progression

**JETPACK RACE** features a **7-level sequential campaign** (`TOTAL_LEVELS = 7` in `src/levels.js`) set inside a `1280 × 720` virtual orbital arena (`ARENA_BOUNDS: LEFT 18, RIGHT 1262, CEILING 18, FLOOR 692`):

1. **Sequential Unlocking (`ProgressManager`):** On a fresh save (`jetpack_race_progress_v1` in `localStorage`), **Level 1** starts `UNLOCKED` while **Levels 2–7** start `LOCKED`.
2. **Completion & Progression:** Clearing all checkpoints in the active circuit and crossing the unlocked Finish Gate marks the level `COMPLETED`, stores the highest score (`bestScores`), unlocks `levelId + 1` up to Level 7, and enables `NEXT: LEVEL X` on the victory overlay.
3. **Replayability:** Any unlocked or completed level can be selected and replayed at any time from the **Level Selection** menu.

| Level | Title | Difficulty | Checkpoints | Points / Ring | Total Ring Score | Platforms (Recharge Pads) | Hazards | Special Mechanics | Visual Theme |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **1** | Rookie Flight | `EASY` | 5 (`r=42`) | 100 | 500 | 4 (`1` recharge) | 0 | Dismissible Flight Briefing | Cobalt / Cyan Skyway |
| **2** | Turbo Tunnel | `CHALLENGING` | 7 (`r=38`) | 125 | 875 | 4 (`1` recharge) | 5 | Linear horizontal & vertical patrols | Crimson / Violet Canyon |
| **3** | Neon Rush | `FAST` | 8 (`r=36`) | 150 | 1,200 | 4 (`2` recharge) | 6 | `1.8×` scroll speed, tighter tunnel slalom | Hyper-Violet / Cyan Skyway |
| **4** | Sky Fortress | `HARD` | 8 (`r=36`) | 175 | 1,400 | 4 (`2` recharge) | 7 | `1.35×` scroll, 3 rotating `spinner` blades + `orbit` drone | Sapphire / Gold Citadel Skyway |
| **5** | Gravity Storm | `STORM` | 8 (`r=38`) | 200 | 1,600 | 4 (`3` recharge) | 6 | `1.45×` scroll, 3 Gravity & Wind zones (`LOW-G`, `HEADWIND`, `TAILWIND`) | Teal / Neon Lime Storm Canyon |
| **6** | Inferno Run | `INTENSE` | 9 (`r=35`) | 225 | 2,025 | 4 (`3` recharge) | 8 | `1.65×` scroll + progressive speed ramp (`+0.022`/s up to `1.38×`), `thermal` vents | Obsidian / Molten Orange Canyon |
| **7** | Ultimate Jetpack Challenge | `EXTREME` | 10 (`r=34`) | 250 | 2,500 | 5 (`3` recharge) | 9 | `1.8×` scroll + speed ramp (`+0.018`/s up to `1.32×`), wind zones, variable-speed hazards, Grand Victory fireworks | Midnight / Gold-Magenta Omega Skyway |

---

## 2. Implemented Level Breakdown

### Level 1 — Rookie Flight (`src/level1.js`)
- **Theme & Atmosphere:** Deep indigo/cobalt skyway (`variant: 'skyway'`) with cyan and magenta nebulae, a ringed orbital planet landmark, and cyan spire beacons.
- **Route & Platforms:**
  - `START PAD` (`x: 40, y: 550, w: 175`, **Refuel**) → two generous `SAFE PAD` resting ledges (`x: 375, y: 495, w: 155` and `x: 685, y: 530, w: 160`) → `FINISH DECK` (`x: 1055, y: 490, w: 185`).
- **Checkpoints (`5`):** Large `radius: 42` rings (`100` pts each) arranged in a rising/dipping arc from `(290, 410)` to `(1055, 330)` so new players practice balancing upward thrust and horizontal momentum.
- **Obstacles:** None (`0` hazards).
- **Objectives & Tutorial:** Displays the dismissible 5-line Flight Briefing (`HOLD SPACE TO FLY UP`, `USE A/D OR ARROW KEYS TO MOVE`, `WATCH YOUR FUEL`, `FLY THROUGH EVERY CHECKPOINT`, `REACH THE FINISH LINE`). Collect all 5 rings to open the finish gate at `(1105, 360)`.

### Level 2 — Turbo Tunnel (`src/level2.js`)
- **Theme & Atmosphere:** Obsidian-crimson canyon (`variant: 'canyon'`) with red/orange nebulae, jagged canyon horizon ridges, and an eclipsed crimson orbital core.
- **Route & Platforms:**
  - `START PAD` (`x: 36, y: 560, w: 150`, **Refuel**) → two compact `SAFE PAD` resting decks (`x: 405, y: 515, w: 120` and `x: 775, y: 545, w: 125`) → `FINISH DECK` (`x: 1085, y: 495, w: 165`).
- **Checkpoints (`7`):** `radius: 38` rings (`125` pts each) placed in tighter alternating high (`y: 175–210`) and low (`y: 380–435`) elevations across `x: 245..1135`.
- **Obstacles (`5` Moving Hazards):**
  - `l2-hazard-1`: Vertical `drone` (`x: 320`, `amplitude: 115`, `speed: 1.9`)
  - `l2-hazard-2`: Horizontal `barrier` (`y: 295`, `amplitude: 100`, `speed: 2.2`)
  - `l2-hazard-3`: Vertical `barrier` (`x: 620`, `amplitude: 130`, `speed: 2.35`)
  - `l2-hazard-4`: Horizontal `drone` (`y: 305`, `amplitude: 110`, `speed: 2.5`)
  - `l2-hazard-5`: Vertical `barrier` (`x: 1065`, `amplitude: 90`, `speed: 2.25`)
- **Objectives:** Thread all 7 checkpoints while reading dashed patrol rails and reach the finish gate at `(1125, 365)`.

### Level 3 — Neon Rush (`src/level3.js`)
- **Theme & Atmosphere:** Electric purple/violet `skyway` with neon cyan/magenta horizon glow and `scrollMultiplier: 1.8` accelerated background motion.
- **Route & Platforms:**
  - `START PAD` (`x: 32, y: 560, w: 145`, **Refuel**) → `TUNNEL DECK` (`x: 340, y: 490, w: 125`) → `RELAY PAD` (`x: 645, y: 550, w: 130`, **Refuel**) → `FINISH DECK` (`x: 1090, y: 465, w: 160`).
- **Checkpoints (`8`):** Tighter `radius: 36` rings (`150` pts each) alternating sharply between low (`y: 355–390`) and upper (`y: 195–230`) lanes.
- **Obstacles (`6` Moving Hazards):** Faster barrier gates (`speed: 2.35–2.8`) and horizontal drones sweeping through the narrower vertical corridors between every checkpoint pair (`x: 305, 455, 578, 705, 830, 958`).
- **Objectives:** Maintain fast slalom timing under high-speed visual flow, optionally refuel at the mid-course `RELAY PAD`, collect all 8 rings, and cross `(1125, 335)`.

### Level 4 — Sky Fortress (`src/level4.js`)
- **Theme & Atmosphere:** High-altitude sapphire & golden amber citadel (`variant: 'skyway'`, `scrollMultiplier: 1.35`).
- **Route & Platforms:**
  - `START PAD` (`x: 30, y: 565, w: 145`, **Refuel**) → `BASTION A` (`x: 385, y: 510, w: 118`) → `CITADEL PAD` (`x: 690, y: 465, w: 120`, **Refuel**) → `FINISH DECK` (`x: 1090, y: 500, w: 162`).
- **Checkpoints (`8`):** `radius: 36` rings (`175` pts each) requiring high climbs (`y: 175–200`) and mid/low drops (`y: 325–420`).
- **Obstacles (`7` Citadel Defenses):** Introduces rotating and orbiting hazards:
  - 3 rotating dual-blade `spinner` hazards (`l4-hazard-1` length `132` at `(335, 325)`, `l4-hazard-3` length `142` counter-rotating at `(615, 315)`, `l4-hazard-6` length `132` at `(1020, 290)`).
  - 1 circular `orbit` `drone` (`l4-hazard-4` at `(750, 215)`, `amplitude: 68`, `speed: 2.15`).
  - 2 vertical patrol drones (`x: 470, 1070`) and 1 horizontal plasma barrier (`x: 885`).
- **Objectives:** Time flight passes through rotating blade sweep windows, refuel at `CITADEL PAD` if needed, clear all 8 rings, and reach `(1125, 370)`.

### Level 5 — Gravity Storm (`src/level5.js`)
- **Theme & Atmosphere:** Stormy dark-teal canyon (`variant: 'canyon'`) accented by neon lime and cyan lightning/zone fields (`scrollMultiplier: 1.45`).
- **Environmental Physics Zones (`3`):**
  1. `LOW-G UPDRAFT` (`x: 235..490, y: 50..570`): `gravityScale: 0.52`, `forceY: -120` (light gravity + steady upward drift).
  2. `HEADWIND // 1.3G` (`x: 535..800, y: 50..570`): `gravityScale: 1.28`, `forceX: -240` (strong leftward headwind + heavy gravity).
  3. `TAILWIND SURGE` (`x: 850..1095, y: 50..550`): `gravityScale: 0.85`, `forceX: +260`, `forceY: -75` (high-speed rightward push with slight lift).
- **Route & Platforms:**
  - `START PAD` (`x: 30, y: 560, w: 145`, **Refuel**) → `ANCHOR PAD` (`x: 470, y: 545, w: 125`, **Refuel**) → `STORM DECK` (`x: 800, y: 525, w: 125`, **Refuel**) → `FINISH DECK` (`x: 1095, y: 490, w: 158`).
- **Checkpoints (`8`):** Slightly larger `radius: 38` rings (`200` pts each) positioned inside and between the three storm zones to compensate for wind drift.
- **Obstacles (`6` Hazards):** 2 linear drones, 1 orbiting drone (`x: 930` inside the tailwind), and 3 linear plasma barriers (`speed: 2.0–2.35`).
- **Objectives:** Feather thrust in the low-G updraft, counter the headwind using forward throttle and `ANCHOR PAD` / `STORM DECK` refuel stops, ride the tailwind cleanly into all 8 rings, and finish at `(1128, 360)`.

### Level 6 — Inferno Run (`src/level6.js`)
- **Theme & Atmosphere:** Deep obsidian and blazing molten orange/crimson canyon (`variant: 'canyon'`, `scrollMultiplier: 1.65`) with progressive speed escalation (`progressiveSpeedRate: 0.022`/s, capped at `maxSpeedScale: 1.38`).
- **Route & Platforms:**
  - `START PAD` (`x: 30, y: 565, w: 140`, **Refuel**) → `COOLANT PAD` (`x: 405, y: 530, w: 112`, **Refuel**) → `HEAT SHIELD` (`x: 780, y: 540, w: 115`, **Refuel**) → `FINISH DECK` (`x: 1095, y: 480, w: 158`).
- **Checkpoints (`9`):** Compact `radius: 35` rings (`225` pts each) arranged in rapid high/low zig-zag intervals (`~105–120` px horizontal spacing).
- **Obstacles (`8` Hazards):**
  - 6 blazing `thermal` heat hazards (4 tall vertical plasma columns `28 × 90–96` sweeping vertically at `speed: 2.45–2.7` + 2 horizontal thermal bars at `speed: 2.6–2.75`) plus 2 fast drones (`x: 625, 1075`). All hazard velocities scale upward progressively over the run via `getSpeedScale()`.
- **Objectives:** Navigate tight heat-corridor rhythms cleanly without stalling so hazards do not accelerate further, use `COOLANT PAD` / `HEAT SHIELD` refuel stops if needed, clear all 9 rings, and reach `(1128, 350)`.

### Level 7 — Ultimate Jetpack Challenge (`src/level7.js`)
- **Theme & Atmosphere:** Midnight cosmos with gold/magenta skyway glow (`variant: 'skyway'`, `scrollMultiplier: 1.8`, progressive speed ramp `0.018`/s up to `maxSpeedScale: 1.32`) and Grand Victory fireworks on completion (`isFinalLevel: true`).
- **Environmental Physics Zones (`2`):**
  1. `SOLAR GALE` (`x: 335..585, y: 50..560`): `gravityScale: 0.82`, `forceX: -190`, `forceY: -55`.
  2. `APEX JETSTREAM` (`x: 755..1010, y: 50..560`): `gravityScale: 1.12`, `forceX: +195`.
- **Route & Platforms:**
  - `LAUNCH PAD` (`x: 28, y: 565, w: 138`, **Refuel**) → `OMEGA PAD A` (`x: 340, y: 545, w: 108`, **Refuel**) → `OMEGA PAD B` (`x: 675, y: 530, w: 108`, **Refuel**) → `FINAL STEP` (`x: 930, y: 550, w: 100`, non-refuel) → `VICTORY DECK` (`x: 1100, y: 475, w: 155`).
- **Checkpoints (`10`):** Smallest target rings (`radius: 34`, `250` pts each) spanning `(195, 405)` through `(1150, 235)`.
- **Obstacles (`9` Mixed Variable-Speed Hazards):** Combines every hazard type in the game across a tight gauntlet (`x: 245..1095`), with hazards 1–8 using sinusoidal speed modulation (`speedModAmp: 0.25–0.3`, `speedModFreq: 1.1–1.8`):
  - 2 linear drones, 1 orbiting drone, 2 counter-rotating `spinner` blades (`length: 128–130`), 2 `thermal` columns, and 2 horizontal `barrier` sweepers.
- **Objectives:** Adapt simultaneously to wind forces, variable-speed patrols, rotating blades, and thermal columns, collect all 10 checkpoints, cross `(1132, 345)`, and trigger the `ULTIMATE VICTORY!` finale (`CAMPAIGN CLEARED • 7 / 7 CIRCUITS CONQUERED`).

---

## 3. Level Objectives & Obstacles

### Shared Core Objectives
Across every level:
1. **Collect Every Checkpoint Ring:** Fly through all configured checkpoints (`5` to `10` depending on level). `CheckpointManager` awards per-ring points and unlocks the finish gate only when `getRemainingCount() === 0`.
2. **Preserve Fuel & Avoid Stranding:** Reach the finish gate before exhausting fuel away from a recharge pad (`0%` fuel while grounded off an `isRechargePad: true` platform triggers Game Over after `0.45`s).
3. **Cross the Unlocked Finish Gate:** Touch `level.finishLine` once `FINISH • OPEN` activates. Touching `FINISH • LOCKED` early flashes `COLLECT ALL CHECKPOINTS FIRST! (N LEFT)`.

### Implemented Obstacle Mechanics (`src/hazards.js`)
- **Drones (`kind: 'drone'`):** Octagonal spinning crimson/amber sentries moving horizontally, vertically (`motion: 'linear'`), or in circular paths (`motion: 'orbit'`).
- **Plasma Barriers (`kind: 'barrier'`):** Horizontal or vertical energy beams patrolling along dashed rails.
- **Rotating Spinners (`kind: 'spinner'`):** Dual-blade plasma rotors anchored to a central hub, colliding accurately via rotated line-segment-to-box checks (`segmentToBoxDistSq`).
- **Thermal Hazards (`kind: 'thermal'`):** High-intensity molten orange/amber columns and bars concentrated in Levels 6 and 7.
- **Collision Penalty (`HAZARD_CONFIG`):** Deducts `50` points (floored at `0`), pushes the racer back (`knockbackX: 210`, `knockbackY: 165`), locks thrust/steering for `0.35`s (`stunDuration`), flashes HUD warning + screen shake, and grants `1.4`s invulnerability (`invulnerabilityDuration`) to prevent unfair multi-hit drains.

---

## 4. Checkpoints & Fuel-Management Mechanics

Both checkpoints and fuel management are **fully implemented**:

- **Checkpoints (`src/checkpoints.js`):**
  - Swept segment-to-circle detection (`distanceToSegmentSq`) evaluates the path between the player's previous and current centers against `cp.radius`, ensuring fast jetpack boosts never miss rings.
  - Visual distinction: uncollected rings pulse cyan with rotating cyber-segments (highlighted amber on the immediate next ring), while collected rings transition to calm dashed green with a checkmark, dual shockwaves, particle bursts, and floating `+points`.
- **Fuel Management (`src/config.js`, `src/player.js`, `src/ui.js`):**
  - Tank capacity is `maxFuel: 100` across all levels. Fuel drains only during thrust (`18`/s on `SPACE`; `15.3`/s on `W`/`ArrowUp` `0.85×` boost assist).
  - Non-recharge pads (`SAFE PAD`, `TUNNEL DECK`, `BASTION A`, `FINAL STEP`, `FINISH DECK`) provide zero-burn resting surfaces.
  - Recharge pads (`isRechargePad: true`, labeled `• REFUEL`) begin restoring fuel at `platformRegenRate: 28`/s after `regenDelay: 1.0`s of no thrust.
  - Levels 3–7 introduce mid-course recharge pads (`RELAY PAD`, `CITADEL PAD`, `ANCHOR PAD`, `STORM DECK`, `COOLANT PAD`, `HEAT SHIELD`, `OMEGA PAD A/B`) specifically to keep extended hazard/wind courses winnable while still punishing careless fuel burn between pads.
  - The HUD gauge displays exact percentage, 25% gauge ticks, and five states (`is-sufficient`, `is-medium`, `is-low <= 25%`, `is-empty = 0%`, `is-recharging`).

---

## 5. Difficulty Progression

Difficulty scales methodically along five axes from Level 1 to Level 7:

1. **Checkpoint Precision & Count:** Increases from `5` wide rings (`radius: 42`) in Level 1 → `7` (`r=38`) in Level 2 → `8` (`r=36`) in Levels 3–4 → `8` (`r=38` in storm wind) in Level 5 → `9` (`r=35`) in Level 6 → `10` tightest rings (`r=34`) in Level 7.
2. **Platform Sizing & Spacing:** Start/safe landing pads shrink from `175px`/`160px` wide in Level 1 down to `138px`/`100–108px` wide in Level 7, demanding more accurate landings.
3. **Scroll Speed & Escalation:** Visual pace rises from `1.0×` (Levels 1–2) to `1.8×` (Level 3), while Levels 6 and 7 add dynamic `progressiveSpeedRate` acceleration that speeds up both scrolling and hazard motion over the duration of a run.
4. **Hazard Complexity:** Progresses from `0` hazards (Level 1) → linear patrols (Levels 2–3) → rotating blades and circular orbiters (Level 4) → heat hazards (`thermal`, Level 6) → variable-speed modulated combinations of all four hazard types (Level 7).
5. **Environmental Flight Physics:** Levels 1–4 and 6 maintain standard `1.0G` stillness, whereas Level 5 introduces dramatic low-G updrafts and `1.3G` headwinds/tailwinds, and Level 7 blends wind interference directly with rotating/thermal hazards.

---

## 6. Key Differences Between Implemented Levels

- **Level 1 vs. Level 2:** Level 1 introduces flight mechanics safely with no hazards, wider platforms, and an on-screen Flight Briefing; Level 2 removes the tutorial overlay, introduces moving hazards (`drone`, `barrier`), narrows platforms, and switches from cool skyway cyan to crimson canyon visuals.
- **Level 3 vs. Level 2:** Level 3 increases background pacing (`scrollMultiplier: 1.8`), adds an 8th checkpoint (`radius: 36`), speeds up barriers (`2.35–2.8`), and adds the first mid-arena recharge deck (`RELAY PAD`).
- **Level 4 vs. Level 3:** Trades pure corridor rush for precision angular timing via 3 rotating `spinner` rotors and an orbiting sentinel (`motion: 'orbit'`).
- **Level 5 vs. Levels 1–4:** Introduces spatial physics fields (`zones`) that dynamically alter `gravityScale` and inject horizontal/vertical wind forces, requiring players to counter drift and throttle differently inside each zone.
- **Level 6 vs. Level 5:** Removes wind zones in favor of tight high-frequency thermal columns (`kind: 'thermal'`) and introduces progressive speed ramping (`progressiveSpeedRate: 0.022`, up to `1.38×`).
- **Level 7 vs. Levels 1–6:** Combines every system simultaneously—wind zones, progressive speed ramp, rotating spinners, orbiting drone, thermal vents, sinusoidal hazard speed variation (`speedModAmp`/`speedModFreq`), 10 rings, 5 platforms, `isFinalLevel` celebratory fanfare (`playFinalVictory()`), and victory particle fireworks.

---

## 7. Planned or Incomplete Levels

**None — all 7 campaign levels are complete.** Every circuit registered in `src/levels.js` (`LEVEL_1` through `LEVEL_7`) is fully implemented with complete platform layouts, checkpoint sequences, finish gates, themes, UI metadata, and (from Level 2 onward) configured hazards/zones.

Notes on non-level placeholders or boundaries observed in the repository:
- **No Levels Beyond Level 7:** `TOTAL_LEVELS` is `7`; completing Level 7 concludes the campaign with the Grand Victory celebration (`ULTIMATE VICTORY!`), and no Level 8+ configurations or stubs exist.
- **Fallback Config Constant (`CHECKPOINT_CONFIG.ARENA_CHECKPOINTS` in `src/config.js`):** Contains a legacy 6-checkpoint array used only as the default parameter in `new CheckpointManager()` when called without arguments; it is overridden immediately by `LEVEL_1`..`LEVEL_7` in `Game` and is not a playable level.
- **Assets Directory (`assets/README.md`):** Marked as a placeholder directory for potential future sprite/audio assets (all existing levels rely exclusively on procedural Canvas 2D rendering and Web Audio synthesis).
