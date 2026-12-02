/**
 * Keyboard input manager for JETPACK RACE.
 * Tracks directional controls (WASD / Arrow keys), jetpack thrust (Spacebar),
 * and pause triggers while preventing unintended browser scrolling.
 */

const SCROLL_PREVENT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.pauseCallbacks = new Set();

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleWindowBlur = this.handleWindowBlur.bind(this);

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
  }

  /**
   * Prevent default browser scrolling on navigation/action keys.
   * Allows normal typing if an input/textarea ever receives focus.
   * @param {KeyboardEvent} event
   */
  shouldPreventDefault(event) {
    const target = event.target;
    const isEditable =
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable);

    if (isEditable) {
      return false;
    }

    return SCROLL_PREVENT_CODES.has(event.code);
  }

  /**
   * @param {KeyboardEvent} event
   */
  handleKeyDown(event) {
    if (this.shouldPreventDefault(event)) {
      event.preventDefault();
    }

    if (!event.repeat && (event.code === 'Escape' || event.code === 'KeyP')) {
      for (const callback of this.pauseCallbacks) {
        callback();
      }
    }

    this.keys.add(event.code);
  }

  /**
   * @param {KeyboardEvent} event
   */
  handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  handleWindowBlur() {
    this.keys.clear();
  }

  /**
   * Register a callback invoked when Pause key (P or Escape) is pressed.
   * @param {() => void} callback
   * @returns {() => void} Unsubscribe function
   */
  onPauseToggle(callback) {
    this.pauseCallbacks.add(callback);
    return () => {
      this.pauseCallbacks.delete(callback);
    };
  }

  /**
   * Returns a normalized snapshot of current directional and thrust inputs.
   */
  getState() {
    const up = this.keys.has('ArrowUp') || this.keys.has('KeyW');
    const down = this.keys.has('ArrowDown') || this.keys.has('KeyS');
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const thrust = this.keys.has('Space');

    return {
      up,
      down,
      left,
      right,
      thrust,
      horizontal: (right ? 1 : 0) - (left ? 1 : 0),
      vertical: (down ? 1 : 0) - (up ? 1 : 0),
    };
  }

  destroy() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.keys.clear();
    this.pauseCallbacks.clear();
  }
}
