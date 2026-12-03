/**
 * DOM UI controller for JETPACK RACE.
 * Manages loading/start screen, pause overlay, HUD indicators, and fatal errors.
 */
export class UIManager {
  constructor() {
    this.startScreen = this.getElement('start-screen');
    this.pauseScreen = this.getElement('pause-screen');
    this.completeScreen = this.getElement('complete-screen');
    this.gameOverScreen = this.getElement('gameover-screen');
    this.errorScreen = this.getElement('error-screen');
    this.hudOverlay = this.getElement('hud-overlay');

    this.loadingStatus = this.getElement('loading-status');
    this.loadingPercent = this.getElement('loading-percent');
    this.loadingBar = this.getElement('loading-bar');

    this.startButton = this.getElement('btn-start');
    this.openLevelsButton = this.getElement('btn-open-levels');
    this.closeLevelsButton = this.getElement('btn-close-levels');
    this.playSelectedButton = this.getElement('btn-play-selected');
    this.soundToggleButton = this.getElement('btn-sound-toggle');
    this.hudSoundButton = this.getElement('btn-hud-sound');

    this.menuMainView = this.getElement('menu-main-view');
    this.menuLevelsView = this.getElement('menu-levels-view');
    this.selectedLevelBadge = this.getElement('menu-selected-level-badge');

    this.level1Difficulty = this.getElement('level-1-difficulty');
    this.level1Desc = this.getElement('level-1-desc');
    this.level2Difficulty = this.getElement('level-2-difficulty');
    this.level2Desc = this.getElement('level-2-desc');

    this.selectLevel1Button = this.getElement('btn-select-level-1');
    this.selectLevel2Button = this.getElement('btn-select-level-2');
    this.pauseButton = this.getElement('btn-pause');
    this.resumeButton = this.getElement('btn-resume');
    this.pauseRestartButton = this.getElement('btn-pause-restart');
    this.pauseMenuButton = this.getElement('btn-pause-menu');
    this.nextLevelButton = this.getElement('btn-next-level');
    this.restartButton = this.getElement('btn-restart');
    this.completeMenuButton = this.getElement('btn-complete-menu');
    this.retryButton = this.getElement('btn-retry');
    this.gameOverMenuButton = this.getElement('btn-gameover-menu');

    this.tutorialPanel = this.getElement('tutorial-panel');
    this.tutorialList = this.getElement('tutorial-list');
    this.dismissTutorialButton = this.getElement('btn-dismiss-tutorial');

    this.completeEyebrow = this.getElement('complete-eyebrow');
    this.completeTitle = this.getElement('complete-title');
    this.completeSubtitle = this.getElement('complete-subtitle');
    this.completeScore = this.getElement('complete-score');
    this.completeFuel = this.getElement('complete-fuel');
    this.completeCheckpoints = this.getElement('complete-checkpoints');

    this.gameOverReason = this.getElement('gameover-reason');
    this.gameOverScore = this.getElement('gameover-score');
    this.gameOverCheckpoints = this.getElement('gameover-checkpoints');

    this.hudPhase = this.getElement('hud-phase');
    this.hazardFlash = this.getElement('hud-hazard-flash');
    this.fuelBadge = this.getElement('hud-fuel-badge');
    this.fuelFill = this.getElement('hud-fuel-fill');
    this.fuelText = this.getElement('hud-fuel-text');
    this.fuelStatus = this.getElement('hud-fuel-status');
    this.scoreValue = this.getElement('hud-score');
    this.checkpointsCollected = this.getElement('hud-checkpoints-collected');
    this.checkpointsTotal = this.getElement('hud-checkpoints-total');
    this.checkpointsRemaining = this.getElement('hud-checkpoints-remaining');
    this.notificationBanner = this.getElement('hud-notification');
    this.errorMessage = this.getElement('error-message');

    this._listeners = [];
    this._lastScore = null;
    this._lastCollected = null;
    this._lastTotal = null;
    this._lastFuelWidth = null;
    this._lastFuelPercent = null;
    this._lastFuelMode = null;
  }

  /**
   * Register a DOM event listener and track it for clean teardown.
   */
  bindListener(element, eventName, handler) {
    element.addEventListener(eventName, handler);
    this._listeners.push({ element, eventName, handler });
  }

  /**
   * @param {string} id
   * @returns {HTMLElement}
   */
  getElement(id) {
    const element = document.getElementById(id);
    if (!element) {
      throw new Error(`Required UI element "#${id}" was not found in DOM.`);
    }
    return element;
  }

