/**
 * DOM UI controller for JETPACK RACE.
 * Manages loading/start screen, pause overlay, HUD indicators, and fatal errors.
 */
export class UIManager {
  constructor() {
    this.startScreen = this.getElement('start-screen');
    this.pauseScreen = this.getElement('pause-screen');
    this.errorScreen = this.getElement('error-screen');
    this.hudOverlay = this.getElement('hud-overlay');

    this.loadingStatus = this.getElement('loading-status');
    this.loadingPercent = this.getElement('loading-percent');
    this.loadingBar = this.getElement('loading-bar');

    this.startButton = this.getElement('btn-start');
    this.pauseButton = this.getElement('btn-pause');
    this.resumeButton = this.getElement('btn-resume');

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
      this.startButton.textContent = 'START RACE';
    } else {
      this.loadingStatus.textContent = 'INITIALIZING ARENA SYSTEMS...';
      this.startButton.disabled = true;
      this.startButton.textContent = 'LOADING...';
    }
  }

  showStartScreen() {
    this.startScreen.classList.remove('hidden');
    this.startScreen.setAttribute('aria-hidden', 'false');
    this.hidePauseScreen();
    this.hideHud();
  }

  hideStartScreen() {
    this.startButton.blur();
    this.startScreen.classList.add('hidden');
    this.startScreen.setAttribute('aria-hidden', 'true');
  }

  showPauseScreen() {
    this.pauseButton.blur();
    this.pauseScreen.classList.remove('hidden');
    this.pauseScreen.setAttribute('aria-hidden', 'false');
  }

  hidePauseScreen() {
    this.resumeButton.blur();
    this.pauseScreen.classList.add('hidden');
    this.pauseScreen.setAttribute('aria-hidden', 'true');
  }

  showHud() {
    this.hudOverlay.classList.remove('hidden');
    this.hudOverlay.setAttribute('aria-hidden', 'false');
  }

  hideHud() {
    this.hudOverlay.classList.add('hidden');
    this.hudOverlay.setAttribute('aria-hidden', 'true');
    this.hideNotification();
  }

  /**
   * @param {number} score
   */
  updateScore(score) {
    this.scoreValue.textContent = String(score);
  }

  /**
   * @param {number} collected
   * @param {number} total
   */
  updateCheckpoints(collected, total) {
    const remaining = Math.max(0, total - collected);
    this.checkpointsCollected.textContent = String(collected);
    this.checkpointsTotal.textContent = String(total);
    this.checkpointsRemaining.textContent = String(remaining);
  }

  /**
   * @param {string} message
   */
  showNotification(message) {
    this.notificationBanner.textContent = message;
    this.notificationBanner.classList.remove('hidden');
    this.notificationBanner.setAttribute('aria-hidden', 'false');
  }

  hideNotification() {
    this.notificationBanner.classList.add('hidden');
    this.notificationBanner.setAttribute('aria-hidden', 'true');
  }

  /**
   * Smoothly update the fuel bar, percentage readout, and low/empty/recharge status.
   * @param {number} fuelRatio Normalized 0..1 fuel level
   * @param {{ isLow?: boolean, isEmpty?: boolean, isRecharging?: boolean }} [status]
   */
  updateFuel(fuelRatio, status = {}) {
    const clamped = Math.max(0, Math.min(1, fuelRatio));
    const widthPercent = (clamped * 100).toFixed(2);
    const displayPercent = Math.round(clamped * 100);

    this.fuelFill.style.width = `${widthPercent}%`;
    this.fuelText.textContent = `${displayPercent}%`;

    const progressBar = this.fuelFill.parentElement;
    if (progressBar) {
      progressBar.setAttribute('aria-valuenow', String(displayPercent));
    }

    const isEmpty = Boolean(status.isEmpty ?? clamped <= 0);
    const isLow = !isEmpty && Boolean(status.isLow);
    const isRecharging = !isEmpty && Boolean(status.isRecharging);

    this.fuelBadge.classList.toggle('is-empty', isEmpty);
    this.fuelBadge.classList.toggle('is-low', isLow && !isRecharging);
    this.fuelBadge.classList.toggle('is-recharging', isRecharging);

    if (isEmpty) {
      this.fuelStatus.textContent = 'EMPTY FUEL';
      this.fuelStatus.classList.remove('hidden');
    } else if (isRecharging) {
      this.fuelStatus.textContent = 'REFILL';
      this.fuelStatus.classList.remove('hidden');
    } else if (isLow) {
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
    this.hideHud();
  }

  /**
   * @param {() => void} handler
   */
  onStart(handler) {
    this.startButton.addEventListener('click', handler);
  }

  /**
   * @param {() => void} handler
   */
  onPause(handler) {
    this.pauseButton.addEventListener('click', handler);
  }

  /**
   * @param {() => void} handler
   */
  onResume(handler) {
    this.resumeButton.addEventListener('click', handler);
  }
}
