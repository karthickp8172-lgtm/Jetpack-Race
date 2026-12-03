import {
  ARENA_BOUNDS,
  COLORS,
  FUEL_CONFIG,
  PLATFORM_CONFIG,
  PLAYER_CONFIG,
  PLAYER_PHYSICS,
} from './config.js';

const DEFAULT_PLATFORMS = [
  {
    x: PLATFORM_CONFIG.X,
    y: PLATFORM_CONFIG.Y,
    width: PLATFORM_CONFIG.WIDTH,
    height: PLATFORM_CONFIG.HEIGHT,
    isRechargePad: true,
  },
];

const MAX_PARTICLES = 160;

const EXHAUST_PALETTE = Object.freeze([
  COLORS.THRUST_BLUE,
  COLORS.NEON_CYAN,
  COLORS.THRUST_ORANGE,
  COLORS.NEON_AMBER,
]);

/**
 * Frame-rate-independent exponential smoothing helper.
 */
function damp(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

/**
 * Player entity for JETPACK RACE (Phase 02).
 * Implements delta-time flight physics, arena/platform boundary collisions,
 * reusable AABB collision properties, idle/flying animations, and thruster particles.
 */
export class Player {
  constructor() {
    this.width = PLAYER_CONFIG.WIDTH;
    this.height = PLAYER_CONFIG.HEIGHT;
    this.halfWidth = this.width * 0.5;
    this.halfHeight = this.height * 0.5;

    // Reusable collider metadata for future obstacles, pickups, and checkpoints.
    this.collider = {
      offsetX: 0,
      offsetY: 0,
      width: this.width,
      height: this.height,
    };

    this._bounds = {
      x: 0,
      y: 0,
      width: this.width,
      height: this.height,
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      centerX: 0,
      centerY: 0,
    };

    this.position = {
      x: PLAYER_CONFIG.START_X,
      y: PLAYER_CONFIG.START_Y,
    };

    this.velocity = {
      x: 0,
      y: 0,
    };

    this.maxFuel = FUEL_CONFIG.maxFuel;
    this.fuel = this.maxFuel;
    this.timeSinceThrust = 0;
    this.isRechargingFuel = false;

    this.animTime = 0;
    this.hoverOffset = 0;
    this.breathingOffset = 0;
    this.tiltAngle = 0;
    this.legAngle = 0;
    this.backLegAngle = 0;
    this.armAngle = 0;
    this.thrustBlend = 0;
    this.thrustIntensity = 0;
    this.fallBlend = 0;
    this.animationState = 'idle';

    this.isThrusting = false;
    this.isGrounded = true;
    this.isOnStartingPlatform = true;
    this.isTouchingCeiling = false;
    this.isTouchingWall = false;

    this.invulnerabilityTimer = 0;
    this.stunTimer = 0;

    this.particles = [];
    this.exhaustAccumulator = 0;
    this.trailAccumulator = 0;
  }

  reset(startPosition) {
    this.position.x = startPosition?.x ?? PLAYER_CONFIG.START_X;
    this.position.y = startPosition?.y ?? PLAYER_CONFIG.START_Y;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.maxFuel = FUEL_CONFIG.maxFuel;
    this.fuel = this.maxFuel;
    this.timeSinceThrust = 0;
    this.isRechargingFuel = false;

    this.animTime = 0;
    this.hoverOffset = 0;
    this.breathingOffset = 0;
    this.tiltAngle = 0;
    this.legAngle = 0;
    this.backLegAngle = 0;
    this.armAngle = 0;
    this.thrustBlend = 0;
    this.thrustIntensity = 0;
    this.fallBlend = 0;
    this.animationState = 'idle';

    this.isThrusting = false;
    this.isGrounded = true;
    this.isOnStartingPlatform = true;
    this.isTouchingCeiling = false;
    this.isTouchingWall = false;

    this.invulnerabilityTimer = 0;
    this.stunTimer = 0;

    this.particles.length = 0;
    this.exhaustAccumulator = 0;
    this.trailAccumulator = 0;
  }

  /**
   * Reusable axis-aligned bounding box (AABB) for collision checks.
   */
  getBounds() {
    const centerX = this.position.x + this.collider.offsetX;
    const centerY = this.position.y + this.collider.offsetY;
    const halfW = this.collider.width * 0.5;
    const halfH = this.collider.height * 0.5;

    const b = this._bounds;
    b.x = centerX - halfW;
    b.y = centerY - halfH;
    b.width = this.collider.width;
    b.height = this.collider.height;
    b.left = centerX - halfW;
    b.right = centerX + halfW;
    b.top = centerY - halfH;
    b.bottom = centerY + halfH;
    b.centerX = centerX;
    b.centerY = centerY;
    return b;
  }

  /**
   * Check AABB intersection against another rectangular entity.
   * @param {{ x: number, y: number, width: number, height: number }} rect
   */
  intersects(rect) {
    const b = this.getBounds();
    return (
      b.left < rect.x + rect.width &&
      b.right > rect.x &&
      b.top < rect.y + rect.height &&
      b.bottom > rect.y
    );
  }

  /**
   * Update player simulation or menu idle animation.
   * @param {number} dt Delta time in seconds
   * @param {{ thrust?: boolean, up?: boolean, horizontal?: number }} inputState
   * @param {boolean} isSimulatingPhysics True when game state is RUNNING
   * @param {ReadonlyArray<object>} [platforms]
   */
  update(
    dt,
    inputState,
    isSimulatingPhysics = true,
    platforms = DEFAULT_PLATFORMS
  ) {
    this.animTime += dt;

    if (!isSimulatingPhysics) {
      this.isThrusting = false;
      this.thrustIntensity = 0;
      this.animationState = 'idle';
      this.hoverOffset =
        Math.sin(this.animTime * PLAYER_CONFIG.IDLE_BOB_SPEED) *
        PLAYER_CONFIG.IDLE_BOB_AMPLITUDE;
      this.breathingOffset =
        Math.sin(this.animTime * PLAYER_CONFIG.IDLE_BOB_SPEED + 0.7) * 1.3;
      this.tiltAngle = damp(this.tiltAngle, 0, 10, dt);
      this.legAngle = damp(this.legAngle, 0, 10, dt);
      this.backLegAngle = damp(this.backLegAngle, 0, 10, dt);
      this.armAngle = damp(
        this.armAngle,
        Math.sin(this.animTime * 2.2) * 0.04,
        10,
        dt
      );
      this.thrustBlend = damp(this.thrustBlend, 0, 14, dt);
      this.fallBlend = damp(this.fallBlend, 0, 10, dt);
      return;
    }

    this.hoverOffset = 0;

    if (this.invulnerabilityTimer > 0) {
      this.invulnerabilityTimer = Math.max(0, this.invulnerabilityTimer - dt);
    }
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
    }

    const isControlLocked = this.stunTimer > 0;
    const wantsSpaceThrust = !isControlLocked && Boolean(inputState?.thrust);
    const wantsUpAssist =
      !isControlLocked && Boolean(inputState?.up) && !wantsSpaceThrust;
    const hasFuel = this.fuel > 0;

    const applySpaceThrust = wantsSpaceThrust && hasFuel;
    const applyUpAssist = wantsUpAssist && hasFuel;
    this.isThrusting = applySpaceThrust || applyUpAssist;
    const targetThrustIntensity = applySpaceThrust
      ? 1
      : applyUpAssist
        ? PLAYER_PHYSICS.upAssistFactor
        : 0;
    this.thrustIntensity = damp(
      this.thrustIntensity,
      this.isThrusting ? targetThrustIntensity : 0,
      18,
      dt
    );

    // 1. Fuel consumption (only while thrusting) or starting-pad recharge
    if (applySpaceThrust) {
      this.fuel = Math.max(0, this.fuel - FUEL_CONFIG.burnRate * dt);
      this.timeSinceThrust = 0;
      this.isRechargingFuel = false;
    } else if (applyUpAssist) {
      this.fuel = Math.max(
        0,
        this.fuel - FUEL_CONFIG.burnRate * PLAYER_PHYSICS.upAssistFactor * dt
      );
      this.timeSinceThrust = 0;
      this.isRechargingFuel = false;
    } else {
      this.timeSinceThrust += dt;
      const canRecharge =
        FUEL_CONFIG.regenEnabled &&
        this.isGrounded &&
        this.isOnStartingPlatform &&
        this.fuel < this.maxFuel &&
        this.timeSinceThrust >= FUEL_CONFIG.regenDelay;

      if (canRecharge) {
        this.fuel = Math.min(
          this.maxFuel,
          this.fuel + FUEL_CONFIG.platformRegenRate * dt
        );
        this.isRechargingFuel = this.fuel < this.maxFuel;
      } else {
        this.isRechargingFuel = false;
      }
    }

    // 2. Horizontal acceleration, momentum, and smooth friction deceleration
    const horizontalInput = isControlLocked ? 0 : (inputState?.horizontal ?? 0);
    if (horizontalInput !== 0) {
      this.velocity.x +=
        horizontalInput * PLAYER_PHYSICS.horizontalAcceleration * dt;
    } else {
      this.velocity.x *= Math.exp(-PLAYER_PHYSICS.friction * dt);
      if (Math.abs(this.velocity.x) < 2) {
        this.velocity.x = 0;
      }
    }

    this.velocity.x = Math.max(
      -PLAYER_PHYSICS.maximumSpeed,
      Math.min(PLAYER_PHYSICS.maximumSpeed, this.velocity.x)
    );

    // 3. Vertical acceleration: gravity vs jetpack thrust (stops when fuel is 0)
    this.velocity.y += PLAYER_PHYSICS.gravity * dt;

    if (applySpaceThrust) {
      this.velocity.y -= PLAYER_PHYSICS.thrustPower * dt;
    } else if (applyUpAssist) {
      this.velocity.y -=
        PLAYER_PHYSICS.thrustPower * PLAYER_PHYSICS.upAssistFactor * dt;
    }

    this.velocity.y = Math.max(
      -PLAYER_PHYSICS.maximumRiseSpeed,
      Math.min(PLAYER_PHYSICS.maximumFallSpeed, this.velocity.y)
    );

    // 4. Integrate position and resolve arena/platform boundaries
    const prevBottom = this.position.y + this.halfHeight;
    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;

    this.resolveCollisions(prevBottom, platforms);

    // 5. Update animation state & particles
    this.updateAnimation(dt);
    this.emitParticles(dt);
    this.updateParticles(dt);
  }

  /**
   * Keep player within visible arena bounds and handle landing on level platforms.
   * @param {number} prevBottom
   * @param {ReadonlyArray<object>} platforms
   */
  resolveCollisions(prevBottom, platforms = DEFAULT_PLATFORMS) {
    this.isGrounded = false;
    this.isOnStartingPlatform = false;
    this.isTouchingCeiling = false;
    this.isTouchingWall = false;

    // Left / Right arena wall boundaries
    if (this.position.x - this.halfWidth < ARENA_BOUNDS.LEFT) {
      this.position.x = ARENA_BOUNDS.LEFT + this.halfWidth;
      if (this.velocity.x < 0) {
        this.velocity.x = 0;
      }
      this.isTouchingWall = true;
    } else if (this.position.x + this.halfWidth > ARENA_BOUNDS.RIGHT) {
      this.position.x = ARENA_BOUNDS.RIGHT - this.halfWidth;
      if (this.velocity.x > 0) {
        this.velocity.x = 0;
      }
      this.isTouchingWall = true;
    }

    // Platform top-surface collisions (start pad, safe landing pads, finish deck)
    for (const platform of platforms) {
      const withinPlatformX =
        this.position.x + this.halfWidth * 0.6 > platform.x &&
        this.position.x - this.halfWidth * 0.6 < platform.x + platform.width;

      if (
        withinPlatformX &&
        this.velocity.y >= 0 &&
        prevBottom <= platform.y + 6 &&
        this.position.y + this.halfHeight >= platform.y
      ) {
        this.position.y = platform.y - this.halfHeight;
        this.velocity.y = 0;
        this.isGrounded = true;
        if (platform.isRechargePad) {
          this.isOnStartingPlatform = true;
        }
        break;
      }
    }

    // Arena ceiling boundary
    if (this.position.y - this.halfHeight < ARENA_BOUNDS.CEILING) {
      this.position.y = ARENA_BOUNDS.CEILING + this.halfHeight;
      if (this.velocity.y < 0) {
        this.velocity.y = 0;
      }
      this.isTouchingCeiling = true;
    }

    // Arena floor boundary
    if (this.position.y + this.halfHeight >= ARENA_BOUNDS.FLOOR) {
      this.position.y = ARENA_BOUNDS.FLOOR - this.halfHeight;
      if (this.velocity.y > 0) {
        this.velocity.y = 0;
      }
      this.isGrounded = true;
    }
  }

  updateAnimation(dt) {
    const isMovingHorizontally = Math.abs(this.velocity.x) > 18;
    const isIdle = this.isGrounded && !this.isThrusting && !isMovingHorizontally;
    const isFalling =
      !this.isGrounded && !this.isThrusting && this.velocity.y > 35;

    if (isIdle) {
      this.animationState = 'idle';
    } else if (isFalling) {
      this.animationState = 'falling';
    } else {
      this.animationState = 'flying';
    }

    // Smooth visual-only idle float (stays above platform surface, never alters hitbox)
    const targetHover = isIdle
      ? (Math.sin(this.animTime * PLAYER_CONFIG.IDLE_BOB_SPEED) - 1) * 2.2
      : 0;
    this.hoverOffset = damp(this.hoverOffset, targetHover, 9, dt);

    // Subtle chest/helmet breathing while idle, or slight aerodynamic bob in flight
    const targetBreathing = isIdle
      ? Math.sin(this.animTime * 2.4 + 0.6) * 1.4
      : this.isThrusting
        ? Math.sin(this.animTime * 16) * 0.6
        : 0;
    this.breathingOffset = damp(this.breathingOffset, targetBreathing, 12, dt);

    // Smooth thrust & falling blend factors for visual transitions
    this.thrustBlend = damp(this.thrustBlend, this.isThrusting ? 1 : 0, 14, dt);
    this.fallBlend = damp(this.fallBlend, isFalling ? 1 : 0, 10, dt);

    // Smooth body tilt: leans forward when moving right, backward when moving left
    const speedRatio = this.velocity.x / PLAYER_PHYSICS.maximumSpeed;
    const verticalPitch = this.isGrounded
      ? 0
      : (this.isThrusting ? 0.03 : isFalling ? -0.05 : 0) *
        (this.velocity.x >= 0 ? 1 : -1);
    const targetTilt = speedRatio * PLAYER_CONFIG.MAX_TILT_ANGLE + verticalPitch;
    this.tiltAngle = damp(this.tiltAngle, targetTilt, 11, dt);

    // Articulated leg stride angles for idle, flying, and falling states
    let targetFrontLeg = 0;
    let targetBackLeg = 0;
    let targetArm = Math.sin(this.animTime * 2.2) * 0.04;

    if (this.animationState === 'flying') {
      const flightSwing = -speedRatio * 0.22;
      targetFrontLeg = flightSwing + (this.isThrusting ? 0.14 : 0.06);
      targetBackLeg = flightSwing + (this.isThrusting ? 0.34 : 0.2);
      targetArm = -0.22 - Math.abs(speedRatio) * 0.1 + Math.sin(this.animTime * 9) * 0.03;
    } else if (this.animationState === 'falling') {
      const fallWave = Math.sin(this.animTime * 7.5) * 0.08;
      targetFrontLeg = -0.22 + fallWave;
      targetBackLeg = 0.18 - fallWave;
      targetArm = -0.48 + Math.sin(this.animTime * 8) * 0.06;
    } else if (isMovingHorizontally) {
      const stride = Math.sin(this.animTime * 12) * Math.min(1, Math.abs(speedRatio)) * 0.25;
      targetFrontLeg = stride;
      targetBackLeg = -stride;
      targetArm = -stride * 0.4;
    }

    this.legAngle = damp(this.legAngle, targetFrontLeg, 11, dt);
    this.backLegAngle = damp(this.backLegAngle, targetBackLeg, 11, dt);
    this.armAngle = damp(this.armAngle, targetArm, 11, dt);
  }

  emitParticles(dt) {
    // Generate exhaust particles only while thrust is active, scaled by thrust intensity
    if (this.isThrusting) {
      const intensity = Math.max(0.35, this.thrustIntensity);
      const emissionRate = 55 + 65 * intensity;
      this.exhaustAccumulator += dt * emissionRate;
      while (this.exhaustAccumulator >= 1) {
        this.exhaustAccumulator -= 1;
        this.spawnExhaustParticle(intensity);
      }
    } else {
      this.exhaustAccumulator = 0;
    }

    // Neon movement trail particles during flight or fast horizontal motion
    const speed = Math.hypot(this.velocity.x, this.velocity.y);
    if (!this.isGrounded || speed > 110) {
      const rate = Math.min(48, 12 + speed * 0.06);
      this.trailAccumulator += dt * rate;
      while (this.trailAccumulator >= 1) {
        this.trailAccumulator -= 1;
        this.spawnMovementParticle();
      }
    } else {
      this.trailAccumulator = 0;
    }
  }

  spawnExhaustParticle(intensity = 1) {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles[0] = this.particles[this.particles.length - 1];
      this.particles.pop();
    }

    // Nozzle local offset (-14, 27 + breathingOffset) rotated by tiltAngle
    const cos = Math.cos(this.tiltAngle);
    const sin = Math.sin(this.tiltAngle);
    const localX = -14;
    const localY = 27 + this.breathingOffset;

    const worldX = this.position.x + localX * cos - localY * sin;
    const worldY =
      this.position.y + this.hoverOffset + localX * sin + localY * cos;

    const spread = (Math.random() - 0.5) * (85 + 45 * intensity);
    const exhaustSpeed = (180 + Math.random() * 170) * (0.75 + 0.35 * intensity);
    const isSpark = Math.random() < 0.35;

    this.particles.push({
      x: worldX + (Math.random() - 0.5) * 7,
      y: worldY,
      vx: this.velocity.x * 0.25 - sin * exhaustSpeed + spread,
      vy: Math.max(95, cos * exhaustSpeed + this.velocity.y * 0.2),
      radius: isSpark
        ? 1.5 + Math.random() * 1.6
        : (2.6 + Math.random() * 2.8) * (0.8 + 0.3 * intensity),
      grow: isSpark ? -0.35 : 0.45,
      life: 0,
      maxLife: isSpark
        ? 0.18 + Math.random() * 0.16
        : 0.26 + Math.random() * 0.24,
      color: EXHAUST_PALETTE[Math.floor(Math.random() * EXHAUST_PALETTE.length)],
      kind: 'exhaust',
    });
  }

  spawnMovementParticle() {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles[0] = this.particles[this.particles.length - 1];
      this.particles.pop();
    }

    const color =
      Math.random() > 0.45 ? COLORS.NEON_CYAN : COLORS.NEON_MAGENTA;

    this.particles.push({
      x: this.position.x - Math.sign(this.velocity.x || 1) * 10 + (Math.random() - 0.5) * 14,
      y: this.position.y + (Math.random() - 0.5) * 28,
      vx: -this.velocity.x * 0.18 + (Math.random() - 0.5) * 24,
      vy: -this.velocity.y * 0.12 + (Math.random() - 0.5) * 24,
      radius: 1.5 + Math.random() * 1.8,
      life: 0,
      maxLife: 0.28 + Math.random() * 0.22,
      color,
      kind: 'trail',
    });
  }

  updateParticles(dt) {
    const dragX = Math.exp(-3 * dt);
    const dragY = Math.exp(-2 * dt);

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= dragX;
      p.vy *= dragY;
    }
  }

  getFuelRatio() {
    if (this.maxFuel <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(1, this.fuel / this.maxFuel));
  }

  isLowFuel() {
    return (
      this.fuel > 0 && this.getFuelRatio() <= FUEL_CONFIG.lowFuelThreshold
    );
  }

  isOutOfFuel() {
    return this.fuel <= 0;
  }

  isInvulnerable() {
    return this.invulnerabilityTimer > 0;
  }

  isStunned() {
    return this.stunTimer > 0;
  }

  /**
   * Apply hazard collision knockback, brief stun, and cooldown invulnerability.
   * @param {{ x: number, y: number }} hazardCenter
   * @param {{ stunDuration: number, invulnerabilityDuration: number, knockbackX: number, knockbackY: number }} config
   */
  applyHazardHit(hazardCenter, config) {
    this.invulnerabilityTimer = config.invulnerabilityDuration;
    this.stunTimer = config.stunDuration;
    this.isThrusting = false;

    const dirX = this.position.x >= hazardCenter.x ? 1 : -1;
    const dirY = this.position.y >= hazardCenter.y ? 1 : -1;
    this.velocity.x = dirX * config.knockbackX;
    this.velocity.y = dirY * config.knockbackY;
  }
}