  /**
   * Update loading progress bar on the initial screen.
   * @param {number} progress Ratio from 0 to 1
   */
  setLoadingProgress(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    const percent = Math.round(clamped * 100);

    this.loadingBar.style.width = `${percent}%`;
    this.loadingPercent.textContent = `${percent}%`;

    if (clamped >= 1) {
      this.loadingStatus.textContent = 'ARENA SYSTEMS READY';
      this.startButton.disabled = false;
      this.startButton.textContent = 'PLAY';
      this.playSelectedButton.disabled = false;
    } else {
      this.loadingStatus.textContent = 'INITIALIZING ARENA SYSTEMS...';
      this.startButton.disabled = true;
      this.startButton.textContent = 'LOADING...';
      this.playSelectedButton.disabled = true;
    }
  }

  showStartScreen() {
    this.showMainMenuView();
    this.startScreen.classList.remove('hidden');
    this.startScreen.setAttribute('aria-hidden', 'false');
    this.hidePauseScreen();
    this.hideCompleteScreen();
    this.hideGameOverScreen();
    this.hideHud();
  }

  hideStartScreen() {
    this.startButton.blur();
    this.playSelectedButton.blur();
    this.openLevelsButton.blur();
    this.closeLevelsButton.blur();
    this.startScreen.classList.add('hidden');
    this.startScreen.setAttribute('aria-hidden', 'true');
  }

  showMainMenuView() {
    this.closeLevelsButton.blur();
    this.menuLevelsView.classList.add('hidden');
    this.menuLevelsView.setAttribute('aria-hidden', 'true');
    this.menuMainView.classList.remove('hidden');
    this.menuMainView.setAttribute('aria-hidden', 'false');
  }

  showLevelSelectView() {
    this.openLevelsButton.blur();
    this.menuMainView.classList.add('hidden');
    this.menuMainView.setAttribute('aria-hidden', 'true');
    this.menuLevelsView.classList.remove('hidden');
    this.menuLevelsView.setAttribute('aria-hidden', 'false');
  }

  showPauseScreen() {
    this.pauseButton.blur();
    this.pauseScreen.classList.remove('hidden');
    this.pauseScreen.setAttribute('aria-hidden', 'false');
  }

  hidePauseScreen() {
    this.resumeButton.blur();
    this.pauseRestartButton.blur();
    this.pauseMenuButton.blur();
    this.pauseScreen.classList.add('hidden');
    this.pauseScreen.setAttribute('aria-hidden', 'true');
  }

  /**
   * @param {ReadonlyArray<string>} instructions
   */
  setTutorialInstructions(instructions) {
    this.tutorialList.replaceChildren();
    for (const line of instructions) {
      const li = document.createElement('li');
      li.textContent = line;
      this.tutorialList.appendChild(li);
    }
  }

  showTutorial() {
    this.tutorialPanel.classList.remove('hidden');
    this.tutorialPanel.setAttribute('aria-hidden', 'false');
  }

  hideTutorial() {
    this.dismissTutorialButton.blur();
    this.tutorialPanel.classList.add('hidden');
    this.tutorialPanel.setAttribute('aria-hidden', 'true');
  }

  /**
   * @param {{
   *   eyebrow?: string,
   *   title?: string,
   *   subtitle?: string,
   *   hasNextLevel?: boolean,
   *   score: number,
   *   fuelPercent: number,
   *   collected: number,
   *   total: number
   * }} summary
   */
  showCompleteScreen({
    eyebrow,
    title,
    subtitle,
    hasNextLevel = false,
    score,
    fuelPercent,
    collected,
    total,
  }) {
    this.completeEyebrow.textContent = eyebrow ?? 'RACE CLEARED';
    this.completeTitle.textContent = title ?? 'LEVEL COMPLETE!';
    this.completeSubtitle.textContent =
      subtitle ?? 'All checkpoints cleared and finish line crossed.';

    this.nextLevelButton.classList.toggle('hidden', !hasNextLevel);
    this.restartButton.classList.toggle('btn-primary', !hasNextLevel);
    this.restartButton.classList.toggle('btn-ghost', hasNextLevel);

    this.completeScore.textContent = String(score);
    this.completeFuel.textContent = `${fuelPercent}%`;
    this.completeCheckpoints.textContent = `${collected} / ${total}`;
    this.completeScreen.classList.remove('hidden');
    this.completeScreen.setAttribute('aria-hidden', 'false');
  }

  hideCompleteScreen() {
    this.restartButton.blur();
    this.nextLevelButton.blur();
    this.completeMenuButton.blur();
    this.completeScreen.classList.add('hidden');
    this.completeScreen.setAttribute('aria-hidden', 'true');
  }

  /**
   * @param {{ reason?: string, score: number, collected: number, total: number }} summary
   */
  showGameOverScreen({ reason, score, collected, total }) {
    this.gameOverReason.textContent =
      reason ?? 'Your jetpack ran out of fuel away from a recharge pad.';
    this.gameOverScore.textContent = String(score);
    this.gameOverCheckpoints.textContent = `${collected} / ${total}`;
    this.gameOverScreen.classList.remove('hidden');
    this.gameOverScreen.setAttribute('aria-hidden', 'false');
  }

