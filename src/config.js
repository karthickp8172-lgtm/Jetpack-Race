/**
 * Central configuration and constants for JETPACK RACE (Phase 02).
 */

export const GAME_CONFIG = Object.freeze({
  TITLE: 'JETPACK RACE',
  VIRTUAL_WIDTH: 1280,
  VIRTUAL_HEIGHT: 720,
  MAX_DELTA_TIME: 0.05,
  LOADING_DURATION: 0.55,
});

export const GAME_STATES = Object.freeze({
  LOADING: 'loading',
  START: 'start',
  RUNNING: 'running',
  PAUSED: 'paused',
});

export const COLORS = Object.freeze({
  BG_TOP: '#040612',
  BG_MID: '#0a1029',
  BG_BOTTOM: '#130b2e',
  NEBULA_CYAN: 'rgba(0, 245, 255, 0.12)',
  NEBULA_MAGENTA: 'rgba(255, 43, 214, 0.14)',
  GRID_LINE: 'rgba(0, 245, 255, 0.12)',
  HORIZON_GLOW: 'rgba(255, 43, 214, 0.45)',
  NEON_CYAN: '#00f5ff',
  NEON_MAGENTA: '#ff2bd6',
  NEON_LIME: '#39ff14',
  NEON_AMBER: '#ffbe0b',
  THRUST_CORE: '#e8fbff',
  THRUST_BLUE: '#00b7ff',
  THRUST_ORANGE: '#ff7b00',
  WHITE: '#f4f7ff',
  PLATFORM_BODY: '#121b3b',
  PLATFORM_DARK: '#090e24',
});

export const STARFIELD_LAYERS = Object.freeze([
  Object.freeze({
    count: 55,
    speed: 18,
    minRadius: 0.8,
    maxRadius: 1.5,
    alpha: 0.45,
    color: '#9ec5ff',
  }),
  Object.freeze({
    count: 35,
    speed: 42,
    minRadius: 1.3,
    maxRadius: 2.2,
    alpha: 0.72,
    color: '#00f5ff',
  }),
  Object.freeze({
    count: 18,
    speed: 78,
    minRadius: 1.8,
    maxRadius: 2.9,
    alpha: 0.9,
    color: '#ff9cf0',
  }),
]);

export const PLATFORM_CONFIG = Object.freeze({
  X: 160,
  Y: 540,
  WIDTH: 260,
  HEIGHT: 34,
});

export const ARENA_BOUNDS = Object.freeze({
  LEFT: 18,
  RIGHT: GAME_CONFIG.VIRTUAL_WIDTH - 18,
  CEILING: 18,
  FLOOR: GAME_CONFIG.VIRTUAL_HEIGHT - 28,
});

export const PLAYER_PHYSICS = Object.freeze({
  gravity: 1180,
  thrustPower: 2350,
  upAssistFactor: 0.85,
  horizontalAcceleration: 1850,
  friction: 6.5,
  maximumSpeed: 460,
  maximumFallSpeed: 680,
  maximumRiseSpeed: 540,
});

export const PLAYER_CONFIG = Object.freeze({
  WIDTH: 46,
  HEIGHT: 70,
  START_X: PLATFORM_CONFIG.X + PLATFORM_CONFIG.WIDTH * 0.5,
  START_Y: PLATFORM_CONFIG.Y - 70 * 0.5,
  MAX_FUEL: 100,
  IDLE_BOB_AMPLITUDE: 3.5,
  IDLE_BOB_SPEED: 3.2,
  MAX_TILT_ANGLE: 0.28,
});
