import { PLAYER_CONFIG } from './config.js';

/**
 * Level 1: Tutorial Race configuration.
 * Defines the dedicated starting pad, safe landing platforms, 5-checkpoint route,
 * finish line gate, and tutorial instructions.
 */
const START_PLATFORM = Object.freeze({
  id: 'start-pad',
  x: 40,
  y: 550,
  width: 175,
  height: 28,
  label: 'START PAD',
  isRechargePad: true,
  kind: 'start',
});

export const LEVEL_1 = Object.freeze({
  id: 1,
  name: 'LEVEL 1: TUTORIAL RACE',
  shortTitle: 'LEVEL 1: TUTORIAL',
  difficulty: 'EASY',
  description:
    'Learn jetpack thrust, momentum, and fuel pacing across 5 open neon rings.',
  theme: Object.freeze({
    variant: 'skyway',
    bgTop: '#040612',
    bgMid: '#0a1029',
    bgBottom: '#130b2e',
    nebulaPrimary: '0, 245, 255',
    nebulaSecondary: '255, 43, 214',
    horizonColor: '#ff2bd6',
    horizonGlowRgb: '0, 245, 255',
    gridLine: 'rgba(0, 245, 255, 0.13)',
    laneLine: 'rgba(0, 245, 255, 0.11)',
    farSilhouette: 'rgba(13, 22, 56, 0.72)',
    farAccent: 'rgba(0, 245, 255, 0.16)',
    towerBody: 'rgba(11, 18, 46, 0.9)',
    towerAccent: 'rgba(0, 245, 255, 0.26)',
    beaconColor: '#00f5ff',
    floorTop: 'rgba(20, 14, 52, 0.92)',
    floorBottom: 'rgba(5, 7, 19, 0.98)',
    celestialColor: '0, 245, 255',
  }),
  startPosition: Object.freeze({
    x: START_PLATFORM.x + START_PLATFORM.width * 0.5,
    y: START_PLATFORM.y - PLAYER_CONFIG.HEIGHT * 0.5,
  }),
  platforms: Object.freeze([
    START_PLATFORM,
    Object.freeze({
      id: 'safe-pad-a',
      x: 375,
      y: 495,
      width: 155,
      height: 24,
      label: 'SAFE PAD',
      isRechargePad: false,
      kind: 'safe',
    }),
    Object.freeze({
      id: 'safe-pad-b',
      x: 685,
      y: 530,
      width: 160,
      height: 24,
      label: 'SAFE PAD',
      isRechargePad: false,
      kind: 'safe',
    }),
    Object.freeze({
      id: 'finish-deck',
      x: 1055,
      y: 490,
      width: 185,
      height: 28,
      label: 'FINISH DECK',
      isRechargePad: false,
      kind: 'finish',
    }),
  ]),
  checkpoints: Object.freeze([
    Object.freeze({ id: 1, x: 290, y: 410, radius: 42, points: 100 }),
    Object.freeze({ id: 2, x: 515, y: 245, radius: 42, points: 100 }),
    Object.freeze({ id: 3, x: 720, y: 385, radius: 42, points: 100 }),
    Object.freeze({ id: 4, x: 890, y: 215, radius: 42, points: 100 }),
    Object.freeze({ id: 5, x: 1055, y: 330, radius: 42, points: 100 }),
  ]),
  finishLine: Object.freeze({
    x: 1105,
    y: 360,
    width: 88,
    height: 130,
  }),
  tutorialInstructions: Object.freeze([
    'HOLD SPACE TO FLY UP',
    'USE A/D OR ARROW KEYS TO MOVE',
    'WATCH YOUR FUEL',
    'FLY THROUGH EVERY CHECKPOINT',
    'REACH THE FINISH LINE',
  ]),
});
