import { COLORS, HAZARD_CONFIG } from './config.js';

/**
 * Manages moving arena hazards, delta-time patrol motion,
 * player collision detection, and impact spark effects.
 */
export class HazardManager {
  /**
   * @param {ReadonlyArray<object>} [layout]
   */
  constructor(layout = []) {
    this.layout = layout;
    this.hazards = [];
    this.particles = [];
    this.shockwaves = [];
    this._hitbox = { x: 0, y: 0, width: 0, height: 0 };
    this.reset(layout);
  }

  /**
   * Reset all hazards from the level configuration.
   * @param {ReadonlyArray<object>} [nextLayout]
   */
  reset(nextLayout) {
    if (Array.isArray(nextLayout)) {
      this.layout = nextLayout;
    }

    this.hazards = this.layout.map((item, index) => {
      const startOffset = Math.sin(item.phase ?? 0) * (item.amplitude ?? 0);
      const x =
        (item.baseX ?? item.x ?? 0) +
        (item.axis === 'x' ? startOffset : 0) -
        item.width * 0.5;
      const y =
        (item.baseY ?? item.y ?? 0) +
        (item.axis === 'y' ? startOffset : 0) -
        item.height * 0.5;

      return {
        id: item.id ?? `hazard-${index + 1}`,
        kind: item.kind ?? 'drone',
        baseX: item.baseX ?? item.x ?? 0,
        baseY: item.baseY ?? item.y ?? 0,
        x,
        y,
        width: item.width,
        height: item.height,
        axis: item.axis ?? 'x',
        amplitude: item.amplitude ?? 0,
        speed: item.speed ?? 1.8,
        phase: item.phase ?? 0,
        animTime: 0,
        penaltyPoints: item.penaltyPoints ?? HAZARD_CONFIG.penaltyPoints,
      };
    });

    this.particles.length = 0;
    this.shockwaves.length = 0;
  }

  /**
   * Advance hazard positions and impact sparks using delta time.
   * @param {number} dt
   */
  update(dt) {
    for (const h of this.hazards) {
      h.animTime += dt;
      const offset = Math.sin(h.animTime * h.speed + h.phase) * h.amplitude;
      const centerX = h.baseX + (h.axis === 'x' ? offset : 0);
      const centerY = h.baseY + (h.axis === 'y' ? offset : 0);

      h.x = centerX - h.width * 0.5;
      h.y = centerY - h.height * 0.5;
    }

    const drag = Math.exp(-4 * dt);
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

    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const wave = this.shockwaves[i];
      wave.life += dt;
      if (wave.life >= wave.maxLife) {
        this.shockwaves[i] = this.shockwaves[this.shockwaves.length - 1];
        this.shockwaves.pop();
      }
    }
  }

  /**
   * Detect collision against player bounds while respecting hit cooldown.
   * @param {import('./player.js').Player} player
   * @returns {object | null}
   */
  checkPlayerCollision(player) {
    if (this.hazards.length === 0 || player.isInvulnerable()) {
      return null;
    }

    const inset = HAZARD_CONFIG.hitboxInset;
    const hitbox = this._hitbox;
    for (const h of this.hazards) {
      hitbox.x = h.x + inset;
      hitbox.y = h.y + inset;
      hitbox.width = Math.max(8, h.width - inset * 2);
      hitbox.height = Math.max(8, h.height - inset * 2);

      if (player.intersects(hitbox)) {
        return h;
      }
    }

    return null;
  }

  /**
   * Spawn crimson/amber warning sparks on hazard impact.
   * @param {number} x
   * @param {number} y
   */
  spawnHitEffect(x, y) {
    this.shockwaves.push({
      x,
      y,
      startRadius: 12,
      endRadius: 72,
      life: 0,
      maxLife: 0.36,
      color: '#ff3b5c',
    });

    const count = 22;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const speed = 110 + Math.random() * 190;
      const color = i % 2 === 0 ? '#ff3b5c' : COLORS.NEON_AMBER;

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.2 + Math.random() * 2.4,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.2,
        color,
        kind: 'exhaust',
      });
    }
  }
}
