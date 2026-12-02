import {
  CHECKPOINT_CONFIG,
  GAME_CONFIG,
  GAME_STATES,
  STARFIELD_LAYERS,
} from './config.js';
import { CheckpointManager } from './checkpoints.js';
import { InputManager } from './input.js';
import { Player } from './player.js';
import { Renderer } from './renderer.js';
import { UIManager } from './ui.js';

/**
 * Core Game controller for JETPACK RACE (Phase 04).
 * Orchestrates a single requestAnimationFrame loop, delta-time updates,
 * state transitions (loading, start, running, paused), fuel/HUD sync, checkpoints/scoring, and rendering.
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.renderer = new Renderer(canvas);
    this.input = new InputManager();
    this.player = new Player();
    this.checkpoints = new CheckpointManager();
    this.ui = new UIManager();

    this.state = GAME_STATES.LOADING;
    this.loadingElapsed = 0;
    this.arenaTime = 0;
    this.gridOffset = 0;
    this.score = 0;
    this.notificationTimer = 0;
    this.stars = this.createStarfield();

    this.rafId = null;
    this.isLoopRunning = false;
    this.lastTimestamp = 0;

    this.loop = this.loop.bind(this);
    this.handleResize = this.handleResize.bind(this);
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    this.startGame = this.startGame.bind(this);
    this.pauseGame = this.pauseGame.bind(this);
    this.resumeGame = this.resumeGame.bind(this);
    this.togglePause = this.togglePause.bind(this);

    this.bindEvents();
    this.ui.setLoadingProgress(0);
    this.ui.showStartScreen();
    this.syncHud();
  }

  syncFuelHud() {
    this.ui.updateFuel(this.player.getFuelRatio(), {
      isLow: this.player.isLowFuel(),
      isEmpty: this.player.isOutOfFuel(),
      isRecharging: this.player.isRechargingFuel,
    });
  }

  syncHud() {
    this.syncFuelHud();
    this.ui.updateScore(this.score);
    this.ui.updateCheckpoints(
      this.checkpoints.getCollectedCount(),
      this.checkpoints.getTotalCount()
    );
  }

  createStarfield() {
    const stars = [];
    for (const layer of STARFIELD_LAYERS) {
      for (let i = 0; i < layer.count; i += 1) {
        stars.push({
          x: Math.random() * GAME_CONFIG.VIRTUAL_WIDTH,
          y: Math.random() * GAME_CONFIG.VIRTUAL_HEIGHT,
          radius:
            layer.minRadius +
            Math.random() * (layer.maxRadius - layer.minRadius),
          speed: layer.speed * (0.85 + Math.random() * 0.3),
          alpha: layer.alpha,
          color: layer.color,
          twinkleSpeed: 1.5 + Math.random() * 3,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
    }
    return stars;
  }

  bindEvents() {
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.unsubscribePauseKey = this.input.onPauseToggle(this.togglePause);
    this.ui.onStart(this.startGame);
    this.ui.onPause(this.pauseGame);
    this.ui.onResume(this.resumeGame);
  }

  handleResize() {
    this.renderer.resize();
  }

  handleVisibilityChange() {
    if (document.hidden && this.state === GAME_STATES.RUNNING) {
      this.pauseGame();
    }
  }

  startLoop() {
    if (this.isLoopRunning) {
      return;
    }

    this.isLoopRunning = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.isLoopRunning = false;
  }

  startGame() {
    if (this.state !== GAME_STATES.START) {
      return;
    }

    this.player.reset();
    this.checkpoints.reset();
    this.score = 0;
    this.notificationTimer = 0;
    this.state = GAME_STATES.RUNNING;
    this.lastTimestamp = performance.now();

    this.ui.hideStartScreen();
    this.ui.hidePauseScreen();
    this.ui.hideNotification();
    this.ui.showHud();
    this.syncHud();
  }

  pauseGame() {
    if (this.state !== GAME_STATES.RUNNING) {
      return;
    }

    this.state = GAME_STATES.PAUSED;
    this.ui.showPauseScreen();
  }

  resumeGame() {
    if (this.state !== GAME_STATES.PAUSED) {
      return;
    }

    this.state = GAME_STATES.RUNNING;
    this.lastTimestamp = performance.now();
    this.ui.hidePauseScreen();
  }

  togglePause() {
    if (this.state === GAME_STATES.RUNNING) {
      this.pauseGame();
    } else if (this.state === GAME_STATES.PAUSED) {
      this.resumeGame();
    }
  }

  /**
   * Main requestAnimationFrame tick with clamped delta time.
   * @param {number} timestamp
   */
  loop(timestamp) {
    if (!this.isLoopRunning) {
      return;
    }

    const rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    const dt = Math.min(rawDt, GAME_CONFIG.MAX_DELTA_TIME);
    this.lastTimestamp = timestamp;

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * Separated game update phase.
   * @param {number} dt
   */
  update(dt) {
    if (this.state === GAME_STATES.LOADING) {
      this.loadingElapsed += dt;
      const progress = this.loadingElapsed / GAME_CONFIG.LOADING_DURATION;
      this.ui.setLoadingProgress(progress);

      if (progress >= 1) {
        this.state = GAME_STATES.START;
      }
    }

    if (this.state === GAME_STATES.PAUSED) {
      return;
    }

    const prevPlayerCenter = {
      x: this.player.position.x,
      y: this.player.position.y,
    };

    this.updateEnvironment(dt);
    this.updatePlayer(dt);
    this.updateCheckpoints(dt, prevPlayerCenter);
    this.updateNotification(dt);
  }

  /**
   * Update background starfield and arena motion.
   * @param {number} dt
   */
  updateEnvironment(dt) {
    this.arenaTime += dt;
    this.gridOffset += dt * 70;

    for (const star of this.stars) {
      star.x -= star.speed * dt;
      if (star.x < -10) {
        star.x = GAME_CONFIG.VIRTUAL_WIDTH + 10;
        star.y = Math.random() * GAME_CONFIG.VIRTUAL_HEIGHT;
      }
    }
  }

  /**
   * Update player physics, idle/flying animations, and particles.
   * @param {number} dt
   */
  updatePlayer(dt) {
    const isRunning = this.state === GAME_STATES.RUNNING;
    const activeInput = isRunning
      ? this.input.getState()
      : { thrust: false, up: false, horizontal: 0 };

    this.player.update(dt, activeInput, isRunning);
    if (isRunning) {
      this.syncFuelHud();
    }
  }

  /**
   * Update checkpoint animations and award score on newly crossed rings.
   * @param {number} dt
   * @param {{ x: number, y: number }} prevPlayerCenter
   */
  updateCheckpoints(dt, prevPlayerCenter) {
    this.checkpoints.updateAnimations(dt);

    if (this.state !== GAME_STATES.RUNNING) {
      return;
    }

    const newlyCollected = this.checkpoints.checkPlayerCollisions(
      prevPlayerCenter,
      this.player
    );

    if (newlyCollected.length === 0) {
      return;
    }

    let pointsEarned = 0;
    for (const cp of newlyCollected) {
      pointsEarned += cp.points;
    }

    this.score += pointsEarned;
    this.syncHud();

    const message =
      this.checkpoints.getRemainingCount() === 0
        ? `ALL CHECKPOINTS CLEARED! +${pointsEarned}`
        : `CHECKPOINT CLEARED! +${pointsEarned}`;

    this.notificationTimer = CHECKPOINT_CONFIG.NOTIFICATION_DURATION;
    this.ui.showNotification(message);
  }

  /**
   * Count down temporary HUD notification banner using delta time.
   * @param {number} dt
   */
  updateNotification(dt) {
    if (this.notificationTimer <= 0) {
      return;
    }

    this.notificationTimer = Math.max(0, this.notificationTimer - dt);
    if (this.notificationTimer === 0) {
      this.ui.hideNotification();
    }
  }

  /**
   * Separated render phase.
   */
  render() {
    this.renderer.render({
      stars: this.stars,
      arenaTime: this.arenaTime,
      gridOffset: this.gridOffset,
      player: this.player,
      checkpoints: this.checkpoints.checkpoints,
      checkpointEffects: {
        shockwaves: this.checkpoints.shockwaves,
        particles: this.checkpoints.particles,
        floatingTexts: this.checkpoints.floatingTexts,
      },
    });
  }

  destroy() {
    this.stopLoop();
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.unsubscribePauseKey) {
      this.unsubscribePauseKey();
    }
    this.input.destroy();
  }
}
