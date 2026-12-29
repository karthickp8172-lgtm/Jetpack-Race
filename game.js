(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Utility Helpers (defined early so initialization helpers can use them)
  // ---------------------------------------------------------------------------
  const clamp = (val, min, max) => (val < min ? min : val > max ? max : val);
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------------------------------------------------------------------------
  // Constants & Configuration
  // ---------------------------------------------------------------------------
  const WORLD_H = 720;
  const CEILING_Y = 82;
  const GROUND_Y = 612;
  const PIXELS_PER_METER = 26;
  const LEVELS = [
    {
      index: 0,
      number: 1,
      name: "Skyway Canyon",
      difficulty: "EASY",
      distanceM: 1000,
      timeLimit: 48,
      cpTimeBonus: 3.5,
      checkpoints: [130, 275, 425, 575, 725, 870],
      cpHeights: [360, 305, 375, 295, 365, 330],
      cpHalfHeight: 112,
      cpHoverAmp: 0, // Steady checkpoints for learning
      cpHoverSpeed: 0,
      stationaryOnly: true,
      maxObstacles: 3,
      fuelBurnMult: 0.65,
      fuelRegenMult: 1.35,
      fuelStationMeters: [340, 650],
      speedMult: 1.0,
      gravityMult: 0.96,
      rivalSpeedMult: 0.94,
      showFlightPath: true,
      extraClouds: true,
      obstacleGapMin: 2100,
      obstacleGapVar: 300,
      sky: ["#0b67c2", "#3ca2f2", "#8fd3ff", "#e6f5ff", "#263d5c"],
      seedOffset: 0,
    },
    {
      index: 1,
      number: 2,
      name: "Industrial Factory",
      difficulty: "NORMAL",
      theme: "factory",
      distanceM: 1250,
      timeLimit: 48,
      cpTimeBonus: 3.0,
      checkpoints: [130, 270, 420, 575, 735, 900, 1080],
      cpHeights: [365, 200, 465, 235, 445, 210, 350],
      cpHalfHeight: 62, // Narrow precision checkpoint paths
      cpHoverAmp: 8,
      cpHoverSpeed: 1.6,
      stationaryOnly: false,
      fuelBurnMult: 0.85,
      fuelRegenMult: 1.1,
      fuelStationMeters: [345, 655, 980],
      speedMult: 1.07,
      gravityMult: 1.04,
      rivalSpeedMult: 1.0,
      showFlightPath: false,
      extraClouds: false,
      obstacleGapMin: 1120,
      obstacleGapVar: 480,
      sky: ["#101722", "#1b2636", "#253447", "#332e2c", "#141a24"],
      seedOffset: 1009,
    },
    {
      index: 2,
      number: 3,
      name: "Neon City",
      difficulty: "HARD",
      theme: "neon",
      distanceM: 1500,
      timeLimit: 50,
      cpTimeBonus: 2.5,
      checkpoints: [125, 275, 430, 595, 765, 935, 1115, 1300],
      cpHeights: [330, 195, 470, 215, 465, 200, 420, 280],
      cpHalfHeight: 50, // Compact precision checkpoints
      cpHoverAmp: 16,
      cpHoverSpeed: 2.2,
      stationaryOnly: false,
      fuelBurnMult: 1.02,
      fuelRegenMult: 0.95,
      fuelStationMeters: [495, 1005], // Strategic mid-air pods
      speedMult: 1.14,
      gravityMult: 1.08,
      rivalSpeedMult: 1.07,
      showFlightPath: false,
      extraClouds: false,
      obstacleGapMin: 880,
      obstacleGapVar: 380,
      sky: ["#070316", "#160830", "#2d0f57", "#5c1769", "#0c071b"],
      seedOffset: 2027,
    },
    {
      index: 3,
      number: 4,
      name: "Storm Surge",
      difficulty: "EXPERT",
      theme: "storm",
      distanceM: 1650,
      timeLimit: 54,
      cpTimeBonus: 2.5,
      checkpoints: [120, 265, 420, 585, 760, 935, 1110, 1295, 1480],
      cpHeights: [360, 185, 495, 195, 480, 200, 485, 225, 340],
      cpHalfHeight: 46, // Challenging storm gates
      cpHoverAmp: 22,
      cpHoverSpeed: 2.6,
      stationaryOnly: false,
      fuelBurnMult: 1.14,
      fuelRegenMult: 0.86,
      fuelStationMeters: [460, 920, 1340],
      speedMult: 1.19,
      gravityMult: 1.12,
      rivalSpeedMult: 1.13,
      windEnabled: true,
      showFlightPath: false,
      extraClouds: false,
      obstacleGapMin: 820,
      obstacleGapVar: 360,
      sky: ["#0c121e", "#192638", "#233349", "#13212f", "#090e16"],
      seedOffset: 4049,
    },
    {
      index: 4,
      number: 5,
      name: "Outer Space",
      difficulty: "EXTREME",
      theme: "space",
      distanceM: 1800,
      timeLimit: 56,
      cpTimeBonus: 2.2,
      checkpoints: [120, 270, 425, 590, 760, 940, 1120, 1300, 1480, 1650],
      cpHeights: [330, 175, 495, 190, 485, 180, 490, 200, 445, 300],
      cpHalfHeight: 38, // Extremely narrow cosmic checkpoints
      cpHoverAmp: 28,
      cpHoverSpeed: 3.1,
      stationaryOnly: false,
      fuelBurnMult: 1.24,
      fuelRegenMult: 0.78,
      fuelStationMeters: [460, 920, 1380], // Challenging but fair deep-space pods
      speedMult: 1.25,
      gravityMult: 1.15,
      rivalSpeedMult: 1.19,
      windEnabled: false,
      showFlightPath: false,
      extraClouds: false,
      obstacleGapMin: 740,
      obstacleGapVar: 320,
      sky: ["#02010a", "#07041c", "#110a33", "#1e1245", "#04020d"],
      seedOffset: 5077,
    },
  ];

  let currentLevelIndex = 0;
  let currentLevel = LEVELS[0];
  let RACE_DISTANCE_M = currentLevel.distanceM;
  let FINISH_X = RACE_DISTANCE_M * PIXELS_PER_METER;
  const MAX_DT = 0.05;
  const PHYSICS_STEP = 1 / 120; // Fixed-size sub-stepping prevents tunneling
  const GRAVITY = 1380;
  const JET_THRUST = 2480;
  const TAKEOFF_BOOST_VY = -125; // Crisp responsive liftoff kick off the runway
  const AIR_DRAG_Y_LINEAR = 0.85; // Vertical linear air resistance
  const AIR_DRAG_Y_QUAD = 0.00205; // Vertical quadratic drag -> realistic terminal velocity (~645 px/s)
  const AIR_DRAG_X_LINEAR = 0.55; // Horizontal aerodynamic drag
  const AIR_DRAG_X_QUAD = 0.00125; // Stronger drag at higher horizontal speeds
  const GROUND_FRICTION = 2.4; // Extra rolling friction on the runway
  const MAX_UP_SPEED = -600;
  const MAX_DOWN_SPEED = 720; // Safety ceiling; quadratic drag naturally caps fall near ~645 px/s
  const BASE_CRUISE_VX = 735;
  const HORIZ_ACCEL_FORWARD = 1220; // Responsive acceleration when holding Right / D
  const HORIZ_BRAKE_DECEL = 1150; // Responsive braking / air-brake when holding Left / A
  const HORIZ_CRUISE_GAIN = 2.35; // Self-stabilizing cruise throttle force
  const MIN_VX = 420;
  const MAX_MANUAL_VX = 920;
  const TURBO_BONUS_VX = 340;
  const MAX_ABS_VX = 1480;
  const GROUND_RESTITUTION = 0.2;
  const CEILING_RESTITUTION = 0.28;
  let FINISH_APRON_X = FINISH_X + 560; // Post-finish braking boundary
  const VIEWPORT_MARGIN_X = 48; // Keep racer comfortably inside left/right screen edges
  const MAX_FUEL = 100;
  const FUEL_BURN_RATE = 23; // Units/sec while actively thrusting
  const FUEL_BOOST_BURN_RATE = 10; // Extra units/sec while turbo-boosting
  const FUEL_REGEN_AIR = 9.5; // Slow regen when not flying (airborne coast/fall)
  const FUEL_REGEN_GROUND = 18; // Faster regen when running/resting on the runway
  const LOW_FUEL_THRESHOLD = 25; // Warning threshold (%)
  const FUEL_RESTART_THRESHOLD = 18; // Recovery threshold after hitting 0%
  let RACE_TIME_LIMIT_SEC = currentLevel.timeLimit; // Countdown race timer (seconds)
  const CHECKPOINT_TIME_BONUS_SEC = 3.0; // Bonus seconds per cleared checkpoint
  const CP_BASE_POINTS = 250;
  const CP_SPEED_TARGET_SEC = 5.6; // Clear CP faster than this for speed bonus
  const CP_MAX_SPEED_BONUS = 300;
  const CP_SMOOTH_BASE_BONUS = 120;
  const RING_BONUS_POINTS = 100;
  const MAX_HP = 3;
  const INVULN_DURATION = 1.45; // Invulnerability blink window after taking a hit
  const HITSTOP_DURATION = 0.055; // Brief punchy impact freeze frame
  const BEST_TIME_KEY = "jetpack_race_best_time_v1";
  const BEST_SCORE_KEY = "jetpack_race_best_score_v1";
  const PROGRESS_KEY = "jetpack_race_progress_v1";
  const MUTE_KEY = "jetpack_race_muted_v1";
  const VOLUME_KEY = "jetpack_race_volume_v1";

  const STATE = {
    START: "start",
    LEVEL_SELECT: "level_select",
    COUNTDOWN: "countdown",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "level_complete",
    GAME_OVER: "game_over",
  };

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const gameShell = document.getElementById("gameShell");

  const hudEl = document.getElementById("hud");
  const hudRankEl = document.getElementById("hudRank");
  const timerPillEl = document.getElementById("timerPill");
  const hudTimeEl = document.getElementById("hudTime");
  const scorePillEl = document.getElementById("scorePill");
  const hudScoreEl = document.getElementById("hudScore");
  const hudSmoothChipEl = document.getElementById("hudSmoothChip");
  const hudDistanceEl = document.getElementById("hudDistance");
  const hudTotalDistanceEl = document.getElementById("hudTotalDistance");
  const hudSpeedEl = document.getElementById("hudSpeed");
  const trackFillEl = document.getElementById("trackFill");
  const playerMarkerEl = document.getElementById("playerMarker");
  const rivalMarkerEls = [
    document.getElementById("rivalMarker0"),
    document.getElementById("rivalMarker1"),
  ];
  const boostFillEl = document.getElementById("boostFill");
  const boostPillEl = boostFillEl.closest(".boost-pill");
  const fuelPillEl = document.getElementById("fuelPill");
  const fuelFillEl = document.getElementById("fuelFill");
  const hudFuelPctEl = document.getElementById("hudFuelPct");
  const fuelVignetteEl = document.getElementById("fuelVignette");
  const fuelWarningEl = document.getElementById("fuelWarning");
  const fuelWarningTextEl = document.getElementById("fuelWarningText");
  const cpPillEl = document.getElementById("cpPill");
  const hudCheckpointsEl = document.getElementById("hudCheckpoints");
  const trackCheckpointsEl = document.getElementById("trackCheckpoints");
  const cpBannerEl = document.getElementById("cpBanner");
  const cpBannerTextEl = document.getElementById("cpBannerText");
  const statCheckpointsEl = document.getElementById("statCheckpoints");
  const shieldPillEl = document.getElementById("shieldPill");
  const hudShieldsEl = document.getElementById("hudShields");
  const shieldIconEls = Array.from(hudShieldsEl.querySelectorAll(".shield-icon"));
  const damageVignetteEl = document.getElementById("damageVignette");

  const startScreenEl = document.getElementById("startScreen");
  const levelSelectScreenEl = document.getElementById("levelSelectScreen");
  const startBestRowEl = document.getElementById("startBestRow");
  const startBestScoreEl = document.getElementById("startBestScore");
  const startBestTimeEl = document.getElementById("startBestTime");
  const pauseScreenEl = document.getElementById("pauseScreen");
  const pauseLevelBadgeEl = document.getElementById("pauseLevelBadge");
  const finishScreenEl = document.getElementById("finishScreen");
  const finishPlaceEl = document.getElementById("finishPlace");
  const finishTitleEl = document.getElementById("finishTitle");
  const finishLevelTextEl = document.getElementById("finishLevelText");
  const unlockBadgeEl = document.getElementById("unlockBadge");
  const newRecordBadgeEl = document.getElementById("newRecordBadge");
  const startTrophyBadgeEl = document.getElementById("startTrophyBadge");
  const medalDiscEl = document.getElementById("medalDisc");
  const medalLabelEl = document.getElementById("medalLabel");
  const medalCriteriaEl = document.getElementById("medalCriteria");
  const trophyShowcaseEl = document.getElementById("trophyShowcase");
  const trophySummaryEl = document.getElementById("trophySummary");
  const achievementsGridEl = document.getElementById("achievementsGrid");
  const statTimeEl = document.getElementById("statTime");
  const statBestEl = document.getElementById("statBest");
  const statScoreEl = document.getElementById("statScore");
  const statBestScoreEl = document.getElementById("statBestScore");
  const statDistanceEl = document.getElementById("statDistance");
  const statSpeedEl = document.getElementById("statSpeed");
  const statSpeedBonusEl = document.getElementById("statSpeedBonus");
  const statSmoothBonusEl = document.getElementById("statSmoothBonus");
  const statRingsEl = document.getElementById("statRings");
  const gameOverScreenEl = document.getElementById("gameOverScreen");
  const gameOverReasonEl = document.getElementById("gameOverReason");
  const gameOverLevelTextEl = document.getElementById("gameOverLevelText");
  const goScoreEl = document.getElementById("goScore");
  const goBestScoreEl = document.getElementById("goBestScore");
  const goDistanceEl = document.getElementById("goDistance");
  const goCheckpointsEl = document.getElementById("goCheckpoints");
  const countdownEl = document.getElementById("countdown");
  const levelTransitionEl = document.getElementById("levelTransition");
  const ltTagEl = document.getElementById("ltTag");
  const ltTitleEl = document.getElementById("ltTitle");
  const ltSubEl = document.getElementById("ltSub");
  const hintToastEl = document.getElementById("hintToast");
  const touchBoostBtn = document.getElementById("touchBoostBtn");

  const startBtn = document.getElementById("startBtn");
  const openLevelsBtn = document.getElementById("openLevelsBtn");
  const backToMenuBtn = document.getElementById("backToMenuBtn");
  const finishLevelsBtn = document.getElementById("finishLevelsBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  const pauseMenuBtn = document.getElementById("pauseMenuBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const restartBtn = document.getElementById("restartBtn");
  const menuBtn = document.getElementById("menuBtn");
  const gameOverRestartBtn = document.getElementById("gameOverRestartBtn");
  const gameOverMenuBtn = document.getElementById("gameOverMenuBtn");
  const levelBtnEls = LEVELS.map((lvl) => document.getElementById(`levelBtn${lvl.index}`));
  const levelIconEls = LEVELS.map((lvl) => document.getElementById(`levelIcon${lvl.index}`));
  const levelFillEls = LEVELS.map((lvl) => document.getElementById(`levelFill${lvl.index}`));
  const levelMetaEls = LEVELS.map((lvl) => document.getElementById(`levelMeta${lvl.index}`));
  const campaignProgressTextEl = document.getElementById("campaignProgressText");
  const campaignUnlockedTextEl = document.getElementById("campaignUnlockedText");
  const campaignFillEl = document.getElementById("campaignFill");
  const lockNoticeEl = document.getElementById("lockNotice");
  const resetProgressBtn = document.getElementById("resetProgressBtn");
  const muteBtn = document.getElementById("muteBtn");
  const volumeSliderEl = document.getElementById("volumeSlider");
  const pauseVolumeSliderEl = document.getElementById("pauseVolumeSlider");
  const pauseVolumePctEl = document.getElementById("pauseVolumePct");
  const pauseBtn = document.getElementById("pauseBtn");

  const LOCK_SVG =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-3a2 2 0 1 1 4 0v3h-4V7z"/></svg>';
  const CHECK_SVG =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  const PLAY_SVG =
    '<svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>';

  const STAR_SVG =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M12 2l2.9 5.88 6.5.94-4.7 4.58 1.1 6.46L12 16.8l-5.8 3.06 1.1-6.46-4.7-4.58 6.5-.94L12 2z"/></svg>';

  const MEDAL_RANK = { none: 0, bronze: 1, silver: 2, gold: 3 };

  function createDefaultProgress() {
    return {
      unlockedCount: 1, // Only Level 1 unlocked initially
      championshipWon: false,
      achievements: [],
      levels: LEVELS.map(() => ({
        completed: false,
        bestPct: 0,
        bestScore: 0,
        bestTime: null,
        bestMedal: "none",
      })),
    };
  }

  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(PROGRESS_KEY);
      if (!raw) return createDefaultProgress();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.levels)) return createDefaultProgress();
      const unlocked = clamp(parseInt(parsed.unlockedCount, 10) || 1, 1, LEVELS.length);
      return {
        unlockedCount: unlocked,
        championshipWon: Boolean(parsed.championshipWon),
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        levels: LEVELS.map((_, idx) => {
          const item = parsed.levels[idx] || {};
          const medal = MEDAL_RANK[item.bestMedal] ? item.bestMedal : item.completed ? "bronze" : "none";
          return {
            completed: Boolean(item.completed),
            bestPct: clamp(Number(item.bestPct) || 0, 0, 100),
            bestScore: Math.max(0, Math.round(Number(item.bestScore) || 0)),
            bestTime: Number.isFinite(Number(item.bestTime)) && Number(item.bestTime) > 0
              ? Number(item.bestTime)
              : null,
            bestMedal: medal,
          };
        }),
      };
    } catch {
      return createDefaultProgress();
    }
  }

  let progress = loadProgress();
  let lockNoticeTimer = null;

  function saveProgress() {
    try {
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage errors
    }
  }

  function isLevelUnlocked(index) {
    return index >= 0 && index < progress.unlockedCount;
  }

  function renderLevelCards() {
    let clearedCount = 0;
    LEVELS.forEach((lvl, idx) => {
      const btn = levelBtnEls[idx];
      const iconEl = levelIconEls[idx];
      const fillEl = levelFillEls[idx];
      const metaEl = levelMetaEls[idx];
      const data = progress.levels[idx];
      const unlocked = isLevelUnlocked(idx);
      const completed = data.completed;
      if (completed) clearedCount++;

      if (!btn) return;
      btn.classList.toggle("locked", !unlocked);
      btn.classList.toggle("completed", completed);
      btn.classList.toggle("active", idx === currentLevelIndex && unlocked);
      btn.classList.toggle("medal-gold", completed && data.bestMedal === "gold");
      btn.classList.toggle("medal-silver", completed && data.bestMedal === "silver");
      btn.classList.toggle("medal-bronze", completed && data.bestMedal === "bronze");
      btn.setAttribute("aria-disabled", String(!unlocked));
      btn.title = unlocked
        ? `${lvl.name} — ${completed ? `${data.bestMedal.toUpperCase()} medal` : `${Math.round(data.bestPct)}% progress`}`
        : `Complete Level ${lvl.number - 1} to unlock`;

      if (iconEl) {
        iconEl.innerHTML = !unlocked ? LOCK_SVG : completed ? STAR_SVG : PLAY_SVG;
      }
      if (fillEl) {
        const pct = !unlocked ? 0 : completed ? 100 : clamp(data.bestPct, 0, 99);
        fillEl.style.width = `${pct}%`;
      }
      if (metaEl) {
        if (!unlocked) metaEl.textContent = `LOCKED • ${lvl.difficulty}`;
        else if (completed) metaEl.textContent = data.bestMedal !== "none" ? data.bestMedal.toUpperCase() : "CLEARED";
        else if (data.bestPct > 0) metaEl.textContent = `${lvl.difficulty} • ${Math.round(data.bestPct)}%`;
        else metaEl.textContent = lvl.difficulty;
      }
    });

    if (startTrophyBadgeEl) {
      startTrophyBadgeEl.classList.toggle("hidden", !progress.championshipWon);
    }

    campaignProgressTextEl.textContent = `${clearedCount} / ${LEVELS.length} Levels Cleared`;
    campaignUnlockedTextEl.textContent = `${progress.unlockedCount} / ${LEVELS.length} Unlocked`;
    campaignFillEl.style.width = `${(clearedCount / LEVELS.length) * 100}%`;

    const hasAnyProgress =
      progress.unlockedCount > 1 ||
      progress.levels.some((l) => l.completed || l.bestPct > 0);
    resetProgressBtn.classList.toggle("hidden", !hasAnyProgress);
  }

  function showLockNotice(index) {
    const btn = levelBtnEls[index];
    if (btn) {
      btn.classList.remove("shake");
      void btn.offsetWidth;
      btn.classList.add("shake");
    }
    sound.playCheckpointLocked();
    lockNoticeEl.textContent = `Complete Level ${index} to unlock Level ${index + 1}!`;
    lockNoticeEl.classList.remove("hidden");
    if (lockNoticeTimer !== null) window.clearTimeout(lockNoticeTimer);
    lockNoticeTimer = window.setTimeout(() => {
      lockNoticeEl.classList.add("hidden");
      lockNoticeTimer = null;
    }, 2400);
  }

  function applyLevelConfig(index) {
    const safeIndex = clamp(index, 0, progress.unlockedCount - 1);
    currentLevelIndex = safeIndex;
    currentLevel = LEVELS[currentLevelIndex];
    RACE_DISTANCE_M = currentLevel.distanceM;
    FINISH_X = RACE_DISTANCE_M * PIXELS_PER_METER;
    FINISH_APRON_X = FINISH_X + 560;
    RACE_TIME_LIMIT_SEC = currentLevel.timeLimit;
    hudTotalDistanceEl.textContent = `/ ${RACE_DISTANCE_M} m`;
    pauseLevelBadgeEl.textContent = `LEVEL ${currentLevel.number} • ${currentLevel.difficulty} • ${currentLevel.name.toUpperCase()}`;
    startBtn.querySelector("span").textContent = `START LEVEL ${currentLevel.number}`;
    renderLevelCards();
  }

  applyLevelConfig(0);

  // ---------------------------------------------------------------------------
  // Utility Helpers
  // ---------------------------------------------------------------------------

  function ordinal(n) {
    if (n === 1) return "st";
    if (n === 2) return "nd";
    if (n === 3) return "rd";
    return "th";
  }

  function formatTime(sec) {
    const clamped = Math.max(0, sec);
    const mins = Math.floor(clamped / 60);
    const rem = clamped - mins * 60;
    const whole = Math.floor(rem);
    const tenths = Math.floor((rem - whole) * 10);
    return `${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${tenths}`;
  }

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage errors (private mode, quotas, etc.)
    }
  }

  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // ---------------------------------------------------------------------------
  // Procedural Web Audio Synthesizer & Per-Level Music Sequencer
  // ---------------------------------------------------------------------------
  const LEVEL_MUSIC = [
    // Level 1: Skyway Canyon — bright uplifting arcade synth-pop (C major, 126 BPM)
    {
      bpm: 126,
      bassWave: "triangle",
      arpWave: "sine",
      bass: [130.81, 130.81, 164.81, 164.81, 174.61, 174.61, 196.0, 196.0],
      arp: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99, 523.25, 659.25, 1046.5, 783.99, 587.33, 783.99, 987.77, 783.99],
      kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hatPattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    },
    // Level 2: Industrial Factory — driving electro-industrial groove (A minor, 134 BPM)
    {
      bpm: 134,
      bassWave: "sawtooth",
      arpWave: "square",
      bass: [110.0, 110.0, 110.0, 130.81, 98.0, 98.0, 123.47, 110.0],
      arp: [220.0, 0, 261.63, 220.0, 329.63, 0, 293.66, 220.0, 196.0, 0, 246.94, 220.0, 329.63, 261.63, 246.94, 0],
      kickPattern: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1],
      hatPattern: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0],
    },
    // Level 3: Neon City — energetic synthwave outrun (D minor, 142 BPM)
    {
      bpm: 142,
      bassWave: "sawtooth",
      arpWave: "triangle",
      bass: [73.42, 73.42, 73.42, 73.42, 87.31, 87.31, 98.0, 98.0],
      arp: [587.33, 698.46, 880.0, 1046.5, 880.0, 698.46, 587.33, 659.25, 523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 523.25, 587.33],
      kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      hatPattern: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1],
    },
    // Level 4: Storm Surge — urgent tense breakbeat (E minor, 148 BPM)
    {
      bpm: 148,
      bassWave: "sawtooth",
      arpWave: "sawtooth",
      bass: [82.41, 82.41, 98.0, 82.41, 73.42, 73.42, 92.5, 82.41],
      arp: [329.63, 392.0, 493.88, 329.63, 293.66, 392.0, 493.88, 440.0, 329.63, 493.88, 587.33, 493.88, 392.0, 329.63, 293.66, 0],
      kickPattern: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0],
      hatPattern: [1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
    },
    // Level 5: Outer Space — epic cosmic trance anthem (C minor, 154 BPM)
    {
      bpm: 154,
      bassWave: "triangle",
      arpWave: "square",
      bass: [65.41, 130.81, 65.41, 130.81, 77.78, 155.56, 87.31, 174.61],
      arp: [523.25, 622.25, 783.99, 1046.5, 932.33, 783.99, 622.25, 783.99, 466.16, 622.25, 783.99, 932.33, 1046.5, 932.33, 783.99, 622.25],
      kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hatPattern: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    },
  ];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.noiseBuffer = null;
      this.jetGain = null;
      this.jetFilter = null;
      this.jetSource = null;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicLevel = 0;
      this.musicPlaying = false;
      this.muted = readStorage(MUTE_KEY) === "1";
      const savedVol = readStorage(VOLUME_KEY);
      this.volume = savedVol !== null ? clamp(parseInt(savedVol, 10) / 100, 0, 1) : 0.75;
      if (!Number.isFinite(this.volume)) this.volume = 0.75;
      this.syncAudioUI();
    }

    get outputNode() {
      return this.masterGain || (this.ctx ? this.ctx.destination : null);
    }

    syncAudioUI() {
      muteBtn.classList.toggle("muted", this.muted || this.volume === 0);
      muteBtn.setAttribute("aria-pressed", String(this.muted));
      const pct = Math.round(this.volume * 100);
      if (volumeSliderEl) volumeSliderEl.value = String(pct);
      if (pauseVolumeSliderEl) pauseVolumeSliderEl.value = String(pct);
      if (pauseVolumePctEl) pauseVolumePctEl.textContent = this.muted ? "MUTE" : `${pct}%`;
    }

    applyMasterGain() {
      if (!this.ctx || !this.masterGain) return;
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
    }

    setVolume(pct) {
      this.volume = clamp(pct / 100, 0, 1);
      if (this.volume > 0 && this.muted) {
        this.muted = false;
        writeStorage(MUTE_KEY, "0");
      }
      writeStorage(VOLUME_KEY, String(Math.round(this.volume * 100)));
      this.applyMasterGain();
      this.syncAudioUI();
    }

    toggleMute() {
      this.muted = !this.muted;
      writeStorage(MUTE_KEY, this.muted ? "1" : "0");
      this.applyMasterGain();
      this.syncAudioUI();
      if (this.muted) this.setJetIntensity(0, false);
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.28;
        this.musicGain.connect(this.masterGain);

        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * 1.5;
        this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        // Continuous filtered noise for subtle jetpack thruster hum
        this.jetSource = this.ctx.createBufferSource();
        this.jetSource.buffer = this.noiseBuffer;
        this.jetSource.loop = true;

        this.jetFilter = this.ctx.createBiquadFilter();
        this.jetFilter.type = "bandpass";
        this.jetFilter.frequency.value = 340;
        this.jetFilter.Q.value = 0.85;

        this.jetGain = this.ctx.createGain();
        this.jetGain.gain.value = 0;

        this.jetSource.connect(this.jetFilter);
        this.jetFilter.connect(this.jetGain);
        this.jetGain.connect(this.masterGain);
        this.jetSource.start();
      } catch {
        this.ctx = null;
      }
    }

    startMusic(levelIndex) {
      this.stopMusic();
      if (!this.ctx || !this.musicGain) return;
      this.musicLevel = clamp(levelIndex, 0, LEVEL_MUSIC.length - 1);
      this.musicStep = 0;
      this.musicPlaying = true;
      const track = LEVEL_MUSIC[this.musicLevel];
      const stepMs = (60 / track.bpm / 4) * 1000; // 16th-note step grid

      const tick = () => {
        if (!this.musicPlaying || !this.ctx || !this.musicGain) return;
        if (!this.muted && this.volume > 0 && this.ctx.state === "running") {
          this.playMusicStep(track, this.musicStep);
        }
        this.musicStep = (this.musicStep + 1) % 16;
      };
      tick();
      this.musicTimer = window.setInterval(tick, stepMs);
    }

    pauseMusic() {
      this.musicPlaying = false;
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    resumeMusic() {
      if (!this.ctx || !this.musicGain || this.musicPlaying) return;
      this.musicPlaying = true;
      const track = LEVEL_MUSIC[this.musicLevel];
      const stepMs = (60 / track.bpm / 4) * 1000;
      this.musicTimer = window.setInterval(() => {
        if (!this.musicPlaying || !this.ctx || !this.musicGain) return;
        if (!this.muted && this.volume > 0 && this.ctx.state === "running") {
          this.playMusicStep(track, this.musicStep);
        }
        this.musicStep = (this.musicStep + 1) % 16;
      }, stepMs);
    }

    stopMusic() {
      this.pauseMusic();
      this.musicStep = 0;
    }

    playMusicStep(track, step) {
      const now = this.ctx.currentTime;
      const stepDur = 60 / track.bpm / 4;

      // Bass on every 8th note
      if (step % 2 === 0) {
        const bFreq = track.bass[step / 2];
        const bOsc = this.ctx.createOscillator();
        const bFilt = this.ctx.createBiquadFilter();
        const bGain = this.ctx.createGain();
        bOsc.type = track.bassWave;
        bOsc.frequency.setValueAtTime(bFreq, now);
        bFilt.type = "lowpass";
        bFilt.frequency.setValueAtTime(420, now);
        bGain.gain.setValueAtTime(0.24, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 1.8);
        bOsc.connect(bFilt);
        bFilt.connect(bGain);
        bGain.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + stepDur * 1.85);
      }

      // Melodic synth arpeggio
      const aFreq = track.arp[step];
      if (aFreq > 0) {
        const aOsc = this.ctx.createOscillator();
        const aGain = this.ctx.createGain();
        aOsc.type = track.arpWave;
        aOsc.frequency.setValueAtTime(aFreq, now);
        aGain.gain.setValueAtTime(0.085, now);
        aGain.gain.exponentialRampToValueAtTime(0.0008, now + stepDur * 0.92);
        aOsc.connect(aGain);
        aGain.connect(this.musicGain);
        aOsc.start(now);
        aOsc.stop(now + stepDur);
      }

      // Punchy kick drum
      if (track.kickPattern[step]) {
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = "sine";
        kOsc.frequency.setValueAtTime(145, now);
        kOsc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        kGain.gain.setValueAtTime(0.32, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kOsc.connect(kGain);
        kGain.connect(this.musicGain);
        kOsc.start(now);
        kOsc.stop(now + 0.14);
      }

      // Crisp filtered hi-hat
      if (track.hatPattern[step] && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = "highpass";
        filt.frequency.value = 6800;
        const hGain = this.ctx.createGain();
        hGain.gain.setValueAtTime(0.06, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        src.connect(filt);
        filt.connect(hGain);
        hGain.connect(this.musicGain);
        src.start(now);
        src.stop(now + 0.05);
      }
    }

    setJetIntensity(level, turbo = false) {
      if (!this.ctx || !this.jetGain || !this.jetFilter) return;
      const now = this.ctx.currentTime;
      const targetGain = this.muted ? 0 : clamp(level, 0, 1) * (turbo ? 0.14 : 0.085);
      const targetFreq = turbo ? 760 : 320 + level * 260;
      this.jetGain.gain.setTargetAtTime(targetGain, now, 0.045);
      this.jetFilter.frequency.setTargetAtTime(targetFreq, now, 0.05);
    }

    playBeep(freq, duration = 0.12, gainVal = 0.1, type = "triangle") {
      if (this.muted || !this.ctx || !this.outputNode) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(this.outputNode);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playRingChime() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [660, 880, 1320].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.038);
        gain.gain.setValueAtTime(0.09, now + idx * 0.038);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.038 + 0.22);
        osc.connect(gain);
        gain.connect(this.outputNode);
        osc.start(now + idx * 0.038);
        osc.stop(now + idx * 0.038 + 0.24);
      });
    }

    playFuelRefill() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [440, 587.33, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.045);
        gain.gain.setValueAtTime(0.095, now + idx * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.045 + 0.26);
        osc.connect(gain);
        gain.connect(this.outputNode);
        osc.start(now + idx * 0.045);
        osc.stop(now + idx * 0.045 + 0.28);
      });
    }

    playLowFuelAlert() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [0, 0.14].forEach((delay) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(520, now + delay);
        gain.gain.setValueAtTime(0.045, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.085);
        osc.connect(gain);
        gain.connect(this.outputNode);
        osc.start(now + delay);
        osc.stop(now + delay + 0.095);
      });
    }

    playFuelEmpty() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.32);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
      osc.connect(gain);
      gain.connect(this.outputNode);
      osc.start(now);
      osc.stop(now + 0.36);
    }

    playCheckpointPass(isFinal = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = isFinal ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [587.33, 880, 1174.66];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.048);
        gain.gain.setValueAtTime(0.1, now + i * 0.048);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.048 + 0.28);
        osc.connect(gain);
        gain.connect(this.outputNode);
        osc.start(now + i * 0.048);
        osc.stop(now + i * 0.048 + 0.3);
      });
    }

    playCheckpointLocked() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.linearRampToValueAtTime(125, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(gain);
      gain.connect(this.outputNode);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playHitImpact() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Low crunch thump
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      osc.connect(gain);
      gain.connect(this.outputNode);
      osc.start(now);
      osc.stop(now + 0.28);

      // Filtered noise burst for metallic impact
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = "bandpass";
        filt.frequency.value = 680;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.14, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        src.connect(filt);
        filt.connect(nGain);
        nGain.connect(this.outputNode);
        src.start(now);
        src.stop(now + 0.2);
      }
    }

    playGameOver() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [330, 261.63, 220, 146.83].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.09, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.11 + 0.36);
        osc.connect(gain);
        gain.connect(this.outputNode);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.38);
      });
    }

    playThunder() {
      if (this.muted || !this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(210, now);
      filt.frequency.exponentialRampToValueAtTime(68, now + 0.78);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.outputNode);
      src.start(now);
      src.stop(now + 0.9);
    }

    playThud(intensity = 0.6) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      gain.gain.setValueAtTime(0.09 * clamp(intensity, 0.25, 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.outputNode);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playFinishFanfare(won) {
      if (this.muted || !this.ctx || !this.outputNode) return;
      const melody = won
        ? [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5]
        : [392.0, 493.88, 587.33, 783.99];
      const bassNotes = won ? [130.81, 164.81, 196.0, 261.63] : [130.81, 146.83, 196.0];
      const now = this.ctx.currentTime;
      melody.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = i === melody.length - 1 ? "triangle" : "square";
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(i === melody.length - 1 ? 0.12 : 0.08, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.11 + (i === melody.length - 1 ? 0.9 : 0.28));
        osc.connect(gain);
        gain.connect(this.outputNode);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.95);
      });
      bassNotes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.22);
        gain.gain.setValueAtTime(0.14, now + i * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.22 + 0.36);
        osc.connect(gain);
        gain.connect(this.outputNode);
        osc.start(now + i * 0.22);
        osc.stop(now + i * 0.22 + 0.4);
      });
    }
  }

  const sound = new SoundEngine();

  // ---------------------------------------------------------------------------
  // Responsive Canvas Viewport State
  // ---------------------------------------------------------------------------
  const view = {
    cssW: 1280,
    cssH: 720,
    dpr: 1,
    scale: 1,
    originX: 0,
    originY: 0,
    worldW: 1280,
    worldTop: 0,
    worldBottom: WORLD_H,
  };

  function resizeCanvas() {
    const rect = gameShell.getBoundingClientRect();
    const cssW = Math.max(320, rect.width || window.innerWidth);
    const cssH = Math.max(240, rect.height || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;

    // Fit entire vertical corridor cleanly on landscape, and ensure minimum width on tall portrait
    const scaleByH = cssH / WORLD_H;
    const scaleByW = cssW / 540;
    view.scale = Math.min(scaleByH, scaleByW);
    view.worldW = cssW / view.scale;
    view.originX = 0;
    view.originY = (cssH - WORLD_H * view.scale) * 0.5;
    view.worldTop = -view.originY / view.scale;
    view.worldBottom = WORLD_H + (cssH - (view.originY + WORLD_H * view.scale)) / view.scale;

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
  }

  // Detect coarse pointer (touch devices) for mobile boost button visibility
  const isTouchCapable =
    window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

  // ---------------------------------------------------------------------------
  // Input Handling
  // ---------------------------------------------------------------------------
  const input = {
    thrustKeys: new Set(),
    leftKeys: new Set(),
    rightKeys: new Set(),
    boostKeys: new Set(),
    thrustPointer: false,
    boostTouch: false,
    activePointers: new Set(),
  };

  function isThrusting() {
    return input.thrustKeys.size > 0 || input.thrustPointer;
  }

  function isMovingLeft() {
    return input.leftKeys.size > 0;
  }

  function isMovingRight() {
    return input.rightKeys.size > 0;
  }

  function isBoosting() {
    return input.boostKeys.size > 0 || input.boostTouch;
  }

  function clearInputs() {
    input.thrustKeys.clear();
    input.leftKeys.clear();
    input.rightKeys.clear();
    input.boostKeys.clear();
    input.thrustPointer = false;
    input.boostTouch = false;
    input.activePointers.clear();
  }

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    const isSpace = code === "Space" || e.key === " ";
    if (
      isSpace ||
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight"
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (isSpace || code === "ArrowUp" || code === "KeyW") {
      sound.unlock();
      if (state === STATE.START || state === STATE.GAME_OVER) {
        startRace(currentLevelIndex);
        return;
      }
      if (state === STATE.LEVEL_COMPLETE) {
        startRace((currentLevelIndex + 1) % LEVELS.length);
        return;
      }
      input.thrustKeys.add(isSpace ? "Space" : code);
    } else if (code === "ArrowLeft" || code === "KeyA") {
      input.leftKeys.add(code);
    } else if (code === "ArrowRight" || code === "KeyD") {
      input.rightKeys.add(code);
    } else if (code === "ShiftLeft" || code === "ShiftRight" || code === "KeyE") {
      sound.unlock();
      input.boostKeys.add(code);
    } else if (code === "KeyP" || code === "Escape") {
      if (state === STATE.PLAYING) {
        pauseRace();
      } else if (state === STATE.PAUSED) {
        resumeRace();
      } else if (state === STATE.LEVEL_SELECT) {
        goToStartScreen();
      }
    } else if (code === "KeyR") {
      if (
        state === STATE.PLAYING ||
        state === STATE.PAUSED ||
        state === STATE.LEVEL_COMPLETE ||
        state === STATE.GAME_OVER
      ) {
        startRace(currentLevelIndex);
      }
    } else if (code === "Enter") {
      sound.unlock();
      if (state === STATE.START || state === STATE.GAME_OVER) {
        startRace(currentLevelIndex);
      } else if (state === STATE.LEVEL_COMPLETE) {
        const nextIdx = currentLevelIndex < LEVELS.length - 1 ? currentLevelIndex + 1 : 0;
        startRace(isLevelUnlocked(nextIdx) ? nextIdx : currentLevelIndex);
      } else if (state === STATE.PAUSED) {
        resumeRace();
      }
    } else if (code === "KeyM") {
      sound.unlock();
      sound.toggleMute();
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    const isSpace = code === "Space" || e.key === " ";
    if (isSpace || code === "ArrowUp" || code === "KeyW") {
      input.thrustKeys.delete(isSpace ? "Space" : code);
    } else if (code === "ArrowLeft" || code === "KeyA") {
      input.leftKeys.delete(code);
    } else if (code === "ArrowRight" || code === "KeyD") {
      input.rightKeys.delete(code);
    } else if (code === "ShiftLeft" || code === "ShiftRight" || code === "KeyE") {
      input.boostKeys.delete(code);
    }
  });

  window.addEventListener("blur", () => {
    clearInputs();
    if (state === STATE.PLAYING) {
      pauseRace();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInputs();
      if (state === STATE.PLAYING) {
        pauseRace();
      } else {
        sound.setJetIntensity(0, false);
      }
    }
  });

  // Primary mouse button or touch thrust on canvas (never sticks on release outside window)
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    sound.unlock();
    if (state !== STATE.PLAYING && state !== STATE.COUNTDOWN) return;
    canvas.setPointerCapture?.(e.pointerId);
    input.activePointers.add(e.pointerId);
    input.thrustPointer = true;
  });

  const endCanvasPointer = (e) => {
    if (e && e.pointerId !== undefined) {
      input.activePointers.delete(e.pointerId);
    } else {
      input.activePointers.clear();
    }
    if (input.activePointers.size === 0) {
      input.thrustPointer = false;
    }
  };
  canvas.addEventListener("pointerup", endCanvasPointer);
  canvas.addEventListener("pointercancel", endCanvasPointer);
  window.addEventListener("pointerup", endCanvasPointer);
  window.addEventListener("pointercancel", endCanvasPointer);
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0 && input.activePointers.size === 0) {
      input.thrustPointer = false;
    }
  });
  window.addEventListener("pointermove", (e) => {
    // Guard against missed pointerup events when dragging mouse buttons off-window
    if (e.pointerType === "mouse" && input.thrustPointer && e.buttons === 0) {
      input.activePointers.clear();
      input.thrustPointer = false;
    }
  });

  // Touch boost button
  touchBoostBtn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    sound.unlock();
    input.boostTouch = true;
  });
  const endTouchBoost = (e) => {
    e.stopPropagation();
    input.boostTouch = false;
  };
  touchBoostBtn.addEventListener("pointerup", endTouchBoost);
  touchBoostBtn.addEventListener("pointercancel", endTouchBoost);
  touchBoostBtn.addEventListener("pointerleave", endTouchBoost);

  // UI Buttons
  levelBtnEls.forEach((btn, idx) => {
    if (!btn) return;
    btn.addEventListener("click", () => {
      sound.unlock();
      if (!isLevelUnlocked(idx)) {
        showLockNotice(idx);
        return;
      }
      lockNoticeEl.classList.add("hidden");
      startRace(idx);
    });
  });

  if (openLevelsBtn) {
    openLevelsBtn.addEventListener("click", () => {
      sound.unlock();
      openLevelSelectScreen();
    });
  }
  if (backToMenuBtn) {
    backToMenuBtn.addEventListener("click", () => {
      sound.unlock();
      goToStartScreen();
    });
  }
  if (finishLevelsBtn) {
    finishLevelsBtn.addEventListener("click", () => {
      sound.unlock();
      openLevelSelectScreen();
    });
  }

  resetProgressBtn.addEventListener("click", () => {
    progress = createDefaultProgress();
    saveProgress();
    bestScore = 0;
    bestTime = null;
    writeStorage(BEST_SCORE_KEY, "0");
    writeStorage(BEST_TIME_KEY, "");
    if (lockNoticeTimer !== null) {
      window.clearTimeout(lockNoticeTimer);
      lockNoticeTimer = null;
    }
    lockNoticeEl.classList.add("hidden");
    applyLevelConfig(0);
    refreshStartBest();
    resetWorld(true);
  });

  startBtn.addEventListener("click", () => {
    sound.unlock();
    startRace(currentLevelIndex);
  });
  resumeBtn.addEventListener("click", () => resumeRace());
  pauseRestartBtn.addEventListener("click", () => startRace(currentLevelIndex));
  pauseMenuBtn.addEventListener("click", () => goToStartScreen());
  nextLevelBtn.addEventListener("click", () => {
    sound.unlock();
    const nextIdx = currentLevelIndex < LEVELS.length - 1 ? currentLevelIndex + 1 : 0;
    if (!isLevelUnlocked(nextIdx)) {
      startRace(currentLevelIndex);
      return;
    }
    startRace(nextIdx);
  });
  restartBtn.addEventListener("click", () => startRace(currentLevelIndex));
  menuBtn.addEventListener("click", () => goToStartScreen());
  gameOverRestartBtn.addEventListener("click", () => startRace(currentLevelIndex));
  gameOverMenuBtn.addEventListener("click", () => goToStartScreen());
  muteBtn.addEventListener("click", () => {
    sound.unlock();
    sound.toggleMute();
  });
  const onVolumeInput = (e) => {
    sound.unlock();
    sound.setVolume(Number(e.target.value));
  };
  if (volumeSliderEl) volumeSliderEl.addEventListener("input", onVolumeInput);
  if (pauseVolumeSliderEl) pauseVolumeSliderEl.addEventListener("input", onVolumeInput);
  pauseBtn.addEventListener("click", () => {
    if (state === STATE.PLAYING) pauseRace();
    else if (state === STATE.PAUSED) resumeRace();
  });

  // ---------------------------------------------------------------------------
  // Scenery & Track Generation
  // ---------------------------------------------------------------------------
  const rng = createRng(20261229);

  const clouds = Array.from({ length: 18 }, (_, i) => ({
    x: i * 165 + rng() * 85,
    y: 92 + rng() * 265,
    scale: 0.7 + rng() * 0.95,
    speed: 14 + rng() * 22,
    puffs: 3 + Math.floor(rng() * 3),
  }));

  const farPeaks = Array.from({ length: 18 }, (_, i) => ({
    w: 220 + rng() * 190,
    h: 120 + rng() * 145,
    offset: i * 185,
  }));

  const mesas = Array.from({ length: 14 }, (_, i) => ({
    x: i * 260,
    w: 130 + rng() * 130,
    h: 70 + rng() * 110,
    hasTurbine: rng() > 0.45,
    turbinePhase: rng() * Math.PI * 2,
  }));

  const speedLines = Array.from({ length: 24 }, () => ({
    x: rng() * 1600,
    y: CEILING_Y + rng() * (GROUND_Y - CEILING_Y),
    len: 70 + rng() * 150,
    alpha: 0.12 + rng() * 0.25,
    speedMult: 1.4 + rng() * 0.9,
  }));

  let boostRings = [];
  let fuelStations = [];
  let checkpoints = [];
  let checkpointPipEls = [];
  let obstacles = [];
  let platforms = [];
  let bgFans = Array.from({ length: 10 }, (_, i) => ({
    x: i * 420 + 180,
    y: 265 + (i % 3) * 85,
    r: 68 + (i % 2) * 26,
    phase: i * 1.1,
    speed: (i % 2 === 0 ? 1 : -1) * (0.75 + (i % 3) * 0.2),
  }));

  // Futuristic neon city skyline, billboards, stars & floating motes
  const cityRng = createRng(209901);
  const nightStars = Array.from({ length: 65 }, () => ({
    x: cityRng() * 2000,
    y: CEILING_Y + cityRng() * 240,
    r: 0.8 + cityRng() * 1.8,
    twinkle: cityRng() * Math.PI * 2,
  }));
  const NEON_PALETTE = ["#22d3ee", "#f472b6", "#a855f7", "#fde047", "#34d399"];
  const AD_LABELS = ["JETPACK", "TURBO", "NEON 2099", "APEX", "BOOST+", "HYPER"];
  const cityFarTowers = Array.from({ length: 22 }, (_, i) => ({
    x: i * 145,
    w: 92 + cityRng() * 68,
    h: 165 + cityRng() * 220,
    neon: NEON_PALETTE[i % NEON_PALETTE.length],
    hasSpire: cityRng() > 0.45,
    seed: cityRng(),
  }));
  const cityNearTowers = Array.from({ length: 16 }, (_, i) => ({
    x: i * 210,
    w: 118 + cityRng() * 76,
    h: 130 + cityRng() * 190,
    neon: NEON_PALETTE[(i * 2 + 1) % NEON_PALETTE.length],
    hasAd: i % 2 === 0,
    adText: AD_LABELS[i % AD_LABELS.length],
    adW: 92,
    adH: 38,
    adOffsetY: 36 + Math.floor(cityRng() * 44),
  }));
  const neonMotes = Array.from({ length: 42 }, () => ({
    x: cityRng() * 1800,
    y: CEILING_Y + cityRng() * (GROUND_Y - CEILING_Y),
    r: 1.5 + cityRng() * 2.8,
    speed: 45 + cityRng() * 110,
    drift: (cityRng() - 0.5) * 28,
    color: NEON_PALETTE[Math.floor(cityRng() * NEON_PALETTE.length)],
    phase: cityRng() * Math.PI * 2,
  }));
  const neonTraffic = Array.from({ length: 16 }, (_, i) => ({
    x: cityRng() * 2400,
    y: CEILING_Y + 75 + (i % 5) * 78,
    len: 32 + cityRng() * 54,
    speed: (i % 2 === 0 ? 1 : -1) * (150 + cityRng() * 180),
    color: i % 2 === 0 ? "#22d3ee" : "#fb7185",
  }));

  // Storm environment: dark clouds, rain streaks, wind ribbons, lightning
  const stormRng = createRng(99117);
  const stormClouds = Array.from({ length: 16 }, (_, i) => ({
    x: i * 165 + stormRng() * 75,
    y: CEILING_Y + 12 + stormRng() * 95,
    scale: 1.0 + stormRng() * 0.9,
    speed: 48 + stormRng() * 64,
    shade: stormRng() > 0.5 ? "#172130" : "#0e1522",
  }));
  const rainDrops = Array.from({ length: 110 }, () => ({
    x: stormRng() * 1800,
    y: stormRng() * WORLD_H,
    len: 16 + stormRng() * 18,
    speed: 680 + stormRng() * 260,
    alpha: 0.2 + stormRng() * 0.32,
  }));
  const windStreaks = Array.from({ length: 18 }, () => ({
    x: stormRng() * 1800,
    y: CEILING_Y + 35 + stormRng() * (GROUND_Y - CEILING_Y - 70),
    len: 90 + stormRng() * 130,
    speed: 420 + stormRng() * 260,
    alpha: 0.14 + stormRng() * 0.22,
  }));
  let windX = 0;
  let windY = 0;
  let windTargetX = 0;
  let windTargetY = 0;
  let windGustTimer = 0;
  let lightningTimer = 3.2;
  let lightningFlash = 0;
  let lightningBolt = null;

  // Outer Space scenery: multi-layer stars, planets, orbital space stations & shooting stars
  const spaceRng = createRng(99991);
  const spaceStars = Array.from({ length: 120 }, () => ({
    x: spaceRng() * 2200,
    y: CEILING_Y + spaceRng() * (GROUND_Y - CEILING_Y),
    r: 0.7 + spaceRng() * 2.1,
    speed: 0.02 + spaceRng() * 0.09,
    twinkle: spaceRng() * Math.PI * 2,
    tint: spaceRng() > 0.75 ? "#bae6fd" : spaceRng() > 0.5 ? "#f5d0fe" : "#ffffff",
  }));
  const spaceStations = [
    { x: 520, y: 215, scale: 0.92, rot: 0 },
    { x: 1480, y: 390, scale: 0.74, rot: 1.4 },
    { x: 2420, y: 235, scale: 1.05, rot: 2.8 },
  ];
  let shootingStars = [];
  let shootingStarTimer = 2.1;

  function buildAsteroidVerts(seed, radius) {
    const r = createRng(seed);
    const count = 9;
    const verts = [];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      const rad = radius * (0.76 + r() * 0.34);
      verts.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad });
    }
    return verts;
  }

  function buildLightningBolt(startX) {
    const pts = [{ x: startX, y: CEILING_Y }];
    let cx = startX;
    let cy = CEILING_Y;
    while (cy < GROUND_Y - 40) {
      cx += (Math.random() - 0.5) * 68;
      cy += 42 + Math.random() * 48;
      pts.push({ x: cx, y: Math.min(GROUND_Y, cy) });
    }
    // Optional dramatic fork branch
    const branch = [];
    if (pts.length > 4) {
      const forkIdx = 2 + Math.floor(Math.random() * (pts.length - 4));
      let bx = pts[forkIdx].x;
      let by = pts[forkIdx].y;
      branch.push({ x: bx, y: by });
      for (let i = 0; i < 3; i++) {
        bx += (Math.random() > 0.5 ? 1 : -1) * (24 + Math.random() * 34);
        by += 32 + Math.random() * 38;
        branch.push({ x: bx, y: Math.min(GROUND_Y, by) });
      }
    }
    return { pts, branch };
  }

  function generatePlatforms() {
    if (currentLevel.theme === "storm") {
      // Moving steel storm platforms oscillating vertically / horizontally
      const stormPlats = [
        { m: 210, y: 420, w: 185, h: 26, ampY: 85, ampX: 0, speed: 1.75, phase: 0.2 },
        { m: 355, y: 315, w: 190, h: 26, ampY: 0, ampX: 110, speed: 1.45, phase: 1.4 },
        { m: 525, y: 430, w: 180, h: 26, ampY: 95, ampX: 0, speed: 1.9, phase: 2.3 },
        { m: 710, y: 300, w: 195, h: 26, ampY: 75, ampX: 70, speed: 1.6, phase: 0.8 },
        { m: 900, y: 420, w: 185, h: 26, ampY: 0, ampX: 120, speed: 1.65, phase: 2.9 },
        { m: 1180, y: 350, w: 190, h: 26, ampY: 90, ampX: 0, speed: 2.05, phase: 1.1 },
      ];
      return stormPlats.map((p) => {
        const bx = p.m * PIXELS_PER_METER;
        return {
          x: bx,
          baseX: bx,
          y: p.y,
          baseY: p.y,
          w: p.w,
          h: p.h,
          halfW: p.w * 0.5,
          ampX: p.ampX,
          ampY: p.ampY,
          speed: p.speed,
          phase: p.phase,
          dx: 0,
          dy: 0,
        };
      });
    }
    if (currentLevel.theme !== "factory") return [];
    const layout = [
      { m: 195, y: 460, w: 220, h: 28 },
      { m: 345, y: 430, w: 240, h: 28 }, // Fuel staging deck
      { m: 495, y: 260, w: 210, h: 28 },
      { m: 655, y: 485, w: 250, h: 28 }, // Mid-factory refuel catwalk
      { m: 820, y: 315, w: 220, h: 28 },
      { m: 980, y: 455, w: 230, h: 28 }, // Late-stretch refuel deck
    ];
    return layout.map((p) => ({
      x: p.m * PIXELS_PER_METER,
      y: p.y,
      w: p.w,
      h: p.h,
      halfW: p.w * 0.5,
    }));
  }

  function isClearOfKeyFeatures(x) {
    if (x < 1450 || x > FINISH_X - 1350) return false;
    for (const cp of checkpoints) {
      if (Math.abs(x - cp.x) < 340) return false;
    }
    for (const st of fuelStations) {
      if (Math.abs(x - st.x) < 260) return false;
    }
    return true;
  }

  function generateObstacles() {
    // Level 1: a few well-spaced STATIONARY hazard barriers ideal for learning
    if (currentLevel.stationaryOnly) {
      const staticSpots = [
        { meters: 205, fromTop: false, barLen: 150 },
        { meters: 495, fromTop: true, barLen: 145 },
        { meters: 795, fromTop: false, barLen: 155 },
      ];
      return staticSpots.map((s) => {
        const y1 = s.fromTop ? CEILING_Y + 10 : GROUND_Y - 10 - s.barLen;
        const y2 = s.fromTop ? CEILING_Y + 10 + s.barLen : GROUND_Y - 10;
        return {
          type: "barrier",
          x: s.meters * PIXELS_PER_METER,
          y1,
          y2,
          halfWidth: 16,
          pulse: s.meters * 0.05,
          hitFlash: 0,
          hitCooldown: 0,
        };
      });
    }

    // Level 2: Futuristic Industrial Factory machinery (pistons, rotating fans, barriers)
    if (currentLevel.theme === "factory") {
      const factoryHazards = [
        { type: "piston", m: 215, fromTop: true, baseLen: 135, stroke: 95, speed: 2.35, phase: 0.4 },
        { type: "fan", m: 305, y: 430, radius: 42, speed: 5.2, phase: 0.0 },
        { type: "piston", m: 465, fromTop: false, baseLen: 130, stroke: 100, speed: 2.55, phase: 1.8 },
        { type: "fan", m: 530, y: 425, radius: 44, speed: -5.8, phase: 1.2 },
        { type: "piston", m: 615, fromTop: true, baseLen: 140, stroke: 105, speed: 2.75, phase: 2.6 },
        { type: "fan", m: 775, y: 230, radius: 44, speed: 6.0, phase: 0.8 },
        { type: "piston", m: 860, fromTop: false, baseLen: 135, stroke: 105, speed: 2.65, phase: 0.9 },
        { type: "fan", m: 945, y: 390, radius: 46, speed: -6.4, phase: 2.1 },
        { type: "piston", m: 1035, fromTop: true, baseLen: 130, stroke: 92, speed: 2.8, phase: 3.1 },
        { type: "fan", m: 1140, y: 280, radius: 44, speed: 6.2, phase: 1.6 },
      ];
      return factoryHazards.map((h) => {
        if (h.type === "piston") {
          const x = h.m * PIXELS_PER_METER;
          const len = h.baseLen;
          return {
            type: "piston",
            x,
            fromTop: h.fromTop,
            baseLen: h.baseLen,
            stroke: h.stroke,
            speed: h.speed,
            phase: h.phase,
            halfWidth: 26,
            y1: h.fromTop ? CEILING_Y : GROUND_Y - len,
            y2: h.fromTop ? CEILING_Y + len : GROUND_Y,
            hitFlash: 0,
            hitCooldown: 0,
          };
        }
        return {
          type: "fan",
          x: h.m * PIXELS_PER_METER,
          y: h.y,
          radius: h.radius,
          speed: h.speed,
          spin: h.phase,
          hitFlash: 0,
          hitCooldown: 0,
        };
      });
    }

    // Level 3: Neon City high-speed laser barriers & fast moving drones
    if (currentLevel.theme === "neon") {
      const neonHazards = [
        { type: "laser", m: 200, fromTop: true, barLen: 210, color: "#f472b6" },
        { type: "drone", m: 350, baseY: 320, ampY: 140, speed: 3.1, phase: 0.3 },
        { type: "laser", m: 485, fromTop: false, barLen: 205, color: "#22d3ee" },
        { type: "drone", m: 675, baseY: 290, ampY: 150, speed: 3.45, phase: 1.5 },
        { type: "laser", m: 830, fromTop: true, barLen: 225, color: "#a855f7" },
        { type: "drone", m: 985, baseY: 350, ampY: 145, speed: 3.6, phase: 2.2 },
        { type: "laser", m: 1185, fromTop: false, barLen: 215, color: "#f472b6" },
        { type: "drone", m: 1360, baseY: 315, ampY: 150, speed: 3.85, phase: 0.9 },
      ];
      return neonHazards.map((h) => {
        if (h.type === "laser") {
          const y1 = h.fromTop ? CEILING_Y + 8 : GROUND_Y - 8 - h.barLen;
          const y2 = h.fromTop ? CEILING_Y + 8 + h.barLen : GROUND_Y - 8;
          return {
            type: "barrier",
            x: h.m * PIXELS_PER_METER,
            y1,
            y2,
            halfWidth: 16,
            pulse: h.m * 0.08,
            neonColor: h.color,
            hitFlash: 0,
            hitCooldown: 0,
          };
        }
        return {
          type: "drone",
          x: h.m * PIXELS_PER_METER,
          baseX: h.m * PIXELS_PER_METER,
          y: h.baseY,
          baseY: h.baseY,
          ampY: h.ampY,
          speed: h.speed,
          phase: h.phase,
          radius: 25,
          rotorPhase: h.phase * 2,
          neon: true,
          hitFlash: 0,
          hitCooldown: 0,
        };
      });
    }

    // Level 4: Storm Surge unpredictable mixed hazard patterns
    if (currentLevel.theme === "storm") {
      const stormMix = [
        { type: "mine", m: 185, baseY: 310, ampX: 70, ampY: 95, speed: 2.4, phase: 0.5 },
        { type: "barrier", m: 330, fromTop: true, barLen: 225, color: "#38bdf8" },
        { type: "drone", m: 465, baseY: 345, ampY: 165, speed: 3.25, phase: 1.1 },
        { type: "fan", m: 635, y: 270, radius: 44, speed: 6.8, phase: 0.4 },
        { type: "mine", m: 715, baseY: 430, ampX: 85, ampY: 85, speed: 2.6, phase: 2.2 },
        { type: "barrier", m: 855, fromTop: false, barLen: 220, color: "#a855f7" },
        { type: "drone", m: 1065, baseY: 300, ampY: 160, speed: 3.55, phase: 2.8 },
        { type: "fan", m: 1215, y: 385, radius: 46, speed: -7.1, phase: 1.7 },
        { type: "mine", m: 1365, baseY: 295, ampX: 90, ampY: 115, speed: 2.8, phase: 0.9 },
        { type: "barrier", m: 1430, fromTop: true, barLen: 200, color: "#38bdf8" },
        { type: "drone", m: 1545, baseY: 345, ampY: 155, speed: 3.7, phase: 1.9 },
      ];
      return stormMix.map((h) => {
        const x = h.m * PIXELS_PER_METER;
        if (h.type === "barrier") {
          const y1 = h.fromTop ? CEILING_Y + 8 : GROUND_Y - 8 - h.barLen;
          const y2 = h.fromTop ? CEILING_Y + 8 + h.barLen : GROUND_Y - 8;
          return {
            type: "barrier",
            x,
            y1,
            y2,
            halfWidth: 16,
            pulse: h.m * 0.09,
            neonColor: h.color,
            hitFlash: 0,
            hitCooldown: 0,
          };
        }
        if (h.type === "fan") {
          return {
            type: "fan",
            x,
            y: h.y,
            radius: h.radius,
            speed: h.speed,
            spin: h.phase,
            hitFlash: 0,
            hitCooldown: 0,
          };
        }
        if (h.type === "mine") {
          return {
            type: "mine",
            x,
            baseX: x,
            y: h.baseY,
            baseY: h.baseY,
            ampX: h.ampX,
            ampY: h.ampY,
            speed: h.speed,
            phase: h.phase,
            spin: h.phase * 1.8,
            radius: 24,
            hitFlash: 0,
            hitCooldown: 0,
          };
        }
        return {
          type: "drone",
          x,
          baseX: x,
          y: h.baseY,
          baseY: h.baseY,
          ampY: h.ampY,
          speed: h.speed,
          phase: h.phase,
          radius: 25,
          rotorPhase: h.phase * 2,
          erratic: true,
          hitFlash: 0,
          hitCooldown: 0,
        };
      });
    }

    // Level 5: Outer Space — rotating asteroid fields, moving laser gates, erratic drones
    if (currentLevel.theme === "space") {
      const spaceCourse = [
        { type: "asteroid", m: 195, baseY: 280, r: 30, ampY: 45, spinSpd: 1.4, speed: 1.2, phase: 0.2 },
        { type: "asteroid", m: 218, baseY: 450, r: 24, ampY: 38, spinSpd: -1.9, speed: 1.6, phase: 1.8 },
        { type: "laserGate", m: 345, gapCenter: 320, gapHalf: 68, ampY: 118, speed: 2.25, phase: 0.4, color: "#f43f5e" },
        { type: "asteroid", m: 495, baseY: 225, r: 28, ampY: 55, spinSpd: 2.1, speed: 1.7, phase: 0.9 },
        { type: "asteroid", m: 525, baseY: 425, r: 32, ampY: 50, spinSpd: -1.5, speed: 1.4, phase: 2.4 },
        { type: "drone", m: 680, baseY: 315, ampY: 165, speed: 3.9, phase: 1.1 },
        { type: "laserGate", m: 845, gapCenter: 345, gapHalf: 66, ampY: 125, speed: 2.55, phase: 1.7, color: "#22d3ee" },
        { type: "asteroid", m: 1015, baseY: 240, r: 29, ampY: 60, spinSpd: 2.3, speed: 1.9, phase: 0.3 },
        { type: "asteroid", m: 1045, baseY: 460, r: 26, ampY: 55, spinSpd: -2.0, speed: 2.1, phase: 2.0 },
        { type: "laserGate", m: 1195, gapCenter: 325, gapHalf: 64, ampY: 128, speed: 2.8, phase: 2.6, color: "#a855f7" },
        { type: "asteroid", m: 1365, baseY: 360, r: 31, ampY: 75, spinSpd: -1.8, speed: 1.85, phase: 1.2 },
        { type: "drone", m: 1415, baseY: 270, ampY: 155, speed: 4.15, phase: 2.2 },
        { type: "laserGate", m: 1565, gapCenter: 340, gapHalf: 62, ampY: 126, speed: 2.95, phase: 0.7, color: "#f472b6" },
        { type: "asteroid", m: 1715, baseY: 325, r: 28, ampY: 85, spinSpd: 2.4, speed: 2.2, phase: 1.5 },
      ];
      return spaceCourse.map((h, i) => {
        const x = h.m * PIXELS_PER_METER;
        if (h.type === "asteroid") {
          return {
            type: "asteroid",
            x,
            y: h.baseY,
            baseY: h.baseY,
            radius: h.r,
            ampY: h.ampY,
            speed: h.speed,
            phase: h.phase,
            spin: h.phase * 2,
            spinSpd: h.spinSpd,
            verts: buildAsteroidVerts(8801 + i * 137, h.r),
            hitFlash: 0,
            hitCooldown: 0,
          };
        }
        if (h.type === "laserGate") {
          return {
            type: "laserGate",
            x,
            gapCenter: h.gapCenter,
            baseGapCenter: h.gapCenter,
            gapHalf: h.gapHalf,
            ampY: h.ampY,
            speed: h.speed,
            phase: h.phase,
            halfWidth: 14,
            color: h.color,
            hitFlash: 0,
            hitCooldown: 0,
          };
        }
        return {
          type: "drone",
          x,
          baseX: x,
          y: h.baseY,
          baseY: h.baseY,
          ampY: h.ampY,
          speed: h.speed,
          phase: h.phase,
          radius: 25,
          rotorPhase: h.phase * 2,
          neon: true,
          erratic: true,
          hitFlash: 0,
          hitCooldown: 0,
        };
      });
    }

    const obRng = createRng(77243 + currentLevel.seedOffset);
    const list = [];
    let x = 2100;
    let idx = 0;

    while (x < FINISH_X - 1500) {
      if (isClearOfKeyFeatures(x)) {
        const mod = idx % 3;
        if (mod === 0) {
          // Moving vertical patrol drone
          const baseY = clamp(240 + obRng() * 210, CEILING_Y + 120, GROUND_Y - 120);
          list.push({
            type: "drone",
            x,
            baseX: x,
            y: baseY,
            baseY,
            ampY: 65 + obRng() * 75,
            speed: 1.55 + obRng() * 0.9 + currentLevelIndex * 0.25,
            phase: obRng() * Math.PI * 2,
            radius: 25,
            rotorPhase: obRng() * Math.PI * 2,
            hitFlash: 0,
            hitCooldown: 0,
          });
        } else if (mod === 1) {
          // Pulsing plasma hazard barrier (always leaves >= 260px safe corridor)
          const hangFromTop = obRng() > 0.5;
          const barLen = 175 + obRng() * 65;
          const y1 = hangFromTop ? CEILING_Y + 10 : GROUND_Y - 10 - barLen;
          const y2 = hangFromTop ? CEILING_Y + 10 + barLen : GROUND_Y - 10;
          list.push({
            type: "barrier",
            x,
            y1,
            y2,
            halfWidth: 16,
            pulse: obRng() * Math.PI * 2,
            hitFlash: 0,
            hitCooldown: 0,
          });
        } else {
          // Dangerous spinning spiked mine / saw drifting smoothly
          const baseY = clamp(200 + obRng() * 280, CEILING_Y + 110, GROUND_Y - 110);
          list.push({
            type: "mine",
            x,
            baseX: x,
            y: baseY,
            baseY,
            ampX: 55 + obRng() * 45,
            ampY: 42 + obRng() * 38,
            speed: 1.7 + obRng() * 0.85 + currentLevelIndex * 0.25,
            phase: obRng() * Math.PI * 2,
            spin: obRng() * Math.PI * 2,
            radius: 24,
            hitFlash: 0,
            hitCooldown: 0,
          });
        }
        idx++;
        x += currentLevel.obstacleGapMin + obRng() * currentLevel.obstacleGapVar;
      } else {
        x += 340;
      }
    }
    return list;
  }

  function generateCheckpoints() {
    const patternMeters = currentLevel.checkpoints;
    const patternHeights = currentLevel.cpHeights;
    const halfH = currentLevel.cpHalfHeight || 82;
    return patternMeters.map((m, idx) => ({
      index: idx,
      number: idx + 1,
      x: m * PIXELS_PER_METER,
      baseY: clamp(patternHeights[idx], CEILING_Y + halfH + 22, GROUND_Y - halfH - 22),
      halfHeight: halfH,
      activated: false,
      missed: false,
      pulse: idx * 0.85,
      activateAnim: 0,
      lockAnim: 0,
      warnCooldown: 0,
    }));
  }

  function buildCheckpointTrackPips() {
    trackCheckpointsEl.innerHTML = "";
    checkpointPipEls = checkpoints.map((cp) => {
      const pip = document.createElement("span");
      pip.className = "track-cp-pip";
      const pct = clamp((cp.x / FINISH_X) * 100, 0, 100);
      pip.style.left = `${pct}%`;
      pip.title = `Checkpoint ${cp.number}`;
      trackCheckpointsEl.appendChild(pip);
      return pip;
    });
  }

  function generateCourseRings() {
    const courseRng = createRng(90421);
    const rings = [];
    let x = 1950;
    let index = 0;
    while (x < FINISH_X - 1800) {
      const waveY =
        index % 3 === 0
          ? GROUND_Y - 125 - courseRng() * 55
          : index % 3 === 1
          ? CEILING_Y + 130 + courseRng() * 70
          : (CEILING_Y + GROUND_Y) * 0.5 + (courseRng() - 0.5) * 140;

      rings.push({
        x,
        y: clamp(waveY, CEILING_Y + 95, GROUND_Y - 95),
        radius: 56,
        collectedByPlayer: false,
        collectedByRivals: new Set(),
        pulse: courseRng() * Math.PI * 2,
        flash: 0,
      });

      x += 1750 + courseRng() * 950;
      index++;
    }
    return rings;
  }

  function generateFuelStations() {
    // Explicit strategic stations for Levels 1–5
    if (Array.isArray(currentLevel.fuelStationMeters)) {
      return currentLevel.fuelStationMeters.map((m, idx) => {
        const isGround =
          currentLevel.theme === "factory"
            ? idx !== 1
            : currentLevel.theme === "neon" ||
              currentLevel.theme === "storm" ||
              currentLevel.theme === "space"
            ? false
            : idx % 2 === 0;
        let y = isGround ? GROUND_Y : 335;
        if (currentLevel.theme === "factory") {
          y = idx === 0 ? 430 : idx === 1 ? 295 : 455;
        } else if (currentLevel.theme === "neon") {
          y = idx === 0 ? 310 : 350;
        } else if (currentLevel.theme === "storm") {
          y = idx === 0 ? 295 : idx === 1 ? 375 : 310;
        } else if (currentLevel.theme === "space") {
          y = idx === 0 ? 335 : idx === 1 ? 285 : 350;
        }
        return {
          x: m * PIXELS_PER_METER,
          y,
          type: isGround ? "ground" : "air",
          used: false,
          pulse: idx * 1.4,
          refillAnim: 0,
        };
      });
    }

    const stationRng = createRng(51337 + currentLevel.seedOffset);
    const stations = [];
    let x = 3100;
    let idx = 0;
    while (x < FINISH_X - 2400) {
      const isGround = idx % 2 === 0;
      const y = isGround
        ? GROUND_Y
        : clamp(240 + stationRng() * 190, CEILING_Y + 125, GROUND_Y - 165);

      stations.push({
        x,
        y,
        type: isGround ? "ground" : "air",
        used: false,
        pulse: stationRng() * Math.PI * 2,
        refillAnim: 0,
      });

      x += 3800 + stationRng() * 900;
      idx++;
    }
    return stations;
  }

  const MAX_PARTICLES = 260;

  // ---------------------------------------------------------------------------
  // Racer Factory & Entities
  // ---------------------------------------------------------------------------
  function createRacer(config) {
    return {
      id: config.id,
      name: config.name,
      isPlayer: config.isPlayer,
      x: config.startX,
      y: GROUND_Y - 26,
      vx: 0,
      vy: 0,
      prevVx: 0,
      ax: 0,
      radius: 26,
      tilt: 0.04,
      tiltVel: 0,
      grounded: true,
      thrusting: false,
      boosting: false,
      boostEnergy: 52,
      fuel: MAX_FUEL,
      fuelEmpty: false,
      lowFuelWarned: false,
      fuelRefillFlash: 0,
      hp: MAX_HP,
      invulnTimer: 0,
      damageFlashTimer: 0,
      stridePhase: 0,
      scarfPhase: Math.random() * Math.PI * 2,
      ringSurge: 0,
      ceilingRipple: 0,
      finishTime: null,
      maxSpeed: 0,
      ringsCollected: 0,
      // Smoothly blended animation state
      animState: "idle",
      animClock: Math.random() * 10,
      wIdle: 1,
      wRun: 0,
      wFlying: 0,
      wAccel: 0,
      wFalling: 0,
      // Dynamic squash & stretch spring
      scaleX: 1,
      scaleY: 1,
      scaleVel: 0,
      // Smooth thruster ramp (0 = idle pilot, 1 = normal thrust, 1.55 = turbo)
      flamePower: 0,
      smokeAccum: 0,
      flameAccum: 0,
      // Current gimbal nozzle angle & winglet flare
      nozzleAngle: 0,
      // AI parameters
      baseSpeed: config.baseSpeed || BASE_CRUISE_VX,
      aiWaveFreq: config.aiWaveFreq || 1.1,
      aiWaveAmp: config.aiWaveAmp || 120,
      aiBaseY: config.aiBaseY || 320,
      aiPhase: config.aiPhase || 0,
      // Livery colors
      colors: config.colors,
      scarfTrail: Array.from({ length: 10 }, () => ({ x: config.startX, y: GROUND_Y - 40 })),
      jetTrail: [],
    };
  }

  const PLAYER_COLORS = {
    suit: "#ff6b2b",
    suitLight: "#ff9a5a",
    suitDark: "#b9380c",
    accent: "#f8fafc",
    helmet: "#0f2744",
    helmetLight: "#274c77",
    visor: "#38bdf8",
    visorDeep: "#0369a1",
    pack: "#dbe4ee",
    packDark: "#64748b",
    scarf: "#fde047",
    scarfEdge: "#f59e0b",
  };

  const RIVAL_CONFIGS = [
    {
      id: "rival-0",
      name: "NOVA",
      baseSpeed: 742,
      aiWaveFreq: 0.95,
      aiWaveAmp: 135,
      aiBaseY: 315,
      aiPhase: 0.7,
      colors: {
        suit: "#8b5cf6",
        suitLight: "#b497fc",
        suitDark: "#5b21b6",
        accent: "#f5f3ff",
        helmet: "#1e1b4b",
        helmetLight: "#4338ca",
        visor: "#f472b6",
        visorDeep: "#9d174d",
        pack: "#e2ddf8",
        packDark: "#6b6199",
        scarf: "#f472b6",
        scarfEdge: "#be185d",
      },
    },
    {
      id: "rival-1",
      name: "AERO",
      baseSpeed: 724,
      aiWaveFreq: 1.28,
      aiWaveAmp: 115,
      aiBaseY: 390,
      aiPhase: 2.3,
      colors: {
        suit: "#10b981",
        suitLight: "#5eead4",
        suitDark: "#047857",
        accent: "#ecfdf5",
        helmet: "#064e3b",
        helmetLight: "#0f766e",
        visor: "#fde047",
        visorDeep: "#ca8a04",
        pack: "#d7f5ea",
        packDark: "#4e7c6d",
        scarf: "#22d3ee",
        scarfEdge: "#0284c7",
      },
    },
  ];

  // ---------------------------------------------------------------------------
  // Game State
  // ---------------------------------------------------------------------------
  let state = STATE.START;
  let player = null;
  let rivals = [];
  let particles = [];
  let confetti = [];
  let ripples = [];
  let floatingTexts = [];
  let explosions = [];
  let levelTransitionTimer = null;
  const envRng = createRng(44119);
  const envMotes = Array.from({ length: 34 }, () => ({
    x: envRng() * 1800,
    y: CEILING_Y + envRng() * (GROUND_Y - CEILING_Y),
    r: 1.5 + envRng() * 2.8,
    speed: 24 + envRng() * 68,
    drift: (envRng() - 0.5) * 32,
    phase: envRng() * Math.PI * 2,
  }));
  let lowFuelBeepCooldown = 0;
  let hitstopTimer = 0;
  let damageVignetteTimer = 0;
  let nextCheckpointIndex = 0;
  let cpFlashTimer = 0;
  let cpMissedActive = false;
  let timeLeft = RACE_TIME_LIMIT_SEC;
  let timerBonusFlash = 0;
  let lastUrgentSecond = -1;
  let score = 0;
  let maxDistanceMeters = 0;
  let scoreBumpTimer = 0;
  let speedBonusTotal = 0;
  let smoothBonusTotal = 0;
  let smoothStreakSec = 0;
  let smoothTickAccum = 0;
  let lastCheckpointTime = 0;
  let hitsTaken = 0;
  let hadMissedCheckpoint = false;
  let cameraX = 0;
  let raceTime = 0;
  let countdownTimer = 0;
  let countdownHideTimeout = null;
  let lastCountdownLabel = "";
  let globalTime = 0;
  let screenShake = 0;
  let hintTimer = 0;
  let bestTime = (() => {
    const raw = readStorage(BEST_TIME_KEY);
    const parsed = raw ? parseFloat(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  })();
  let bestScore = (() => {
    const raw = readStorage(BEST_SCORE_KEY);
    const parsed = raw ? parseInt(raw, 10) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  })();

  function getSmoothMultiplier() {
    if (smoothStreakSec < 2) return 1;
    const steps = Math.min(4, Math.floor((smoothStreakSec - 1) / 2));
    return 1 + steps * 0.25;
  }

  function addScore(points, bump = true) {
    if (points <= 0) return;
    score += Math.round(points);
    if (bump) scoreBumpTimer = 0.28;
  }

  function breakSmoothFlight() {
    if (smoothStreakSec >= 2) {
      smoothStreakSec = 0;
      smoothTickAccum = 0;
    } else {
      smoothStreakSec = 0;
    }
  }

  function refreshStartBest() {
    renderLevelCards();
    const hasAnyProgress =
      progress.unlockedCount > 1 ||
      progress.levels.some((l) => l.completed || l.bestPct > 0);
    if (bestTime !== null || bestScore > 0 || hasAnyProgress) {
      startBestRowEl.classList.remove("hidden");
      startBestScoreEl.textContent = bestScore.toLocaleString();
      startBestTimeEl.textContent = bestTime !== null ? formatTime(bestTime) : "--:--.-";
    } else {
      startBestRowEl.classList.add("hidden");
    }
  }

  function resetWorld(demoMode = false) {
    player = createRacer({
      id: "player",
      name: "YOU",
      isPlayer: true,
      startX: demoMode ? 240 : 0,
      colors: PLAYER_COLORS,
    });

    rivals = RIVAL_CONFIGS.map((cfg, idx) =>
      createRacer({
        ...cfg,
        isPlayer: false,
        startX: demoMode ? 120 - idx * 95 : -24 - idx * 14,
      })
    );

    if (demoMode) {
      player.y = 335;
      player.grounded = false;
      player.vx = 290;
      rivals.forEach((r, i) => {
        r.y = 260 + i * 165;
        r.grounded = false;
        r.vx = 285;
      });
    }

    boostRings = generateCourseRings();
    fuelStations = generateFuelStations();
    checkpoints = generateCheckpoints();
    platforms = generatePlatforms();
    obstacles = generateObstacles();
    buildCheckpointTrackPips();
    hitstopTimer = 0;
    damageVignetteTimer = 0;
    windX = 0;
    windY = 0;
    windTargetX = 0;
    windTargetY = 0;
    windGustTimer = 1.6;
    lightningTimer = 2.8;
    lightningFlash = 0;
    lightningBolt = null;
    nextCheckpointIndex = 0;
    cpFlashTimer = 0;
    cpMissedActive = false;
    timeLeft = RACE_TIME_LIMIT_SEC;
    timerBonusFlash = 0;
    lastUrgentSecond = -1;
    score = 0;
    maxDistanceMeters = 0;
    scoreBumpTimer = 0;
    speedBonusTotal = 0;
    smoothBonusTotal = 0;
    smoothStreakSec = 0;
    smoothTickAccum = 0;
    lastCheckpointTime = 0;
    hitsTaken = 0;
    hadMissedCheckpoint = false;
    particles = [];
    confetti = [];
    ripples = [];
    floatingTexts = [];
    explosions = [];
    lowFuelBeepCooldown = 0;
    raceTime = 0;
    screenShake = 0;
    cameraX = demoMode ? 0 : -240;
    clearInputs();
    updateScarfTrails(true);
  }

  function setOverlayVisibility() {
    startScreenEl.classList.toggle("hidden", state !== STATE.START);
    levelSelectScreenEl.classList.toggle("hidden", state !== STATE.LEVEL_SELECT);
    pauseScreenEl.classList.toggle("hidden", state !== STATE.PAUSED);
    finishScreenEl.classList.toggle("hidden", state !== STATE.LEVEL_COMPLETE);
    gameOverScreenEl.classList.toggle("hidden", state !== STATE.GAME_OVER);

    const showHud =
      state === STATE.COUNTDOWN || state === STATE.PLAYING || state === STATE.PAUSED;
    hudEl.classList.toggle("hidden", !showHud);

    const showTouchBoost = isTouchCapable && state === STATE.PLAYING;
    touchBoostBtn.classList.toggle("hidden", !showTouchBoost);

    if (state !== STATE.COUNTDOWN) {
      countdownEl.classList.add("hidden");
    }
  }

  function clearCountdownTimeout() {
    if (countdownHideTimeout !== null) {
      window.clearTimeout(countdownHideTimeout);
      countdownHideTimeout = null;
    }
  }

  function openLevelSelectScreen() {
    clearCountdownTimeout();
    sound.stopMusic();
    sound.setJetIntensity(0, false);
    state = STATE.LEVEL_SELECT;
    renderLevelCards();
    lockNoticeEl.classList.add("hidden");
    setOverlayVisibility();
  }

  function goToStartScreen() {
    clearCountdownTimeout();
    state = STATE.START;
    sound.stopMusic();
    sound.setJetIntensity(0, false);
    resetWorld(true);
    refreshStartBest();
    if (levelTransitionTimer !== null) {
      window.clearTimeout(levelTransitionTimer);
      levelTransitionTimer = null;
    }
    levelTransitionEl.classList.add("hidden");
    hintToastEl.classList.add("hidden");
    fuelWarningEl.classList.add("hidden");
    cpBannerEl.classList.add("hidden");
    fuelVignetteEl.classList.remove("low", "empty");
    damageVignetteEl.classList.remove("flash");
    shieldPillEl.classList.remove("hit");
    timerPillEl.classList.remove("bonus", "warn", "critical");
    scorePillEl.classList.remove("bump");
    hudSmoothChipEl.classList.add("hidden");
    setOverlayVisibility();
  }

  function playLevelTransition(lvl) {
    if (!levelTransitionEl) return;
    ltTagEl.textContent = `LEVEL ${lvl.number} • ${lvl.difficulty}`;
    ltTitleEl.textContent = lvl.name.toUpperCase();
    ltSubEl.textContent =
      lvl.number === 1
        ? "OPEN SKY TRAINING RUN"
        : lvl.number === 5
        ? "FINAL COSMIC CHALLENGE"
        : "PREPARE FOR LAUNCH";
    levelTransitionEl.className = "level-transition";
    if (lvl.theme) levelTransitionEl.classList.add(`theme-${lvl.theme}`);
    void levelTransitionEl.offsetWidth;
    if (levelTransitionTimer !== null) window.clearTimeout(levelTransitionTimer);
    levelTransitionTimer = window.setTimeout(() => {
      levelTransitionEl.classList.add("hidden");
      levelTransitionTimer = null;
    }, 1150);
  }

  function startRace(levelIndex = currentLevelIndex) {
    if (!isLevelUnlocked(levelIndex)) {
      showLockNotice(levelIndex);
      return;
    }
    clearCountdownTimeout();
    sound.unlock();
    lockNoticeEl.classList.add("hidden");
    unlockBadgeEl.classList.add("hidden");
    applyLevelConfig(levelIndex);
    playLevelTransition(currentLevel);
    sound.startMusic(currentLevelIndex);
    resetWorld(false);
    state = STATE.COUNTDOWN;
    countdownTimer = 2.6;
    lastCountdownLabel = "";
    hintTimer = 0;
    hintToastEl.classList.add("hidden");
    fuelWarningEl.classList.add("hidden");
    cpBannerEl.classList.add("hidden");
    fuelVignetteEl.classList.remove("low", "empty");
    damageVignetteEl.classList.remove("flash");
    shieldPillEl.classList.remove("hit");
    timerPillEl.classList.remove("bonus", "warn", "critical");
    scorePillEl.classList.remove("bump");
    hudSmoothChipEl.classList.add("hidden");
    setOverlayVisibility();
    updateHUD();
  }

  function pauseRace() {
    if (state !== STATE.PLAYING) return;
    state = STATE.PAUSED;
    clearInputs();
    sound.pauseMusic();
    sound.setJetIntensity(0, false);
    setOverlayVisibility();
  }

  function resumeRace() {
    if (state !== STATE.PAUSED) return;
    lastFrameTime = performance.now();
    state = STATE.PLAYING;
    sound.resumeMusic();
    setOverlayVisibility();
  }

  function showCountdownStep(label, isGo = false) {
    countdownEl.textContent = label;
    countdownEl.classList.remove("hidden", "go");
    if (isGo) countdownEl.classList.add("go");
    // Restart CSS keyframe animation cleanly
    void countdownEl.offsetWidth;
    countdownEl.style.animation = "none";
    void countdownEl.offsetWidth;
    countdownEl.style.animation = "";
  }

  function finishRace(outcome = "finish") {
    if (outcome === true) outcome = "timeout";
    if (outcome === false) outcome = "finish";
    const isDangerEnd = outcome === "timeout" || outcome === "gameover";
    state = isDangerEnd ? STATE.GAME_OVER : STATE.LEVEL_COMPLETE;
    player.finishTime = raceTime;
    sound.stopMusic();
    sound.setJetIntensity(0, false);
    clearInputs();

    const rank = getPlayerRank();
    let isNewBestTime = false;
    const isNewBestScore = score > bestScore;
    if (isNewBestScore) {
      bestScore = score;
      writeStorage(BEST_SCORE_KEY, String(bestScore));
    }

    const distM = clamp(Math.round(player.x / PIXELS_PER_METER), 0, RACE_DISTANCE_M);
    const levelDesc = `Level ${currentLevel.number} — ${currentLevel.name}`;
    const runPct = clamp(Math.round((distM / RACE_DISTANCE_M) * 100), 0, 100);
    const lvlProgress = progress.levels[currentLevelIndex];
    let unlockedNextLevelNum = null;

    if (!isDangerEnd) {
      const timeBonus = Math.round(Math.max(0, timeLeft) * 25);
      const placeBonus = rank === 1 ? 500 : rank === 2 ? 250 : 100;
      addScore(timeBonus + placeBonus, false);

      const postBonusNewBest = score > bestScore;
      if (postBonusNewBest) {
        bestScore = score;
        writeStorage(BEST_SCORE_KEY, String(bestScore));
      }

      isNewBestTime = bestTime === null || raceTime < bestTime;
      if (isNewBestTime) {
        bestTime = raceTime;
        writeStorage(BEST_TIME_KEY, raceTime.toFixed(3));
      }

      // Evaluate Bronze / Silver / Gold medal from time, checkpoints, remaining fuel & collisions
      const fuelRemainingPct = Math.round(clamp(player.fuel, 0, MAX_FUEL));
      const fastClear = timeLeft >= 14;
      const fuelSaved = fuelRemainingPct >= 35;
      const cleanRun = hitsTaken === 0;
      const lowHits = hitsTaken <= 1;

      const earnedCriteria =
        (fastClear ? 1 : 0) + (fuelSaved ? 1 : 0) + (lowHits ? 1 : 0);
      const medal =
        cleanRun && timeLeft >= 15 && fuelRemainingPct >= 40
          ? "gold"
          : earnedCriteria >= 2
          ? "silver"
          : "bronze";

      // Evaluate level achievements earned on this run
      const runAchievements = [];
      if (cleanRun) runAchievements.push("Flawless Flight");
      if (fuelRemainingPct >= 40) runAchievements.push("Fuel Master");
      if (timeLeft >= 15) runAchievements.push("Speed Demon");
      if (!hadMissedCheckpoint) runAchievements.push("Checkpoint Ace");
      if (boostRings.length > 0 && player.ringsCollected >= Math.ceil(boostRings.length * 0.5)) {
        runAchievements.push("Ring Collector");
      }

      // Persist level completion, best medal, achievements & unlock next level
      lvlProgress.completed = true;
      lvlProgress.bestPct = 100;
      lvlProgress.bestScore = Math.max(lvlProgress.bestScore, score);
      lvlProgress.bestTime =
        lvlProgress.bestTime === null ? raceTime : Math.min(lvlProgress.bestTime, raceTime);
      if (MEDAL_RANK[medal] > MEDAL_RANK[lvlProgress.bestMedal || "none"]) {
        lvlProgress.bestMedal = medal;
      }
      for (const a of runAchievements) {
        if (!progress.achievements.includes(a)) progress.achievements.push(a);
      }

      const isFinalLevel = currentLevelIndex === LEVELS.length - 1;
      if (isFinalLevel) {
        progress.championshipWon = true;
      }

      if (currentLevelIndex + 1 < LEVELS.length && progress.unlockedCount < currentLevelIndex + 2) {
        progress.unlockedCount = currentLevelIndex + 2;
        unlockedNextLevelNum = currentLevelIndex + 2;
      }
      saveProgress();
      renderLevelCards();

      // Update Medal Showcase
      medalDiscEl.className = `medal-disc medal-${medal}`;
      medalLabelEl.textContent = `${medal.toUpperCase()} MEDAL`;
      medalCriteriaEl.textContent = `${Math.max(0, Math.round(timeLeft))}s left • ${nextCheckpointIndex}/${checkpoints.length} CP • ${fuelRemainingPct}% fuel • ${hitsTaken} hit${hitsTaken === 1 ? "" : "s"}`;

      // Update Achievement Chips
      achievementsGridEl.innerHTML = runAchievements
        .map((name) => `<span class="ach-chip">★ ${name}</span>`)
        .join("");
      achievementsGridEl.classList.toggle("hidden", runAchievements.length === 0);

      // Show special Championship Trophy after completing Level 5
      trophyShowcaseEl.classList.toggle("hidden", !isFinalLevel);
      if (isFinalLevel) {
        const goldCount = progress.levels.filter((l) => l.bestMedal === "gold").length;
        const silverCount = progress.levels.filter((l) => l.bestMedal === "silver").length;
        const bronzeCount = progress.levels.filter((l) => l.bestMedal === "bronze").length;
        trophySummaryEl.textContent = `All 5 Worlds Cleared • ${goldCount}G / ${silverCount}S / ${bronzeCount}B Medals`;
      }

      sound.playFinishFanfare(rank === 1 || isFinalLevel);
      spawnConfetti(player.x + 120, player.y - 40, isFinalLevel ? 140 : 85);

      const hasNextLevel = currentLevelIndex < LEVELS.length - 1;
      finishPlaceEl.textContent = `${rank}${ordinal(rank).toUpperCase()} PLACE`;
      finishPlaceEl.classList.remove("danger");
      finishTitleEl.textContent = hasNextLevel ? "LEVEL COMPLETED!" : "ALL LEVELS CLEARED!";
      finishLevelTextEl.textContent = levelDesc;
      nextLevelBtn.querySelector("span").textContent = hasNextLevel ? "NEXT LEVEL" : "PLAY LEVEL 1";

      unlockBadgeEl.classList.toggle("hidden", unlockedNextLevelNum === null);
      if (unlockedNextLevelNum !== null) {
        unlockBadgeEl.textContent = `LEVEL ${unlockedNextLevelNum} UNLOCKED!`;
      }

      newRecordBadgeEl.textContent = postBonusNewBest || isNewBestScore
        ? "NEW HIGH SCORE"
        : "NEW BEST TIME";
      newRecordBadgeEl.classList.toggle("hidden", !postBonusNewBest && !isNewBestScore && !isNewBestTime);

      statScoreEl.textContent = score.toLocaleString();
      statBestScoreEl.textContent = bestScore.toLocaleString();
      statTimeEl.textContent = formatTime(raceTime);
      statBestEl.textContent = bestTime !== null ? formatTime(bestTime) : "--:--.-";
      statDistanceEl.textContent = `${distM} m`;
      statSpeedEl.textContent = `${Math.round(player.maxSpeed * 0.145)} km/h`;
      statSpeedBonusEl.textContent = `+${speedBonusTotal.toLocaleString()}`;
      statSmoothBonusEl.textContent = `+${smoothBonusTotal.toLocaleString()}`;
      statRingsEl.textContent = `${player.ringsCollected} / ${boostRings.length}`;
      statCheckpointsEl.textContent = `${nextCheckpointIndex} / ${checkpoints.length}`;
    } else {
      // Save partial distance progress on incomplete attempts
      if (!lvlProgress.completed) {
        lvlProgress.bestPct = Math.max(lvlProgress.bestPct, Math.min(99, runPct));
      }
      lvlProgress.bestScore = Math.max(lvlProgress.bestScore, score);
      saveProgress();
      renderLevelCards();

      if (outcome === "gameover") {
        sound.playGameOver();
        gameOverReasonEl.textContent = "SHIELD DEPLETED";
      } else {
        sound.playFuelEmpty();
        gameOverReasonEl.textContent = "COUNTDOWN ENDED";
      }
      gameOverLevelTextEl.textContent = levelDesc;
      goScoreEl.textContent = score.toLocaleString();
      goBestScoreEl.textContent = bestScore.toLocaleString();
      goDistanceEl.textContent = `${distM} m`;
      goCheckpointsEl.textContent = `${nextCheckpointIndex} / ${checkpoints.length}`;
    }

    if (levelTransitionTimer !== null) {
      window.clearTimeout(levelTransitionTimer);
      levelTransitionTimer = null;
    }
    levelTransitionEl.classList.add("hidden");
    hintToastEl.classList.add("hidden");
    fuelWarningEl.classList.add("hidden");
    cpBannerEl.classList.add("hidden");
    fuelVignetteEl.classList.remove("low", "empty");
    damageVignetteEl.classList.remove("flash");
    setOverlayVisibility();
  }

  function spawnImpactExplosion(x, y, isFatal = false) {
    // Glowing radial core flash bloom
    explosions.push({
      x,
      y,
      r: isFatal ? 22 : 14,
      maxR: isFatal ? 115 : 74,
      life: 0,
      maxLife: isFatal ? 0.42 : 0.28,
    });

    const count = isFatal ? 50 : 28;
    const palette = ["#ffffff", "#fde047", "#fb923c", "#ef4444", "#991b1b"];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = (isFatal ? 170 : 120) + Math.random() * (isFatal ? 320 : 230);
      const isDebris = i % 5 === 0;
      pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd + player.vx * 0.16,
        vy: Math.sin(ang) * spd - (isDebris ? 65 : 0),
        size: isDebris ? 5 + Math.random() * 4.5 : (isFatal ? 4.8 : 3.5) + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 16,
        life: 0,
        maxLife: isDebris ? 0.75 + Math.random() * 0.35 : (isFatal ? 0.56 : 0.36) + Math.random() * 0.25,
        color: isDebris ? "#334155" : palette[i % palette.length],
        type: isDebris ? "debris" : i % 3 === 0 ? "smoke" : "spark",
        shadeColor: "#1e293b",
      });
    }
    ripples.push({
      x,
      y,
      radius: 18,
      maxRadius: isFatal ? 195 : 122,
      life: 0,
      maxLife: isFatal ? 0.58 : 0.38,
      color: "#ef4444",
    });
    ripples.push({
      x,
      y,
      radius: 10,
      maxRadius: isFatal ? 140 : 88,
      life: 0,
      maxLife: isFatal ? 0.42 : 0.28,
      color: "#fde047",
    });
  }

  function spawnCheckpointBurst(x, y, isFinal = false) {
    const count = isFinal ? 36 : 26;
    const palette = isFinal
      ? ["#34d399", "#fde047", "#38bdf8", "#ffffff"]
      : ["#fde047", "#34d399", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
      const spd = 120 + Math.random() * 240;
      pushParticle({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 70,
        vx: Math.cos(ang) * spd + player.vx * 0.18,
        vy: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 3.8,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.26,
        color: palette[i % palette.length],
        type: "spark",
      });
    }
    ripples.push({ x, y, radius: 34, maxRadius: 165, life: 0, maxLife: 0.54, color: "#fde047" });
    ripples.push({ x, y, radius: 22, maxRadius: 120, life: 0, maxLife: 0.42, color: "#34d399" });
  }

  function spawnFloatingText(x, y, text, color = "#6ee7b7") {
    floatingTexts.push({
      x,
      y,
      text,
      color,
      vy: -68,
      life: 0,
      maxLife: 0.95,
    });
  }

  function spawnFuelRefillBurst(x, y) {
    for (let i = 0; i < 22; i++) {
      const ang = (Math.PI * 2 * i) / 22 + Math.random() * 0.18;
      const spd = 110 + Math.random() * 195;
      pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd + player.vx * 0.25,
        vy: Math.sin(ang) * spd - 30,
        size: 3.8 + Math.random() * 3.2,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.22,
        color: i % 2 === 0 ? "#34d399" : "#fde047",
        type: "spark",
      });
    }
    ripples.push({ x, y, radius: 28, maxRadius: 128, life: 0, maxLife: 0.46, color: "#34d399" });
  }

  function spawnSputterSmoke(racer) {
    const nozzles = getNozzleWorldPositions(racer);
    for (const n of nozzles) {
      for (let i = 0; i < 5; i++) {
        pushParticle({
          x: n.x + (Math.random() - 0.5) * 10,
          y: n.y + (Math.random() - 0.5) * 6,
          vx: racer.vx * 0.15 + (Math.random() - 0.5) * 110,
          vy: 30 + Math.random() * 90,
          size: 8 + Math.random() * 6,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.25,
          color: "#64748b",
          shadeColor: "#334155",
          type: "smoke",
        });
      }
    }
  }

  function getPlayerRank() {
    let rank = 1;
    for (const r of rivals) {
      if (r.x > player.x) rank++;
    }
    return rank;
  }

  // ---------------------------------------------------------------------------
  // Particle & FX Spawners
  // ---------------------------------------------------------------------------
  function pushParticle(p) {
    if (particles.length >= MAX_PARTICLES) {
      particles.shift();
    }
    particles.push(p);
  }

  function getNozzleWorldPositions(racer) {
    const cos = Math.cos(racer.tilt);
    const sin = Math.sin(racer.tilt);
    // Two side-by-side nozzles tucked neatly behind the jetpack chassis
    const locals = [
      { x: -24, y: 17 },
      { x: -16, y: 20 },
    ];
    return locals.map((l) => ({
      x: racer.x + l.x * cos - l.y * sin,
      y: racer.y + l.x * sin + l.y * cos,
    }));
  }

  function spawnExhaust(racer, dt, power) {
    if (power <= 0.08) return;
    const isTurbo = power > 1.15;
    const nozzles = getNozzleWorldPositions(racer);
    const exhaustAngle = racer.tilt + Math.PI * 0.5 + racer.nozzleAngle;
    const dirX = Math.cos(exhaustAngle);
    const dirY = Math.sin(exhaustAngle);

    // Rate-controlled flame sparks for buttery frame-rate independence
    racer.flameAccum += dt * (isTurbo ? 78 : 48) * Math.min(power, 1.5);
    while (racer.flameAccum >= 1) {
      racer.flameAccum -= 1;
      const n = nozzles[Math.random() > 0.45 ? 0 : 1];
      const spread = (Math.random() - 0.5) * 0.42;
      const eject = (isTurbo ? 340 : 210) * (0.85 + Math.random() * 0.42) * Math.min(1.4, power);
      const ang = exhaustAngle + spread;

      pushParticle({
        x: n.x + (Math.random() - 0.5) * 5,
        y: n.y + (Math.random() - 0.5) * 4,
        vx: racer.vx * 0.22 + Math.cos(ang) * eject,
        vy: racer.vy * 0.1 + Math.sin(ang) * eject,
        size: isTurbo ? 7.5 + Math.random() * 5.5 : 5.5 + Math.random() * 4.5,
        life: 0,
        maxLife: isTurbo ? 0.22 + Math.random() * 0.14 : 0.18 + Math.random() * 0.13,
        color: isTurbo ? "#38bdf8" : "#fb923c",
        isTurbo,
        type: "flame",
      });

      // Occasional high-velocity incandescent ember streak
      if (Math.random() < (isTurbo ? 0.45 : 0.24)) {
        const sparkAng = exhaustAngle + (Math.random() - 0.5) * 0.55;
        const sparkSpd = eject * (1.25 + Math.random() * 0.35);
        pushParticle({
          x: n.x,
          y: n.y,
          vx: racer.vx * 0.2 + Math.cos(sparkAng) * sparkSpd,
          vy: Math.sin(sparkAng) * sparkSpd,
          size: isTurbo ? 2.8 : 2.2,
          life: 0,
          maxLife: 0.2 + Math.random() * 0.14,
          color: isTurbo ? "#e0f2fe" : "#fef08a",
          type: "spark",
        });
      }
    }

    // Soft billowing smoke puffs
    racer.smokeAccum += dt * (isTurbo ? 34 : 20) * Math.min(power, 1.45);
    while (racer.smokeAccum >= 1) {
      racer.smokeAccum -= 1;
      const n = nozzles[Math.random() > 0.5 ? 0 : 1];
      pushParticle({
        x: n.x + dirX * 14 + (Math.random() - 0.5) * 8,
        y: n.y + dirY * 14 + (Math.random() - 0.5) * 6,
        vx: racer.vx * 0.1 + dirX * 95 + (Math.random() - 0.5) * 55,
        vy: dirY * 70 + (Math.random() - 0.5) * 40,
        size: isTurbo ? 9 + Math.random() * 6 : 7.5 + Math.random() * 5.5,
        life: 0,
        maxLife: isTurbo ? 0.52 + Math.random() * 0.28 : 0.48 + Math.random() * 0.26,
        color: isTurbo ? "#dff4ff" : "#f1f5f9",
        shadeColor: isTurbo ? "#93c5fd" : "#94a3b8",
        type: "smoke",
      });
    }
  }

  function spawnIdleSmokeWisp(racer) {
    if (Math.random() > 0.12) return;
    const nozzles = getNozzleWorldPositions(racer);
    const n = nozzles[Math.random() > 0.5 ? 0 : 1];
    pushParticle({
      x: n.x + (Math.random() - 0.5) * 4,
      y: n.y + 4,
      vx: racer.vx * 0.08 + (Math.random() - 0.5) * 28,
      vy: 18 + Math.random() * 24,
      size: 5 + Math.random() * 3.5,
      life: 0,
      maxLife: 0.42 + Math.random() * 0.2,
      color: "#e2e8f0",
      shadeColor: "#94a3b8",
      type: "smoke",
    });
  }

  function spawnGroundDust(x, y, count = 4, sparkBoost = false) {
    for (let i = 0; i < count; i++) {
      pushParticle({
        x: x + (Math.random() - 0.5) * 24,
        y: y - 2,
        vx: -90 - Math.random() * 190 + (sparkBoost ? 0 : (Math.random() - 0.5) * 120),
        vy: -25 - Math.random() * 115,
        size: sparkBoost ? 3 + Math.random() * 2 : 5 + Math.random() * 5,
        life: 0,
        maxLife: sparkBoost ? 0.2 + Math.random() * 0.1 : 0.36 + Math.random() * 0.2,
        color: sparkBoost ? "#22d3ee" : "#f1d6a7",
        shadeColor: "#c9a67a",
        type: sparkBoost ? "spark" : "smoke",
      });
    }
  }

  function spawnRingBurst(x, y) {
    for (let i = 0; i < 20; i++) {
      const ang = (Math.PI * 2 * i) / 20 + Math.random() * 0.2;
      const spd = 140 + Math.random() * 210;
      pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd + player.vx * 0.32,
        vy: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 3,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.2,
        color: i % 2 === 0 ? "#22d3ee" : "#fde047",
        type: "spark",
      });
    }
    ripples.push({ x, y, radius: 42, maxRadius: 120, life: 0, maxLife: 0.4, color: "#22d3ee" });
  }

  function spawnCeilingRipple(x) {
    ripples.push({
      x,
      y: CEILING_Y + 2,
      radius: 10,
      maxRadius: 96,
      life: 0,
      maxLife: 0.36,
      color: "#38bdf8",
    });
  }

  function spawnConfetti(x, y, count) {
    const palette = ["#ff6b2b", "#fde047", "#22d3ee", "#34d399", "#a855f7", "#ffffff"];
    for (let i = 0; i < count; i++) {
      confetti.push({
        x: x + (Math.random() - 0.5) * 260,
        y: y + (Math.random() - 0.5) * 140,
        vx: (Math.random() - 0.35) * 320,
        vy: -220 - Math.random() * 280,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 12,
        w: 7 + Math.random() * 5,
        h: 4 + Math.random() * 4,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Simulation & Physics Updates
  // ---------------------------------------------------------------------------
  function updateScarfTrails(snap = false) {
    const all = [player, ...rivals];
    for (const r of all) {
      const cos = Math.cos(r.tilt);
      const sin = Math.sin(r.tilt);
      const anchorX = r.x + -6 * cos - -15 * sin;
      const anchorY = r.y + -6 * sin + -15 * cos;

      r.scarfTrail[0].x = anchorX;
      r.scarfTrail[0].y = anchorY;

      // Scarf lifts up when falling, whips straight back when accelerating
      const segLen = lerp(6.8, 9.6, clamp(r.vx / 1100, 0, 1));
      const verticalLift = clamp(-r.vy * 0.011, -5.2, 4.8);

      for (let i = 1; i < r.scarfTrail.length; i++) {
        const prev = r.scarfTrail[i - 1];
        const curr = r.scarfTrail[i];
        if (snap) {
          curr.x = prev.x - segLen;
          curr.y = prev.y;
        } else {
          const amp = 1.4 + i * (r.wAccel > 0.3 ? 1.15 : 0.65);
          const flutter = Math.sin(r.scarfPhase + i * 0.92) * amp;
          curr.x = lerp(curr.x, prev.x - segLen, 0.6);
          curr.y = lerp(curr.y, prev.y + verticalLift + flutter * 0.42, 0.5);
        }
      }
    }
  }

  function updateRacerAnimation(racer, dt, modeOverride = null) {
    racer.animClock += dt;

    // Smooth horizontal acceleration calculation
    const rawAx = dt > 0.0005 ? (racer.vx - racer.prevVx) / dt : 0;
    racer.ax = lerp(racer.ax, clamp(rawAx, -1600, 1800), 1 - Math.exp(-8 * dt));
    racer.prevVx = racer.vx;

    // Determine primary animation state
    let targetState = modeOverride;
    if (!targetState) {
      const isAccelerating =
        racer.boosting ||
        racer.ringSurge > 0.08 ||
        (racer.isPlayer && isMovingRight() && racer.vx > 520) ||
        racer.ax > 260;

      if (isAccelerating && (racer.thrusting || racer.boosting || racer.ringSurge > 0 || !racer.grounded)) {
        targetState = "accelerating";
      } else if (racer.grounded && racer.vx < 95) {
        targetState = "idle";
      } else if (racer.grounded) {
        targetState = "run";
      } else if (racer.vy > 95 && !racer.thrusting) {
        targetState = "falling";
      } else {
        targetState = "flying";
      }
    }

    racer.animState = targetState;

    // Smooth exponential cross-fade of state blend weights
    const blendRate = 1 - Math.exp(-9.5 * dt);
    racer.wIdle = lerp(racer.wIdle, targetState === "idle" ? 1 : 0, blendRate);
    racer.wRun = lerp(racer.wRun, targetState === "run" ? 1 : 0, blendRate);
    racer.wFlying = lerp(racer.wFlying, targetState === "flying" ? 1 : 0, blendRate);
    racer.wAccel = lerp(racer.wAccel, targetState === "accelerating" ? 1 : 0, blendRate);
    racer.wFalling = lerp(racer.wFalling, targetState === "falling" ? 1 : 0, blendRate);

    // Smooth thruster flame power ramp
    let targetPower = 0;
    if (racer.boosting || racer.ringSurge > 0.08) {
      targetPower = 1.55;
    } else if (racer.thrusting) {
      targetPower = 1.0 + clamp(racer.ax / 1200, 0, 0.35);
    } else if (targetState === "idle") {
      targetPower = 0.05;
    }
    racer.flamePower = lerp(racer.flamePower, targetPower, 1 - Math.exp(-12 * dt));

    // Dynamic character rotation driven by movement, acceleration & state
    const vyPitch = clamp(racer.vy * 0.00046, -0.32, 0.24);
    const axPitch = clamp(racer.ax * 0.00018, -0.14, 0.22);
    const idleBreathPitch = Math.sin(racer.animClock * 2.4) * 0.025;

    const targetTilt =
      racer.wIdle * (0.04 + idleBreathPitch) +
      racer.wRun * (0.24 + Math.sin(racer.stridePhase * 2) * 0.045) +
      racer.wFlying * (0.22 + vyPitch + axPitch * 0.7) +
      racer.wAccel * (0.5 + vyPitch * 0.45 + axPitch * 0.4) +
      racer.wFalling * (-0.06 + clamp(racer.vy * 0.0002, 0, 0.14));

    // Critically damped angular spring for silky movement follow-through
    const kTilt = 95;
    const dTilt = 14.5;
    const tiltAcc = (targetTilt - racer.tilt) * kTilt - racer.tiltVel * dTilt;
    racer.tiltVel += tiltAcc * dt;
    racer.tilt = clamp(racer.tilt + racer.tiltVel * dt, -0.45, 0.74);

    // Thruster nozzle gimbal (pivots slightly to push against forward/vertical motion)
    const targetNozzle = clamp(
      racer.wAccel * 0.26 + racer.wFlying * clamp(-racer.vy * 0.0003, -0.12, 0.18) - racer.wFalling * 0.16,
      -0.25,
      0.34
    );
    racer.nozzleAngle = lerp(racer.nozzleAngle, targetNozzle, 1 - Math.exp(-10 * dt));

    // Secondary squash & stretch spring recovery
    const squashAcc = (1 - racer.scaleX) * 140 - racer.scaleVel * 15;
    racer.scaleVel += squashAcc * dt;
    racer.scaleX = clamp(racer.scaleX + racer.scaleVel * dt, 0.82, 1.2);
    racer.scaleY = 1 / racer.scaleX;

    // Scarf whip frequency follows speed & acceleration
    const scarfSpeed = 7 + racer.wAccel * 18 + racer.wFlying * 9 + racer.wFalling * 7 + clamp(racer.vx / 140, 0, 9);
    racer.scarfPhase += dt * scarfSpeed;
  }

  function triggerSquash(racer, sx) {
    racer.scaleX = clamp(sx, 0.84, 1.18);
    racer.scaleY = 1 / racer.scaleX;
    racer.scaleVel = 0;
  }

  function applyBoundaries(racer, dt, emitFx = true, enforceViewport = false) {
    const wasGrounded = racer.grounded;

    // 1. Ground boundary (solid runway with restitution & impact friction)
    const floorY = GROUND_Y - racer.radius;
    if (racer.y >= floorY) {
      const impactVy = racer.vy;
      if (!wasGrounded && impactVy > 165 && emitFx) {
        triggerSquash(racer, clamp(1 + impactVy / 3600, 1.06, 1.18));
        if (racer.isPlayer) {
          sound.playThud(impactVy / 600);
          screenShake = Math.max(screenShake, Math.min(5.5, impactVy / 145));
          if (impactVy > 360) breakSmoothFlight();
        }
        spawnGroundDust(racer.x, GROUND_Y, Math.min(12, Math.round(impactVy / 65) + 4), false);
      }
      racer.y = floorY;
      if (impactVy > 175) {
        racer.vy = -impactVy * GROUND_RESTITUTION;
        racer.vx *= 0.96; // Brief tire/boot scrub on hard touchdown
        racer.grounded = false;
      } else {
        racer.vy = 0;
        racer.grounded = true;
      }
    } else {
      if (wasGrounded && racer.vy < -115) {
        triggerSquash(racer, 0.88);
      }
      racer.grounded = false;
    }

    // 2. Ceiling boundary (upper flight deck energy rail)
    const roofY = CEILING_Y + racer.radius + 4;
    if (racer.y <= roofY) {
      if (racer.vy < -95 && emitFx) {
        triggerSquash(racer, 1.13);
        spawnCeilingRipple(racer.x);
        if (racer.isPlayer) {
          sound.playThud(0.35);
          breakSmoothFlight();
        }
      }
      racer.y = roofY;
      racer.vy = Math.max(45, Math.abs(racer.vy) * CEILING_RESTITUTION);
    }

    // 3. Horizontal course boundaries (start line & post-finish braking apron)
    const minCourseX = racer.isPlayer ? 0 : -80;
    const maxCourseX = FINISH_APRON_X;
    if (racer.x < minCourseX) {
      racer.x = minCourseX;
      racer.vx = Math.max(0, racer.vx);
    } else if (racer.x > maxCourseX) {
      racer.x = maxCourseX;
      racer.vx = Math.min(0, racer.vx);
    }

    // 4. Visible viewport left/right clamping (keeps player safely inside screen)
    if (enforceViewport && view.worldW > VIEWPORT_MARGIN_X * 2 + 40) {
      const minViewX = cameraX + VIEWPORT_MARGIN_X;
      const maxViewX = cameraX + view.worldW - VIEWPORT_MARGIN_X;
      if (racer.x < minViewX) {
        racer.x = minViewX;
        racer.vx = Math.max(racer.vx, BASE_CRUISE_VX * 0.45);
      } else if (racer.x > maxViewX) {
        racer.x = maxViewX;
        racer.vx = Math.min(racer.vx, BASE_CRUISE_VX + TURBO_BONUS_VX);
      }
    }

    // 5. Solid metallic factory platforms (top landing + underside deflection)
    if (platforms.length > 0 && racer.isPlayer) {
      for (const plat of platforms) {
        if (racer.x + racer.radius * 0.55 < plat.x - plat.halfW || racer.x - racer.radius * 0.55 > plat.x + plat.halfW) {
          continue;
        }
        const topY = plat.y - racer.radius;
        const botY = plat.y + plat.h + racer.radius;
        // Landing on top of platform (wider catch window prevents fast dives slipping through moving decks)
        if (racer.vy >= 0 && racer.y >= topY && racer.y <= plat.y + 12) {
          if (!wasGrounded && racer.vy > 170 && emitFx) {
            triggerSquash(racer, 1.13);
            sound.playThud(racer.vy / 720);
            spawnGroundDust(racer.x, plat.y, 5, false);
          }
          racer.y = topY;
          if (plat.dx) racer.x += plat.dx;
          if (plat.dy) racer.y += plat.dy;
          if (racer.vy > 210) {
            racer.vy = -racer.vy * 0.14;
            racer.grounded = false;
          } else {
            racer.vy = 0;
            racer.grounded = true;
          }
        } else if (racer.vy < 0 && racer.y <= botY && racer.y >= plat.y + plat.h - 10) {
          // Bumping underside of platform
          racer.y = botY;
          racer.vy = Math.max(70, Math.abs(racer.vy) * 0.28);
          if (emitFx) spawnGroundDust(racer.x, plat.y + plat.h, 3, true);
        }
      }
    }

    // Stride animation when running along the ground or a platform
    if (racer.grounded) {
      racer.stridePhase += dt * (racer.vx / 44);
    }
  }

  function stepVerticalPhysics(racer, ayDrive, dt) {
    // Realistic quadratic + linear vertical air resistance + storm wind updraft/downdraft
    const grav = GRAVITY * (currentLevel.gravityMult || 1);
    const windAy = currentLevel.windEnabled && racer.isPlayer ? windY * 1.45 : 0;
    const airDragY = -racer.vy * (AIR_DRAG_Y_LINEAR + AIR_DRAG_Y_QUAD * Math.abs(racer.vy));
    const totalAy = grav + ayDrive + windAy + airDragY;
    racer.vy = clamp(racer.vy + totalAy * dt, MAX_UP_SPEED, MAX_DOWN_SPEED);
    racer.y += racer.vy * dt;
  }

  function stepPlayerPhysics(stepDt, thrust, moveLeft, moveRight) {
    // --- Horizontal forces: cruise throttle + manual acceleration + air resistance ---
    const spdMult = currentLevel.speedMult || 1;
    let targetVx = BASE_CRUISE_VX * spdMult;
    if (cpMissedActive) {
      // Allow smooth reverse flight back to a missed checkpoint
      if (moveLeft) targetVx = -460;
      else if (moveRight) targetVx = 240;
      else targetVx = 90;
    } else {
      if (moveRight) targetVx = MAX_MANUAL_VX * spdMult;
      else if (moveLeft) targetVx = MIN_VX * (spdMult > 1 ? 0.96 : 1);
    }

    if (!cpMissedActive && !player.grounded && !moveLeft) targetVx += 38;
    if (!cpMissedActive && player.boosting) targetVx += TURBO_BONUS_VX;
    if (!cpMissedActive && player.ringSurge > 0) targetVx += 250;

    // Steady cruise equilibrium force offsets aerodynamic drag cleanly
    const dragX =
      player.vx * (AIR_DRAG_X_LINEAR + AIR_DRAG_X_QUAD * Math.abs(player.vx)) *
      (player.boosting ? 0.86 : 1);
    const groundDrag = player.grounded ? player.vx * GROUND_FRICTION * 0.14 : 0;
    const eqDrag =
      targetVx * (AIR_DRAG_X_LINEAR + AIR_DRAG_X_QUAD * Math.abs(targetVx)) *
      (player.boosting ? 0.86 : 1);

    let driveAx = (targetVx - player.vx) * HORIZ_CRUISE_GAIN + eqDrag;
    if (moveRight) driveAx += HORIZ_ACCEL_FORWARD * 0.52;
    if (moveLeft) driveAx -= HORIZ_BRAKE_DECEL * (cpMissedActive ? 0.9 : 0.48);
    if (!cpMissedActive && player.boosting) driveAx += 420;
    if (!cpMissedActive && player.ringSurge > 0) driveAx += 310;

    const minSpeedLimit = cpMissedActive ? -520 : MIN_VX * 0.72;
    const windAx = currentLevel.windEnabled && !cpMissedActive ? windX * 1.65 : 0;
    const netAx = driveAx + windAx - dragX - groundDrag;
    player.vx = clamp(player.vx + netAx * stepDt, minSpeedLimit, MAX_ABS_VX);
    player.x += player.vx * stepDt;

    // --- Vertical forces: gravity + jetpack thrust + air resistance ---
    let ayDrive = 0;
    if (thrust) {
      if (player.grounded && player.vy >= 0) {
        // Crisp immediate takeoff impulse off the runway
        player.vy = TAKEOFF_BOOST_VY;
        player.grounded = false;
      }
      ayDrive -= JET_THRUST;
    } else if (player.boosting) {
      // Turbo maintains gentle lift against gravity even if not holding Space
      ayDrive -= GRAVITY * 0.84;
    }

    stepVerticalPhysics(player, ayDrive, stepDt);
    applyBoundaries(player, stepDt, true, true);
  }

  function updatePlayer(dt) {
    const wantsThrust = isThrusting();
    const moveLeft = isMovingLeft();
    const moveRight = isMovingRight();
    const wantsBoost = isBoosting();

    // Empty-fuel cutoff prevents thruster activation until recovered or refilled
    const hasFuel = !player.fuelEmpty && player.fuel > 0;
    const thrust = wantsThrust && hasFuel;
    const canBoost = player.boosting ? player.boostEnergy > 1 : player.boostEnergy >= 16;
    player.boosting = wantsBoost && canBoost && hasFuel;
    player.thrusting = thrust;

    if (player.fuelRefillFlash > 0) {
      player.fuelRefillFlash = Math.max(0, player.fuelRefillFlash - dt);
    }
    if (player.invulnTimer > 0) {
      player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    }
    if (player.damageFlashTimer > 0) {
      player.damageFlashTimer = Math.max(0, player.damageFlashTimer - dt);
    }
    if (lowFuelBeepCooldown > 0) {
      lowFuelBeepCooldown = Math.max(0, lowFuelBeepCooldown - dt);
    }

    // Fuel consumption while flying / boosting, slow regeneration when stopped
    if (thrust || player.boosting) {
      const burnMult = currentLevel.fuelBurnMult || 1;
      const burn =
        ((thrust ? FUEL_BURN_RATE : FUEL_BURN_RATE * 0.45) +
          (player.boosting ? FUEL_BOOST_BURN_RATE : 0)) *
        burnMult;
      player.fuel = Math.max(0, player.fuel - burn * dt);

      if (player.fuel <= 0 && !player.fuelEmpty) {
        player.fuel = 0;
        player.fuelEmpty = true;
        player.thrusting = false;
        player.boosting = false;
        breakSmoothFlight();
        screenShake = Math.max(screenShake, 4.2);
        sound.playFuelEmpty();
        spawnSputterSmoke(player);
        spawnFloatingText(player.x, player.y - 48, "OUT OF FUEL!", "#fca5a5");
      } else if (
        player.fuel <= LOW_FUEL_THRESHOLD &&
        player.fuel > 0 &&
        (!player.lowFuelWarned || lowFuelBeepCooldown <= 0)
      ) {
        if (!player.lowFuelWarned) {
          spawnFloatingText(player.x, player.y - 48, "LOW FUEL!", "#fde68a");
        }
        player.lowFuelWarned = true;
        lowFuelBeepCooldown = 3.2;
        sound.playLowFuelAlert();
      }
    } else {
      const regenMult = currentLevel.fuelRegenMult || 1;
      const regenRate = (player.grounded ? FUEL_REGEN_GROUND : FUEL_REGEN_AIR) * regenMult;
      player.fuel = Math.min(MAX_FUEL, player.fuel + regenRate * dt);
      if (player.fuelEmpty && player.fuel >= FUEL_RESTART_THRESHOLD) {
        player.fuelEmpty = false;
        player.lowFuelWarned = false;
        sound.playBeep(660, 0.1, 0.08, "sine");
        spawnFloatingText(player.x, player.y - 48, "THRUST READY", "#6ee7b7");
      } else if (player.fuel > LOW_FUEL_THRESHOLD + 6) {
        player.lowFuelWarned = false;
      }
    }

    // Boost energy management
    if (player.boosting) {
      player.boostEnergy = Math.max(0, player.boostEnergy - 32 * dt);
      screenShake = Math.max(screenShake, 1.8);
    } else {
      // Passive recharge
      player.boostEnergy = Math.min(100, player.boostEnergy + 4.5 * dt);
      // Ground-skim bonus recharge (exciting risk-reward close to the runway)
      if (player.y > GROUND_Y - 90) {
        player.boostEnergy = Math.min(100, player.boostEnergy + 13.5 * dt);
        if (Math.random() < 0.45) {
          spawnGroundDust(player.x - 10, GROUND_Y, 1, true);
        }
      }
    }

    // Velocity surge timer from collecting boost rings
    if (player.ringSurge > 0) {
      player.ringSurge = Math.max(0, player.ringSurge - dt);
    }

    // Fixed sub-stepping for smooth, tunnel-free physics at any refresh rate
    let remaining = dt;
    while (remaining > 0.0001) {
      const stepDt = Math.min(remaining, PHYSICS_STEP);
      stepPlayerPhysics(stepDt, player.thrusting, moveLeft, moveRight);
      remaining -= stepDt;
    }

    // Check fuel refill stations (ground, platform-mounted, or mid-air pods)
    for (const st of fuelStations) {
      if (st.used) continue;
      let hit = false;
      const baseY = st.y || GROUND_Y;
      if (st.type === "ground") {
        hit =
          Math.abs(player.x - st.x) <= 68 &&
          player.y >= baseY - 135 &&
          player.y <= baseY + 12;
      } else {
        const hoverY = baseY + Math.sin(st.pulse) * 12;
        const dx = player.x - st.x;
        const dy = player.y - hoverY;
        hit = dx * dx + dy * dy <= 72 * 72;
      }
      if (hit) {
        st.used = true;
        st.refillAnim = 1;
        player.fuel = MAX_FUEL;
        player.fuelEmpty = false;
        player.lowFuelWarned = false;
        player.fuelRefillFlash = 0.7;
        screenShake = Math.max(screenShake, 2.4);
        sound.playFuelRefill();
        const fxY = st.type === "ground" ? baseY - 64 : baseY;
        spawnFuelRefillBurst(st.x, fxY);
        spawnFloatingText(st.x, fxY - 36, "FUEL FULL!", "#6ee7b7");
      }
    }

    player.maxSpeed = Math.max(player.maxSpeed, player.vx);
    updateRacerAnimation(player, dt);

    // Exhaust particles & audio
    if (player.flamePower > 0.12) {
      spawnExhaust(player, dt, player.flamePower);
      sound.setJetIntensity(player.boosting ? 1 : Math.min(0.76, player.flamePower * 0.65), player.boosting);
    } else if (player.animState === "falling") {
      spawnIdleSmokeWisp(player);
      sound.setJetIntensity(0.03, false);
    } else if (player.grounded && Math.random() < 0.35) {
      spawnGroundDust(player.x - 12, GROUND_Y, 1, false);
      sound.setJetIntensity(0.08, false);
    } else {
      sound.setJetIntensity(0.04, false);
    }

    // Distance travelled scoring (+1 pt per new forward meter)
    const curMeters = Math.max(0, Math.floor(player.x / PIXELS_PER_METER));
    if (curMeters > maxDistanceMeters) {
      addScore(curMeters - maxDistanceMeters, false);
      maxDistanceMeters = curMeters;
    }

    // Smooth flight streak & continuous bonus points
    const isFlyingSmooth =
      !player.grounded &&
      !player.fuelEmpty &&
      !cpMissedActive &&
      player.y > CEILING_Y + player.radius + 20 &&
      player.y < GROUND_Y - player.radius - 12 &&
      Math.abs(player.vy) < 470 &&
      player.vx > 320;
    if (isFlyingSmooth) {
      smoothStreakSec += dt;
      if (smoothStreakSec >= 1.5) {
        const mult = getSmoothMultiplier();
        smoothTickAccum += 20 * mult * dt;
        if (smoothTickAccum >= 5) {
          const chunk = Math.floor(smoothTickAccum);
          smoothTickAccum -= chunk;
          smoothBonusTotal += chunk;
          addScore(chunk, false);
        }
      }
    } else if (player.grounded && smoothStreakSec > 0) {
      // Gentle decay while running rather than instant harsh zero unless hard slam
      smoothStreakSec = Math.max(0, smoothStreakSec - dt * 0.65);
    }

    if (scoreBumpTimer > 0) scoreBumpTimer = Math.max(0, scoreBumpTimer - dt);
    if (timerBonusFlash > 0) timerBonusFlash = Math.max(0, timerBonusFlash - dt);

    // Collect boost rings
    for (const ring of boostRings) {
      if (ring.collectedByPlayer) continue;
      const dx = player.x - ring.x;
      const dy = player.y - ring.y;
      const hitRadius = ring.radius + player.radius * 0.55;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        ring.collectedByPlayer = true;
        ring.flash = 1;
        player.ringsCollected++;
        player.boostEnergy = Math.min(100, player.boostEnergy + 26);
        player.ringSurge = 0.72;
        addScore(RING_BONUS_POINTS, true);
        screenShake = Math.max(screenShake, 3.2);
        sound.playRingChime();
        spawnRingBurst(ring.x, ring.y);
        spawnFloatingText(ring.x, ring.y - 44, `+${RING_BONUS_POINTS} RING`, "#7dd3fc");
      }
    }

    // Check floating checkpoints in strict sequential order
    if (cpFlashTimer > 0) cpFlashTimer = Math.max(0, cpFlashTimer - dt);
    cpMissedActive = false;
    for (const cp of checkpoints) {
      if (cp.activated) continue;
      const hoverY = cp.baseY + Math.sin(cp.pulse) * (currentLevel.cpHoverAmp || 0);
      const gateHalfX = currentLevel.stationaryOnly ? 56 : 46;
      const inGateX = Math.abs(player.x - cp.x) <= gateHalfX;
      const inGateY = Math.abs(player.y - hoverY) <= cp.halfHeight + player.radius * 0.5;

      if (cp.index === nextCheckpointIndex) {
        if (inGateX && inGateY) {
          cp.activated = true;
          cp.missed = false;
          cp.activateAnim = 1;
          nextCheckpointIndex++;
          cpFlashTimer = 0.75;
          const isFinal = nextCheckpointIndex === checkpoints.length;

          // Quick checkpoint speed bonus
          const splitSec = raceTime - lastCheckpointTime;
          lastCheckpointTime = raceTime;
          const speedRatio = clamp((CP_SPEED_TARGET_SEC - splitSec) / 3.0, 0, 1);
          const speedBonus = Math.round(speedRatio * CP_MAX_SPEED_BONUS);

          // Smooth flight checkpoint bonus
          const mult = getSmoothMultiplier();
          const smoothBonus = smoothStreakSec >= 2.0 ? Math.round(CP_SMOOTH_BASE_BONUS * mult) : 0;

          const totalCpPoints = CP_BASE_POINTS + speedBonus + smoothBonus;
          speedBonusTotal += speedBonus;
          smoothBonusTotal += smoothBonus;
          addScore(totalCpPoints, true);

          // Countdown time bonus scaled by level difficulty
          const cpBonusSec = currentLevel.cpTimeBonus || CHECKPOINT_TIME_BONUS_SEC;
          timeLeft += cpBonusSec;
          timerBonusFlash = 0.9;

          player.boostEnergy = Math.min(100, player.boostEnergy + 12);
          screenShake = Math.max(screenShake, isFinal ? 4.2 : 2.6);
          sound.playCheckpointPass(isFinal);
          spawnCheckpointBurst(cp.x, hoverY, isFinal);
          spawnFloatingText(
            cp.x,
            hoverY - cp.halfHeight - 28,
            isFinal
              ? `ALL CP CLEARED! +${totalCpPoints}`
              : `CP ${cp.number}/${checkpoints.length} +${totalCpPoints} (+${cpBonusSec.toFixed(1)}s)`,
            isFinal ? "#fde047" : "#6ee7b7"
          );
          if (speedBonus > 0) {
            spawnFloatingText(cp.x, hoverY - cp.halfHeight - 54, `SPEED BONUS +${speedBonus}`, "#7dd3fc");
          }
          if (smoothBonus > 0) {
            spawnFloatingText(cp.x, hoverY - cp.halfHeight - (speedBonus > 0 ? 78 : 54), `SMOOTH ×${mult.toFixed(2).replace(/\.00$/, "")} +${smoothBonus}`, "#fde047");
          }
        } else if (player.x > cp.x + 56) {
          if (!cp.missed) {
            cp.missed = true;
            cp.lockAnim = 1;
            hadMissedCheckpoint = true;
            breakSmoothFlight();
            sound.playCheckpointLocked();
            spawnFloatingText(player.x, player.y - 54, `MISSED CP ${cp.number}!`, "#fca5a5");
          }
          cpMissedActive = true;
        }
      } else if (cp.index > nextCheckpointIndex && inGateX && inGateY && cp.warnCooldown <= 0) {
        cp.lockAnim = 1;
        cp.warnCooldown = 1.4;
        sound.playCheckpointLocked();
        spawnFloatingText(
          cp.x,
          hoverY - cp.halfHeight - 20,
          `PASS CP ${nextCheckpointIndex + 1} FIRST!`,
          "#fca5a5"
        );
      }
    }

    // Check collisions against moving drones, laser barriers, and hazard mines
    if (checkObstacleCollisions()) {
      return;
    }

    // Require all checkpoints cleared in order before completing the race
    if (player.x >= FINISH_X) {
      if (nextCheckpointIndex >= checkpoints.length) {
        finishRace("finish");
      } else {
        player.x = FINISH_X - 8;
        player.vx = Math.min(0, player.vx);
        cpMissedActive = true;
        const reqCp = checkpoints[nextCheckpointIndex];
        if (reqCp && !reqCp.missed) {
          reqCp.missed = true;
          sound.playCheckpointLocked();
          spawnFloatingText(player.x, player.y - 56, `CLEAR CP ${reqCp.number} TO FINISH!`, "#fde047");
        }
      }
    }
  }

  function updateRivals(dt) {
    for (const r of rivals) {
      r.aiPhase += dt * r.aiWaveFreq;

      // Look ahead for upcoming boost rings to steer gracefully toward them
      let targetY = r.aiBaseY + Math.sin(r.aiPhase) * r.aiWaveAmp;
      for (const ring of boostRings) {
        const dist = ring.x - r.x;
        if (dist > 0 && dist < 520) {
          targetY = lerp(targetY, ring.y, 0.55);
          break;
        }
      }
      targetY = clamp(targetY, CEILING_Y + 75, GROUND_Y - 75);

      const dy = targetY - r.y;
      const wantThrust = dy < -14 || r.vy > 110;
      r.thrusting = wantThrust;
      r.boosting = r.ringSurge > 0;

      // Gentle rubber-banding keeps races fun & close
      const gap = player.x - r.x;
      const rubberBand = clamp(gap * 0.14, -75, 95);
      const speedTarget =
        r.baseSpeed * (currentLevel.rivalSpeedMult || 1) +
        rubberBand +
        Math.sin(r.aiPhase * 0.7) * 28 +
        (r.ringSurge > 0 ? 185 : 0);

      if (r.ringSurge > 0) r.ringSurge = Math.max(0, r.ringSurge - dt);

      r.vx = lerp(r.vx, speedTarget, 1 - Math.exp(-3.1 * dt));
      let rem = dt;
      while (rem > 0.0001) {
        const sDt = Math.min(rem, PHYSICS_STEP);
        r.x += r.vx * sDt;
        stepVerticalPhysics(r, wantThrust ? -JET_THRUST * 0.86 : 0, sDt);
        applyBoundaries(r, sDt, true, false);
        rem -= sDt;
      }
      updateRacerAnimation(r, dt);

      if (r.flamePower > 0.12) {
        spawnExhaust(r, dt, r.flamePower);
      } else if (r.animState === "falling") {
        spawnIdleSmokeWisp(r);
      }

      // Rival ring surges
      for (const ring of boostRings) {
        if (ring.collectedByRivals.has(r.id)) continue;
        const dx = r.x - ring.x;
        const rdy = r.y - ring.y;
        if (dx * dx + rdy * rdy <= (ring.radius + 16) ** 2) {
          ring.collectedByRivals.add(r.id);
          r.ringSurge = 0.52;
        }
      }

      if (r.finishTime === null && r.x >= FINISH_X) {
        r.finishTime = raceTime;
      }
    }
  }

  function checkObstacleCollisions() {
    if (player.invulnTimer > 0) return false;
    const pr = player.radius * 0.78; // Fair, slightly forgiving player hurtbox

    for (const ob of obstacles) {
      if (ob.hitCooldown > 0) continue;
      let hit = false;

      if (ob.type === "drone" || ob.type === "mine" || ob.type === "fan" || ob.type === "asteroid") {
        const dx = player.x - ob.x;
        const dy = player.y - ob.y;
        const rr = ob.radius * (ob.type === "asteroid" ? 0.88 : 1) + pr;
        hit = dx * dx + dy * dy <= rr * rr;
      } else if (ob.type === "barrier" || ob.type === "piston") {
        // Circle-vs-AABB closest-point collision against barrier / moving piston
        const cx = clamp(player.x, ob.x - ob.halfWidth, ob.x + ob.halfWidth);
        const cy = clamp(player.y, ob.y1, ob.y2);
        const dx = player.x - cx;
        const dy = player.y - cy;
        hit = dx * dx + dy * dy <= pr * pr;
      } else if (ob.type === "laserGate") {
        // Paired top & bottom moving laser beams with a tight open center gap
        const topEnd = ob.gapCenter - ob.gapHalf;
        const botStart = ob.gapCenter + ob.gapHalf;
        const cx = clamp(player.x, ob.x - ob.halfWidth, ob.x + ob.halfWidth);
        const cyTop = clamp(player.y, CEILING_Y, topEnd);
        const cyBot = clamp(player.y, botStart, GROUND_Y);
        const hitTop = (player.x - cx) ** 2 + (player.y - cyTop) ** 2 <= pr * pr;
        const hitBot = (player.x - cx) ** 2 + (player.y - cyBot) ** 2 <= pr * pr;
        hit = hitTop || hitBot;
      }

      if (hit) {
        ob.hitFlash = 1;
        ob.hitCooldown = 0.65;
        hitsTaken++;
        player.hp = Math.max(0, player.hp - 1);
        player.invulnTimer = INVULN_DURATION;
        player.damageFlashTimer = 0.36;
        damageVignetteTimer = 0.34;
        hitstopTimer = HITSTOP_DURATION;
        breakSmoothFlight();
        triggerSquash(player, 1.18);

        // Physical knockback away from obstacle
        const pushDirY = ob.type === "barrier"
          ? player.y < (ob.y1 + ob.y2) * 0.5 ? -1 : 1
          : player.y <= ob.y ? -1 : 1;
        player.vx = Math.max(240, player.vx * 0.62);
        player.vy = pushDirY * 290;
        screenShake = Math.max(screenShake, player.hp <= 0 ? 11 : 7.5);

        const isFatal = player.hp <= 0;
        spawnImpactExplosion(player.x, player.y, isFatal);
        if (isFatal) {
          spawnFloatingText(player.x, player.y - 54, "SHIELD BROKEN!", "#fca5a5");
          finishRace("gameover");
          return true;
        } else {
          sound.playHitImpact();
          spawnFloatingText(player.x, player.y - 52, "-1 SHIELD!", "#fca5a5");
          return false;
        }
      }
    }
    return false;
  }

  function updateAmbientEffects(dt) {
    // Clouds drift
    for (const c of clouds) {
      c.x -= c.speed * dt;
    }

    // Wind turbines spin
    for (const m of mesas) {
      m.turbinePhase += dt * 1.45;
    }

    // Ring pulses
    for (const ring of boostRings) {
      ring.pulse += dt * 3.8;
      if (ring.flash > 0) ring.flash = Math.max(0, ring.flash - dt * 2.5);
    }

    // Fuel station pulses
    for (const st of fuelStations) {
      st.pulse += dt * 3.1;
      if (st.refillAnim > 0) st.refillAnim = Math.max(0, st.refillAnim - dt * 2.2);
    }

    // Floating checkpoint animations (faster oscillation on higher levels)
    const cpOscSpeed = currentLevel.cpHoverSpeed || 0;
    for (const cp of checkpoints) {
      cp.pulse += dt * (cpOscSpeed > 0 ? cpOscSpeed : 2.2);
      if (cp.activateAnim > 0) cp.activateAnim = Math.max(0, cp.activateAnim - dt * 1.55);
      if (cp.lockAnim > 0) cp.lockAnim = Math.max(0, cp.lockAnim - dt * 2.4);
      if (cp.warnCooldown > 0) cp.warnCooldown = Math.max(0, cp.warnCooldown - dt);
    }

    // Background factory exhaust fans
    for (const bf of bgFans) {
      bf.phase += dt * bf.speed;
    }

    // Neon city ambient particles & aerial traffic streaks
    if (currentLevel.theme === "neon") {
      for (const m of neonMotes) {
        m.phase += dt * 3.1;
        m.x -= (player.vx * 0.14 + m.speed) * dt;
        m.y += m.drift * dt;
        if (m.x < -40) {
          m.x = view.worldW + 60;
          m.y = CEILING_Y + Math.random() * (GROUND_Y - CEILING_Y);
        }
        if (m.y < CEILING_Y + 8) m.y = GROUND_Y - 12;
        if (m.y > GROUND_Y - 8) m.y = CEILING_Y + 12;
      }
      for (const tr of neonTraffic) {
        tr.x += tr.speed * dt;
        if (tr.speed > 0 && tr.x > 2500) tr.x = -120;
        if (tr.speed < 0 && tr.x < -120) tr.x = 2500;
      }
    }

    // Moving platforms (Level 4 Storm Surge)
    for (const plat of platforms) {
      if (!plat.speed) {
        plat.dx = 0;
        plat.dy = 0;
        continue;
      }
      const oldX = plat.x;
      const oldY = plat.y;
      plat.phase += dt * plat.speed;
      plat.x = plat.baseX + Math.sin(plat.phase) * (plat.ampX || 0);
      plat.y = clamp(plat.baseY + Math.sin(plat.phase * 1.15) * (plat.ampY || 0), CEILING_Y + 95, GROUND_Y - 75);
      plat.dx = plat.x - oldX;
      plat.dy = plat.y - oldY;
    }

    // Storm gusts, rain streaks, dark clouds & lightning strikes
    if (currentLevel.theme === "storm") {
      windGustTimer -= dt;
      if (windGustTimer <= 0) {
        windGustTimer = 2.4 + Math.random() * 2.2;
        // Alternate unpredictable headwinds, tailwinds, updrafts & downdrafts
        windTargetX = (Math.random() - 0.52) * 340;
        windTargetY = (Math.random() - 0.5) * 310;
        if (Math.abs(windTargetX) < 70) windTargetX = windTargetX < 0 ? -120 : 120;
      }
      windX = lerp(windX, windTargetX, 1 - Math.exp(-2.1 * dt));
      windY = lerp(windY, windTargetY, 1 - Math.exp(-2.3 * dt));

      for (const sc of stormClouds) {
        sc.x -= (sc.speed + Math.max(-25, -windX * 0.25)) * dt;
      }
      for (const drop of rainDrops) {
        drop.x += (-180 + windX * 1.1) * dt;
        drop.y += (drop.speed + windY * 0.45) * dt;
        if (drop.y > WORLD_H + 30) {
          drop.y = -20;
          drop.x = Math.random() * (view.worldW + 400);
        }
        if (drop.x < -80) drop.x = view.worldW + 120;
        if (drop.x > view.worldW + 160) drop.x = -60;
      }
      for (const ws of windStreaks) {
        ws.x += (windX * 2.4 - 180) * dt;
        ws.y += windY * 0.55 * dt;
        if (ws.x < -240) ws.x = view.worldW + 180;
        if (ws.x > view.worldW + 240) ws.x = -180;
        if (ws.y < CEILING_Y + 20) ws.y = GROUND_Y - 30;
        if (ws.y > GROUND_Y - 20) ws.y = CEILING_Y + 30;
      }

      if (lightningFlash > 0) {
        lightningFlash = Math.max(0, lightningFlash - dt * 2.8);
        if (lightningFlash <= 0.05) lightningBolt = null;
      }
      lightningTimer -= dt;
      if (lightningTimer <= 0 && state === STATE.PLAYING) {
        lightningTimer = 3.2 + Math.random() * 4.2;
        lightningFlash = 0.85;
        lightningBolt = buildLightningBolt(cameraX + 160 + Math.random() * Math.max(200, view.worldW - 320));
        screenShake = Math.max(screenShake, 3.2);
        sound.playThunder();
      }
    }

    // Moving obstacles, spinning mines, rotating fans, pistons, and barrier pulses
    for (const ob of obstacles) {
      if (ob.hitFlash > 0) ob.hitFlash = Math.max(0, ob.hitFlash - dt * 2.8);
      if (ob.hitCooldown > 0) ob.hitCooldown = Math.max(0, ob.hitCooldown - dt);
      if (ob.type === "drone") {
        ob.phase += dt * ob.speed;
        ob.rotorPhase += dt * 18;
        const erraticOffset = ob.erratic ? Math.sin(ob.phase * 2.4) * 32 : 0;
        ob.y = clamp(ob.baseY + Math.sin(ob.phase) * ob.ampY + erraticOffset, CEILING_Y + 42, GROUND_Y - 42);
      } else if (ob.type === "barrier") {
        ob.pulse += dt * 5.2;
      } else if (ob.type === "mine") {
        ob.phase += dt * ob.speed;
        ob.spin += dt * 3.8;
        ob.x = ob.baseX + Math.sin(ob.phase) * ob.ampX;
        ob.y = clamp(ob.baseY + Math.sin(ob.phase * 2) * ob.ampY, CEILING_Y + 40, GROUND_Y - 40);
      } else if (ob.type === "piston") {
        ob.phase += dt * ob.speed;
        const ext = (Math.sin(ob.phase) * 0.5 + 0.5) * ob.stroke;
        const len = ob.baseLen + ext;
        if (ob.fromTop) {
          ob.y1 = CEILING_Y;
          ob.y2 = CEILING_Y + len;
        } else {
          ob.y1 = GROUND_Y - len;
          ob.y2 = GROUND_Y;
        }
      } else if (ob.type === "fan") {
        ob.spin += dt * ob.speed;
      } else if (ob.type === "asteroid") {
        ob.phase += dt * ob.speed;
        ob.spin += dt * ob.spinSpd;
        ob.y = clamp(ob.baseY + Math.sin(ob.phase) * ob.ampY, CEILING_Y + ob.radius + 16, GROUND_Y - ob.radius - 16);
      } else if (ob.type === "laserGate") {
        ob.phase += dt * ob.speed;
        ob.gapCenter = clamp(
          ob.baseGapCenter + Math.sin(ob.phase) * ob.ampY,
          CEILING_Y + ob.gapHalf + 48,
          GROUND_Y - ob.gapHalf - 48
        );
      }
    }

    // Space shooting stars & rotating orbital stations
    if (currentLevel.theme === "space") {
      for (const st of spaceStations) {
        st.rot += dt * 0.28;
      }
      shootingStarTimer -= dt;
      if (shootingStarTimer <= 0) {
        shootingStarTimer = 1.9 + Math.random() * 2.8;
        shootingStars.push({
          x: view.worldW * (0.4 + Math.random() * 0.65),
          y: CEILING_Y + 20 + Math.random() * 140,
          vx: -540 - Math.random() * 280,
          vy: 140 + Math.random() * 120,
          life: 0,
          maxLife: 0.65,
        });
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const ss = shootingStars[i];
        ss.life += dt;
        ss.x += ss.vx * dt;
        ss.y += ss.vy * dt;
        if (ss.life >= ss.maxLife) shootingStars.splice(i, 1);
      }
    }

    if (damageVignetteTimer > 0) {
      damageVignetteTimer = Math.max(0, damageVignetteTimer - dt);
    }

    // Floating world feedback text
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.28, dt);
    }

    // Speed lines
    const speedFactor = Math.max(0.2, (player.vx - 400) / 700);
    for (const line of speedLines) {
      line.x -= (player.vx * line.speedMult * 0.9 + 220) * dt;
      if (line.x + line.len < -100) {
        line.x = view.worldW + Math.random() * 400;
        line.y = CEILING_Y + Math.random() * (GROUND_Y - CEILING_Y);
      }
      line.visible = player.boosting || player.ringSurge > 0 || speedFactor > 0.75;
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === "smoke") {
        p.size += 28 * dt;
        p.vx *= Math.pow(0.28, dt);
        p.vy -= 26 * dt;
      } else if (p.type === "flame") {
        p.size = Math.max(0.8, p.size - 18 * dt);
      } else if (p.type === "spark") {
        p.vx *= Math.pow(0.65, dt);
        p.vy *= Math.pow(0.65, dt);
      } else if (p.type === "debris") {
        p.vy += 620 * dt;
        p.rot += (p.rotSpeed || 0) * dt;
      }
    }

    // Core explosion flash blooms
    for (let i = explosions.length - 1; i >= 0; i--) {
      const ex = explosions[i];
      ex.life += dt;
      if (ex.life >= ex.maxLife) {
        explosions.splice(i, 1);
        continue;
      }
      ex.r = lerp(ex.r, ex.maxR, 1 - Math.exp(-10 * dt));
    }

    // Continuous jetpack flame ribbon contrails
    for (const r of [player, ...rivals]) {
      if (!r) continue;
      for (let i = r.jetTrail.length - 1; i >= 0; i--) {
        r.jetTrail[i].age += dt;
        if (r.jetTrail[i].age > 0.34) r.jetTrail.splice(i, 1);
      }
      if (r.flamePower > 0.22) {
        const nozzles = getNozzleWorldPositions(r);
        r.jetTrail.push({
          x: (nozzles[0].x + nozzles[1].x) * 0.5,
          y: (nozzles[0].y + nozzles[1].y) * 0.5 + 4,
          age: 0,
          turbo: r.flamePower > 1.15,
          power: r.flamePower,
        });
        if (r.jetTrail.length > 26) r.jetTrail.shift();
      }
    }

    // Universal environmental motes (sky pollen / factory steam embers / space stardust)
    for (const em of envMotes) {
      em.phase += dt * 2.4;
      em.x -= (player.vx * 0.1 + em.speed) * dt;
      em.y += (currentLevel.theme === "factory" ? -28 : em.drift) * dt;
      if (em.x < -30) {
        em.x = view.worldW + 40;
        em.y = CEILING_Y + Math.random() * (GROUND_Y - CEILING_Y);
      }
      if (em.y < CEILING_Y + 8) em.y = GROUND_Y - 12;
      if (em.y > GROUND_Y - 8) em.y = CEILING_Y + 12;
    }

    // Ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.life += dt;
      if (rp.life >= rp.maxLife) {
        ripples.splice(i, 1);
        continue;
      }
      const t = rp.life / rp.maxLife;
      rp.radius = lerp(rp.radius, rp.maxRadius, t * 0.45);
    }

    // Confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        confetti.splice(i, 1);
        continue;
      }
      c.vy += 460 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.rotSpeed * dt;
    }

    screenShake = Math.max(0, screenShake - dt * 11);
  }

  function updateDemoFlight(dt) {
    // Showcase smooth transitions between flying, accelerating & falling behind start screen
    const demoVx = 285 + Math.sin(globalTime * 0.75) * 95;
    player.vx = demoVx;
    player.x += demoVx * dt;
    player.y = 345 + Math.sin(globalTime * 1.45) * 68;
    player.vy = Math.cos(globalTime * 1.45) * 145;
    player.grounded = false;
    player.thrusting = player.vy < 45;
    player.boosting = Math.sin(globalTime * 0.75) > 0.62;
    updateRacerAnimation(player, dt);
    if (player.flamePower > 0.12) spawnExhaust(player, dt, player.flamePower);
    else spawnIdleSmokeWisp(player);

    rivals.forEach((r, idx) => {
      r.vx = demoVx - 10 + idx * 14;
      r.x += r.vx * dt;
      r.y = 240 + idx * 195 + Math.sin(globalTime * (1.35 + idx * 0.25) + idx * 2) * 48;
      r.vy = Math.cos(globalTime * (1.35 + idx * 0.25) + idx * 2) * 110;
      r.grounded = false;
      r.thrusting = r.vy < 35;
      r.boosting = false;
      updateRacerAnimation(r, dt);
      if (r.flamePower > 0.12) spawnExhaust(r, dt, r.flamePower);
      else spawnIdleSmokeWisp(r);
    });

    cameraX = player.x - view.worldW * 0.32;
    // Seamlessly loop rings during demo cruise
    if (player.x > FINISH_X - 2400) {
      resetWorld(true);
    }
    updateScarfTrails(false);
    updateAmbientEffects(dt);
  }

  function update(dt) {
    globalTime += dt;

    if (state === STATE.START || state === STATE.LEVEL_SELECT) {
      updateDemoFlight(dt);
      return;
    }

    if (state === STATE.PAUSED) {
      return;
    }

    if (state === STATE.COUNTDOWN) {
      countdownTimer -= dt;
      if (countdownTimer > 1.7) {
        if (lastCountdownLabel !== "3") {
          lastCountdownLabel = "3";
          showCountdownStep("3", false);
          sound.playBeep(440, 0.14);
        }
      } else if (countdownTimer > 0.9) {
        if (lastCountdownLabel !== "2") {
          lastCountdownLabel = "2";
          showCountdownStep("2", false);
          sound.playBeep(440, 0.14);
        }
      } else if (countdownTimer > 0.1) {
        if (lastCountdownLabel !== "1") {
          lastCountdownLabel = "1";
          showCountdownStep("1", false);
          sound.playBeep(440, 0.14);
        }
      } else if (countdownTimer <= 0) {
        state = STATE.PLAYING;
        showCountdownStep("GO!", true);
        sound.playBeep(880, 0.28, 0.13);
        hintTimer = currentLevelIndex === 0 ? 5.2 : 3.8;
        hintToastEl.textContent =
          currentLevelIndex === 0
            ? "Hold Space / Click to fly • Follow the sky path & watch your fuel"
            : `Level ${currentLevel.number}: ${currentLevel.name} — Dodge hazards!`;
        hintToastEl.classList.remove("hidden");
        hintToastEl.style.opacity = "1";
        setOverlayVisibility();
        clearCountdownTimeout();
        countdownHideTimeout = window.setTimeout(() => {
          countdownHideTimeout = null;
          if (state === STATE.PLAYING) countdownEl.classList.add("hidden");
        }, 720);
      }

      // Pre-launch idle animation (with revving flame if player holds thrust)
      player.thrusting = isThrusting();
      player.boosting = false;
      updateRacerAnimation(player, dt, "idle");
      rivals.forEach((r) => {
        r.thrusting = false;
        r.boosting = false;
        updateRacerAnimation(r, dt, "idle");
      });
      if (player.flamePower > 0.12) {
        spawnExhaust(player, dt, player.flamePower * 0.65);
      } else {
        spawnIdleSmokeWisp(player);
      }
      cameraX = lerp(cameraX, player.x - Math.min(view.worldW * 0.28, 300), 1 - Math.exp(-6 * dt));
      updateScarfTrails(false);
      updateAmbientEffects(dt);
      return;
    }

    if (state === STATE.PLAYING) {
      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - dt);
        screenShake = Math.max(0, screenShake - dt * 10);
        return;
      }

      raceTime += dt;
      timeLeft = Math.max(0, timeLeft - dt);

      // Final 5-second countdown urgency ticks
      if (timeLeft <= 5 && timeLeft > 0) {
        const secCeil = Math.ceil(timeLeft);
        if (secCeil !== lastUrgentSecond) {
          lastUrgentSecond = secCeil;
          sound.playBeep(secCeil <= 2 ? 780 : 580, 0.08, 0.06, "triangle");
        }
      } else if (timeLeft > 5) {
        lastUrgentSecond = -1;
      }

      if (timeLeft <= 0) {
        finishRace("timeout");
        return;
      }

      updatePlayer(dt);
      if (state !== STATE.PLAYING) return;
      updateRivals(dt);

      const leadOffset = cpMissedActive
        ? Math.min(view.worldW * 0.56, 640)
        : Math.min(view.worldW * 0.28, 320);
      const targetCamX = player.x - leadOffset;
      cameraX = lerp(cameraX, targetCamX, 1 - Math.exp(-9 * dt));

      if (hintTimer > 0) {
        hintTimer -= dt;
        if (hintTimer < 0.6) {
          hintToastEl.style.opacity = String(Math.max(0, hintTimer / 0.6));
        }
        if (hintTimer <= 0) {
          hintToastEl.classList.add("hidden");
        }
      }

      updateScarfTrails(false);
      updateAmbientEffects(dt);
      updateHUD();
      return;
    }

    if (state === STATE.LEVEL_COMPLETE || state === STATE.GAME_OVER) {
      // Graceful post-finish coast with air drag & ground braking friction
      player.thrusting = false;
      player.boosting = false;
      const coastDragP = player.grounded ? 3.2 : 1.15;
      player.vx *= Math.exp(-coastDragP * dt);
      if (player.vx < 8) player.vx = 0;
      player.x += player.vx * dt;
      stepVerticalPhysics(player, 0, dt);
      applyBoundaries(player, dt, false, false);
      updateRacerAnimation(player, dt, player.grounded && player.vx < 85 ? "idle" : null);

      for (const r of rivals) {
        r.thrusting = false;
        r.boosting = false;
        const coastDragR = r.grounded ? 3.2 : 1.15;
        r.vx *= Math.exp(-coastDragR * dt);
        if (r.vx < 8) r.vx = 0;
        r.x += r.vx * dt;
        stepVerticalPhysics(r, 0, dt);
        applyBoundaries(r, dt, false, false);
        updateRacerAnimation(r, dt, r.grounded && r.vx < 85 ? "idle" : null);
      }

      cameraX = lerp(cameraX, player.x - view.worldW * 0.36, 1 - Math.exp(-3 * dt));
      updateScarfTrails(false);
      updateAmbientEffects(dt);
    }
  }

  // ---------------------------------------------------------------------------
  // HUD Updates (Dirty-checked to avoid redundant layout/DOM writes)
  // ---------------------------------------------------------------------------
  const hudCache = {
    rank: -1,
    time: "",
    score: -1,
    dist: -1,
    speed: -1,
    fuel: -1,
    boost: -1,
    cp: "",
    smooth: "",
  };

  function updateHUD() {
    const rank = getPlayerRank();
    if (rank !== hudCache.rank) {
      hudCache.rank = rank;
      hudRankEl.innerHTML = `${rank}<small>${ordinal(rank)}</small>`;
    }

    // Countdown race timer with urgency states
    const timeStr = formatTime(timeLeft);
    if (timeStr !== hudCache.time) {
      hudCache.time = timeStr;
      hudTimeEl.textContent = timeStr;
    }
    timerPillEl.classList.toggle("bonus", timerBonusFlash > 0);
    timerPillEl.classList.toggle("critical", timerBonusFlash <= 0 && timeLeft <= 10);
    timerPillEl.classList.toggle("warn", timerBonusFlash <= 0 && timeLeft > 10 && timeLeft <= 20);

    // Live racing score & smooth flight badge
    if (score !== hudCache.score) {
      hudCache.score = score;
      hudScoreEl.textContent = score.toLocaleString();
    }
    scorePillEl.classList.toggle("bump", scoreBumpTimer > 0);
    const showSmooth = state === STATE.PLAYING && smoothStreakSec >= 2.0;
    hudSmoothChipEl.classList.toggle("hidden", !showSmooth);
    if (showSmooth) {
      const m = getSmoothMultiplier();
      const smoothTxt = `SMOOTH ×${m.toFixed(2).replace(/\.00$/, "")}`;
      if (smoothTxt !== hudCache.smooth) {
        hudCache.smooth = smoothTxt;
        hudSmoothChipEl.textContent = smoothTxt;
      }
    }

    const meters = clamp(Math.round(player.x / PIXELS_PER_METER), 0, RACE_DISTANCE_M);
    if (meters !== hudCache.dist) {
      hudCache.dist = meters;
      hudDistanceEl.textContent = `${meters} m`;
    }

    const pct = clamp((player.x / FINISH_X) * 100, 0, 100);
    trackFillEl.style.width = `${pct.toFixed(2)}%`;
    playerMarkerEl.style.left = `${pct.toFixed(2)}%`;

    rivals.forEach((r, idx) => {
      const rPct = clamp((r.x / FINISH_X) * 100, 0, 100);
      rivalMarkerEls[idx].style.left = `${rPct.toFixed(2)}%`;
    });

    const speedKmh = Math.max(0, Math.round(player.vx * 0.145));
    if (speedKmh !== hudCache.speed) {
      hudCache.speed = speedKmh;
      hudSpeedEl.textContent = String(speedKmh);
    }

    const boostPct = clamp(player.boostEnergy, 0, 100);
    const boostRound = Math.round(boostPct);
    if (boostRound !== hudCache.boost) {
      hudCache.boost = boostRound;
      boostFillEl.style.width = `${boostRound}%`;
    }
    boostPillEl.classList.toggle("ready", boostPct >= 16);
    touchBoostBtn.classList.toggle("depleted", boostPct < 16 || player.fuelEmpty);

    // Fuel meter & low/empty warning state
    const fuelPct = clamp(player.fuel, 0, MAX_FUEL);
    fuelFillEl.style.width = `${fuelPct}%`;
    hudFuelPctEl.textContent = `${Math.round(fuelPct)}%`;

    const isEmpty = player.fuelEmpty;
    const isLow = !isEmpty && fuelPct <= LOW_FUEL_THRESHOLD;
    const isMedium = !isEmpty && !isLow && fuelPct <= 50;

    fuelPillEl.classList.toggle("empty", isEmpty);
    fuelPillEl.classList.toggle("low", isLow);
    fuelPillEl.classList.toggle("medium", isMedium);
    fuelPillEl.classList.toggle("refilled", player.fuelRefillFlash > 0);

    const activeWarn = state === STATE.PLAYING && (isEmpty || isLow);
    fuelWarningEl.classList.toggle("hidden", !activeWarn);
    fuelWarningEl.classList.toggle("empty", isEmpty);
    if (isEmpty) {
      const recoverPct = Math.round(clamp((fuelPct / FUEL_RESTART_THRESHOLD) * 100, 0, 100));
      fuelWarningTextEl.textContent = `OUT OF FUEL • RECHARGING ${recoverPct}%`;
    } else if (isLow) {
      fuelWarningTextEl.textContent = "LOW FUEL — FIND A REFILL STATION";
    }

    fuelVignetteEl.classList.toggle("empty", state === STATE.PLAYING && isEmpty);
    fuelVignetteEl.classList.toggle("low", state === STATE.PLAYING && isLow);

    // Checkpoint progress & track-bar pips
    hudCheckpointsEl.textContent = `${nextCheckpointIndex}/${checkpoints.length}`;
    cpPillEl.classList.toggle("flash", cpFlashTimer > 0);
    cpPillEl.classList.toggle("missed", cpMissedActive);

    checkpoints.forEach((cp, idx) => {
      const pip = checkpointPipEls[idx];
      if (!pip) return;
      pip.classList.toggle("done", cp.activated);
      pip.classList.toggle("missed", !cp.activated && cp.missed);
      pip.classList.toggle("next", !cp.activated && !cp.missed && idx === nextCheckpointIndex);
    });

    const showCpBanner = state === STATE.PLAYING && cpMissedActive && nextCheckpointIndex < checkpoints.length;
    cpBannerEl.classList.toggle("hidden", !showCpBanner);
    if (showCpBanner) {
      cpBannerTextEl.textContent = `MISSED CP ${nextCheckpointIndex + 1} — HOLD ← TO GO BACK`;
    }

    // Shield integrity & impact vignette
    shieldIconEls.forEach((el, idx) => {
      const alive = idx < player.hp;
      el.classList.toggle("active", alive && player.hp > 1);
      el.classList.toggle("danger", alive && player.hp === 1);
    });
    hudShieldsEl.setAttribute("aria-label", `Shields remaining: ${player.hp}`);
    shieldPillEl.classList.toggle("hit", player.damageFlashTimer > 0);
    damageVignetteEl.classList.toggle("flash", state === STATE.PLAYING && damageVignetteTimer > 0);
  }

  // ---------------------------------------------------------------------------
  // Rendering Pipeline (Cached gradients for smooth desktop 60–144 FPS)
  // ---------------------------------------------------------------------------
  let cachedSkyGrad = null;
  let cachedSkyKey = "";

  function getCachedSkyGrad() {
    const key = `${currentLevelIndex}:${Math.round(view.cssH)}`;
    if (cachedSkyGrad && cachedSkyKey === key) return cachedSkyGrad;
    const skyColors = currentLevel.sky;
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, skyColors[0]);
    g.addColorStop(0.46, skyColors[1]);
    g.addColorStop(0.76, skyColors[2]);
    g.addColorStop(0.88, skyColors[3]);
    g.addColorStop(1, skyColors[4]);
    cachedSkyGrad = g;
    cachedSkyKey = key;
    return g;
  }

  function render() {
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

    // Fill outer background gradient (cached per level/height)
    ctx.fillStyle = getCachedSkyGrad();
    ctx.fillRect(0, 0, view.cssW, view.cssH);

    // Transform into logical world coordinates with subtle screen shake
    const sx = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 2 : 0;
    const sy = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 2 : 0;
    ctx.translate(view.originX + sx, view.originY + sy);
    ctx.scale(view.scale, view.scale);

    if (currentLevel.theme === "factory") {
      drawFactoryBackground();
    } else if (currentLevel.theme === "neon") {
      drawNeonCityBackground();
    } else if (currentLevel.theme === "storm") {
      drawStormBackground();
    } else if (currentLevel.theme === "space") {
      drawSpaceBackground();
    } else {
      drawSkyAndSun();
      drawClouds();
      drawMountains();
      drawMesasAndTurbines();
    }
    drawBackgroundPylons();
    drawCeilingBoundary();
    drawGantry(0, "START");
    drawGantry(FINISH_X, "FINISH");
    drawBoostRings(false); // Back half of ring ellipses
    drawGroundBoundary();
    drawPlatforms();
    drawFuelStations();
    drawFlightPathGuide();
    drawCheckpoints(false);
    drawObstacles();
    drawRacerShadows();
    drawParticles();

    // Draw rivals behind player so player stands out crisply
    for (const r of rivals) {
      drawRacer(r);
    }
    drawRacer(player);

    // Draw front half of boost rings & checkpoint front pylons for depth
    drawBoostRings(true);
    drawCheckpoints(true);

    drawRipples();
    drawExplosions();
    drawSpeedLines();
    if (currentLevel.theme === "neon") {
      drawNeonMotes();
    } else if (currentLevel.theme === "storm") {
      drawRainAndLightning();
      drawWindHUD();
    } else {
      drawEnvMotes();
    }
    drawCheckpointIndicator();
    drawFloatingTexts();
    drawConfetti();

    ctx.restore();
  }

  function drawSpaceBackground() {
    // Deep cosmic nebula backdrop
    const bg = ctx.createLinearGradient(0, CEILING_Y, 0, GROUND_Y);
    bg.addColorStop(0, "#02010a");
    bg.addColorStop(0.5, "#0d0629");
    bg.addColorStop(1, "#180b3d");
    ctx.fillStyle = bg;
    ctx.fillRect(-40, CEILING_Y, view.worldW + 80, GROUND_Y - CEILING_Y);

    // Soft swirling glowing nebula clouds
    const nebulae = [
      { x: view.worldW * 0.25, y: 260, r: 260, c: "rgba(168, 85, 247, 0.22)" },
      { x: view.worldW * 0.72, y: 410, r: 280, c: "rgba(34, 211, 238, 0.16)" },
      { x: view.worldW * 0.52, y: 205, r: 210, c: "rgba(244, 114, 182, 0.16)" },
    ];
    for (const n of nebulae) {
      const grad = ctx.createRadialGradient(n.x, n.y, 12, n.x, n.y, n.r);
      grad.addColorStop(0, n.c);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parallax twinkling multi-tint starfield
    const wrapW = Math.max(2200, view.worldW + 260);
    for (const s of spaceStars) {
      const sx = ((s.x - cameraX * s.speed) % wrapW + wrapW) % wrapW - 80;
      const alpha = 0.32 + Math.sin(globalTime * 2.6 + s.twinkle) * 0.42;
      ctx.globalAlpha = Math.max(0.12, alpha);
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Occasional shooting stars streaking across the cosmos
    for (const ss of shootingStars) {
      const t = ss.life / ss.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      const g = ctx.createLinearGradient(ss.x, ss.y, ss.x - ss.vx * 0.16, ss.y - ss.vy * 0.16);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ss.x, ss.y);
      ctx.lineTo(ss.x - ss.vx * 0.16, ss.y - ss.vy * 0.16);
      ctx.stroke();
      ctx.restore();
    }

    // Majestic ringed gas giant planet (far parallax)
    const pX = ((view.worldW * 0.78 - cameraX * 0.03) % 2400 + 2400) % 2400 - 120;
    const pY = 250;
    ctx.save();
    ctx.translate(pX, pY);
    const pGlow = ctx.createRadialGradient(0, 0, 56, 0, 0, 148);
    pGlow.addColorStop(0, "rgba(192, 132, 252, 0.34)");
    pGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = pGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 148, 0, Math.PI * 2);
    ctx.fill();

    // Back ring half
    ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, 128, 30, -0.22, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Planet body with atmospheric bands
    const pGrad = ctx.createLinearGradient(-56, -56, 56, 56);
    pGrad.addColorStop(0, "#e879f9");
    pGrad.addColorStop(0.45, "#6366f1");
    pGrad.addColorStop(1, "#1e1b4b");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();

    // Front glowing ring arc
    ctx.strokeStyle = "rgba(224, 242, 254, 0.72)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, 128, 30, -0.22, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    // Distant icy cyan moon
    const mX = ((view.worldW * 0.24 - cameraX * 0.045) % 2400 + 2400) % 2400 - 80;
    const mY = 445;
    ctx.save();
    ctx.translate(mX, mY);
    const mGrad = ctx.createRadialGradient(-10, -12, 4, 0, 0, 42);
    mGrad.addColorStop(0, "#e0f2fe");
    mGrad.addColorStop(0.5, "#38bdf8");
    mGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Drifting orbital space stations with solar arrays & rotating docking rings
    for (const st of spaceStations) {
      const sx = ((st.x - cameraX * 0.14) % 2800 + 2800) % 2800 - 180;
      if (sx < -160 || sx > view.worldW + 160) continue;
      ctx.save();
      ctx.translate(sx, st.y);
      ctx.scale(st.scale, st.scale);

      // Solar panel wings
      ctx.fillStyle = "#1d4ed8";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.6;
      ctx.fillRect(-74, -8, 42, 16);
      ctx.strokeRect(-74, -8, 42, 16);
      ctx.fillRect(32, -8, 42, 16);
      ctx.strokeRect(32, -8, 42, 16);

      // Rotating central habitat ring
      ctx.save();
      ctx.rotate(st.rot);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#22d3ee";
      ctx.beginPath();
      ctx.arc(26, 0, 3.2, 0, Math.PI * 2);
      ctx.arc(-26, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Core docking pod + blinking beacon
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      const blink = Math.sin(globalTime * 5 + st.x) > 0;
      ctx.fillStyle = blink ? "#f472b6" : "#4c1d95";
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawStormBackground() {
    // Brooding electric storm gradient
    const sky = ctx.createLinearGradient(0, CEILING_Y, 0, GROUND_Y);
    sky.addColorStop(0, "#0b111c");
    sky.addColorStop(0.45, "#19293d");
    sky.addColorStop(0.84, "#243b4f");
    sky.addColorStop(1, "#0f1c29");
    ctx.fillStyle = sky;
    ctx.fillRect(-40, CEILING_Y, view.worldW + 80, GROUND_Y - CEILING_Y);

    // Subtle lightning illumination behind distant peaks
    if (lightningFlash > 0) {
      ctx.fillStyle = `rgba(186, 230, 253, ${lightningFlash * 0.28})`;
      ctx.fillRect(-40, CEILING_Y, view.worldW + 80, GROUND_Y - CEILING_Y);
    }

    // Distant jagged stormy peaks
    const totalSpan = 18 * 185;
    const parallax = cameraX * 0.14;
    const baseY = GROUND_Y - 12;
    ctx.fillStyle = "#101b29";
    ctx.beginPath();
    for (let repeat = -1; repeat <= 2; repeat++) {
      for (const pk of farPeaks) {
        const x = pk.offset + repeat * totalSpan - (parallax % totalSpan);
        if (x + pk.w < -160 || x - pk.w > view.worldW + 160) continue;
        ctx.moveTo(x - pk.w * 0.5, baseY);
        ctx.lineTo(x, baseY - pk.h * 0.9);
        ctx.lineTo(x + pk.w * 0.5, baseY);
        ctx.closePath();
      }
    }
    ctx.fill();

    // Sweeping horizontal wind current ribbons across the sky
    ctx.save();
    for (const ws of windStreaks) {
      const ang = Math.atan2(windY * 0.25, windX - 180);
      ctx.strokeStyle = `rgba(186, 230, 253, ${ws.alpha})`;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ws.x, ws.y);
      ctx.lineTo(ws.x + Math.cos(ang) * ws.len, ws.y + Math.sin(ang) * ws.len * 0.35);
      ctx.stroke();
    }
    ctx.restore();

    // Heavy billowing dark storm cloud canopy
    const wrapW = Math.max(2400, view.worldW + 600);
    for (const sc of stormClouds) {
      const sx = ((sc.x - cameraX * 0.12) % wrapW + wrapW) % wrapW - 220;
      ctx.save();
      ctx.translate(sx, sc.y);
      ctx.scale(sc.scale, sc.scale);

      ctx.fillStyle = lightningFlash > 0.25 ? "#334b68" : sc.shade;
      ctx.beginPath();
      ctx.arc(-44, 0, 36, 0, Math.PI * 2);
      ctx.arc(0, -14, 48, 0, Math.PI * 2);
      ctx.arc(46, -2, 34, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dark belly shadow
      ctx.fillStyle = "rgba(5, 10, 18, 0.55)";
      ctx.beginPath();
      ctx.roundRect(-72, 6, 144, 24, 12);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRainAndLightning() {
    // Branching jagged lightning bolt
    if (lightningBolt && lightningFlash > 0.08) {
      const drawPoly = (pts, width, color) => {
        if (pts.length < 2) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(pts[0].x - cameraX, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x - cameraX, pts[i].y);
        }
        ctx.stroke();
      };
      ctx.save();
      ctx.globalAlpha = lightningFlash;
      drawPoly(lightningBolt.pts, 11, "rgba(125, 211, 252, 0.52)");
      drawPoly(lightningBolt.pts, 3.6, "#ffffff");
      if (lightningBolt.branch.length > 1) {
        drawPoly(lightningBolt.branch, 6, "rgba(125, 211, 252, 0.4)");
        drawPoly(lightningBolt.branch, 2, "#f0f9ff");
      }
      ctx.restore();
    }

    // Slanted driving rain streaks reacting to live wind direction
    const slantX = (-180 + windX * 1.1) * 0.025;
    ctx.save();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    for (const drop of rainDrops) {
      ctx.globalAlpha = drop.alpha;
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x + slantX, drop.y + drop.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWindHUD() {
    if (state !== STATE.PLAYING) return;
    const strength = Math.hypot(windX, windY);
    const angle = Math.atan2(windY, windX);
    const kmh = Math.round(strength * 0.24);
    const x = view.worldW - 92;
    const y = CEILING_Y + 42;

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(11, 25, 42, 0.78)";
    ctx.beginPath();
    ctx.roundRect(-64, -18, 128, 36, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.65)";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Rotating live wind direction arrow
    ctx.save();
    ctx.translate(-38, 0);
    ctx.rotate(angle);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "900 11px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`WIND ${kmh} km/h`, -20, 0.5);
    ctx.restore();
  }

  function drawNeonCityBackground() {
    // Deep twilight-to-magenta neon haze
    const haze = ctx.createLinearGradient(0, CEILING_Y, 0, GROUND_Y);
    haze.addColorStop(0, "#090418");
    haze.addColorStop(0.5, "#1d0b3a");
    haze.addColorStop(0.84, "#4a145c");
    haze.addColorStop(1, "#1e0c36");
    ctx.fillStyle = haze;
    ctx.fillRect(-40, CEILING_Y, view.worldW + 80, GROUND_Y - CEILING_Y);

    // Twinkling night sky stars
    for (const s of nightStars) {
      const sx = ((s.x - cameraX * 0.03) % (view.worldW + 180) + (view.worldW + 180)) % (view.worldW + 180) - 90;
      const alpha = 0.35 + Math.sin(globalTime * 2.4 + s.twinkle) * 0.35;
      ctx.fillStyle = `rgba(224, 242, 254, ${Math.max(0.1, alpha)})`;
      ctx.beginPath();
      ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing cyber crescent moon
    const moonX = view.worldW * 0.78;
    const moonY = 175;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 145);
    moonGlow.addColorStop(0, "rgba(244, 114, 182, 0.52)");
    moonGlow.addColorStop(0.45, "rgba(56, 189, 248, 0.22)");
    moonGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 145, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fce7f3";
    ctx.beginPath();
    ctx.arc(moonX, moonY, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#160830";
    ctx.beginPath();
    ctx.arc(moonX - 11, moonY - 7, 30, 0, Math.PI * 2);
    ctx.fill();

    // Far parallax glowing skyscraper silhouettes
    const farSpan = cityFarTowers.length * 145;
    const farPar = cameraX * 0.14;
    for (let rep = -1; rep <= 2; rep++) {
      for (const t of cityFarTowers) {
        const sx = t.x + rep * farSpan - (farPar % farSpan);
        if (sx + t.w < -120 || sx > view.worldW + 120) continue;
        const topY = GROUND_Y - t.h;

        ctx.fillStyle = "#110826";
        ctx.fillRect(sx, topY, t.w, t.h);

        // Glowing neon roofline rim
        ctx.fillStyle = t.neon;
        ctx.globalAlpha = 0.75;
        ctx.fillRect(sx, topY, t.w, 3);
        ctx.globalAlpha = 1;

        // Antenna spire with blinking warning light
        if (t.hasSpire) {
          ctx.fillStyle = "#4c1d95";
          ctx.fillRect(sx + t.w * 0.5 - 1.5, topY - 34, 3, 34);
          const blink = Math.sin(globalTime * 4 + t.seed * 10) > 0.2;
          ctx.fillStyle = blink ? "#fb7185" : "#4c1d95";
          ctx.beginPath();
          ctx.arc(sx + t.w * 0.5, topY - 35, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Lit distant window rows
        ctx.fillStyle = t.neon;
        for (let wy = topY + 18; wy < GROUND_Y - 18; wy += 18) {
          for (let wx = sx + 12; wx < sx + t.w - 14; wx += 18) {
            if (((wx * 7 + wy * 13) & 3) === 0) continue;
            ctx.globalAlpha = 0.18 + ((wx + wy) % 3) * 0.08;
            ctx.fillRect(wx, wy, 9, 6);
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    // Aerial futuristic traffic light streaks between towers
    for (const tr of neonTraffic) {
      const sx = ((tr.x - cameraX * 0.22) % 2400 + 2400) % 2400 - 120;
      if (sx < -120 || sx > view.worldW + 120) continue;
      ctx.save();
      ctx.globalAlpha = 0.6;
      const g = ctx.createLinearGradient(sx, tr.y, sx - tr.len, tr.y);
      g.addColorStop(0, tr.color);
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sx, tr.y);
      ctx.lineTo(sx - tr.len, tr.y);
      ctx.stroke();
      ctx.restore();
    }

    // Near parallax neon towers with animated holographic advertisements
    const nearSpan = cityNearTowers.length * 210;
    const nearPar = cameraX * 0.3;
    for (let rep = -1; rep <= 2; rep++) {
      for (const t of cityNearTowers) {
        const sx = t.x + rep * nearSpan - (nearPar % nearSpan);
        if (sx + t.w < -160 || sx > view.worldW + 160) continue;
        const topY = GROUND_Y - t.h;

        // Tower facade
        const bGrad = ctx.createLinearGradient(sx, topY, sx, GROUND_Y);
        bGrad.addColorStop(0, "#1c0f38");
        bGrad.addColorStop(1, "#0d061f");
        ctx.fillStyle = bGrad;
        ctx.fillRect(sx, topY, t.w, t.h);

        // Glowing neon vertical edge strips
        ctx.fillStyle = t.neon;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(sx, topY, 3, t.h);
        ctx.fillRect(sx + t.w - 3, topY, 3, t.h);
        ctx.fillRect(sx, topY, t.w, 3);
        ctx.globalAlpha = 1;

        // Animated holographic billboard advertisement
        if (t.hasAd && t.h > 140) {
          const adX = sx + (t.w - t.adW) * 0.5;
          const adY = topY + t.adOffsetY;
          const flicker = 0.78 + Math.sin(globalTime * 5 + t.x * 0.04) * 0.2;

          ctx.save();
          // Outer neon halo
          ctx.fillStyle = t.neon;
          ctx.globalAlpha = 0.22 * flicker;
          ctx.beginPath();
          ctx.roundRect(adX - 8, adY - 8, t.adW + 16, t.adH + 16, 10);
          ctx.fill();

          // Dark glass screen
          ctx.globalAlpha = 0.94;
          ctx.fillStyle = "#090418";
          ctx.beginPath();
          ctx.roundRect(adX, adY, t.adW, t.adH, 6);
          ctx.fill();
          ctx.strokeStyle = t.neon;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Animated horizontal scanline
          const scanY = adY + 4 + ((globalTime * 36 + t.x) % (t.adH - 8));
          ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
          ctx.fillRect(adX + 4, scanY, t.adW - 8, 2);

          // Glowing cyber ad lettering
          ctx.fillStyle = t.neon;
          ctx.globalAlpha = flicker;
          ctx.font = "900 12px Inter, Segoe UI, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(t.adText, adX + t.adW * 0.5, adY + t.adH * 0.5 + 0.5);
          ctx.restore();
        }
      }
    }

    // Vibrant horizon street-level neon glow reflection
    const streetGlow = ctx.createLinearGradient(0, GROUND_Y - 85, 0, GROUND_Y);
    streetGlow.addColorStop(0, "rgba(244, 114, 182, 0)");
    streetGlow.addColorStop(1, "rgba(34, 211, 238, 0.28)");
    ctx.fillStyle = streetGlow;
    ctx.fillRect(-40, GROUND_Y - 85, view.worldW + 80, 85);
  }

  function drawNeonMotes() {
    ctx.save();
    for (const m of neonMotes) {
      const alpha = 0.35 + Math.sin(m.phase) * 0.35;
      ctx.globalAlpha = Math.max(0.08, alpha);
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFactoryBackground() {
    // Vaulted metallic interior wall paneling
    const wallGrad = ctx.createLinearGradient(0, CEILING_Y, 0, GROUND_Y);
    wallGrad.addColorStop(0, "#101926");
    wallGrad.addColorStop(0.5, "#1f2b3d");
    wallGrad.addColorStop(1, "#18212e");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(-40, CEILING_Y, view.worldW + 80, GROUND_Y - CEILING_Y);

    // Repeating steel structural wall bays + diagonal skylight shafts
    const bayW = 260;
    const bayOffset = ((cameraX * 0.22) % bayW + bayW) % bayW;
    for (let x = -bayOffset - bayW; x < view.worldW + bayW; x += bayW) {
      // Soft diagonal skylight beam from ceiling vent
      const beam = ctx.createLinearGradient(x + 40, CEILING_Y, x + 150, GROUND_Y);
      beam.addColorStop(0, "rgba(125, 211, 252, 0.14)");
      beam.addColorStop(0.6, "rgba(251, 191, 36, 0.05)");
      beam.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x + 25, CEILING_Y);
      ctx.lineTo(x + 115, CEILING_Y);
      ctx.lineTo(x + 210, GROUND_Y);
      ctx.lineTo(x + 95, GROUND_Y);
      ctx.closePath();
      ctx.fill();

      // Vertical steel I-beam column
      ctx.fillStyle = "#121b28";
      ctx.fillRect(x, CEILING_Y, 26, GROUND_Y - CEILING_Y);
      ctx.fillStyle = "#2b3b52";
      ctx.fillRect(x + 5, CEILING_Y, 6, GROUND_Y - CEILING_Y);

      // Amber caution band on column base
      ctx.fillStyle = "#d97706";
      ctx.fillRect(x + 2, GROUND_Y - 78, 22, 16);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(x + 6, GROUND_Y - 78, 6, 16);
      ctx.fillRect(x + 16, GROUND_Y - 78, 6, 16);

      // Recessed horizontal factory window slit
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.fillRect(x + 44, CEILING_Y + 42, 176, 22);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 44, CEILING_Y + 42, 176, 22);
    }

    // Giant slow-turning exhaust fans recessed into back wall
    const span = bgFans.length * 420;
    const parallax = cameraX * 0.34;
    for (let rep = -1; rep <= 1; rep++) {
      for (const bf of bgFans) {
        const sx = bf.x + rep * span - (parallax % span);
        if (sx < -bf.r - 40 || sx > view.worldW + bf.r + 40) continue;
        ctx.save();
        ctx.translate(sx, bf.y);
        // Housing ring
        ctx.fillStyle = "#0b121c";
        ctx.beginPath();
        ctx.arc(0, 0, bf.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 8;
        ctx.stroke();

        // Warm backlight behind blades
        const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, bf.r * 0.9);
        glow.addColorStop(0, "rgba(251, 146, 60, 0.22)");
        glow.addColorStop(1, "rgba(14, 165, 233, 0.08)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, bf.r * 0.9, 0, Math.PI * 2);
        ctx.fill();

        // Rotating blades
        ctx.rotate(bf.phase);
        ctx.fillStyle = "#273549";
        for (let b = 0; b < 5; b++) {
          ctx.rotate((Math.PI * 2) / 5);
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(-15, -bf.r + 8);
          ctx.lineTo(13, -bf.r + 12);
          ctx.lineTo(7, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = "#475569";
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Horizontal industrial conduit pipes + blinking LED telemetry nodes
    [168, 536].forEach((py, idx) => {
      ctx.fillStyle = idx === 0 ? "#2d3b4e" : "#3a404a";
      ctx.fillRect(-40, py, view.worldW + 80, 16);
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(-40, py + 2, view.worldW + 80, 3);
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.fillRect(-40, py + 12, view.worldW + 80, 4);

      const ledStep = 140;
      const ledOff = ((cameraX * 0.45) % ledStep + ledStep) % ledStep;
      for (let x = -ledOff; x < view.worldW + ledStep; x += ledStep) {
        const blink = Math.sin(globalTime * 4 + x * 0.03 + idx * 2) > 0;
        ctx.fillStyle = blink ? (idx === 0 ? "#38bdf8" : "#fbbf24") : "#1e293b";
        ctx.beginPath();
        ctx.arc(x, py + 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function drawPlatforms() {
    if (platforms.length === 0) return;
    for (const p of platforms) {
      const sx = p.x - cameraX;
      if (sx + p.halfW < -80 || sx - p.halfW > view.worldW + 80) continue;
      const left = sx - p.halfW;

      // Drop shadow under catwalk deck
      ctx.fillStyle = "rgba(5, 10, 18, 0.42)";
      ctx.fillRect(left + 4, p.y + p.h, p.w - 8, 12);

      // Brushed steel plate body
      const metal = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      metal.addColorStop(0, "#64748b");
      metal.addColorStop(0.28, "#475569");
      metal.addColorStop(1, "#1e293b");
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.roundRect(left, p.y, p.w, p.h, 6);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Top grippy cyan-steel catwalk rim
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(left + 4, p.y + 1.5, p.w - 8, 4);

      // Diagonal yellow/black hazard warning trim strip
      const stripeW = 14;
      for (let x = left + 10; x < left + p.w - 18; x += stripeW * 2) {
        ctx.fillStyle = "#eab308";
        ctx.fillRect(x, p.y + 9, Math.min(stripeW, left + p.w - 10 - x), 6);
      }

      // Rivets & underside cyan neon indicator strip
      ctx.fillStyle = "rgba(56, 189, 248, 0.65)";
      ctx.fillRect(left + 16, p.y + p.h - 5, p.w - 32, 3);
      ctx.fillStyle = "#cbd5e1";
      for (let rx = left + 18; rx < left + p.w - 12; rx += 36) {
        ctx.beginPath();
        ctx.arc(rx, p.y + p.h - 9, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawSkyAndSun() {
    const sunX = view.worldW * 0.78;
    const sunY = 178;

    // Subtle rotating sunbeams
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(globalTime * 0.035);
    ctx.fillStyle = "rgba(255, 245, 200, 0.055)";
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-42, -980);
      ctx.lineTo(42, -980);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Soft outer halo
    const halo = ctx.createRadialGradient(sunX, sunY, 24, sunX, sunY, 220);
    halo.addColorStop(0, "rgba(255, 251, 224, 0.95)");
    halo.addColorStop(0.28, "rgba(255, 229, 150, 0.48)");
    halo.addColorStop(1, "rgba(255, 210, 120, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 220, 0, Math.PI * 2);
    ctx.fill();

    // Crisp sun disc
    ctx.fillStyle = "#fffbe6";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds() {
    const wrapW = Math.max(2400, view.worldW + 600);
    const activeCount = currentLevel.extraClouds ? clouds.length : 12;
    for (let idx = 0; idx < activeCount; idx++) {
      const c = clouds[idx];
      let sx = ((c.x - cameraX * 0.08) % wrapW + wrapW) % wrapW - 220;
      ctx.save();
      ctx.translate(sx, c.y);
      ctx.scale(c.scale, c.scale);

      // Soft warm shadow base
      ctx.fillStyle = "rgba(205, 228, 246, 0.72)";
      ctx.beginPath();
      ctx.roundRect(-58, -4, 116, 26, 13);
      ctx.fill();

      // Sunlit cloud puffs
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      for (let i = 0; i < c.puffs; i++) {
        const px = -34 + (i / (c.puffs - 1)) * 68;
        const pr = 19 + (i === 1 ? 10 : i % 2 === 0 ? 4 : 7);
        ctx.beginPath();
        ctx.arc(px, -4 - (i === 1 ? 8 : 2), pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawMountains() {
    const totalSpan = 18 * 185;
    const parallax = cameraX * 0.14;
    const baseY = GROUND_Y - 12;

    ctx.fillStyle = "#487fa8";
    ctx.beginPath();
    for (let repeat = -1; repeat <= 2; repeat++) {
      for (const pk of farPeaks) {
        const x = pk.offset + repeat * totalSpan - (parallax % totalSpan);
        if (x + pk.w < -160 || x - pk.w > view.worldW + 160) continue;
        ctx.moveTo(x - pk.w * 0.5, baseY);
        ctx.lineTo(x, baseY - pk.h);
        ctx.lineTo(x + pk.w * 0.5, baseY);
        ctx.closePath();
      }
    }
    ctx.fill();

    // Snowcaps on peaks
    ctx.fillStyle = "rgba(241, 248, 255, 0.65)";
    for (let repeat = -1; repeat <= 2; repeat++) {
      for (const pk of farPeaks) {
        const x = pk.offset + repeat * totalSpan - (parallax % totalSpan);
        if (x + pk.w < -100 || x - pk.w > view.worldW + 100) continue;
        const capH = pk.h * 0.3;
        ctx.beginPath();
        ctx.moveTo(x, baseY - pk.h);
        ctx.lineTo(x - pk.w * 0.15, baseY - pk.h + capH);
        ctx.lineTo(x - pk.w * 0.04, baseY - pk.h + capH * 0.78);
        ctx.lineTo(x + pk.w * 0.06, baseY - pk.h + capH * 1.04);
        ctx.lineTo(x + pk.w * 0.15, baseY - pk.h + capH);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawMesasAndTurbines() {
    const totalSpan = mesas.length * 260;
    const parallax = cameraX * 0.28;
    const baseY = GROUND_Y - 4;

    for (let repeat = -1; repeat <= 2; repeat++) {
      for (const m of mesas) {
        const x = m.x + repeat * totalSpan - (parallax % totalSpan);
        if (x + m.w < -180 || x - m.w > view.worldW + 180) continue;

        // Canyon mesa silhouette
        const topY = baseY - m.h;
        ctx.fillStyle = "#c9855a";
        ctx.beginPath();
        ctx.moveTo(x - m.w * 0.56, baseY);
        ctx.lineTo(x - m.w * 0.38, topY);
        ctx.lineTo(x + m.w * 0.38, topY);
        ctx.lineTo(x + m.w * 0.56, baseY);
        ctx.closePath();
        ctx.fill();

        // Warm sunlit rim
        ctx.fillStyle = "#eab07f";
        ctx.fillRect(x - m.w * 0.38, topY, m.w * 0.76, 8);

        // Sleek white solar-wind turbine
        if (m.hasTurbine) {
          const poleX = x;
          const poleTop = topY - 82;
          ctx.strokeStyle = "#f1f5f9";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(poleX, topY);
          ctx.lineTo(poleX, poleTop);
          ctx.stroke();

          ctx.save();
          ctx.translate(poleX, poleTop);
          ctx.rotate(m.turbinePhase);
          ctx.fillStyle = "#ffffff";
          for (let b = 0; b < 3; b++) {
            ctx.rotate((Math.PI * 2) / 3);
            ctx.beginPath();
            ctx.moveTo(-2, 0);
            ctx.lineTo(0, -34);
            ctx.lineTo(3, 0);
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = "#38bdf8";
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Soft golden atmospheric haze near ground
    const haze = ctx.createLinearGradient(0, GROUND_Y - 110, 0, GROUND_Y);
    haze.addColorStop(0, "rgba(255, 224, 178, 0)");
    haze.addColorStop(1, "rgba(255, 224, 178, 0.35)");
    ctx.fillStyle = haze;
    ctx.fillRect(-40, GROUND_Y - 110, view.worldW + 80, 110);
  }

  function drawBackgroundPylons() {
    const spacing = 100 * PIXELS_PER_METER; // Every 100m
    const first = Math.max(1, Math.floor((cameraX - 200) / spacing));
    const last = Math.min(RACE_DISTANCE_M / 100 - 1, Math.ceil((cameraX + view.worldW + 200) / spacing));

    for (let i = first; i <= last; i++) {
      const sx = i * spacing - cameraX;
      // Tall structural arch pylon connecting ceiling and ground
      ctx.fillStyle = "rgba(15, 39, 68, 0.24)";
      ctx.fillRect(sx - 9, CEILING_Y, 18, GROUND_Y - CEILING_Y);

      ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
      ctx.fillRect(sx - 2, CEILING_Y, 4, GROUND_Y - CEILING_Y);

      // Distance banner
      ctx.fillStyle = "rgba(15, 39, 68, 0.78)";
      ctx.beginPath();
      ctx.roundRect(sx - 34, CEILING_Y + 26, 68, 28, 7);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = "800 13px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${i * 100}m`, sx, CEILING_Y + 40);
    }
  }

  function drawCeilingBoundary() {
    // Upper sky-deck overhang (fills above CEILING_Y cleanly)
    const deckGrad = ctx.createLinearGradient(0, view.worldTop, 0, CEILING_Y);
    deckGrad.addColorStop(0, "#0b1d36");
    deckGrad.addColorStop(0.75, "#153257");
    deckGrad.addColorStop(1, "#224a78");
    ctx.fillStyle = deckGrad;
    ctx.fillRect(-40, view.worldTop - 20, view.worldW + 80, CEILING_Y - view.worldTop + 20);

    // Steel truss zig-zag pattern inside upper beam
    const step = 64;
    const offset = ((cameraX % step) + step) % step;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -offset - step; x < view.worldW + step; x += step) {
      ctx.moveTo(x, CEILING_Y - 38);
      ctx.lineTo(x + step * 0.5, CEILING_Y - 6);
      ctx.lineTo(x + step, CEILING_Y - 38);
    }
    ctx.stroke();

    // Glowing cyan flight-ceiling energy rail
    const nearCeiling = player && player.y < CEILING_Y + 90;
    const railAlpha = nearCeiling ? 0.95 : 0.65;
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(-40, CEILING_Y - 6, view.worldW + 80, 6);
    ctx.fillStyle = `rgba(125, 211, 252, ${railAlpha})`;
    ctx.fillRect(-40, CEILING_Y - 2, view.worldW + 80, 3);

    // Pulsing warning beacons along ceiling rail
    const beaconSpacing = 220;
    const bOffset = ((cameraX % beaconSpacing) + beaconSpacing) % beaconSpacing;
    for (let x = -bOffset; x < view.worldW + beaconSpacing; x += beaconSpacing) {
      const glow = 0.55 + Math.sin(globalTime * 4 + x * 0.02) * 0.35;
      ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
      ctx.beginPath();
      ctx.roundRect(x - 16, CEILING_Y - 12, 32, 6, 3);
      ctx.fill();
    }
  }

  function drawGroundBoundary() {
    // Top runway surface deck
    const deckH = Math.max(180, view.worldBottom - GROUND_Y + 40);
    ctx.fillStyle = "#1f2e45";
    ctx.fillRect(-40, GROUND_Y, view.worldW + 80, deckH);

    // Asphalt/metallic racing strip
    const stripGrad = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 34);
    stripGrad.addColorStop(0, "#475569");
    stripGrad.addColorStop(0.55, "#334155");
    stripGrad.addColorStop(1, "#1e293b");
    ctx.fillStyle = stripGrad;
    ctx.fillRect(-40, GROUND_Y, view.worldW + 80, 34);

    // Crisp white upper boundary lip
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-40, GROUND_Y, view.worldW + 80, 4);

    // Alternating orange-white racing rumble curb
    const curbW = 46;
    const curbOffset = ((cameraX % (curbW * 2)) + curbW * 2) % (curbW * 2);
    for (let x = -curbOffset - curbW * 2; x < view.worldW + curbW * 2; x += curbW) {
      const idx = Math.round((x + cameraX) / curbW);
      ctx.fillStyle = idx % 2 === 0 ? "#ff6b2b" : "#f8fafc";
      ctx.fillRect(x, GROUND_Y + 4, curbW, 8);
    }

    // Center dashed lane markings along runway
    const dashStep = 96;
    const dashOffset = ((cameraX % dashStep) + dashStep) % dashStep;
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    for (let x = -dashOffset - dashStep; x < view.worldW + dashStep; x += dashStep) {
      ctx.fillRect(x, GROUND_Y + 21, 52, 4);
    }

    // Structural concrete girder below the runway
    ctx.fillStyle = "#26364d";
    ctx.fillRect(-40, GROUND_Y + 34, view.worldW + 80, 28);
    ctx.fillStyle = "#162235";
    ctx.fillRect(-40, GROUND_Y + 62, view.worldW + 80, deckH);

    // Diagonal truss piers & glowing amber marker lights
    const pierStep = 240;
    const pierOffset = ((cameraX % pierStep) + pierStep) % pierStep;
    for (let x = -pierOffset - pierStep; x < view.worldW + pierStep; x += pierStep) {
      ctx.fillStyle = "#334866";
      ctx.fillRect(x - 16, GROUND_Y + 62, 32, deckH);
      ctx.fillStyle = "#1f2e45";
      ctx.fillRect(x - 8, GROUND_Y + 62, 16, deckH);

      // Amber edge lamp
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.roundRect(x - 10, GROUND_Y + 44, 20, 6, 3);
      ctx.fill();
    }

    // Painted meter markers along the ground edge
    const tickSpacing = 50 * PIXELS_PER_METER;
    const first = Math.max(0, Math.floor((cameraX - 80) / tickSpacing));
    const last = Math.min(RACE_DISTANCE_M / 50, Math.ceil((cameraX + view.worldW + 80) / tickSpacing));
    ctx.font = "800 12px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = first; i <= last; i++) {
      const sx = i * tickSpacing - cameraX;
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(`${i * 50}m`, sx, GROUND_Y + 49);
    }
  }

  function drawGantry(worldX, label) {
    const sx = worldX - cameraX;
    if (sx < -160 || sx > view.worldW + 160) return;

    const isFinish = label === "FINISH";

    // Checkered vertical ribbon from ceiling to ground
    const sq = 16;
    const rows = Math.ceil((GROUND_Y - CEILING_Y) / sq);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? "#ffffff" : "#0f172a";
        ctx.fillRect(sx - sq + col * sq, CEILING_Y + row * sq, sq, sq);
      }
    }

    // Glowing vertical border trim
    ctx.fillStyle = isFinish ? "#fbbf24" : "#22d3ee";
    ctx.fillRect(sx - sq - 4, CEILING_Y, 4, GROUND_Y - CEILING_Y);
    ctx.fillRect(sx + sq, CEILING_Y, 4, GROUND_Y - CEILING_Y);

    // Overhead header banner
    ctx.fillStyle = isFinish ? "#0f172a" : "#0b2748";
    ctx.beginPath();
    ctx.roundRect(sx - 68, CEILING_Y + 12, 136, 38, 10);
    ctx.fill();
    ctx.strokeStyle = isFinish ? "#fbbf24" : "#38bdf8";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = isFinish ? "#fde047" : "#7dd3fc";
    ctx.font = "900 18px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, sx, CEILING_Y + 31);

    // Ground checkered floor mat
    ctx.fillStyle = isFinish ? "#fbbf24" : "#22d3ee";
    ctx.fillRect(sx - 28, GROUND_Y, 56, 6);
  }

  function drawFuelDropIcon(x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(size * 0.9, -size * 0.1, size * 0.85, size * 0.95, 0, size * 0.95);
    ctx.bezierCurveTo(-size * 0.85, size * 0.95, -size * 0.9, -size * 0.1, 0, -size);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.beginPath();
    ctx.ellipse(-size * 0.25, size * 0.25, size * 0.18, size * 0.3, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFuelStations() {
    for (const st of fuelStations) {
      const sx = st.x - cameraX;
      if (sx < -150 || sx > view.worldW + 150) continue;

      const glow = 0.55 + Math.sin(st.pulse) * 0.28;
      const activeAlpha = st.used ? 0.32 : 1;

      ctx.save();
      ctx.globalAlpha = activeAlpha;

      if (st.type === "ground") {
        const baseY = st.y || GROUND_Y;
        // Vertical translucent emerald refill beam
        if (!st.used) {
          const beam = ctx.createLinearGradient(0, baseY - 145, 0, baseY);
          beam.addColorStop(0, "rgba(16, 185, 129, 0)");
          beam.addColorStop(1, `rgba(52, 211, 153, ${0.28 * glow})`);
          ctx.fillStyle = beam;
          ctx.fillRect(sx - 56, baseY - 145, 112, 145);
        }

        // Pit-stop glowing runway/platform pad
        ctx.fillStyle = "#064e3b";
        ctx.fillRect(sx - 58, baseY - 6, 116, 10);
        ctx.fillStyle = st.used ? "#475569" : "#34d399";
        ctx.fillRect(sx - 50, baseY - 4, 100, 4);

        // Twin support pillars
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(sx - 54, baseY - 108, 10, 104);
        ctx.fillRect(sx + 44, baseY - 108, 10, 104);
        ctx.fillStyle = st.used ? "#64748b" : "#10b981";
        ctx.fillRect(sx - 51, baseY - 102, 4, 94);
        ctx.fillRect(sx + 47, baseY - 102, 4, 94);

        // Overhead canopy sign
        ctx.fillStyle = "#064e3b";
        ctx.beginPath();
        ctx.roundRect(sx - 58, baseY - 134, 116, 30, 8);
        ctx.fill();
        ctx.strokeStyle = st.used ? "#64748b" : "#34d399";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        drawFuelDropIcon(sx - 34, baseY - 119, 8.5, st.used ? "#94a3b8" : "#6ee7b7");
        ctx.fillStyle = st.used ? "#cbd5e1" : "#ecfdf5";
        ctx.font = "900 13px Inter, Segoe UI, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(st.used ? "EMPTY" : "FUEL", sx - 18, baseY - 118.5);
        drawFuelDropIcon(sx + 38, baseY - 119, 8.5, st.used ? "#94a3b8" : "#fde047");

        // Floating animated chevron indicators when ready
        if (!st.used) {
          const bounce = Math.sin(st.pulse * 1.4) * 5;
          ctx.strokeStyle = `rgba(110, 231, 183, ${0.55 + glow * 0.4})`;
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          for (let i = 0; i < 2; i++) {
            const cy = baseY - 40 - i * 18 + bounce;
            ctx.beginPath();
            ctx.moveTo(sx - 12, cy - 6);
            ctx.lineTo(sx, cy + 4);
            ctx.lineTo(sx + 12, cy - 6);
            ctx.stroke();
          }
        }
      } else {
        // Mid-air hovering refuel pod
        const hoverY = st.y + Math.sin(st.pulse) * 12;

        // Soft glowing aura
        if (!st.used) {
          const aura = ctx.createRadialGradient(sx, hoverY, 10, sx, hoverY, 64);
          aura.addColorStop(0, `rgba(52, 211, 153, ${0.42 * glow})`);
          aura.addColorStop(1, "rgba(16, 185, 129, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(sx, hoverY, 64, 0, Math.PI * 2);
          ctx.fill();
        }

        // Orbiting halo ring
        ctx.strokeStyle = st.used ? "#64748b" : "#fde047";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sx, hoverY, 44, 15, Math.sin(st.pulse * 0.5) * 0.25, 0, Math.PI * 2);
        ctx.stroke();

        // Cylindrical emerald fuel canister body
        ctx.fillStyle = st.used ? "#475569" : "#059669";
        ctx.beginPath();
        ctx.roundRect(sx - 21, hoverY - 29, 42, 58, 12);
        ctx.fill();
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Metallic end caps
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.roundRect(sx - 18, hoverY - 33, 36, 9, 4);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(sx - 18, hoverY + 24, 36, 9, 4);
        ctx.fill();

        // Glass window & glowing drop emblem
        ctx.fillStyle = "#022c22";
        ctx.beginPath();
        ctx.roundRect(sx - 13, hoverY - 17, 26, 34, 6);
        ctx.fill();
        drawFuelDropIcon(sx, hoverY, 10, st.used ? "#94a3b8" : "#6ee7b7");
      }

      ctx.restore();
    }
  }

  function drawFlightPathGuide() {
    if (!currentLevel.showFlightPath || checkpoints.length === 0) return;

    const nodes = [
      { x: 0, y: 390 },
      ...checkpoints.map((cp) => ({
        x: cp.x,
        y: cp.baseY + Math.sin(cp.pulse) * (currentLevel.cpHoverAmp || 0),
      })),
      { x: FINISH_X, y: 340 },
    ];

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.setLineDash([12, 18]);
    ctx.lineDashOffset = -globalTime * 46;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x - cameraX, nodes[0].y);
    for (let i = 1; i < nodes.length; i++) {
      const prev = nodes[i - 1];
      const curr = nodes[i];
      const midX = (prev.x + curr.x) * 0.5 - cameraX;
      const midY = (prev.y + curr.y) * 0.5;
      ctx.quadraticCurveTo(prev.x - cameraX, prev.y, midX, midY);
    }
    const last = nodes[nodes.length - 1];
    ctx.lineTo(last.x - cameraX, last.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawObstacles() {
    for (const ob of obstacles) {
      const sx = ob.x - cameraX;
      if (sx < -140 || sx > view.worldW + 140) continue;

      ctx.save();
      if (ob.type === "drone") {
        // Vertical patrol track tether hint
        ctx.strokeStyle = "rgba(239, 68, 68, 0.22)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(sx, ob.baseY - ob.ampY);
        ctx.lineTo(sx, ob.baseY + ob.ampY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.translate(sx, ob.y);

        // Danger aura (bright electric magenta/cyan in Neon City!)
        const isNeonDrone = Boolean(ob.neon);
        const auraCol = isNeonDrone ? "244, 114, 182" : "239, 68, 68";
        const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 48);
        aura.addColorStop(0, `rgba(${auraCol}, 0.5)`);
        aura.addColorStop(1, `rgba(${auraCol}, 0)`);
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fill();

        // Twin spinning rotor blades
        [-22, 22].forEach((rx) => {
          const blurW = 8 + Math.abs(Math.sin(ob.rotorPhase + rx)) * 12;
          ctx.fillStyle = isNeonDrone ? "rgba(34, 211, 238, 0.85)" : "rgba(226, 232, 240, 0.72)";
          ctx.fillRect(rx - blurW, -20, blurW * 2, 3.5);
          ctx.fillStyle = "#334155";
          ctx.fillRect(rx - 3, -17, 6, 10);
        });

        // Armored drone chassis
        ctx.fillStyle = ob.hitFlash > 0 ? "#ffffff" : isNeonDrone ? "#120926" : "#1e293b";
        ctx.beginPath();
        ctx.roundRect(-24, -12, 48, 24, 10);
        ctx.fill();
        ctx.strokeStyle = isNeonDrone ? "#f472b6" : "#ef4444";
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Hazard chevron stripe
        ctx.fillStyle = isNeonDrone ? "#22d3ee" : "#fbbf24";
        ctx.fillRect(-14, 4, 28, 4);

        // Glowing scanner eye
        ctx.fillStyle = isNeonDrone ? "#f472b6" : "#ef4444";
        ctx.beginPath();
        ctx.arc(-8, -2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-9.5, -3.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (ob.type === "barrier") {
        const flicker = 0.74 + Math.sin(ob.pulse) * 0.24;
        const beamH = ob.y2 - ob.y1;
        const lCol = ob.neonColor || "#f87171";

        // Soft glowing laser/plasma field
        const glow = ctx.createLinearGradient(sx - 32, 0, sx + 32, 0);
        glow.addColorStop(0, "rgba(0, 0, 0, 0)");
        glow.addColorStop(0.5, ob.neonColor ? `${ob.neonColor}77` : `rgba(239, 68, 68, ${0.42 * flicker})`);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(sx - 32, ob.y1, 64, beamH);

        // Core neon laser beam
        ctx.globalAlpha = ob.hitFlash > 0 ? 1 : flicker;
        ctx.fillStyle = ob.hitFlash > 0 ? "#ffffff" : lCol;
        ctx.fillRect(sx - 7, ob.y1, 14, beamH);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx - 2.5, ob.y1, 5, beamH);

        // Energy crackling rings along beam
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.lineWidth = 2;
        for (let y = ob.y1 + 26; y < ob.y2 - 20; y += 36) {
          const wob = Math.sin(ob.pulse * 2 + y * 0.08) * 5;
          ctx.beginPath();
          ctx.moveTo(sx - 11 + wob, y);
          ctx.lineTo(sx + 11 + wob, y + 6);
          ctx.stroke();
        }

        // Emitter end-caps
        [ob.y1, ob.y2].forEach((ey, i) => {
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.roundRect(sx - 20, i === 0 ? ey - 10 : ey - 8, 40, 18, 6);
          ctx.fill();
          ctx.fillStyle = ob.neonColor || "#facc15";
          ctx.fillRect(sx - 14, i === 0 ? ey - 6 : ey - 4, 10, 10);
          ctx.fillRect(sx + 4, i === 0 ? ey - 6 : ey - 4, 10, 10);
          ctx.strokeStyle = ob.neonColor || "#ef4444";
          ctx.lineWidth = 2;
          ctx.strokeRect(sx - 20, i === 0 ? ey - 10 : ey - 8, 40, 18);
        });
      } else if (ob.type === "mine") {
        ctx.translate(sx, ob.y);

        // Pulsing danger halo
        const pulse = 0.65 + Math.sin(ob.phase * 2.5) * 0.3;
        const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 42);
        aura.addColorStop(0, `rgba(239, 68, 68, ${0.46 * pulse})`);
        aura.addColorStop(1, "rgba(239, 68, 68, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 42, 0, Math.PI * 2);
        ctx.fill();

        // Rotating spiked teeth ring
        ctx.save();
        ctx.rotate(ob.spin);
        ctx.fillStyle = ob.hitFlash > 0 ? "#ffffff" : "#94a3b8";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.8;
        const spikes = 8;
        for (let i = 0; i < spikes; i++) {
          ctx.rotate((Math.PI * 2) / spikes);
          ctx.beginPath();
          ctx.moveTo(-5, -16);
          ctx.lineTo(0, -29);
          ctx.lineTo(5, -16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();

        // Armored core sphere
        ctx.fillStyle = ob.hitFlash > 0 ? "#ffffff" : "#1f2937";
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Flashing danger beacon core
        ctx.fillStyle = pulse > 0.72 ? "#fef08a" : "#ef4444";
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (ob.type === "piston") {
        // Heavy hydraulic industrial stamper piston
        const h = ob.y2 - ob.y1;
        const headH = 34;
        const headY = ob.fromTop ? ob.y2 - headH : ob.y1;

        // Twin hydraulic guide rods
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(sx - 14, ob.y1, 7, h);
        ctx.fillRect(sx + 7, ob.y1, 7, h);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(sx - 12, ob.y1, 2, h);
        ctx.fillRect(sx + 9, ob.y1, 2, h);

        // Press housing sleeve
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(sx - 20, ob.fromTop ? ob.y1 : ob.y2 - 26, 40, 26);

        // Heavy hazard-striped compression head
        ctx.fillStyle = ob.hitFlash > 0 ? "#ffffff" : "#334155";
        ctx.beginPath();
        ctx.roundRect(sx - ob.halfWidth, headY, ob.halfWidth * 2, headH, 6);
        ctx.fill();
        ctx.strokeStyle = "#f97316";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Caution diagonal bars on piston face
        ctx.fillStyle = "#facc15";
        ctx.fillRect(sx - ob.halfWidth + 5, headY + 10, 10, 14);
        ctx.fillRect(sx + 4, headY + 10, 10, 14);
        // Glowing heated contact edge
        const edgeY = ob.fromTop ? ob.y2 - 5 : ob.y1;
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(sx - ob.halfWidth + 3, edgeY, ob.halfWidth * 2 - 6, 5);
      } else if (ob.type === "fan") {
        // Rotating dangerous industrial turbine fan
        ctx.translate(sx, ob.y);

        // Subtle animated airflow streak lines
        ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
          const offset = ((globalTime * 110 + i * 28) % 60);
          ctx.beginPath();
          ctx.moveTo(-ob.radius - 12 - offset, i * 16);
          ctx.lineTo(-ob.radius - 32 - offset, i * 16);
          ctx.stroke();
        }

        // Danger aura
        const aura = ctx.createRadialGradient(0, 0, ob.radius * 0.4, 0, 0, ob.radius + 16);
        aura.addColorStop(0, "rgba(239, 68, 68, 0.28)");
        aura.addColorStop(1, "rgba(239, 68, 68, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, ob.radius + 16, 0, Math.PI * 2);
        ctx.fill();

        // Spinning sharp turbine blades
        ctx.save();
        ctx.rotate(ob.spin);
        for (let b = 0; b < 4; b++) {
          ctx.rotate(Math.PI * 0.5);
          ctx.fillStyle = ob.hitFlash > 0 ? "#ffffff" : "#cbd5e1";
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-5, 0);
          ctx.lineTo(-10, -ob.radius + 4);
          ctx.lineTo(11, -ob.radius + 9);
          ctx.lineTo(6, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Red danger blade tips
          ctx.fillStyle = "#ef4444";
          ctx.fillRect(-7, -ob.radius + 6, 15, 6);
        }
        ctx.restore();

        // Outer protective hazard ring
        ctx.strokeStyle = ob.hitFlash > 0 ? "#ffffff" : "#f59e0b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, ob.radius + 2, 0, Math.PI * 2);
        ctx.stroke();

        // Central bolted hub
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (ob.type === "asteroid") {
        // Rotating irregular rocky asteroid with craters & subtle sunlit rim
        ctx.translate(sx, ob.y);
        ctx.rotate(ob.spin);

        // Cosmic danger rim halo
        ctx.fillStyle = "rgba(244, 63, 94, 0.16)";
        ctx.beginPath();
        ctx.arc(0, 0, ob.radius + 9, 0, Math.PI * 2);
        ctx.fill();

        const rockGrad = ctx.createRadialGradient(-ob.radius * 0.3, -ob.radius * 0.3, 4, 0, 0, ob.radius);
        rockGrad.addColorStop(0, ob.hitFlash > 0 ? "#ffffff" : "#94a3b8");
        rockGrad.addColorStop(0.55, "#475569");
        rockGrad.addColorStop(1, "#1e293b");
        ctx.fillStyle = rockGrad;
        ctx.strokeStyle = ob.hitFlash > 0 ? "#fde047" : "#0f172a";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ob.verts.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Surface craters
        ctx.fillStyle = "rgba(15, 23, 42, 0.5)";
        ctx.beginPath();
        ctx.arc(-ob.radius * 0.25, -ob.radius * 0.2, ob.radius * 0.22, 0, Math.PI * 2);
        ctx.arc(ob.radius * 0.28, ob.radius * 0.18, ob.radius * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else if (ob.type === "laserGate") {
        // Paired moving laser barriers with a tight glowing gap to thread through
        const topEnd = ob.gapCenter - ob.gapHalf;
        const botStart = ob.gapCenter + ob.gapHalf;
        const col = ob.color || "#f43f5e";
        const drawSeg = (y1, y2) => {
          if (y2 <= y1) return;
          const g = ctx.createLinearGradient(sx - 28, 0, sx + 28, 0);
          g.addColorStop(0, "rgba(0,0,0,0)");
          g.addColorStop(0.5, `${col}77`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.fillRect(sx - 28, y1, 56, y2 - y1);

          ctx.fillStyle = ob.hitFlash > 0 ? "#ffffff" : col;
          ctx.fillRect(sx - 6, y1, 12, y2 - y1);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(sx - 2, y1, 4, y2 - y1);
        };
        drawSeg(CEILING_Y, topEnd);
        drawSeg(botStart, GROUND_Y);

        // Glowing emitter nodes framing the moving gap
        [topEnd, botStart].forEach((ey, i) => {
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.roundRect(sx - 18, i === 0 ? ey - 10 : ey - 4, 36, 14, 5);
          ctx.fill();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(sx, ey + (i === 0 ? -3 : 3), 3.4, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.restore();
    }
  }

  function drawCheckpoints(frontLayer) {
    for (const cp of checkpoints) {
      const sx = cp.x - cameraX;
      if (sx < -140 || sx > view.worldW + 140) continue;

      const hoverY = cp.baseY + Math.sin(cp.pulse) * (currentLevel.cpHoverAmp || 0);
      const topY = hoverY - cp.halfHeight;
      const botY = hoverY + cp.halfHeight;
      const isNext = !cp.activated && cp.index === nextCheckpointIndex;
      const isDone = cp.activated;
      const isMissed = !cp.activated && cp.missed;
      const pulse = 0.65 + Math.sin(cp.pulse * 2.1) * 0.3;

      const mainColor = isDone
        ? "#34d399"
        : isMissed
        ? "#ef4444"
        : cp.lockAnim > 0
        ? "#f87171"
        : isNext
        ? currentLevel.theme === "space"
          ? "#67e8f9"
          : "#fde047"
        : currentLevel.theme === "space"
        ? "#7e22ce"
        : "#64748b";
      const glowColor = isDone
        ? "52, 211, 153"
        : isMissed
        ? "239, 68, 68"
        : isNext
        ? currentLevel.theme === "space"
          ? "103, 232, 249"
          : "253, 224, 71"
        : currentLevel.theme === "space"
        ? "168, 85, 247"
        : "148, 163, 184";

      ctx.save();

      if (!frontLayer) {
        // Subtle vertical ground beacon under the active next checkpoint for effortless sightline
        if (isNext || isMissed) {
          const guide = ctx.createLinearGradient(0, botY, 0, GROUND_Y);
          guide.addColorStop(0, `rgba(${glowColor}, ${0.32 * pulse})`);
          guide.addColorStop(1, `rgba(${glowColor}, 0.04)`);
          ctx.fillStyle = guide;
          ctx.fillRect(sx - 18, botY, 36, Math.max(0, GROUND_Y - botY));
        }

        // Translucent glowing energy gate curtain
        const curtainW = isNext ? 34 : 26;
        const curtainAlpha = isDone
          ? 0.22 + cp.activateAnim * 0.55
          : isMissed
          ? 0.34 * pulse
          : isNext
          ? 0.24 + 0.14 * pulse
          : 0.12;
        const curtain = ctx.createLinearGradient(sx - curtainW, 0, sx + curtainW, 0);
        curtain.addColorStop(0, `rgba(${glowColor}, 0)`);
        curtain.addColorStop(0.5, `rgba(${glowColor}, ${curtainAlpha})`);
        curtain.addColorStop(1, `rgba(${glowColor}, 0)`);
        ctx.fillStyle = curtain;
        ctx.fillRect(sx - curtainW, topY, curtainW * 2, cp.halfHeight * 2);

        // Animated direction chevrons & rising glow sparkles inside active next checkpoint
        if (isNext || isMissed) {
          ctx.strokeStyle = isMissed ? `rgba(254, 202, 202, ${0.8 * pulse})` : `rgba(255, 251, 235, ${0.82 * pulse})`;
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          const dir = isMissed ? -1 : 1;
          const slide = ((cp.pulse * 22) % 24) * dir;
          for (let row = -1; row <= 1; row++) {
            const cy = hoverY + row * 38;
            const cx = sx + slide * 0.5 - dir * 6;
            ctx.beginPath();
            ctx.moveTo(cx - dir * 7, cy - 9);
            ctx.lineTo(cx + dir * 7, cy);
            ctx.lineTo(cx - dir * 7, cy + 9);
            ctx.stroke();
          }

          // Rising energy sparkles within the glowing checkpoint gate
          ctx.fillStyle = isMissed ? "#fecaca" : currentLevel.theme === "space" ? "#a5f3fc" : "#fef08a";
          for (let s = 0; s < 5; s++) {
            const frac = ((globalTime * 0.9 + s * 0.21 + cp.index * 0.3) % 1);
            const sy = botY - frac * (cp.halfHeight * 2);
            const sparkX = sx + Math.sin(globalTime * 4 + s * 2.1) * 14;
            ctx.globalAlpha = Math.sin(frac * Math.PI) * 0.88;
            ctx.beginPath();
            ctx.arc(sparkX, sy, 2.2 + (s % 2), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        // Vertical activation flash beam
        if (cp.activateAnim > 0) {
          ctx.globalAlpha = cp.activateAnim * 0.8;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(sx - 10 * cp.activateAnim, CEILING_Y, 20 * cp.activateAnim, GROUND_Y - CEILING_Y);
          ctx.globalAlpha = 1;
        }

        // Back side energy rail line
        ctx.strokeStyle = `rgba(${glowColor}, ${isNext ? 0.9 : isDone ? 0.72 : 0.42})`;
        ctx.lineWidth = isNext ? 4 : 2.5;
        ctx.beginPath();
        ctx.moveTo(sx - 10, topY);
        ctx.lineTo(sx - 10, botY);
        ctx.stroke();
      } else {
        // Front side glowing rail border
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = isNext ? 4.5 : 3;
        ctx.beginPath();
        ctx.moveTo(sx + 10, topY);
        ctx.lineTo(sx + 10, botY);
        ctx.stroke();

        // Top & bottom floating emitter pylons
        [topY, botY].forEach((py, i) => {
          const isTop = i === 0;
          ctx.save();
          ctx.translate(sx, py);
          if (isNext || isDone || isMissed || cp.activateAnim > 0) {
            const haloR = 30 + cp.activateAnim * 24;
            const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, haloR);
            halo.addColorStop(0, `rgba(${glowColor}, ${0.58 * pulse + cp.activateAnim * 0.4})`);
            halo.addColorStop(1, `rgba(${glowColor}, 0)`);
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(0, 0, haloR, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.roundRect(-22, isTop ? -14 : -4, 44, 18, 7);
          ctx.fill();
          ctx.strokeStyle = mainColor;
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.fillStyle = mainColor;
          ctx.beginPath();
          ctx.roundRect(-12, isTop ? -8 : 2, 24, 6, 3);
          ctx.fill();
          ctx.restore();
        });

        // Numbered floating badge above top pylon
        const badgeY = Math.max(CEILING_Y + 24, topY - 30);
        ctx.fillStyle = isDone
          ? "rgba(6, 78, 59, 0.9)"
          : isMissed
          ? "rgba(127, 29, 29, 0.92)"
          : isNext
          ? "rgba(15, 23, 42, 0.92)"
          : "rgba(30, 41, 59, 0.72)";
        ctx.beginPath();
        ctx.roundRect(sx - 31, badgeY - 12, 62, 24, 12);
        ctx.fill();
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = isDone ? "#6ee7b7" : isMissed ? "#fecaca" : isNext ? "#fde047" : "#cbd5e1";
        ctx.font = "900 11.5px Inter, Segoe UI, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const label = isDone ? `✓ CP ${cp.number}` : isMissed ? `← CP ${cp.number}` : `CP ${cp.number}`;
        ctx.fillText(label, sx, badgeY + 0.5);

        // Pulsing diamond waypoint above the active NEXT checkpoint
        if (isNext) {
          const dy = Math.sin(cp.pulse * 2.4) * 5;
          const wy = badgeY - 22 + dy;
          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.moveTo(sx, wy + 8);
          ctx.lineTo(sx - 7, wy);
          ctx.lineTo(sx + 7, wy);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  function drawCheckpointIndicator() {
    if (state !== STATE.PLAYING || nextCheckpointIndex >= checkpoints.length) return;
    const cp = checkpoints[nextCheckpointIndex];
    const sx = cp.x - cameraX;
    const hoverY = clamp(cp.baseY + Math.sin(cp.pulse) * (currentLevel.cpHoverAmp || 0), CEILING_Y + 56, GROUND_Y - 56);

    if (sx > view.worldW - 24) {
      // Next checkpoint is ahead off-screen to the right
      const distM = Math.max(1, Math.round((cp.x - player.x) / PIXELS_PER_METER));
      ctx.save();
      ctx.translate(view.worldW - 56, hoverY);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.beginPath();
      ctx.roundRect(-42, -16, 84, 32, 16);
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#fde047";
      ctx.font = "900 11px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`CP ${cp.number} • ${distM}m`, -4, 0.5);

      ctx.beginPath();
      ctx.moveTo(31, -6);
      ctx.lineTo(39, 0);
      ctx.lineTo(31, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (sx < 24 && cp.missed) {
      // Missed checkpoint is behind off-screen to the left
      ctx.save();
      ctx.translate(58, hoverY);
      ctx.fillStyle = "rgba(153, 27, 27, 0.9)";
      ctx.beginPath();
      ctx.roundRect(-44, -16, 88, 32, 16);
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = "900 11px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`CP ${cp.number} MISSED`, 6, 0.5);

      ctx.beginPath();
      ctx.moveTo(-31, -6);
      ctx.lineTo(-39, 0);
      ctx.lineTo(-31, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFloatingTexts() {
    if (floatingTexts.length === 0) return;
    ctx.save();
    ctx.font = "900 17px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const ft of floatingTexts) {
      const t = ft.life / ft.maxLife;
      const alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
      const sx = ft.x - cameraX;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
      ctx.strokeText(ft.text, sx, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, ft.y);
    }
    ctx.restore();
  }

  function drawBoostRings(frontHalf) {
    for (const ring of boostRings) {
      const sx = ring.x - cameraX;
      if (sx < -120 || sx > view.worldW + 120) continue;

      const pulse = 1 + Math.sin(ring.pulse) * 0.05;
      const rx = 20 * pulse;
      const ry = ring.radius * pulse;
      const alpha = ring.collectedByPlayer ? 0.25 : 0.95;

      ctx.save();
      ctx.translate(sx, ring.y);

      const startAngle = frontHalf ? -Math.PI * 0.5 : Math.PI * 0.5;
      const endAngle = frontHalf ? Math.PI * 0.5 : Math.PI * 1.5;

      // Subtle inner energy glow on back pass
      if (!frontHalf && !ring.collectedByPlayer) {
        const inner = ctx.createRadialGradient(0, 0, 6, 0, 0, ry);
        inner.addColorStop(0, "rgba(34, 211, 238, 0.22)");
        inner.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.fillStyle = inner;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 1.15, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer luminous ring
      ctx.strokeStyle = ring.collectedByPlayer
        ? `rgba(255, 255, 255, ${alpha})`
        : `rgba(34, 211, 238, ${alpha})`;
      ctx.lineWidth = frontHalf ? 9 : 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, startAngle, endAngle);
      ctx.stroke();

      // Golden core stripe
      if (!ring.collectedByPlayer) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, startAngle, endAngle);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function drawRacerShadows() {
    const all = [...rivals, player];
    for (const r of all) {
      const sx = r.x - cameraX;
      if (sx < -80 || sx > view.worldW + 80) continue;
      const alt = Math.max(0, GROUND_Y - (r.y + r.radius));
      const factor = clamp(1 - alt / 460, 0.16, 1);
      ctx.fillStyle = `rgba(10, 20, 35, ${0.38 * factor})`;
      ctx.beginPath();
      ctx.ellipse(sx, GROUND_Y + 6, 30 * factor + 8, 6.5 * factor + 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function computePose(r) {
    const t = r.animClock;
    const breath = Math.sin(t * 2.6);
    const flutter = Math.sin(t * 14);
    const s = Math.sin(r.stridePhase);
    const sOpp = Math.sin(r.stridePhase + Math.PI);

    // 1. IDLE: upright relaxed stance, subtle chest breathing & slight knee flex
    const idle = {
      torsoY: breath * 1.4,
      headY: breath * 1.9,
      headTilt: Math.sin(t * 1.8) * 0.04,
      frontKneeX: 7,
      frontKneeY: 16,
      frontFootX: 4,
      frontFootY: 25,
      backKneeX: -1,
      backKneeY: 16,
      backFootX: -5,
      backFootY: 25,
      frontElbowX: 9,
      frontElbowY: 4 + breath * 0.8,
      frontHandX: 15,
      frontHandY: 3 + breath * 0.6,
      backElbowX: 6,
      backElbowY: 1,
      backHandX: 12,
      backHandY: -2,
    };

    // 2. RUN: energetic ground sprint cycle
    const run = {
      torsoY: -Math.abs(s) * 2.2,
      headY: -Math.abs(s) * 2.4,
      headTilt: 0.06,
      frontKneeX: 6 + s * 9,
      frontKneeY: 16 - Math.max(0, s) * 4,
      frontFootX: 2 + s * 14,
      frontFootY: 25 - Math.max(0, s) * 5,
      backKneeX: 4 + sOpp * 9,
      backKneeY: 16 - Math.max(0, sOpp) * 4,
      backFootX: 0 + sOpp * 14,
      backFootY: 25 - Math.max(0, sOpp) * 5,
      frontElbowX: 3 + sOpp * 8,
      frontElbowY: 3,
      frontHandX: 12 + sOpp * 6,
      frontHandY: 1 + Math.abs(sOpp) * 2,
      backElbowX: 5 + s * 7,
      backElbowY: 1,
      backHandX: 14 + s * 5,
      backHandY: -1,
    };

    // 3. FLYING: heroic forward glide, knees slightly bent and swept back
    const flyFlutter = Math.sin(t * 7.5) * 1.4;
    const flying = {
      torsoY: -1 + Math.sin(t * 5) * 0.8,
      headY: -1.5,
      headTilt: -0.09,
      frontKneeX: -1,
      frontKneeY: 16 + flyFlutter * 0.4,
      frontFootX: -9,
      frontFootY: 24 + flyFlutter,
      backKneeX: -6,
      backKneeY: 15 - flyFlutter * 0.4,
      backFootX: -15,
      backFootY: 22 - flyFlutter,
      frontElbowX: 8,
      frontElbowY: 4,
      frontHandX: 16,
      frontHandY: 1,
      backElbowX: 10,
      backElbowY: -2,
      backHandX: 19,
      backHandY: -5,
    };

    // 4. ACCELERATING: streamlined slipstream tuck, legs straight back, head low
    const buzz = flutter * 0.9;
    const accel = {
      torsoY: 0,
      headY: 1.5,
      headTilt: -0.24,
      frontKneeX: -9,
      frontKneeY: 13 + buzz,
      frontFootX: -20,
      frontFootY: 18 + buzz * 1.3,
      backKneeX: -13,
      backKneeY: 11 - buzz,
      backFootX: -25,
      backFootY: 15 - buzz * 1.3,
      frontElbowX: 9,
      frontElbowY: 1,
      frontHandX: 19,
      frontHandY: -3,
      backElbowX: 11,
      backElbowY: -3,
      backHandX: 21,
      backHandY: -7,
    };

    // 5. FALLING: braced upright descent, knees lifted, arms flared for balance
    const dragWave = Math.sin(t * 11) * 2.1;
    const falling = {
      torsoY: 0,
      headY: -2.5,
      headTilt: 0.14,
      frontKneeX: 10,
      frontKneeY: 13 + dragWave * 0.3,
      frontFootX: 7,
      frontFootY: 23 + dragWave * 0.5,
      backKneeX: 3,
      backKneeY: 14 - dragWave * 0.3,
      backFootX: -2,
      backFootY: 24 - dragWave * 0.5,
      frontElbowX: -6,
      frontElbowY: -7 + dragWave * 0.5,
      frontHandX: 2,
      frontHandY: -13 + dragWave,
      backElbowX: 10,
      backElbowY: -8 - dragWave * 0.5,
      backHandX: 17,
      backHandY: -15 - dragWave,
    };

    // Normalized weighted blend across all 5 states
    const wSum = r.wIdle + r.wRun + r.wFlying + r.wAccel + r.wFalling || 1;
    const blend = (key) =>
      (idle[key] * r.wIdle +
        run[key] * r.wRun +
        flying[key] * r.wFlying +
        accel[key] * r.wAccel +
        falling[key] * r.wFalling) /
      wSum;

    return {
      torsoY: blend("torsoY"),
      headY: blend("headY"),
      headTilt: blend("headTilt"),
      frontKneeX: blend("frontKneeX"),
      frontKneeY: blend("frontKneeY"),
      frontFootX: blend("frontFootX"),
      frontFootY: blend("frontFootY"),
      backKneeX: blend("backKneeX"),
      backKneeY: blend("backKneeY"),
      backFootX: blend("backFootX"),
      backFootY: blend("backFootY"),
      frontElbowX: blend("frontElbowX"),
      frontElbowY: blend("frontElbowY"),
      frontHandX: blend("frontHandX"),
      frontHandY: blend("frontHandY"),
      backElbowX: blend("backElbowX"),
      backElbowY: blend("backElbowY"),
      backHandX: blend("backHandX"),
      backHandY: blend("backHandY"),
    };
  }

  function drawJetpackFlame(power, animClock, isTurbo, nozzleX, nozzleY) {
    if (power <= 0.02) return;

    const flickA = Math.sin(animClock * 42) * 0.14;
    const flickB = Math.cos(animClock * 59 + 1.2) * 0.12;
    const flicker = 1 + flickA + flickB;
    const sway = Math.sin(animClock * 31) * (isTurbo ? 2.8 : 1.6);

    const flameLen =
      power < 0.15
        ? 10 * (0.7 + power * 2.5) * flicker // Subtle idle pilot light
        : (24 + power * 26) * flicker;
    const flameW =
      power < 0.15
        ? 4.2
        : (7.5 + power * 4.2) * (0.94 + flickB * 0.5);

    ctx.save();
    ctx.translate(nozzleX, nozzleY);

    // Soft additive-feel outer radiant bloom
    const glowR = flameLen * (isTurbo ? 1.15 : 0.95);
    const bloom = ctx.createRadialGradient(0, glowR * 0.28, 2, 0, glowR * 0.28, glowR);
    if (isTurbo) {
      bloom.addColorStop(0, "rgba(125, 211, 252, 0.55)");
      bloom.addColorStop(0.5, "rgba(14, 165, 233, 0.22)");
      bloom.addColorStop(1, "rgba(14, 165, 233, 0)");
    } else {
      bloom.addColorStop(0, "rgba(253, 224, 71, 0.48)");
      bloom.addColorStop(0.5, "rgba(249, 115, 22, 0.18)");
      bloom.addColorStop(1, "rgba(249, 115, 22, 0)");
    }
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(0, glowR * 0.25, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Outer flame cone
    const outerGrad = ctx.createLinearGradient(0, 0, 0, flameLen);
    if (isTurbo) {
      outerGrad.addColorStop(0, "#e0f2fe");
      outerGrad.addColorStop(0.35, "#38bdf8");
      outerGrad.addColorStop(1, "rgba(3, 105, 161, 0)");
    } else {
      outerGrad.addColorStop(0, "#fef08a");
      outerGrad.addColorStop(0.45, "#f97316");
      outerGrad.addColorStop(1, "rgba(220, 38, 38, 0)");
    }
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(-flameW, 0);
    ctx.quadraticCurveTo(-flameW * 0.72, flameLen * 0.58, sway, flameLen);
    ctx.quadraticCurveTo(flameW * 0.72, flameLen * 0.58, flameW, 0);
    ctx.closePath();
    ctx.fill();

    // Mid bright plasma tongue
    const midLen = flameLen * 0.68;
    const midW = flameW * 0.62;
    ctx.fillStyle = isTurbo ? "#bae6fd" : "#fde047";
    ctx.beginPath();
    ctx.moveTo(-midW, 0);
    ctx.quadraticCurveTo(-midW * 0.65, midLen * 0.55, sway * 0.5, midLen);
    ctx.quadraticCurveTo(midW * 0.65, midLen * 0.55, midW, 0);
    ctx.closePath();
    ctx.fill();

    // Superheated white core
    const coreLen = flameLen * 0.36;
    const coreW = flameW * 0.34;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-coreW, 0);
    ctx.quadraticCurveTo(-coreW * 0.5, coreLen * 0.6, sway * 0.2, coreLen);
    ctx.quadraticCurveTo(coreW * 0.5, coreLen * 0.6, coreW, 0);
    ctx.closePath();
    ctx.fill();

    // Mach shock diamonds during strong acceleration / turbo boost
    if (isTurbo && power > 1.1) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      for (let d = 1; d <= 2; d++) {
        const dy = flameLen * (0.28 + d * 0.2);
        const dr = 3.6 - d * 0.8;
        ctx.beginPath();
        ctx.moveTo(sway * (dy / flameLen), dy - dr * 1.3);
        ctx.lineTo(sway * (dy / flameLen) + dr, dy);
        ctx.lineTo(sway * (dy / flameLen), dy + dr * 1.3);
        ctx.lineTo(sway * (dy / flameLen) - dr, dy);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawScarfRibbon(r) {
    const pts = r.scarfTrail;
    if (pts.length < 3) return;
    const c = r.colors;

    // Tapered smooth ribbon using quadratic Bézier centerline offsets
    const topPts = [];
    const botPts = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const halfW = lerp(5.2, 0.7, i / (pts.length - 1));
      topPts.push({ x: pts[i].x - cameraX + nx * halfW, y: pts[i].y + ny * halfW });
      botPts.push({ x: pts[i].x - cameraX - nx * halfW, y: pts[i].y - ny * halfW });
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(topPts[0].x, topPts[0].y);
    for (let i = 1; i < topPts.length - 1; i++) {
      const mx = (topPts[i].x + topPts[i + 1].x) * 0.5;
      const my = (topPts[i].y + topPts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(topPts[i].x, topPts[i].y, mx, my);
    }
    const tip = pts[pts.length - 1];
    ctx.lineTo(tip.x - cameraX, tip.y);
    for (let i = botPts.length - 2; i >= 1; i--) {
      const mx = (botPts[i].x + botPts[i - 1].x) * 0.5;
      const my = (botPts[i].y + botPts[i - 1].y) * 0.5;
      ctx.quadraticCurveTo(botPts[i].x, botPts[i].y, mx, my);
    }
    ctx.closePath();

    const grad = ctx.createLinearGradient(
      pts[0].x - cameraX,
      pts[0].y,
      tip.x - cameraX,
      tip.y
    );
    grad.addColorStop(0, c.scarf);
    grad.addColorStop(1, c.scarfEdge);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawArticulatedLimb(x1, y1, mx, my, x2, y2, width, color, padColor) {
    // Dark crisp comic-arcade outline pass
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = width + 3.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(mx, my);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Inner shaded limb fill
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(mx, my);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Joint armor pad (knee / elbow)
    if (padColor) {
      ctx.fillStyle = padColor;
      ctx.beginPath();
      ctx.arc(mx, my, width * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  function drawRacingBoot(footX, footY, angle, color, soleColor) {
    ctx.save();
    ctx.translate(footX, footY);
    ctx.rotate(angle);
    // Boot shell
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-5, -4, 14, 8, 4);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Sole tread highlight
    ctx.fillStyle = soleColor;
    ctx.fillRect(-4, 2, 12, 2.2);
    ctx.restore();
  }

  function drawJetTrail(r) {
    const pts = r.jetTrail;
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const lifeRatio = clamp(1 - b.age / 0.34, 0, 1);
      const w = (b.turbo ? 13 : 9.5) * lifeRatio;
      ctx.globalAlpha = lifeRatio * (b.turbo ? 0.62 : 0.48);
      ctx.strokeStyle = b.turbo ? "#38bdf8" : "#fb923c";
      ctx.lineWidth = Math.max(1.5, w);
      ctx.beginPath();
      ctx.moveTo(a.x - cameraX, a.y);
      ctx.lineTo(b.x - cameraX, b.y);
      ctx.stroke();

      ctx.globalAlpha = lifeRatio * 0.72;
      ctx.strokeStyle = b.turbo ? "#e0f2fe" : "#fef08a";
      ctx.lineWidth = Math.max(0.8, w * 0.42);
      ctx.beginPath();
      ctx.moveTo(a.x - cameraX, a.y);
      ctx.lineTo(b.x - cameraX, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawExplosions() {
    if (explosions.length === 0) return;
    ctx.save();
    for (const ex of explosions) {
      const t = ex.life / ex.maxLife;
      const alpha = (1 - t) * (1 - t);
      const sx = ex.x - cameraX;
      const grad = ctx.createRadialGradient(sx, ex.y, 2, sx, ex.y, ex.r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * alpha})`);
      grad.addColorStop(0.32, `rgba(253, 224, 71, ${0.78 * alpha})`);
      grad.addColorStop(0.68, `rgba(249, 115, 22, ${0.42 * alpha})`);
      grad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, ex.y, ex.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEnvMotes() {
    const theme = currentLevel.theme;
    ctx.save();
    for (const em of envMotes) {
      const alpha = 0.25 + Math.sin(em.phase) * 0.25;
      ctx.globalAlpha = Math.max(0.08, alpha);
      if (theme === "factory") {
        ctx.fillStyle = em.r > 2.8 ? "#fbbf24" : "#94a3b8";
      } else if (theme === "space") {
        ctx.fillStyle = em.r > 2.6 ? "#67e8f9" : "#e9d5ff";
      } else {
        ctx.fillStyle = "rgba(255, 251, 235, 0.9)";
      }
      ctx.beginPath();
      ctx.arc(em.x, em.y, em.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRacer(r) {
    const sx = r.x - cameraX;
    if (sx < -140 || sx > view.worldW + 140) return;

    const c = r.colors;
    const p = computePose(r);
    const isTurbo = r.flamePower > 1.15;

    // Temporary invulnerability blink & hit-damage aura animation
    const blinkOut =
      r.isPlayer &&
      r.invulnTimer > 0 &&
      Math.floor(r.invulnTimer * 18) % 2 === 0;
    if (blinkOut) {
      ctx.save();
      ctx.globalAlpha = 0.42;
    }

    // 0. Glowing continuous jetpack flame ribbon contrail
    drawJetTrail(r);

    // 1. Flowing tapered racing scarf in world space behind the character
    drawScarfRibbon(r);

    // 2. Articulated racer character + twin-thruster jetpack
    ctx.save();
    ctx.translate(sx, r.y + p.torsoY);
    ctx.rotate(r.tilt);
    ctx.scale(r.scaleX, r.scaleY);

    if (r.isPlayer && r.damageFlashTimer > 0) {
      const hitGlow = ctx.createRadialGradient(0, 0, 6, 0, 0, 46);
      hitGlow.addColorStop(0, "rgba(255, 255, 255, 0.75)");
      hitGlow.addColorStop(0.55, "rgba(239, 68, 68, 0.52)");
      hitGlow.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = hitGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.fill();
    }

    // --- Back Arm ---
    drawArticulatedLimb(3, -5, p.backElbowX, p.backElbowY, p.backHandX, p.backHandY, 5.6, c.suitDark, "#334155");
    ctx.fillStyle = c.helmet;
    ctx.beginPath();
    ctx.arc(p.backHandX, p.backHandY, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // --- Back Leg & Boot ---
    drawArticulatedLimb(-2, 8, p.backKneeX, p.backKneeY, p.backFootX, p.backFootY, 7.6, c.suitDark, "#475569");
    drawRacingBoot(
      p.backFootX,
      p.backFootY,
      Math.atan2(p.backFootY - p.backKneeY, p.backFootX - p.backKneeX) - Math.PI * 0.45,
      "#1e293b",
      c.suit
    );

    // --- Deluxe Twin-Thruster Racing Jetpack ---
    ctx.save();
    ctx.translate(-16, 1);

    // Small rear aero stabilizer winglet
    const wingPitch = clamp(-r.vy * 0.0005 + r.wAccel * 0.25, -0.25, 0.35);
    ctx.save();
    ctx.translate(-10, -8);
    ctx.rotate(wingPitch);
    ctx.fillStyle = c.suit;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(-15, -13);
    ctx.lineTo(-12, -2);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.lineTo(-13, -10);
    ctx.lineTo(-11, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Gimbaled nozzles & layered jet flames
    ctx.save();
    ctx.translate(-1, 14);
    ctx.rotate(r.nozzleAngle);
    drawJetpackFlame(r.flamePower * 0.9, r.animClock + 0.7, isTurbo, -6, 7);
    drawJetpackFlame(r.flamePower, r.animClock, isTurbo, 4, 8);

    // Left nozzle bell
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(-10, -1);
    ctx.lineTo(-2, -1);
    ctx.lineTo(0, 8);
    ctx.lineTo(-12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Right nozzle bell
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(8, -1);
    ctx.lineTo(10, 8);
    ctx.lineTo(-2, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heated nozzle rim glow
    if (r.flamePower > 0.2) {
      ctx.fillStyle = isTurbo ? "#38bdf8" : "#fb923c";
      ctx.fillRect(-10.5, 6, 9, 2.2);
      ctx.fillRect(-0.5, 6, 9, 2.2);
    }
    ctx.restore();

    // Brushed metallic twin canister chassis
    const packGrad = ctx.createLinearGradient(-12, 0, 8, 0);
    packGrad.addColorStop(0, c.packDark);
    packGrad.addColorStop(0.38, c.pack);
    packGrad.addColorStop(0.75, "#ffffff");
    packGrad.addColorStop(1, c.packDark);
    ctx.fillStyle = packGrad;
    ctx.beginPath();
    ctx.roundRect(-12, -17, 20, 32, 8);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Top pressure dome cap
    ctx.fillStyle = c.suit;
    ctx.beginPath();
    ctx.roundRect(-11, -21, 18, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Fuel level LED gauge strip on side of jetpack
    const ledPct = r.isPlayer ? r.fuel / MAX_FUEL : 0.72;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.roundRect(-6, -9, 6, 17, 3);
    ctx.fill();
    const blinkRed = r.isPlayer && (r.fuelEmpty || r.fuel <= LOW_FUEL_THRESHOLD) && Math.sin(globalTime * 20) > 0;
    ctx.fillStyle = r.fuelEmpty
      ? blinkRed
        ? "#ef4444"
        : "#450a0a"
      : ledPct <= 0.25
      ? blinkRed
        ? "#fca5a5"
        : "#ef4444"
      : ledPct <= 0.5
      ? "#fbbf24"
      : "#34d399";
    const h = r.fuelEmpty ? 0 : Math.max(2, 13 * ledPct);
    if (h > 0) {
      ctx.beginPath();
      ctx.roundRect(-4.5, 6 - h, 3, h, 1.5);
      ctx.fill();
    }

    // Subtle rim light reflected from flames onto bottom of pack
    if (r.flamePower > 0.25) {
      ctx.fillStyle = isTurbo
        ? `rgba(56, 189, 248, ${Math.min(0.42, r.flamePower * 0.26)})`
        : `rgba(251, 146, 60, ${Math.min(0.38, r.flamePower * 0.24)})`;
      ctx.beginPath();
      ctx.roundRect(-11, 7, 18, 7, 3);
      ctx.fill();
    }
    ctx.restore();

    // --- Torso Armored Flight Suit ---
    const torsoGrad = ctx.createLinearGradient(-12, -13, 12, 13);
    torsoGrad.addColorStop(0, c.suitDark);
    torsoGrad.addColorStop(0.45, c.suit);
    torsoGrad.addColorStop(1, c.suitLight);
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.roundRect(-11, -13, 23, 27, 9);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Crisp angled chest racing stripe
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(7, -11);
    ctx.lineTo(9, 10);
    ctx.lineTo(2, 10);
    ctx.closePath();
    ctx.fill();

    // Jetpack shoulder harness straps + glowing buckle core
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(10, -2);
    ctx.moveTo(-10, 6);
    ctx.lineTo(10, 6);
    ctx.stroke();

    ctx.fillStyle = isTurbo ? "#38bdf8" : "#fde047";
    ctx.beginPath();
    ctx.arc(5, 1, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Waist racing belt
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.roundRect(-11, 8, 22, 5.5, 2.5);
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(-1, 9.2, 6, 3);

    // --- Front Leg & Racing Boot ---
    drawArticulatedLimb(3, 10, p.frontKneeX, p.frontKneeY, p.frontFootX, p.frontFootY, 8.2, c.suit, c.accent);
    drawRacingBoot(
      p.frontFootX,
      p.frontFootY,
      Math.atan2(p.frontFootY - p.frontKneeY, p.frontFootX - p.frontKneeX) - Math.PI * 0.45,
      "#0f172a",
      c.suitLight
    );

    // --- Front Arm & Armored Glove ---
    drawArticulatedLimb(0, -5, p.frontElbowX, p.frontElbowY, p.frontHandX, p.frontHandY, 6.2, c.suit, c.accent);
    ctx.fillStyle = c.helmet;
    ctx.beginPath();
    ctx.arc(p.frontHandX, p.frontHandY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Shoulder pauldron armor cap
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.ellipse(-1, -7, 6.5, 4.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // --- Aerodynamic Sculpted Racing Helmet ---
    ctx.save();
    ctx.translate(2, -21 + (p.headY - p.torsoY * 0.5));
    ctx.rotate(p.headTilt);

    // Main metallic shell
    const helmGrad = ctx.createRadialGradient(-4, -6, 2, 1, 0, 17);
    helmGrad.addColorStop(0, c.helmetLight);
    helmGrad.addColorStop(0.65, c.helmet);
    helmGrad.addColorStop(1, "#020617");
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.5, 14.2, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Rear aerodynamic helmet spoiler fin
    ctx.fillStyle = c.suit;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-20, -9);
    ctx.lineTo(-14, 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Bold top racing crest stripe
    ctx.fillStyle = c.suit;
    ctx.beginPath();
    ctx.arc(0, -1.5, 13.5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();

    // Wide curved panoramic visor with sky gradient reflection
    const visorGrad = ctx.createLinearGradient(2, -7, 15, 6);
    visorGrad.addColorStop(0, "#ffffff");
    visorGrad.addColorStop(0.24, c.visor);
    visorGrad.addColorStop(1, c.visorDeep);
    ctx.fillStyle = visorGrad;
    ctx.beginPath();
    ctx.ellipse(8.2, 0.5, 9.2, 6.8, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Glossy visor specular highlight glint
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.ellipse(10.2, -2.5, 4.1, 1.8, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Ear-cup comm pod with LED indicator
    ctx.fillStyle = c.pack;
    ctx.beginPath();
    ctx.arc(-5, 1.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = isTurbo ? "#38bdf8" : "#34d399";
    ctx.beginPath();
    ctx.arc(-5, 1.5, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end helmet
    ctx.restore(); // end racer local transform
    if (blinkOut) {
      ctx.restore(); // end damage blink alpha
    }

    // 3. Compact overhead callout tag
    if (state === STATE.COUNTDOWN || state === STATE.PLAYING || state === STATE.PAUSED) {
      const labelY = r.y - 54;
      if (r.isPlayer) {
        if (state === STATE.COUNTDOWN || raceTime < 3.5) {
          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.moveTo(sx, labelY + 9);
          ctx.lineTo(sx - 7, labelY);
          ctx.lineTo(sx + 7, labelY);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.font = "800 10px Inter, Segoe UI, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
        ctx.beginPath();
        ctx.roundRect(sx - 20, labelY - 7, 40, 15, 6);
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(r.name, sx, labelY + 0.5);
      }
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const t = p.life / p.maxLife;
      const sx = p.x - cameraX;

      if (p.type === "smoke") {
        // Soft billowing puff that fades and cools with age
        const alpha = (1 - t) * (1 - t) * 0.42;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = t < 0.35 ? p.color : p.shadeColor || "#94a3b8";
        ctx.beginPath();
        ctx.arc(sx, p.y, Math.max(1, p.size), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "flame") {
        // Incandescent shrinking core shifting color as it cools
        const alpha = 1 - t;
        let col = p.color;
        if (p.isTurbo) {
          col = t < 0.28 ? "#ffffff" : t < 0.65 ? "#38bdf8" : "#0284c7";
        } else {
          col = t < 0.25 ? "#ffffff" : t < 0.55 ? "#fde047" : "#f97316";
        }
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(sx, p.y, Math.max(0.8, p.size), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "spark") {
        // Velocity-aligned glowing ember streak
        const alpha = 1 - t;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * (1 - t * 0.5));
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sx, p.y);
        ctx.lineTo(sx - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else if (p.type === "debris") {
        // Spinning metallic explosion fragment
        const alpha = 1 - t;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(sx, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        ctx.strokeStyle = "#f97316";
        ctx.lineWidth = 1;
        ctx.strokeRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRipples() {
    for (const rp of ripples) {
      const t = rp.life / rp.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 4 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(rp.x - cameraX, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSpeedLines() {
    const show = player && (player.boosting || player.ringSurge > 0 || player.vx > 830);
    if (!show) return;

    const strength = player.boosting ? 1 : player.ringSurge > 0 ? 0.72 : 0.35;
    ctx.save();
    ctx.strokeStyle = player.boosting
      ? `rgba(186, 230, 253, ${0.42 * strength})`
      : `rgba(255, 255, 255, ${0.32 * strength})`;
    ctx.lineWidth = player.boosting ? 2.4 : 1.6;
    ctx.lineCap = "round";
    for (const line of speedLines) {
      ctx.globalAlpha = line.alpha * strength;
      ctx.beginPath();
      ctx.moveTo(line.x, line.y);
      ctx.lineTo(line.x + line.len, line.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawConfetti() {
    if (confetti.length === 0) return;
    for (const c of confetti) {
      const alpha = 1 - Math.max(0, (c.life - c.maxLife * 0.6) / (c.maxLife * 0.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x - cameraX, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Main Game Loop (Fixed-Cap Delta Time)
  // ---------------------------------------------------------------------------
  let lastFrameTime = performance.now();

  function frame(now) {
    const rawDt = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), MAX_DT);

    update(dt);
    render();

    window.requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------------------
  // Initialize
  // ---------------------------------------------------------------------------
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  goToStartScreen();
  window.requestAnimationFrame(frame);
})();
