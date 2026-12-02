import {
  CHECKPOINT_CONFIG,
  FUEL_CONFIG,
  GAME_CONFIG,
  GAME_STATES,
  HAZARD_CONFIG,
  STARFIELD_LAYERS,
} from './config.js';
import { SoundManager } from './audio.js';
import { CheckpointManager } from './checkpoints.js';
import { HazardManager } from './hazards.js';
import { InputManager } from './input.js';
import { LEVEL_1 } from './level1.js';
import { LEVEL_2 } from './level2.js';
import { Player } from './player.js';
import { Renderer } from './renderer.js';
import { UIManager } from './ui.js';

const LEVELS = Object.freeze({
  1: LEVEL_1,
  2: LEVEL_2,
});

/**
 * Core Game controller for JETPACK RACE (Phase 08).
 * Orchestrates a single requestAnimationFrame loop, delta-time updates,
 * Main Menu / Playing / Paused / Level Completed / Game Over state machine,
 * Web Audio sound effects, screen shake, hazards, checkpoints, fuel, and rendering.
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.level = LEVEL_1;
    this.renderer = new Renderer(canvas);
    this.input = new InputManager();
    this.sound = new SoundManager();
    this.player = new Player();
    this.checkpoints = new CheckpointManager(this.level.checkpoints);
    this.hazards = new HazardManager(this.level.hazards ?? []);
    this.ui = new UIManager();

    this.state = GAME_STATES.LOADING;
    this.loadingElapsed = 0;
    this.arenaTime = 0;
    this.gridOffset = 0;
    this.score = 0;
    this.notificationTimer = 0;
    this.finishWarningCooldown = 0;
    this.strandedTimer = 0;
    this.shakeTimer = 0;
    this.shakeDuration = 0.24;
    this.shakeIntensity = 7;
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
    this.restartLevel = this.restartLevel.bind(this);
    this.goToMainMenu = this.goToMainMenu.bind(this);
    this.selectLevel = this.selectLevel.bind(this);
    this.startNextLevel = this.startNextLevel.bind(this);
    this.dismissTutorial = this.dismissTutorial.bind(this);
    this.togglePause = this.togglePause.bind(this);
    this.toggleSound = this.toggleSound.bind(this);

    this.player.reset(this.level.startPosition);
    this.bindEvents();
    this.ui.setLevelMetadata(LEVEL_1, LEVEL_2);
    this.ui.setSoundEnabled(this.sound.isEnabled());
    this.applyLevelUI();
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
    this.ui.onPause(() => this.pauseGame(true));
    this.ui.onResume(this.resumeGame);
    this.ui.onRestart(this.restartLevel);
    this.ui.onMainMenu(this.goToMainMenu);
    this.ui.onDismissTutorial(this.dismissTutorial);
    this.ui.onSelectLevel(this.selectLevel);
    this.ui.onNextLevel(this.startNextLevel);
    this.ui.onSoundToggle(this.toggleSound);
    this.ui.onLevelMenuToggle(
      () => this.sound.playButtonClick(),
      () => this.sound.playButtonClick()
    );
  }

  toggleSound() {
    const enabled = this.sound.toggle();
    this.ui.setSoundEnabled(enabled);
    if (enabled) {
      this.sound.playButtonClick();
    }
  }

  applyLevelUI() {
    this.ui.setActiveLevelUI(this.level);
    this.ui.setTutorialInstructions(this.level.tutorialInstructions ?? []);
  }

  /**
   * Switch active level configuration and preview arena on the start screen.
   * @param {number} levelId
   */
  selectLevel(levelId, silent = false) {
    if (
      this.state !== GAME_STATES.LOADING &&
      this.state !== GAME_STATES.MAIN_MENU &&
      this.state !== GAME_STATES.LEVEL_COMPLETED
    ) {
      return;
    }

    const nextLevel = LEVELS[levelId];
    if (!nextLevel) {
      return;
    }

    if (!silent) {
      this.sound.playButtonClick();
    }
    this.level = nextLevel;
    this.resetLevelEntities();
    this.applyLevelUI();
    this.syncHud();
  }

  startNextLevel() {
    if (this.level.id === 1) {
      this.sound.playButtonClick();
      this.selectLevel(2, true);
      this.resetRunState();
    }
  }

  dismissTutorial() {
    this.sound.playButtonClick();
    this.ui.hideTutorial();
  }

  handleResize() {
    this.renderer.resize();
  }

  handleVisibilityChange() {
    if (document.hidden && this.state === GAME_STATES.PLAYING) {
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

  resetLevelEntities() {
    this.player.reset(this.level.startPosition);
    this.checkpoints.reset(this.level.checkpoints);
    this.hazards.reset(this.level.hazards ?? []);
    this.score = 0;
    this.notificationTimer = 0;
    this.finishWarningCooldown = 0;
    this.strandedTimer = 0;
    this.shakeTimer = 0;
    this.sound.setThrustActive(false);
  }

  resetRunState() {
    this.resetLevelEntities();
    this.state = GAME_STATES.PLAYING;
    this.lastTimestamp = performance.now();

    this.ui.hideStartScreen();
    this.ui.hidePauseScreen();
    this.ui.hideCompleteScreen();
    this.ui.hideGameOverScreen();
    this.ui.hideNotification();
    this.ui.hideHazardFlash();
    this.ui.showHud();

    if (
      Array.isArray(this.level.tutorialInstructions) &&
      this.level.tutorialInstructions.length > 0
    ) {
      this.ui.showTutorial();
    } else {
      this.ui.hideTutorial();
    }

    this.syncHud();
  }

  startGame() {
    if (this.state !== GAME_STATES.MAIN_MENU) {
      return;
    }

    this.sound.playButtonClick();
    this.resetRunState();
  }

  restartLevel() {
    if (
      this.state !== GAME_STATES.PLAYING &&
      this.state !== GAME_STATES.PAUSED &&
      this.state !== GAME_STATES.LEVEL_COMPLETED &&
      this.state !== GAME_STATES.GAME_OVER
    ) {
      return;
    }

    this.sound.playButtonClick();
    this.resetRunState();
  }

  goToMainMenu() {
    if (this.state === GAME_STATES.LOADING) {
      return;
    }

    this.sound.playButtonClick();
    this.resetLevelEntities();
    this.state = GAME_STATES.MAIN_MENU;
    this.lastTimestamp = performance.now();

    this.applyLevelUI();
    this.syncHud();
    this.ui.showStartScreen();
  }

  pauseGame(fromClick = false) {
    if (this.state !== GAME_STATES.PLAYING) {
      return;
    }

    if (fromClick) {
      this.sound.playButtonClick();
    }
    this.sound.setThrustActive(false);
    this.state = GAME_STATES.PAUSED;
    this.ui.showPauseScreen();
  }

  resumeGame() {
    if (this.state !== GAME_STATES.PAUSED) {
      return;
    }

    this.sound.playButtonClick();
    this.state = GAME_STATES.PLAYING;
    this.lastTimestamp = performance.now();
    this.ui.hidePauseScreen();
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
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
        this.state = GAME_STATES.MAIN_MENU;
      }
    }

    if (
      this.state === GAME_STATES.PAUSED ||
      this.state === GAME_STATES.GAME_OVER ||
      this.state === GAME_STATES.LEVEL_COMPLETED
    ) {
      return;
    }

    this.updateEnvironment(dt);

    const prevPlayerCenter = {
      x: this.player.position.x,
      y: this.player.position.y,
    };

    this.updatePlayer(dt);
    this.updateHazards(dt);
    this.updateCheckpoints(dt, prevPlayerCenter);
    this.checkFinishLine(dt);
    this.checkGameOver(dt);
    this.updateNotification(dt);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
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
    const isPlaying = this.state === GAME_STATES.PLAYING;
    const activeInput = isPlaying
      ? this.input.getState()
      : { thrust: false, up: false, horizontal: 0 };

    this.player.update(dt, activeInput, isPlaying, this.level.platforms);
    this.sound.setThrustActive(isPlaying && this.player.isThrusting);
    if (isPlaying) {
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

    if (this.state !== GAME_STATES.PLAYING) {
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
    this.sound.playCheckpoint();
    this.syncHud();

    const message =
      this.checkpoints.getRemainingCount() === 0
        ? `ALL RINGS CLEARED! HEAD TO FINISH (+${pointsEarned})`
        : `CHECKPOINT CLEARED! +${pointsEarned}`;

    this.notificationTimer = CHECKPOINT_CONFIG.NOTIFICATION_DURATION;
    this.ui.showNotification(message);
  }

  /**
   * Update moving hazards and handle player collision penalty with cooldown.
   * @param {number} dt
   */
  updateHazards(dt) {
    this.hazards.update(dt);

    if (this.state !== GAME_STATES.PLAYING) {
      return;
    }

    const hitHazard = this.hazards.checkPlayerCollision(this.player);
    if (!hitHazard) {
      return;
    }

    const penalty = hitHazard.penaltyPoints ?? HAZARD_CONFIG.penaltyPoints;
    this.score = Math.max(0, this.score - penalty);

    this.player.applyHazardHit(
      {
        x: hitHazard.x + hitHazard.width * 0.5,
        y: hitHazard.y + hitHazard.height * 0.5,
      },
      HAZARD_CONFIG
    );
    this.hazards.spawnHitEffect(this.player.position.x, this.player.position.y);
    this.sound.playHazardHit();
    this.shakeTimer = this.shakeDuration;
    this.syncHud();

    this.ui.triggerHazardFlash();
    this.notificationTimer = HAZARD_CONFIG.notificationDuration;
    this.ui.showNotification(`HAZARD HIT! -${penalty} PTS`, 'warning');
  }

  /**
   * Check whether the player has reached the level finish line.
   * Blocks completion until all checkpoints have been collected.
   * @param {number} dt
   */
  checkFinishLine(dt) {
    if (this.state !== GAME_STATES.PLAYING) {
      return;
    }

    if (this.finishWarningCooldown > 0) {
      this.finishWarningCooldown = Math.max(0, this.finishWarningCooldown - dt);
    }

    if (!this.player.intersects(this.level.finishLine)) {
      return;
    }

    const remaining = this.checkpoints.getRemainingCount();
    if (remaining > 0) {
      if (this.finishWarningCooldown === 0) {
        this.finishWarningCooldown = 2.0;
        this.notificationTimer = CHECKPOINT_CONFIG.NOTIFICATION_DURATION;
        this.ui.showNotification(
          `COLLECT ALL CHECKPOINTS FIRST! (${remaining} LEFT)`,
          'warning'
        );
      }
      return;
    }

    this.completeLevel();
  }

  /**
   * Detect stranded out-of-fuel failure condition without inventing extra lose rules.
   * Runs after checkFinishLine() so gliding into an unlocked finish with 0% fuel still wins.
   * @param {number} dt
   */
  checkGameOver(dt) {
    if (this.state !== GAME_STATES.PLAYING) {
      return;
    }

    const isStranded =
      this.player.isOutOfFuel() &&
      this.player.isGrounded &&
      !this.player.isOnStartingPlatform;

    if (!isStranded) {
      this.strandedTimer = 0;
      return;
    }

    this.strandedTimer += dt;
    if (this.strandedTimer >= FUEL_CONFIG.strandedGraceDuration) {
      this.triggerGameOver(
        'Fuel depleted away from a recharge pad. Manage thrust carefully to reach the finish!'
      );
    }
  }

  triggerGameOver(reason) {
    this.state = GAME_STATES.GAME_OVER;
    this.player.velocity.x = 0;
    this.player.velocity.y = 0;
    this.player.isThrusting = false;
    this.shakeTimer = 0;
    this.sound.setThrustActive(false);
    this.sound.playGameOver();

    this.ui.hideNotification();
    this.ui.hideTutorial();
    this.ui.hideHazardFlash();
    this.ui.showGameOverScreen({
      reason,
      score: this.score,
      collected: this.checkpoints.getCollectedCount(),
      total: this.checkpoints.getTotalCount(),
    });
  }

  completeLevel() {
    this.state = GAME_STATES.LEVEL_COMPLETED;
    this.player.velocity.x = 0;
    this.player.velocity.y = 0;
    this.player.isThrusting = false;
    this.shakeTimer = 0;
    this.sound.setThrustActive(false);
    this.sound.playLevelComplete();

    this.ui.hideNotification();
    this.ui.hideTutorial();
    this.ui.hideHazardFlash();
    this.ui.showCompleteScreen({
      eyebrow: this.level.completeEyebrow ?? 'TUTORIAL RACE CLEARED',
      title: this.level.completeTitle ?? 'LEVEL 1 COMPLETE!',
      subtitle:
        this.level.completeSubtitle ??
        'All checkpoints cleared and finish line crossed. Your orbital flight rig is race-ready.',
      hasNextLevel: this.level.id === 1,
      score: this.score,
      fuelPercent: Math.round(this.player.getFuelRatio() * 100),
      collected: this.checkpoints.getCollectedCount(),
      total: this.checkpoints.getTotalCount(),
    });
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
    let shakeOffset = null;
    if (this.shakeTimer > 0 && this.state === GAME_STATES.PLAYING) {
      const strength = (this.shakeTimer / this.shakeDuration) * this.shakeIntensity;
      shakeOffset = {
        x: (Math.random() * 2 - 1) * strength,
        y: (Math.random() * 2 - 1) * strength,
      };
    }

    this.renderer.render({
      stars: this.stars,
      arenaTime: this.arenaTime,
      gridOffset: this.gridOffset,
      shakeOffset,
      theme: this.level.theme ?? null,
      platforms: this.level.platforms,
      finishLine: this.level.finishLine,
      isFinishUnlocked: this.checkpoints.getRemainingCount() === 0,
      player: this.player,
      checkpoints: this.checkpoints.checkpoints,
      hazards: this.hazards.hazards,
      hazardParticles: this.hazards.particles,
      hazardShockwaves: this.hazards.shockwaves,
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
    this.ui.destroy();
    this.input.destroy();
    this.sound.destroy();
  }
}
