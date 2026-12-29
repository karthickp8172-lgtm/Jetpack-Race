(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Constants & Configuration
  // ---------------------------------------------------------------------------
  const WORLD_H = 720;
  const CEILING_Y = 82;
  const GROUND_Y = 612;
  const PIXELS_PER_METER = 26;
  const RACE_DISTANCE_M = 1200;
  const FINISH_X = RACE_DISTANCE_M * PIXELS_PER_METER;
  const MAX_DT = 0.05;
  const GRAVITY = 1320;
  const JET_THRUST = 2380;
  const MAX_UP_SPEED = -560;
  const MAX_DOWN_SPEED = 660;
  const BASE_CRUISE_VX = 735;
  const MIN_VX = 490;
  const MAX_MANUAL_VX = 890;
  const TURBO_BONUS_VX = 340;
  const BEST_TIME_KEY = "jetpack_race_best_time_v1";
  const MUTE_KEY = "jetpack_race_muted_v1";

  const STATE = {
    START: "start",
    COUNTDOWN: "countdown",
    PLAYING: "playing",
    PAUSED: "paused",
    FINISHED: "finished",
  };

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const gameShell = document.getElementById("gameShell");

  const hudEl = document.getElementById("hud");
  const hudRankEl = document.getElementById("hudRank");
  const hudTimeEl = document.getElementById("hudTime");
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

  const startScreenEl = document.getElementById("startScreen");
  const startBestRowEl = document.getElementById("startBestRow");
  const startBestTimeEl = document.getElementById("startBestTime");
  const pauseScreenEl = document.getElementById("pauseScreen");
  const finishScreenEl = document.getElementById("finishScreen");
  const finishPlaceEl = document.getElementById("finishPlace");
  const finishTitleEl = document.getElementById("finishTitle");
  const newRecordBadgeEl = document.getElementById("newRecordBadge");
  const statTimeEl = document.getElementById("statTime");
  const statBestEl = document.getElementById("statBest");
  const statSpeedEl = document.getElementById("statSpeed");
  const statRingsEl = document.getElementById("statRings");
  const countdownEl = document.getElementById("countdown");
  const hintToastEl = document.getElementById("hintToast");
  const touchBoostBtn = document.getElementById("touchBoostBtn");

  const startBtn = document.getElementById("startBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  const restartBtn = document.getElementById("restartBtn");
  const menuBtn = document.getElementById("menuBtn");
  const muteBtn = document.getElementById("muteBtn");
  const pauseBtn = document.getElementById("pauseBtn");

  hudTotalDistanceEl.textContent = `/ ${RACE_DISTANCE_M} m`;

  // ---------------------------------------------------------------------------
  // Utility Helpers
  // ---------------------------------------------------------------------------
  const clamp = (val, min, max) => (val < min ? min : val > max ? max : val);
  const lerp = (a, b, t) => a + (b - a) * t;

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
  // Procedural Web Audio Synthesizer
  // ---------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      this.jetGain = null;
      this.jetFilter = null;
      this.jetSource = null;
      this.muted = readStorage(MUTE_KEY) === "1";
      this.syncMuteUI();
    }

    syncMuteUI() {
      muteBtn.classList.toggle("muted", this.muted);
      muteBtn.setAttribute("aria-pressed", String(this.muted));
    }

    toggleMute() {
      this.muted = !this.muted;
      writeStorage(MUTE_KEY, this.muted ? "1" : "0");
      this.syncMuteUI();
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
        this.jetGain.connect(this.ctx.destination);
        this.jetSource.start();
      } catch {
        this.ctx = null;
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
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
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
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.038);
        osc.stop(now + idx * 0.038 + 0.24);
      });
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
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playFinishFanfare(won) {
      if (this.muted || !this.ctx) return;
      const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 493.88, 587.33];
      const now = this.ctx.currentTime;
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.11, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.09 + 0.45);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.48);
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
    thrustKey: false,
    thrustPointer: false,
    left: false,
    right: false,
    boostKey: false,
    boostTouch: false,
    activePointers: new Set(),
  };

  function isThrusting() {
    return input.thrustKey || input.thrustPointer;
  }

  function isBoosting() {
    return input.boostKey || input.boostTouch;
  }

  function clearInputs() {
    input.thrustKey = false;
    input.thrustPointer = false;
    input.left = false;
    input.right = false;
    input.boostKey = false;
    input.boostTouch = false;
    input.activePointers.clear();
  }

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (
      code === "Space" ||
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight"
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      sound.unlock();
      if (state === STATE.START) {
        startRace();
        return;
      }
      if (state === STATE.FINISHED) {
        startRace();
        return;
      }
      input.thrustKey = true;
    } else if (code === "ArrowLeft" || code === "KeyA") {
      input.left = true;
    } else if (code === "ArrowRight" || code === "KeyD") {
      input.right = true;
    } else if (code === "ShiftLeft" || code === "ShiftRight" || code === "KeyE") {
      sound.unlock();
      input.boostKey = true;
    } else if (code === "KeyP" || code === "Escape") {
      if (state === STATE.PLAYING) {
        pauseRace();
      } else if (state === STATE.PAUSED) {
        resumeRace();
      }
    } else if (code === "KeyR") {
      if (state === STATE.PLAYING || state === STATE.PAUSED || state === STATE.FINISHED) {
        startRace();
      }
    } else if (code === "Enter") {
      sound.unlock();
      if (state === STATE.START || state === STATE.FINISHED) {
        startRace();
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
    if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      input.thrustKey = false;
    } else if (code === "ArrowLeft" || code === "KeyA") {
      input.left = false;
    } else if (code === "ArrowRight" || code === "KeyD") {
      input.right = false;
    } else if (code === "ShiftLeft" || code === "ShiftRight" || code === "KeyE") {
      input.boostKey = false;
    }
  });

  window.addEventListener("blur", () => {
    clearInputs();
    if (state === STATE.PLAYING) {
      pauseRace();
    }
  });

  // Pointer thrust on canvas
  canvas.addEventListener("pointerdown", (e) => {
    sound.unlock();
    if (state !== STATE.PLAYING && state !== STATE.COUNTDOWN) return;
    canvas.setPointerCapture?.(e.pointerId);
    input.activePointers.add(e.pointerId);
    input.thrustPointer = true;
  });

  const endCanvasPointer = (e) => {
    input.activePointers.delete(e.pointerId);
    if (input.activePointers.size === 0) {
      input.thrustPointer = false;
    }
  };
  canvas.addEventListener("pointerup", endCanvasPointer);
  canvas.addEventListener("pointercancel", endCanvasPointer);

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
  startBtn.addEventListener("click", () => {
    sound.unlock();
    startRace();
  });
  resumeBtn.addEventListener("click", () => resumeRace());
  pauseRestartBtn.addEventListener("click", () => startRace());
  restartBtn.addEventListener("click", () => startRace());
  menuBtn.addEventListener("click", () => goToStartScreen());
  muteBtn.addEventListener("click", () => {
    sound.unlock();
    sound.toggleMute();
  });
  pauseBtn.addEventListener("click", () => {
    if (state === STATE.PLAYING) pauseRace();
    else if (state === STATE.PAUSED) resumeRace();
  });

  // ---------------------------------------------------------------------------
  // Scenery & Track Generation
  // ---------------------------------------------------------------------------
  const rng = createRng(20261229);

  const clouds = Array.from({ length: 14 }, (_, i) => ({
    x: i * 190 + rng() * 90,
    y: 95 + rng() * 235,
    scale: 0.65 + rng() * 0.9,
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
      radius: 26,
      tilt: 0,
      grounded: true,
      thrusting: false,
      boosting: false,
      boostEnergy: 52,
      stridePhase: 0,
      scarfPhase: Math.random() * Math.PI * 2,
      ringSurge: 0,
      ceilingRipple: 0,
      finishTime: null,
      maxSpeed: 0,
      ringsCollected: 0,
      // AI parameters
      baseSpeed: config.baseSpeed || BASE_CRUISE_VX,
      aiWaveFreq: config.aiWaveFreq || 1.1,
      aiWaveAmp: config.aiWaveAmp || 120,
      aiBaseY: config.aiBaseY || 320,
      aiPhase: config.aiPhase || 0,
      // Livery colors
      colors: config.colors,
      scarfTrail: Array.from({ length: 7 }, () => ({ x: config.startX, y: GROUND_Y - 40 })),
    };
  }

  const PLAYER_COLORS = {
    suit: "#ff6b2b",
    suitDark: "#c2410c",
    accent: "#f8fafc",
    helmet: "#0f2744",
    visor: "#38bdf8",
    pack: "#cbd5e1",
    scarf: "#fde047",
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
        suitDark: "#5b21b6",
        accent: "#f5f3ff",
        helmet: "#1e1b4b",
        visor: "#f472b6",
        pack: "#ddd6fe",
        scarf: "#f472b6",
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
        suitDark: "#047857",
        accent: "#ecfdf5",
        helmet: "#064e3b",
        visor: "#fde047",
        pack: "#d1fae5",
        scarf: "#22d3ee",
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

  function refreshStartBest() {
    if (bestTime !== null) {
      startBestRowEl.classList.remove("hidden");
      startBestTimeEl.textContent = formatTime(bestTime);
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
    particles = [];
    confetti = [];
    ripples = [];
    raceTime = 0;
    screenShake = 0;
    cameraX = demoMode ? 0 : -240;
    clearInputs();
    updateScarfTrails(true);
  }

  function setOverlayVisibility() {
    startScreenEl.classList.toggle("hidden", state !== STATE.START);
    pauseScreenEl.classList.toggle("hidden", state !== STATE.PAUSED);
    finishScreenEl.classList.toggle("hidden", state !== STATE.FINISHED);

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

  function goToStartScreen() {
    clearCountdownTimeout();
    state = STATE.START;
    sound.setJetIntensity(0, false);
    resetWorld(true);
    refreshStartBest();
    hintToastEl.classList.add("hidden");
    setOverlayVisibility();
  }

  function startRace() {
    clearCountdownTimeout();
    sound.unlock();
    resetWorld(false);
    state = STATE.COUNTDOWN;
    countdownTimer = 2.6;
    lastCountdownLabel = "";
    hintTimer = 0;
    hintToastEl.classList.add("hidden");
    setOverlayVisibility();
    updateHUD();
  }

  function pauseRace() {
    if (state !== STATE.PLAYING) return;
    state = STATE.PAUSED;
    clearInputs();
    sound.setJetIntensity(0, false);
    setOverlayVisibility();
  }

  function resumeRace() {
    if (state !== STATE.PAUSED) return;
    state = STATE.PLAYING;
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

  function finishRace() {
    state = STATE.FINISHED;
    player.finishTime = raceTime;
    sound.setJetIntensity(0, false);
    clearInputs();

    const rank = getPlayerRank();
    const isNewBest = bestTime === null || raceTime < bestTime;
    if (isNewBest) {
      bestTime = raceTime;
      writeStorage(BEST_TIME_KEY, raceTime.toFixed(3));
    }

    sound.playFinishFanfare(rank === 1);
    spawnConfetti(player.x + 120, player.y - 40, 85);

    finishPlaceEl.textContent = `${rank}${ordinal(rank).toUpperCase()} PLACE`;
    finishTitleEl.textContent = rank === 1 ? "VICTORY!" : "FINISH!";
    newRecordBadgeEl.classList.toggle("hidden", !isNewBest);
    statTimeEl.textContent = formatTime(raceTime);
    statBestEl.textContent = formatTime(bestTime);
    statSpeedEl.textContent = `${Math.round(player.maxSpeed * 0.145)} km/h`;
    statRingsEl.textContent = `${player.ringsCollected} / ${boostRings.length}`;

    hintToastEl.classList.add("hidden");
    setOverlayVisibility();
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
  function spawnExhaust(racer, isTurbo) {
    const cos = Math.cos(racer.tilt);
    const sin = Math.sin(racer.tilt);
    // Nozzle position behind racer's pack
    const localX = -22;
    const localY = 18;
    const nx = racer.x + localX * cos - localY * sin;
    const ny = racer.y + localX * sin + localY * cos;

    const count = isTurbo ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 95;
      const ejectSpeed = isTurbo ? 360 + Math.random() * 180 : 210 + Math.random() * 120;
      const coreColor = isTurbo
        ? Math.random() > 0.35
          ? "#38bdf8"
          : "#ffffff"
        : Math.random() > 0.45
        ? "#fef08a"
        : "#fb923c";

      particles.push({
        x: nx + (Math.random() - 0.5) * 8,
        y: ny + (Math.random() - 0.5) * 6,
        vx: racer.vx * 0.25 + Math.sin(racer.tilt) * -ejectSpeed + spread * 0.4 - (isTurbo ? 240 : 90),
        vy: Math.cos(racer.tilt) * ejectSpeed + spread,
        size: isTurbo ? 8 + Math.random() * 7 : 6 + Math.random() * 5,
        life: 0,
        maxLife: isTurbo ? 0.24 + Math.random() * 0.14 : 0.2 + Math.random() * 0.14,
        color: coreColor,
        type: "flame",
      });
    }

    // Occasional soft smoke puff
    if (Math.random() < (isTurbo ? 0.6 : 0.38)) {
      particles.push({
        x: nx - 4,
        y: ny + 6,
        vx: racer.vx * 0.12 - 90 + (Math.random() - 0.5) * 60,
        vy: 50 + Math.random() * 65,
        size: 7 + Math.random() * 6,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.22,
        color: isTurbo ? "#bae6fd" : "#e2e8f0",
        type: "smoke",
      });
    }
  }

  function spawnGroundDust(x, y, count = 4, sparkBoost = false) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y - 2,
        vx: -80 - Math.random() * 190,
        vy: -30 - Math.random() * 130,
        size: sparkBoost ? 3.5 + Math.random() * 2.5 : 4 + Math.random() * 5,
        life: 0,
        maxLife: sparkBoost ? 0.22 + Math.random() * 0.1 : 0.32 + Math.random() * 0.18,
        color: sparkBoost ? "#22d3ee" : "#f1d6a7",
        type: sparkBoost ? "spark" : "smoke",
      });
    }
  }

  function spawnRingBurst(x, y) {
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
      const spd = 120 + Math.random() * 200;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd + player.vx * 0.35,
        vy: Math.sin(ang) * spd,
        size: 4 + Math.random() * 4,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.2,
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
      const anchorX = r.x + -4 * cos - -15 * sin;
      const anchorY = r.y + -4 * sin + -15 * cos;

      r.scarfTrail[0].x = anchorX;
      r.scarfTrail[0].y = anchorY;

      for (let i = 1; i < r.scarfTrail.length; i++) {
        const prev = r.scarfTrail[i - 1];
        const curr = r.scarfTrail[i];
        if (snap) {
          curr.x = prev.x - 7;
          curr.y = prev.y;
        } else {
          const flutter = Math.sin(r.scarfPhase + i * 1.1) * (r.boosting ? 5.5 : 3.2);
          curr.x = lerp(curr.x, prev.x - 7.5, 0.55);
          curr.y = lerp(curr.y, prev.y + flutter * 0.45, 0.48);
        }
      }
    }
  }

  function applyVerticalBoundaries(racer, dt, emitFx = true) {
    // Ground boundary
    const floorY = GROUND_Y - racer.radius;
    if (racer.y >= floorY) {
      if (!racer.grounded && racer.vy > 210 && emitFx) {
        if (racer.isPlayer) {
          sound.playThud(racer.vy / 600);
          screenShake = Math.max(screenShake, Math.min(5, racer.vy / 160));
        }
        spawnGroundDust(racer.x, GROUND_Y, 6, false);
      }
      racer.y = floorY;
      if (racer.vy > 180) {
        racer.vy = -racer.vy * 0.16;
      } else {
        racer.vy = 0;
        racer.grounded = true;
      }
    } else {
      racer.grounded = false;
    }

    // Ceiling boundary (high-altitude energy gantry)
    const roofY = CEILING_Y + racer.radius + 4;
    if (racer.y <= roofY) {
      if (racer.vy < -100 && emitFx) {
        spawnCeilingRipple(racer.x);
        if (racer.isPlayer) sound.playThud(0.35);
      }
      racer.y = roofY;
      racer.vy = Math.max(60, Math.abs(racer.vy) * 0.24);
    }

    // Stride animation when running along the ground
    if (racer.grounded) {
      racer.stridePhase += dt * (racer.vx / 48);
    }
  }

  function updatePlayer(dt) {
    const thrust = isThrusting();
    const wantsBoost = isBoosting();

    // Activate turbo only if enough boost energy
    const canBoost = player.boosting ? player.boostEnergy > 1 : player.boostEnergy >= 16;
    player.boosting = wantsBoost && canBoost;
    player.thrusting = thrust;

    // Horizontal racing speed control
    let targetVx = BASE_CRUISE_VX;
    if (input.right) targetVx = MAX_MANUAL_VX;
    else if (input.left) targetVx = MIN_VX;

    // Slight forward efficiency bonus while airborne
    if (!player.grounded && !input.left) targetVx += 38;

    // Boost energy management
    if (player.boosting) {
      targetVx += TURBO_BONUS_VX;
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

    // Velocity surge from collecting boost rings
    if (player.ringSurge > 0) {
      player.ringSurge = Math.max(0, player.ringSurge - dt);
      targetVx += 250;
    }

    const accelRate = player.boosting ? 7.2 : 4.2;
    player.vx = lerp(player.vx, targetVx, 1 - Math.exp(-accelRate * dt));
    player.maxSpeed = Math.max(player.maxSpeed, player.vx);

    // Vertical physics
    let ay = GRAVITY;
    if (thrust) {
      ay -= JET_THRUST;
    }
    if (player.boosting && !thrust) {
      // Hold gentle lift while turbo-boosting
      ay -= GRAVITY * 0.88;
    }

    player.vy = clamp(player.vy + ay * dt, MAX_UP_SPEED, MAX_DOWN_SPEED);
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    applyVerticalBoundaries(player, dt, true);

    // Expressive tilt based on vertical velocity & forward drive
    const targetTilt = player.grounded
      ? 0.22
      : clamp(0.18 + player.vy * 0.00052 + (player.boosting ? 0.14 : 0), -0.34, 0.56);
    player.tilt = lerp(player.tilt, targetTilt, 1 - Math.exp(-11 * dt));
    player.scarfPhase += dt * (player.boosting ? 26 : 15);

    // Exhaust particles & audio
    if (thrust || player.boosting) {
      spawnExhaust(player, player.boosting);
      sound.setJetIntensity(player.boosting ? 1 : 0.72, player.boosting);
    } else if (player.grounded && Math.random() < 0.35) {
      spawnGroundDust(player.x - 12, GROUND_Y, 1, false);
      sound.setJetIntensity(0.08, false);
    } else {
      sound.setJetIntensity(0.04, false);
    }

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
        screenShake = Math.max(screenShake, 3.2);
        sound.playRingChime();
        spawnRingBurst(ring.x, ring.y);
      }
    }

    if (player.x >= FINISH_X) {
      finishRace();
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
        r.baseSpeed + rubberBand + Math.sin(r.aiPhase * 0.7) * 28 + (r.ringSurge > 0 ? 185 : 0);

      if (r.ringSurge > 0) r.ringSurge = Math.max(0, r.ringSurge - dt);

      r.vx = lerp(r.vx, speedTarget, 1 - Math.exp(-3.1 * dt));
      r.vy = clamp(
        r.vy + (GRAVITY - (wantThrust ? JET_THRUST * 0.85 : 0)) * dt,
        MAX_UP_SPEED * 0.88,
        MAX_DOWN_SPEED * 0.85
      );
      r.x += r.vx * dt;
      r.y += r.vy * dt;

      applyVerticalBoundaries(r, dt, true);

      const targetTilt = r.grounded
        ? 0.2
        : clamp(0.16 + r.vy * 0.0005, -0.3, 0.48);
      r.tilt = lerp(r.tilt, targetTilt, 1 - Math.exp(-9 * dt));
      r.scarfPhase += dt * 14;

      if (wantThrust && Math.random() < 0.78) {
        spawnExhaust(r, r.boosting);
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
        p.size += 22 * dt;
        p.vy -= 18 * dt;
      } else if (p.type === "flame") {
        p.size = Math.max(1, p.size - 16 * dt);
      }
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
    // Gentle lively hover-cruise behind the start screen
    const demoVx = 285;
    player.vx = demoVx;
    player.x += demoVx * dt;
    player.y = 350 + Math.sin(globalTime * 1.9) * 58;
    player.vy = Math.cos(globalTime * 1.9) * 110;
    player.grounded = false;
    player.tilt = 0.2 + player.vy * 0.0005;
    player.scarfPhase += dt * 13;
    player.thrusting = Math.sin(globalTime * 1.9) < 0.35;
    if (player.thrusting) spawnExhaust(player, false);

    rivals.forEach((r, idx) => {
      r.vx = demoVx - 4 + idx * 8;
      r.x += r.vx * dt;
      r.y = 240 + idx * 195 + Math.sin(globalTime * (1.5 + idx * 0.3) + idx * 2) * 42;
      r.grounded = false;
      r.tilt = 0.18 + Math.cos(globalTime * 1.5 + idx) * 0.08;
      r.scarfPhase += dt * 12;
      if (Math.random() < 0.45) spawnExhaust(r, false);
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

    if (state === STATE.START) {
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
        hintTimer = 4.2;
        hintToastEl.classList.remove("hidden");
        hintToastEl.style.opacity = "1";
        setOverlayVisibility();
        clearCountdownTimeout();
        countdownHideTimeout = window.setTimeout(() => {
          countdownHideTimeout = null;
          if (state === STATE.PLAYING) countdownEl.classList.add("hidden");
        }, 720);
      }

      // Gentle pre-launch idle flame revving if holding thrust
      if (isThrusting() && Math.random() < 0.7) {
        spawnExhaust(player, false);
      }
      cameraX = lerp(cameraX, player.x - Math.min(view.worldW * 0.28, 300), 1 - Math.exp(-6 * dt));
      updateScarfTrails(false);
      updateAmbientEffects(dt);
      return;
    }

    if (state === STATE.PLAYING) {
      raceTime += dt;
      updatePlayer(dt);
      updateRivals(dt);

      const leadOffset = Math.min(view.worldW * 0.28, 320);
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

    if (state === STATE.FINISHED) {
      // Graceful post-finish coast
      player.vx = lerp(player.vx, 120, 1 - Math.exp(-2.2 * dt));
      player.x += player.vx * dt;
      player.vy = clamp(player.vy + GRAVITY * 0.7 * dt, -300, 480);
      player.y += player.vy * dt;
      applyVerticalBoundaries(player, dt, false);
      player.tilt = lerp(player.tilt, player.grounded ? 0.05 : 0.14, 1 - Math.exp(-5 * dt));

      for (const r of rivals) {
        r.vx = lerp(r.vx, 110, 1 - Math.exp(-2.2 * dt));
        r.x += r.vx * dt;
        r.vy = clamp(r.vy + GRAVITY * 0.7 * dt, -300, 480);
        r.y += r.vy * dt;
        applyVerticalBoundaries(r, dt, false);
      }

      cameraX = lerp(cameraX, player.x - view.worldW * 0.36, 1 - Math.exp(-3 * dt));
      updateScarfTrails(false);
      updateAmbientEffects(dt);
    }
  }

  // ---------------------------------------------------------------------------
  // HUD Updates
  // ---------------------------------------------------------------------------
  function updateHUD() {
    const rank = getPlayerRank();
    hudRankEl.innerHTML = `${rank}<small>${ordinal(rank)}</small>`;
    hudTimeEl.textContent = formatTime(raceTime);

    const meters = clamp(Math.round(player.x / PIXELS_PER_METER), 0, RACE_DISTANCE_M);
    hudDistanceEl.textContent = `${meters} m`;

    const pct = clamp((player.x / FINISH_X) * 100, 0, 100);
    trackFillEl.style.width = `${pct}%`;
    playerMarkerEl.style.left = `${pct}%`;

    rivals.forEach((r, idx) => {
      const rPct = clamp((r.x / FINISH_X) * 100, 0, 100);
      rivalMarkerEls[idx].style.left = `${rPct}%`;
    });

    const speedKmh = Math.max(0, Math.round(player.vx * 0.145));
    hudSpeedEl.textContent = String(speedKmh);

    const boostPct = clamp(player.boostEnergy, 0, 100);
    boostFillEl.style.width = `${boostPct}%`;
    boostPillEl.classList.toggle("ready", boostPct >= 16);
    touchBoostBtn.classList.toggle("depleted", boostPct < 16);
  }

  // ---------------------------------------------------------------------------
  // Rendering Pipeline
  // ---------------------------------------------------------------------------
  function render() {
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

    // Fill outer background gradient (edge-to-edge full bleed)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, view.cssH);
    skyGrad.addColorStop(0, "#124b85");
    skyGrad.addColorStop(0.46, "#4daae0");
    skyGrad.addColorStop(0.76, "#b7e4f9");
    skyGrad.addColorStop(0.88, "#fbd49b");
    skyGrad.addColorStop(1, "#26364d");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, view.cssW, view.cssH);

    // Transform into logical world coordinates with subtle screen shake
    const sx = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 2 : 0;
    const sy = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 2 : 0;
    ctx.translate(view.originX + sx, view.originY + sy);
    ctx.scale(view.scale, view.scale);

    drawSkyAndSun();
    drawClouds();
    drawMountains();
    drawMesasAndTurbines();
    drawBackgroundPylons();
    drawCeilingBoundary();
    drawGantry(0, "START");
    drawGantry(FINISH_X, "FINISH");
    drawBoostRings(false); // Back half of ring ellipses
    drawGroundBoundary();
    drawRacerShadows();
    drawParticles();

    // Draw rivals behind player so player stands out crisply
    for (const r of rivals) {
      drawRacer(r);
    }
    drawRacer(player);

    // Draw front half of boost rings for true depth!
    drawBoostRings(true);

    drawRipples();
    drawSpeedLines();
    drawConfetti();

    ctx.restore();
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
    for (const c of clouds) {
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

  function drawRacer(r) {
    const sx = r.x - cameraX;
    if (sx < -120 || sx > view.worldW + 120) return;

    // 1. Draw trailing scarf/plume in world space first
    ctx.save();
    ctx.strokeStyle = r.colors.scarf;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 0; i < r.scarfTrail.length - 1; i++) {
      const a = r.scarfTrail[i];
      const b = r.scarfTrail[i + 1];
      ctx.lineWidth = Math.max(2, 7.5 - i * 0.9);
      ctx.beginPath();
      ctx.moveTo(a.x - cameraX, a.y);
      ctx.lineTo(b.x - cameraX, b.y);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Draw articulated racer character + jetpack
    ctx.save();
    ctx.translate(sx, r.y);
    ctx.rotate(r.tilt);

    const c = r.colors;

    // Back leg
    const stride = r.grounded ? Math.sin(r.stridePhase) : 0.25;
    drawLimb(-2, 10, -4 - stride * 12, 23, 8, c.suitDark);
    // Back arm
    drawLimb(2, -4, 15, 2, 6, c.suitDark);

    // Metallic Twin-Nozzle Jetpack (mounted firmly on back)
    ctx.save();
    ctx.translate(-17, 1);
    // Fuel canister body
    ctx.fillStyle = c.pack;
    ctx.beginPath();
    ctx.roundRect(-11, -18, 18, 32, 7);
    ctx.fill();
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Top pressure cap
    ctx.fillStyle = c.suit;
    ctx.beginPath();
    ctx.roundRect(-10, -21, 16, 7, 3);
    ctx.fill();

    // Boost charge LED bar on player's jetpack
    const ledPct = r.isPlayer ? r.boostEnergy / 100 : 0.7;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-5, -10, 5, 16);
    ctx.fillStyle = r.boosting ? "#38bdf8" : ledPct >= 0.16 ? "#22d3ee" : "#94a3b8";
    const h = Math.max(2, 14 * ledPct);
    ctx.fillRect(-4, 5 - h, 3, h);

    // Flared rocket nozzle
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(-7, 14);
    ctx.lineTo(5, 14);
    ctx.lineTo(8, 22);
    ctx.lineTo(-10, 22);
    ctx.closePath();
    ctx.fill();

    // Active inner nozzle glow
    if (r.thrusting || r.boosting) {
      ctx.fillStyle = r.boosting ? "#38bdf8" : "#fef08a";
      ctx.beginPath();
      ctx.ellipse(-1, 22, r.boosting ? 10 : 7, r.boosting ? 18 : 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(-1, 20, 4.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Torso flight suit
    ctx.fillStyle = c.suit;
    ctx.beginPath();
    ctx.roundRect(-11, -13, 22, 26, 9);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Crisp chest racing stripe
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.roundRect(1, -10, 6, 19, 3);
    ctx.fill();

    // Front leg & racing boot
    drawLimb(2, 11, 3 + stride * 12, 24, 8.5, c.suit);
    // Boot tip
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.roundRect(stride * 12 - 1, 20, 12, 7, 3);
    ctx.fill();

    // Front arm gripping jetpack harness
    drawLimb(-1, -4, 13, 5, 6.5, c.suit);
    // Glove
    ctx.fillStyle = c.helmet;
    ctx.beginPath();
    ctx.arc(13, 5, 4, 0, Math.PI * 2);
    ctx.fill();

    // Aerodynamic Racing Helmet
    ctx.fillStyle = c.helmet;
    ctx.beginPath();
    ctx.arc(2, -21, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Helmet racing crest
    ctx.fillStyle = c.suit;
    ctx.beginPath();
    ctx.arc(1, -24, 10, Math.PI * 1.15, Math.PI * 1.9);
    ctx.lineTo(1, -21);
    ctx.closePath();
    ctx.fill();

    // Glossy visor
    ctx.fillStyle = c.visor;
    ctx.beginPath();
    ctx.ellipse(9, -20, 8.5, 6.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Visor highlight gleam
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.beginPath();
    ctx.ellipse(10.5, -22.5, 3.6, 1.8, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 3. Compact overhead callout tag
    if (state === STATE.COUNTDOWN || state === STATE.PLAYING || state === STATE.PAUSED) {
      const labelY = r.y - 52;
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

  function drawLimb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = width + 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawParticles() {
    for (const p of particles) {
      const t = p.life / p.maxLife;
      const alpha = 1 - t;
      ctx.globalAlpha = p.type === "smoke" ? alpha * 0.45 : alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cameraX, p.y, Math.max(0.5, p.size), 0, Math.PI * 2);
      ctx.fill();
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
