import { PLAYER_CONFIG } from './config.js';

/**
 * Player entity foundation for JETPACK RACE.
 * Holds position, velocity, fuel, and idle animation state for Phase 01.
 */
export class Player {
  constructor() {
    this.width = PLAYER_CONFIG.WIDTH;
    this.height = PLAYER_CONFIG.HEIGHT;

    this.position = {
      x: PLAYER_CONFIG.START_X,
      y: PLAYER_CONFIG.START_Y,
    };

    this.velocity = {
      x: 0,
      y: 0,
    };

    this.maxFuel = PLAYER_CONFIG.MAX_FUEL;
    this.fuel = PLAYER_CONFIG.MAX_FUEL;

    this.idleTime = 0;
    this.hoverOffset = 0;
    this.isThrusting = false;
    this.tiltAngle = 0;
  }

  reset() {
    this.position.x = PLAYER_CONFIG.START_X;
    this.position.y = PLAYER_CONFIG.START_Y;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.fuel = this.maxFuel;
    this.idleTime = 0;
    this.hoverOffset = 0;
    this.isThrusting = false;
    this.tiltAngle = 0;
  }

  /**
   * Update idle hover animation and prepare input hooks for future physics phases.
   * @param {number} dt Delta time in seconds
   * @param {{ thrust: boolean, horizontal: number }} inputState
   */
  update(dt, inputState) {
    this.idleTime += dt;
    this.hoverOffset =
      Math.sin(this.idleTime * PLAYER_CONFIG.IDLE_BOB_SPEED) *
      PLAYER_CONFIG.IDLE_BOB_AMPLITUDE;

    this.isThrusting = Boolean(inputState?.thrust);
    const targetTilt = (inputState?.horizontal ?? 0) * 0.08;
    this.tiltAngle += (targetTilt - this.tiltAngle) * Math.min(1, dt * 10);
  }

  getFuelRatio() {
    if (this.maxFuel <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(1, this.fuel / this.maxFuel));
  }
}
