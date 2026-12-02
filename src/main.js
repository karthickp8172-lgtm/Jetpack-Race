import { Game } from './game.js';

/**
 * Bootstrap JETPACK RACE cleanly and surface initialization errors if any occur.
 */
function bootstrapGame() {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Could not locate #game-canvas element.');
  }

  const game = new Game(canvas);
  game.startLoop();
}

function init() {
  try {
    bootstrapGame();
  } catch (error) {
    console.error('[JETPACK RACE] Initialization failed:', error);
    const errorScreen = document.getElementById('error-screen');
    const errorMessage = document.getElementById('error-message');

    if (errorMessage && error instanceof Error) {
      errorMessage.textContent = error.message;
    }
    if (errorScreen) {
      errorScreen.classList.remove('hidden');
      errorScreen.setAttribute('aria-hidden', 'false');
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