  hideGameOverScreen() {
    this.retryButton.blur();
    this.gameOverMenuButton.blur();
    this.gameOverScreen.classList.add('hidden');
    this.gameOverScreen.setAttribute('aria-hidden', 'true');
  }

  /**
   * Populate level selection card metadata from level configs.
   * @param {object} level1
   * @param {object} level2
   */
  setLevelMetadata(level1, level2) {
    this.level1Difficulty.textContent = level1.difficulty ?? 'EASY';
    this.level1Desc.textContent = level1.description ?? '';
    this.level2Difficulty.textContent = level2.difficulty ?? 'CHALLENGING';
    this.level2Desc.textContent = level2.description ?? '';
  }

  /**
   * Update active level label in HUD, main menu badge, and level cards.
   * @param {object} level
   */
  setActiveLevelUI(level) {
    this.hudPhase.textContent = level.hudPhaseLabel ?? level.name;
    this.selectedLevelBadge.textContent = `${level.shortTitle ?? level.name} • ${level.difficulty ?? 'STANDARD'}`;
    this.selectLevel1Button.classList.toggle('is-active', level.id === 1);
    this.selectLevel2Button.classList.toggle('is-active', level.id === 2);
  }

  /**
   * Sync sound toggle button labels across main menu and HUD.
   * @param {boolean} enabled
   */
  setSoundEnabled(enabled) {
    const label = enabled ? 'SOUND: ON' : 'SOUND: OFF';
    this.soundToggleButton.textContent = label;
    this.hudSoundButton.textContent = label;
    this.soundToggleButton.classList.toggle('is-muted', !enabled);
    this.hudSoundButton.classList.toggle('is-muted', !enabled);
  }

  triggerHazardFlash() {
    this.hazardFlash.classList.add('hidden');
    void this.hazardFlash.offsetWidth;
    this.hazardFlash.classList.remove('hidden');
  }

  hideHazardFlash() {
    this.hazardFlash.classList.add('hidden');
  }

  showHud() {
    this.hudOverlay.classList.remove('hidden');
    this.hudOverlay.setAttribute('aria-hidden', 'false');
  }

  hideHud() {
    this.hudOverlay.classList.add('hidden');
    this.hudOverlay.setAttribute('aria-hidden', 'true');
    this.hideNotification();
    this.hideTutorial();
    this.hideHazardFlash();
  }

  /**
   * @param {number} score
   */
  updateScore(score) {
    if (this._lastScore === score) {
      return;
    }
    this._lastScore = score;
    this.scoreValue.textContent = String(score);
  }

  /**
   * @param {number} collected
   * @param {number} total
   */
  updateCheckpoints(collected, total) {
    if (this._lastCollected === collected && this._lastTotal === total) {
      return;
    }
    this._lastCollected = collected;
    this._lastTotal = total;

    const remaining = Math.max(0, total - collected);
    this.checkpointsCollected.textContent = String(collected);
    this.checkpointsTotal.textContent = String(total);
    this.checkpointsRemaining.textContent = String(remaining);
  }

  /**
   * @param {string} message
   * @param {'info' | 'warning'} [variant]
   */
  showNotification(message, variant = 'info') {
    this.notificationBanner.textContent = message;
    this.notificationBanner.classList.toggle('is-warning', variant === 'warning');
    this.notificationBanner.classList.add('hidden');
    void this.notificationBanner.offsetWidth;
    this.notificationBanner.classList.remove('hidden');
    this.notificationBanner.setAttribute('aria-hidden', 'false');
  }

  hideNotification() {
    this.notificationBanner.classList.remove('is-warning');
    this.notificationBanner.classList.add('hidden');
    this.notificationBanner.setAttribute('aria-hidden', 'true');
  }

