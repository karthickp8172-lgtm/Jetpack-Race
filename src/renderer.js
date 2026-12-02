import {
  ARENA_BOUNDS,
  COLORS,
  GAME_CONFIG,
  PLATFORM_CONFIG,
} from './config.js';

/**
 * Canvas 2D renderer for JETPACK RACE.
 * Handles responsive viewport sizing with DPR scaling while preserving
 * a consistent virtual game coordinate system (1280 x 720).
 */
export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error('Renderer requires a valid HTMLCanvasElement.');
    }

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Unable to acquire 2D rendering context.');
    }

    this.canvas = canvas;
    this.ctx = context;
    this.viewportWidth = window.innerWidth;
    this.viewportHeight = window.innerHeight;
    this.dpr = 1;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    this.resize();
  }

  resize() {
    this.viewportWidth = Math.max(1, window.innerWidth);
    this.viewportHeight = Math.max(1, window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.viewportWidth * this.dpr);
    this.canvas.height = Math.floor(this.viewportHeight * this.dpr);

    const scaleX = this.viewportWidth / GAME_CONFIG.VIRTUAL_WIDTH;
    const scaleY = this.viewportHeight / GAME_CONFIG.VIRTUAL_HEIGHT;
    this.scale = Math.min(scaleX, scaleY);

    this.offsetX =
      (this.viewportWidth - GAME_CONFIG.VIRTUAL_WIDTH * this.scale) * 0.5;
    this.offsetY =
      (this.viewportHeight - GAME_CONFIG.VIRTUAL_HEIGHT * this.scale) * 0.5;
  }

  /**
   * Render the entire frame from current game state.
   * @param {{
   *   stars: Array<object>,
   *   arenaTime: number,
   *   gridOffset: number,
   *   player: import('./player.js').Player
   * }} sceneState
   */
  render(sceneState) {
    const { ctx } = this;

    // Reset transform to fill the full physical canvas with deep space backdrop.
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawBackdropFill();

    // Apply consistent virtual coordinate system transform.
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    ctx.beginPath();
    ctx.rect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);
    ctx.clip();

    this.drawAtmosphericBackground(sceneState.arenaTime);
    this.drawStarfield(sceneState.stars, sceneState.arenaTime);
    this.drawArenaEnvironment(sceneState.gridOffset, sceneState.arenaTime);
    this.drawStartingPlatform(sceneState.arenaTime);
    this.drawCheckpoints(sceneState.checkpoints);
    this.drawParticles(sceneState.player.particles);
    this.drawParticles(sceneState.checkpointEffects?.particles);
    this.drawPlayer(sceneState.player, sceneState.arenaTime);
    this.drawCheckpointEffects(sceneState.checkpointEffects);

    ctx.restore();
  }

  drawBackdropFill() {
    const { ctx, viewportWidth, viewportHeight } = this;
    const gradient = ctx.createLinearGradient(0, 0, 0, viewportHeight);
    gradient.addColorStop(0, COLORS.BG_TOP);
    gradient.addColorStop(0.6, COLORS.BG_MID);
    gradient.addColorStop(1, COLORS.BG_BOTTOM);

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
  }

  drawAtmosphericBackground(arenaTime) {
    const { ctx } = this;
    const width = GAME_CONFIG.VIRTUAL_WIDTH;
    const height = GAME_CONFIG.VIRTUAL_HEIGHT;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, COLORS.BG_TOP);
    skyGrad.addColorStop(0.58, COLORS.BG_MID);
    skyGrad.addColorStop(1, COLORS.BG_BOTTOM);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle pulsing neon nebulae
    const pulse = 0.85 + Math.sin(arenaTime * 0.8) * 0.15;

    const cyanNebula = ctx.createRadialGradient(
      width * 0.28,
      height * 0.28,
      20,
      width * 0.28,
      height * 0.28,
      360
    );
    cyanNebula.addColorStop(0, `rgba(0, 245, 255, ${0.14 * pulse})`);
    cyanNebula.addColorStop(1, 'rgba(0, 245, 255, 0)');
    ctx.fillStyle = cyanNebula;
    ctx.fillRect(0, 0, width, height);

    const magentaNebula = ctx.createRadialGradient(
      width * 0.78,
      height * 0.36,
      20,
      width * 0.78,
      height * 0.36,
      400
    );
    magentaNebula.addColorStop(0, `rgba(255, 43, 214, ${0.15 * pulse})`);
    magentaNebula.addColorStop(1, 'rgba(255, 43, 214, 0)');
    ctx.fillStyle = magentaNebula;
    ctx.fillRect(0, 0, width, height);
  }

  drawStarfield(stars, arenaTime) {
    const { ctx } = this;
    for (const star of stars) {
      const twinkle =
        0.65 + 0.35 * Math.sin(arenaTime * star.twinkleSpeed + star.twinklePhase);
      ctx.globalAlpha = star.alpha * twinkle;
      ctx.fillStyle = star.color;

      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle motion streak on faster foreground stars
      if (star.speed > 50) {
        ctx.fillRect(star.x, star.y - star.radius * 0.4, star.radius * 4.5, star.radius * 0.8);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawArenaEnvironment(gridOffset, arenaTime) {
    const { ctx } = this;
    const width = GAME_CONFIG.VIRTUAL_WIDTH;
    const height = GAME_CONFIG.VIRTUAL_HEIGHT;
    const horizonY = 470;

    // Distant futuristic arena towers / circuit silhouettes
    ctx.fillStyle = 'rgba(11, 18, 46, 0.9)';
    const structures = [
      { x: 60, w: 68, h: 120 },
      { x: 150, w: 44, h: 85 },
      { x: 250, w: 90, h: 150 },
      { x: 410, w: 54, h: 95 },
      { x: 540, w: 110, h: 170 },
      { x: 720, w: 64, h: 110 },
      { x: 840, w: 96, h: 145 },
      { x: 1010, w: 72, h: 130 },
      { x: 1140, w: 86, h: 105 },
    ];

    for (const s of structures) {
      const y = horizonY - s.h;
      ctx.fillRect(s.x, y, s.w, s.h);
      ctx.fillStyle = 'rgba(0, 245, 255, 0.25)';
      ctx.fillRect(s.x + 6, y + 10, s.w - 12, 3);
      ctx.fillStyle = 'rgba(11, 18, 46, 0.9)';
    }

    // Upper aerial racing lane guide lines
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([18, 22]);
    ctx.lineDashOffset = gridOffset * 1.4;
    for (const laneY of [140, 260, 380]) {
      ctx.beginPath();
      ctx.moveTo(0, laneY);
      ctx.lineTo(width, laneY);
      ctx.stroke();
    }
    ctx.restore();

    // Arena floor deck below horizon
    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    floorGrad.addColorStop(0, 'rgba(20, 14, 52, 0.92)');
    floorGrad.addColorStop(1, 'rgba(5, 7, 19, 0.98)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Scrolling perspective floor grid
    ctx.save();
    ctx.strokeStyle = COLORS.GRID_LINE;
    ctx.lineWidth = 1;

    const spacing = 80;
    const scrolled = gridOffset % spacing;
    for (let x = -scrolled; x <= width + spacing; x += spacing) {
      const perspectiveShift = (x - width * 0.5) * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, horizonY);
      ctx.lineTo(x + perspectiveShift, height);
      ctx.stroke();
    }

    const rowOffsets = [0.08, 0.19, 0.34, 0.54, 0.78];
    for (const ratio of rowOffsets) {
      const y = horizonY + (height - horizonY) * ratio;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing neon horizon rail
    const railGlow = 0.75 + 0.25 * Math.sin(arenaTime * 2.4);
    ctx.save();
    ctx.strokeStyle = COLORS.NEON_MAGENTA;
    ctx.lineWidth = 3;
    ctx.shadowColor = COLORS.NEON_MAGENTA;
    ctx.shadowBlur = 16 * railGlow;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(width, horizonY);
    ctx.stroke();
    ctx.restore();

    // Arena boundary rails (ceiling, floor, left/right containment guides)
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.NEON_CYAN;
    ctx.shadowBlur = 10;

    // Ceiling & floor rails
    ctx.beginPath();
    ctx.moveTo(ARENA_BOUNDS.LEFT, ARENA_BOUNDS.CEILING);
    ctx.lineTo(ARENA_BOUNDS.RIGHT, ARENA_BOUNDS.CEILING);
    ctx.moveTo(ARENA_BOUNDS.LEFT, ARENA_BOUNDS.FLOOR);
    ctx.lineTo(ARENA_BOUNDS.RIGHT, ARENA_BOUNDS.FLOOR);
    ctx.stroke();

    // Subtle side containment bars
    ctx.strokeStyle = 'rgba(255, 43, 214, 0.22)';
    ctx.shadowBlur = 0;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.moveTo(ARENA_BOUNDS.LEFT, ARENA_BOUNDS.CEILING);
    ctx.lineTo(ARENA_BOUNDS.LEFT, ARENA_BOUNDS.FLOOR);
    ctx.moveTo(ARENA_BOUNDS.RIGHT, ARENA_BOUNDS.CEILING);
    ctx.lineTo(ARENA_BOUNDS.RIGHT, ARENA_BOUNDS.FLOOR);
    ctx.stroke();
    ctx.restore();
  }

  drawStartingPlatform(arenaTime) {
    const { ctx } = this;
    const { X, Y, WIDTH, HEIGHT } = PLATFORM_CONFIG;

    // Support pylons beneath launch deck
    const pylonGrad = ctx.createLinearGradient(0, Y + HEIGHT, 0, GAME_CONFIG.VIRTUAL_HEIGHT);
    pylonGrad.addColorStop(0, '#18244d');
    pylonGrad.addColorStop(1, 'rgba(9, 14, 36, 0.2)');
    ctx.fillStyle = pylonGrad;
    ctx.fillRect(X + 30, Y + HEIGHT, 22, GAME_CONFIG.VIRTUAL_HEIGHT - (Y + HEIGHT));
    ctx.fillRect(
      X + WIDTH - 52,
      Y + HEIGHT,
      22,
      GAME_CONFIG.VIRTUAL_HEIGHT - (Y + HEIGHT)
    );

    // Subtle energy core strips inside pylons
    ctx.fillStyle = 'rgba(0, 245, 255, 0.45)';
    ctx.fillRect(X + 39, Y + HEIGHT, 4, GAME_CONFIG.VIRTUAL_HEIGHT - (Y + HEIGHT));
    ctx.fillRect(
      X + WIDTH - 43,
      Y + HEIGHT,
      4,
      GAME_CONFIG.VIRTUAL_HEIGHT - (Y + HEIGHT)
    );

    // Main launch platform hull
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(X + 14, Y);
    ctx.lineTo(X + WIDTH - 14, Y);
    ctx.lineTo(X + WIDTH, Y + 12);
    ctx.lineTo(X + WIDTH - 10, Y + HEIGHT);
    ctx.lineTo(X + 10, Y + HEIGHT);
    ctx.lineTo(X, Y + 12);
    ctx.closePath();

    const deckGrad = ctx.createLinearGradient(X, Y, X, Y + HEIGHT);
    deckGrad.addColorStop(0, '#1e2c5c');
    deckGrad.addColorStop(1, COLORS.PLATFORM_DARK);
    ctx.fillStyle = deckGrad;
    ctx.fill();

    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.NEON_CYAN;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();

    // Caution / start chevrons on deck face
    ctx.fillStyle = 'rgba(255, 190, 11, 0.78)';
    for (let i = 0; i < 6; i += 1) {
      const cx = X + 36 + i * 34;
      ctx.beginPath();
      ctx.moveTo(cx, Y + 12);
      ctx.lineTo(cx + 14, Y + 12);
      ctx.lineTo(cx + 6, Y + 24);
      ctx.lineTo(cx - 8, Y + 24);
      ctx.closePath();
      ctx.fill();
    }

    // Animated launch pad edge beacons
    const beaconPulse = 0.55 + 0.45 * Math.sin(arenaTime * 4);
    ctx.save();
    ctx.fillStyle = COLORS.NEON_LIME;
    ctx.shadowColor = COLORS.NEON_LIME;
    ctx.shadowBlur = 12 * beaconPulse;
    ctx.beginPath();
    ctx.arc(X + 20, Y + 6, 4, 0, Math.PI * 2);
    ctx.arc(X + WIDTH - 20, Y + 6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draw futuristic neon checkpoint rings (distinct states for active vs. collected).
   * @param {Array<object>} checkpoints
   */
  drawCheckpoints(checkpoints) {
    if (!checkpoints || checkpoints.length === 0) {
      return;
    }

    const { ctx } = this;

    for (const cp of checkpoints) {
      ctx.save();
      ctx.translate(cp.x, cp.y);

      if (cp.collected) {
        // Collected state: muted emerald ring with checkmark
        ctx.strokeStyle = 'rgba(57, 255, 20, 0.28)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, cp.radius, cp.rotation, cp.rotation + Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(57, 255, 20, 0.08)';
        ctx.beginPath();
        ctx.arc(0, 0, cp.radius - 4, 0, Math.PI * 2);
        ctx.fill();

        // Crisp neon checkmark
        ctx.strokeStyle = 'rgba(57, 255, 20, 0.72)';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-11, 1);
        ctx.lineTo(-3, 9);
        ctx.lineTo(12, -8);
        ctx.stroke();

        ctx.restore();
        continue;
      }

      const pulse = 0.78 + 0.22 * Math.sin(cp.animTime * 4.2);

      // Soft interior energy portal glow
      const portalGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, cp.radius);
      portalGrad.addColorStop(0, 'rgba(0, 245, 255, 0.04)');
      portalGrad.addColorStop(0.72, 'rgba(0, 245, 255, 0.14)');
      portalGrad.addColorStop(1, 'rgba(255, 43, 214, 0.22)');
      ctx.fillStyle = portalGrad;
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating segmented outer cyber-ring
      ctx.save();
      ctx.rotate(cp.rotation);
      ctx.strokeStyle = COLORS.NEON_MAGENTA;
      ctx.lineWidth = 3;
      ctx.shadowColor = COLORS.NEON_MAGENTA;
      ctx.shadowBlur = 12 * pulse;
      for (let i = 0; i < 4; i += 1) {
        const start = i * (Math.PI * 0.5) + 0.14;
        const end = start + Math.PI * 0.28;
        ctx.beginPath();
        ctx.arc(0, 0, cp.radius + 7, start, end);
        ctx.stroke();
      }
      ctx.restore();

      // Main glowing cyan checkpoint ring
      ctx.strokeStyle = COLORS.NEON_CYAN;
      ctx.lineWidth = 5;
      ctx.shadowColor = COLORS.NEON_CYAN;
      ctx.shadowBlur = 18 * pulse;
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Bright inner edge highlight
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(244, 247, 255, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius - 3.5, 0, Math.PI * 2);
      ctx.stroke();

      // Checkpoint number & point tag
      ctx.font = '700 13px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(244, 247, 255, 0.92)';
      ctx.fillText(String(cp.order).padStart(2, '0'), 0, -5);

      ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.NEON_AMBER;
      ctx.fillText(`+${cp.points}`, 0, 10);

      ctx.restore();
    }
  }

  /**
   * Draw expanding shockwaves and floating score text after checkpoint collection.
   * @param {{ shockwaves?: Array<object>, floatingTexts?: Array<object> }} effects
   */
  drawCheckpointEffects(effects) {
    if (!effects) {
      return;
    }

    const { ctx } = this;

    if (effects.shockwaves) {
      for (const wave of effects.shockwaves) {
        const progress = Math.min(1, wave.life / wave.maxLife);
        const radius =
          wave.startRadius + (wave.endRadius - wave.startRadius) * progress;
        const alpha = Math.max(0, 1 - progress);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = Math.max(1, 5 * (1 - progress));
        ctx.shadowColor = wave.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (effects.floatingTexts) {
      for (const ft of effects.floatingTexts) {
        const progress = Math.min(1, ft.life / ft.maxLife);
        const alpha = Math.max(0, 1 - progress);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '800 20px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ft.color;
        ctx.shadowColor = ft.color;
        ctx.shadowBlur = 12;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }
  }

  /**
   * Draw exhaust and movement trail particles.
   * @param {Array<object>} particles
   */
  drawParticles(particles) {
    if (!particles || particles.length === 0) {
      return;
    }

    const { ctx } = this;
    ctx.save();
    for (const p of particles) {
      const progress = p.life / p.maxLife;
      const alpha = Math.max(0, 1 - progress);
      const radius = Math.max(0.5, p.radius * (1 - progress * 0.45));

      ctx.globalAlpha = alpha * (p.kind === 'exhaust' ? 0.9 : 0.7);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = p.kind === 'exhaust' ? 10 : 8;

      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Draw the jetpack racer character, idle/flying animations, and active jet flames.
   * @param {import('./player.js').Player} player
   * @param {number} arenaTime
   */
  drawPlayer(player, arenaTime) {
    const { ctx } = this;
    const drawX = player.position.x;
    const drawY = player.position.y + player.hoverOffset;

    // Dynamic ground shadow on starting platform or arena floor below player
    const overPlatform =
      drawX >= PLATFORM_CONFIG.X &&
      drawX <= PLATFORM_CONFIG.X + PLATFORM_CONFIG.WIDTH &&
      drawY + player.halfHeight <= PLATFORM_CONFIG.Y + 4;
    const shadowY = overPlatform ? PLATFORM_CONFIG.Y + 2 : ARENA_BOUNDS.FLOOR + 2;
    const altitude = Math.max(0, shadowY - (drawY + player.halfHeight));
    const shadowFactor = Math.max(0.25, 1 - altitude / 420);

    ctx.save();
    ctx.fillStyle = `rgba(0, 245, 255, ${0.28 * shadowFactor})`;
    ctx.beginPath();
    ctx.ellipse(
      drawX,
      shadowY,
      26 * shadowFactor,
      5 * shadowFactor,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.rotate(player.tiltAngle);

    // Subtle thrust glow halo behind jetpack nozzle when thrusting
    if (player.isThrusting) {
      const thrustHalo = ctx.createRadialGradient(-14, 30, 2, -14, 32, 42);
      thrustHalo.addColorStop(0, 'rgba(0, 183, 255, 0.55)');
      thrustHalo.addColorStop(0.45, 'rgba(255, 123, 0, 0.32)');
      thrustHalo.addColorStop(1, 'rgba(255, 123, 0, 0)');
      ctx.fillStyle = thrustHalo;
      ctx.beginPath();
      ctx.arc(-14, 32, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jetpack unit behind torso
    ctx.fillStyle = '#1d2b57';
    ctx.strokeStyle = player.isThrusting ? COLORS.NEON_AMBER : COLORS.NEON_MAGENTA;
    ctx.lineWidth = 2;
    this.drawRoundedRect(-22, -15 + player.breathingOffset, 16, 35, 5);
    ctx.fill();
    ctx.stroke();

    // Jetpack power core
    const corePulse = player.isThrusting
      ? 0.95
      : 0.65 + 0.3 * Math.sin(arenaTime * 6);
    ctx.fillStyle = player.isThrusting
      ? `rgba(255, 190, 11, ${corePulse})`
      : `rgba(0, 245, 255, ${corePulse})`;
    ctx.fillRect(-17, -5 + player.breathingOffset, 6, 14);

    // Jetpack exhaust nozzle
    ctx.fillStyle = '#0c132d';
    ctx.fillRect(-20, 20 + player.breathingOffset, 12, 7);

    // Animated blue/orange jet flames (shown ONLY when thrust is active)
    if (player.isThrusting) {
      const flicker = Math.sin(arenaTime * 48) * 5 + Math.cos(arenaTime * 73) * 3;
      const outerLen = 30 + flicker;
      const midLen = 22 + flicker * 0.75;
      const coreLen = 13 + flicker * 0.45;
      const nozzleY = 27 + player.breathingOffset;

      // Outer orange flame
      const orangeGrad = ctx.createLinearGradient(-14, nozzleY, -14, nozzleY + outerLen);
      orangeGrad.addColorStop(0, COLORS.THRUST_ORANGE);
      orangeGrad.addColorStop(0.55, 'rgba(255, 123, 0, 0.8)');
      orangeGrad.addColorStop(1, 'rgba(255, 123, 0, 0)');
      ctx.fillStyle = orangeGrad;
      ctx.beginPath();
      ctx.moveTo(-21, nozzleY);
      ctx.lineTo(-7, nozzleY);
      ctx.lineTo(-14, nozzleY + outerLen);
      ctx.closePath();
      ctx.fill();

      // Middle electric blue flame
      const blueGrad = ctx.createLinearGradient(-14, nozzleY, -14, nozzleY + midLen);
      blueGrad.addColorStop(0, COLORS.THRUST_CORE);
      blueGrad.addColorStop(0.45, COLORS.THRUST_BLUE);
      blueGrad.addColorStop(1, 'rgba(0, 183, 255, 0)');
      ctx.fillStyle = blueGrad;
      ctx.beginPath();
      ctx.moveTo(-18.5, nozzleY);
      ctx.lineTo(-9.5, nozzleY);
      ctx.lineTo(-14, nozzleY + midLen);
      ctx.closePath();
      ctx.fill();

      // Inner white-blue plasma core
      ctx.fillStyle = COLORS.THRUST_CORE;
      ctx.beginPath();
      ctx.moveTo(-16.5, nozzleY);
      ctx.lineTo(-11.5, nozzleY);
      ctx.lineTo(-14, nozzleY + coreLen);
      ctx.closePath();
      ctx.fill();
    }

    // Legs / racing boots (rotate slightly during flying animation)
    ctx.save();
    ctx.translate(0, 16);
    ctx.rotate(player.legAngle);
    ctx.fillStyle = '#18244a';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 1.6;
    this.drawRoundedRect(-9, 0, 9, 19, 3);
    ctx.fill();
    ctx.stroke();
    this.drawRoundedRect(3, 0, 9, 19, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Aerodynamic torso suit
    ctx.fillStyle = '#253872';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 2;
    this.drawRoundedRect(-10, -13 + player.breathingOffset, 24, 30, 8);
    ctx.fill();
    ctx.stroke();

    // Chest neon racing stripe
    ctx.fillStyle = COLORS.NEON_MAGENTA;
    ctx.fillRect(-4, -7 + player.breathingOffset, 12, 4);

    // Helmet
    ctx.fillStyle = '#e7f4ff';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(3, -22 + player.breathingOffset, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Neon visor
    ctx.save();
    ctx.fillStyle = '#041226';
    this.drawRoundedRect(1, -27 + player.breathingOffset, 14, 9, 4);
    ctx.fill();

    ctx.fillStyle = COLORS.NEON_CYAN;
    ctx.shadowColor = COLORS.NEON_CYAN;
    ctx.shadowBlur = 10;
    ctx.fillRect(4, -24 + player.breathingOffset, 9, 3);
    ctx.restore();

    // Forward arm (slight lift when flying)
    ctx.save();
    ctx.translate(2, -7 + player.breathingOffset);
    ctx.rotate(player.animationState === 'flying' ? -0.18 : 0);
    ctx.fillStyle = '#324a94';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 1.5;
    this.drawRoundedRect(0, 0, 13, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Helper for rounded rectangle path compatible across all desktop browsers.
   */
  drawRoundedRect(x, y, width, height, radius) {
    const { ctx } = this;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, width, height, radius);
      return;
    }

    const r = Math.min(radius, width * 0.5, height * 0.5);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
