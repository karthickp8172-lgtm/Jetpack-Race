import { CHECKPOINT_CONFIG, COLORS } from './config.js';

const COLLECTION_PALETTE = Object.freeze([
  COLORS.NEON_LIME,
  COLORS.NEON_CYAN,
  COLORS.NEON_AMBER,
  COLORS.WHITE,
]);

/**
 * Shortest distance squared from point (px, py) to line segment (ax, ay)-(bx, by).
 * Used for swept collision checks so fast-moving players never tunnel through rings.
 */
function distanceToSegmentSq(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    const ox = px - ax;
    const oy = py - ay;
    return ox * ox + oy * oy;
  }

  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const closestX = ax + t * dx;
  const closestY = ay + t * dy;
  const ox = px - closestX;
  const oy = py - closestY;
  return ox * ox + oy * oy;
}

/**
 * Manages configurable arena checkpoints, reliable swept ring detection,
 * single-collection enforcement, delta-time ring animations, and collection effects.
 */
export class CheckpointManager {
  /**
   * @param {ReadonlyArray<{ id?: number, x: number, y: number, radius?: number, points?: number }>} layout
   */
  constructor(layout = CHECKPOINT_CONFIG.ARENA_CHECKPOINTS) {
    this.layout = layout;
    this.checkpoints = [];
    this.shockwaves = [];
    this.particles = [];
    this.floatingTexts = [];
    this.collectedCount = 0;

    this.reset();
  }

  /**
   * Reset checkpoints from configured layout for a fresh run.
   * @param {ReadonlyArray<object>} [nextLayout]
   */
  reset(nextLayout) {
    if (Array.isArray(nextLayout)) {
      this.layout = nextLayout;
    }

    this.checkpoints = this.layout.map((item, index) => ({
      id: item.id ?? index + 1,
      order: index + 1,
      x: item.x,
      y: item.y,
      radius: item.radius ?? CHECKPOINT_CONFIG.DEFAULT_RADIUS,
      points: item.points ?? CHECKPOINT_CONFIG.POINTS_PER_CHECKPOINT,
      collected: false,
      animTime: index * 0.7,
      rotation: index * 0.6,
      collectProgress: 0,
    }));

    this.shockwaves.length = 0;
    this.particles.length = 0;
    this.floatingTexts.length = 0;
    this.collectedCount = 0;
  }

  getTotalCount() {
    return this.checkpoints.length;
  }

  getCollectedCount() {
    return this.collectedCount;
  }

  getRemainingCount() {
    return Math.max(0, this.checkpoints.length - this.collectedCount);
  }

  /**
   * Advance delta-time animations and visual burst effects.
   * @param {number} dt
   */
  updateAnimations(dt) {
    for (const cp of this.checkpoints) {
      cp.animTime += dt;
      cp.rotation += dt * (cp.collected ? 0.35 : 1.35);
      if (cp.collected && cp.collectProgress < 1) {
        cp.collectProgress = Math.min(1, cp.collectProgress + dt * 3.5);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const wave = this.shockwaves[i];
      wave.life += dt;
      if (wave.life >= wave.maxLife) {
        this.shockwaves[i] = this.shockwaves[this.shockwaves.length - 1];
        this.shockwaves.pop();
      }
    }

    const drag = Math.exp(-3.5 * dt);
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
      p.vx *= drag;
      p.vy *= drag;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        this.floatingTexts[i] = this.floatingTexts[this.floatingTexts.length - 1];
        this.floatingTexts.pop();
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  /**
   * Check whether the player passed through any uncollected checkpoint rings
   * between prevCenter and current player center.
   * @param {{ x: number, y: number }} prevCenter
   * @param {import('./player.js').Player} player
   * @returns {Array<object>} Newly collected checkpoints
   */
  checkPlayerCollisions(prevCenter, player) {
    const bounds = player.getBounds();
    const currX = bounds.centerX;
    const currY = bounds.centerY;
    const prevX = prevCenter.x;
    const prevY = prevCenter.y;

    const newlyCollected = [];

    for (const cp of this.checkpoints) {
      if (cp.collected) {
        continue;
      }

      // Swept segment-to-circle test: player center must cross inside the ring radius.
      const hitRadius = cp.radius;
      const distSq = distanceToSegmentSq(cp.x, cp.y, prevX, prevY, currX, currY);

      if (distSq <= hitRadius * hitRadius) {
        cp.collected = true;
        cp.collectProgress = 0;
        this.collectedCount += 1;
        this.spawnCollectionEffect(cp);
        newlyCollected.push(cp);
      }
    }

    return newlyCollected;
  }

  spawnCollectionEffect(checkpoint) {
    this.shockwaves.push(
      {
        x: checkpoint.x,
        y: checkpoint.y,
        startRadius: checkpoint.radius * 0.85,
        endRadius: checkpoint.radius * 2.25,
        life: 0,
        maxLife: 0.48,
        color: COLORS.NEON_LIME,
      },
      {
        x: checkpoint.x,
        y: checkpoint.y,
        startRadius: checkpoint.radius * 0.5,
        endRadius: checkpoint.radius * 1.65,
        life: 0,
        maxLife: 0.34,
        color: COLORS.NEON_CYAN,
      }
    );

    const particleCount = 30;
    for (let i = 0; i < particleCount; i += 1) {
      const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.28;
      const isOuterBurst = i % 3 !== 0;
      const speed = isOuterBurst
        ? 135 + Math.random() * 175
        : 65 + Math.random() * 85;
      const color =
        COLLECTION_PALETTE[i % COLLECTION_PALETTE.length];

      this.particles.push({
        x: checkpoint.x + Math.cos(angle) * checkpoint.radius * 0.85,
        y: checkpoint.y + Math.sin(angle) * checkpoint.radius * 0.85,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: isOuterBurst ? 2.0 + Math.random() * 2.2 : 1.5 + Math.random() * 1.4,
        grow: isOuterBurst ? -0.45 : -0.25,
        life: 0,
        maxLife: isOuterBurst
          ? 0.36 + Math.random() * 0.2
          : 0.45 + Math.random() * 0.22,
        color,
        kind: 'exhaust',
      });
    }

    this.floatingTexts.push({
      x: checkpoint.x,
      y: checkpoint.y - checkpoint.radius - 10,
      vy: -48,
      text: `+${checkpoint.points}`,
      life: 0,
      maxLife: 0.85,
      color: COLORS.NEON_LIME,
    });
  }
}