  /**
   * Smoothly update the fuel bar, percentage readout, and low/empty/recharge status.
   * Uses dirty checking to avoid redundant DOM writes when fuel is unchanged.
   * @param {number} fuelRatio Normalized 0..1 fuel level
   * @param {{ isLow?: boolean, isEmpty?: boolean, isRecharging?: boolean }} [status]
   */
  updateFuel(fuelRatio, status = {}) {
    const clamped = Math.max(0, Math.min(1, fuelRatio));
    const scaleValue = clamped.toFixed(4);
    const displayPercent = Math.round(clamped * 100);

    if (this._lastFuelWidth !== scaleValue) {
      this._lastFuelWidth = scaleValue;
      this.fuelFill.style.transform = `scaleX(${scaleValue})`;
    }

    if (this._lastFuelPercent !== displayPercent) {
      this._lastFuelPercent = displayPercent;
      this.fuelText.textContent = `${displayPercent}%`;

      const progressBar = this.fuelFill.parentElement;
      if (progressBar) {
        progressBar.setAttribute('aria-valuenow', String(displayPercent));
      }
    }

    const isEmpty = Boolean(status.isEmpty ?? clamped <= 0);
    const isLow = !isEmpty && Boolean(status.isLow);
    const isRecharging = !isEmpty && Boolean(status.isRecharging);
    const mode = isEmpty
      ? 'empty'
      : isRecharging
        ? 'recharging'
        : isLow
          ? 'low'
          : clamped > 0.55
            ? 'sufficient'
            : 'medium';

    if (this._lastFuelMode === mode) {
      return;
    }
    this._lastFuelMode = mode;

    this.fuelBadge.classList.toggle('is-empty', mode === 'empty');
    this.fuelBadge.classList.toggle('is-low', mode === 'low');
    this.fuelBadge.classList.toggle('is-recharging', mode === 'recharging');
    this.fuelBadge.classList.toggle('is-sufficient', mode === 'sufficient');
    this.fuelBadge.classList.toggle('is-medium', mode === 'medium');

    if (mode === 'empty') {
      this.fuelStatus.textContent = 'EMPTY FUEL';
      this.fuelStatus.classList.remove('hidden');
    } else if (mode === 'recharging') {
      this.fuelStatus.textContent = 'REFILL';
      this.fuelStatus.classList.remove('hidden');
    } else if (mode === 'low') {
      this.fuelStatus.textContent = 'LOW FUEL';
      this.fuelStatus.classList.remove('hidden');
    } else {
      this.fuelStatus.textContent = '';
      this.fuelStatus.classList.add('hidden');
    }
  }

  /**
   * @param {string} message
   */
  showError(message) {
    this.errorMessage.textContent = message;
    this.errorScreen.classList.remove('hidden');
    this.errorScreen.setAttribute('aria-hidden', 'false');
    this.hideStartScreen();
    this.hidePauseScreen();
    this.hideCompleteScreen();
    this.hideGameOverScreen();
    this.hideHud();
  }

  /**
   * @param {() => void} handler
   */
  onStart(handler) {
    this.bindListener(this.startButton, 'click', handler);
    this.bindListener(this.playSelectedButton, 'click', handler);
  }

  /**
   * @param {() => void} handler
   */
  onSoundToggle(handler) {
    this.bindListener(this.soundToggleButton, 'click', () => {
      this.soundToggleButton.blur();
      handler();
    });
    this.bindListener(this.hudSoundButton, 'click', () => {
      this.hudSoundButton.blur();
      handler();
    });
  }

  /**
   * @param {() => void} onOpen
   * @param {() => void} onClose
   */
  onLevelMenuToggle(onOpen, onClose) {
    this.bindListener(this.openLevelsButton, 'click', () => {
      this.showLevelSelectView();
      onOpen?.();
    });
    this.bindListener(this.closeLevelsButton, 'click', () => {
      this.showMainMenuView();
      onClose?.();
    });
  }

  /**
   * @param {() => void} handler
   */
  onPause(handler) {
    this.bindListener(this.pauseButton, 'click', handler);
  }

  /**
   * @param {() => void} handler
   */
  onResume(handler) {
    this.bindListener(this.resumeButton, 'click', handler);
  }

  /**
   * @param {() => void} handler
   */
  onRestart(handler) {
    this.bindListener(this.restartButton, 'click', handler);
    this.bindListener(this.pauseRestartButton, 'click', handler);
    this.bindListener(this.retryButton, 'click', handler);
  }

  /**
   * @param {() => void} handler
   */
  onMainMenu(handler) {
    this.bindListener(this.pauseMenuButton, 'click', handler);
    this.bindListener(this.completeMenuButton, 'click', handler);
    this.bindListener(this.gameOverMenuButton, 'click', handler);
  }

  /**
   * @param {() => void} handler
   */
  onDismissTutorial(handler) {
    this.bindListener(this.dismissTutorialButton, 'click', handler);
  }

  /**
   * @param {(levelId: number) => void} handler
   */
  onSelectLevel(handler) {
    this.bindListener(this.selectLevel1Button, 'click', () => {
      this.selectLevel1Button.blur();
      handler(1);
    });
    this.bindListener(this.selectLevel2Button, 'click', () => {
      this.selectLevel2Button.blur();
      handler(2);
    });
  }

  /**
   * @param {() => void} handler
   */
  onNextLevel(handler) {
    this.bindListener(this.nextLevelButton, 'click', handler);
  }

  destroy() {
    for (const { element, eventName, handler } of this._listeners) {
      element.removeEventListener(eventName, handler);
    }
    this._listeners.length = 0;
  }
}
