import {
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
    this.drawPlayer(sceneState.player, sceneState.arenaTime);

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
   * Draw the jetpack racer character and its idle animation.
   * @param {import('./player.js').Player} player
   * @param {number} arenaTime
   */
  drawPlayer(player, arenaTime) {
    const { ctx } = this;
    const drawX = player.position.x;
    const drawY = player.position.y + player.hoverOffset;

    // Holographic hover shadow on starting platform
    const shadowScale = 1 - (player.hoverOffset / 25);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 245, 255, 0.25)';
    ctx.beginPath();
    ctx.ellipse(
      drawX,
      PLATFORM_CONFIG.Y + 2,
      26 * shadowScale,
      5 * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.rotate(player.tiltAngle);

    // Jetpack unit behind torso
    ctx.fillStyle = '#1d2b57';
    ctx.strokeStyle = COLORS.NEON_MAGENTA;
    ctx.lineWidth = 2;
    this.drawRoundedRect(-22, -16, 16, 36, 5);
    ctx.fill();
    ctx.stroke();

    // Jetpack power core
    const corePulse = 0.7 + 0.3 * Math.sin(arenaTime * 6);
    ctx.fillStyle = `rgba(0, 245, 255, ${corePulse})`;
    ctx.fillRect(-17, -6, 6, 14);

    // Jetpack exhaust nozzle
    ctx.fillStyle = '#0c132d';
    ctx.fillRect(-20, 20, 12, 7);

    // Thruster flame (idle shimmer, brighter when thrust input is active)
    const flameLength = player.isThrusting
      ? 24 + Math.sin(arenaTime * 36) * 6
      : 10 + Math.sin(arenaTime * 20) * 3;
    const flameGrad = ctx.createLinearGradient(-14, 27, -14, 27 + flameLength);
    flameGrad.addColorStop(0, '#ffffff');
    flameGrad.addColorStop(0.35, COLORS.NEON_CYAN);
    flameGrad.addColorStop(1, 'rgba(255, 43, 214, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-19, 27);
    ctx.lineTo(-9, 27);
    ctx.lineTo(-14, 27 + flameLength);
    ctx.closePath();
    ctx.fill();

    // Legs / racing boots
    ctx.fillStyle = '#18244a';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 1.6;
    this.drawRoundedRect(-9, 14, 9, 19, 3);
    ctx.fill();
    ctx.stroke();
    this.drawRoundedRect(3, 14, 9, 19, 3);
    ctx.fill();
    ctx.stroke();

    // Aerodynamic torso suit
    ctx.fillStyle = '#253872';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 2;
    this.drawRoundedRect(-10, -14, 24, 30, 8);
    ctx.fill();
    ctx.stroke();

    // Chest neon racing stripe
    ctx.fillStyle = COLORS.NEON_MAGENTA;
    ctx.fillRect(-4, -8, 12, 4);

    // Helmet
    ctx.fillStyle = '#e7f4ff';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(3, -24, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Neon visor
    ctx.save();
    ctx.fillStyle = '#041226';
    ctx.beginPath();
    ctx.roundRect(1, -29, 14, 9, 4);
    ctx.fill();

    ctx.fillStyle = COLORS.NEON_CYAN;
    ctx.shadowColor = COLORS.NEON_CYAN;
    ctx.shadowBlur = 10;
    ctx.fillRect(4, -26, 9, 3);
    ctx.restore();

    // Forward arm
    ctx.fillStyle = '#324a94';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 1.5;
    this.drawRoundedRect(2, -8, 13, 8, 4);
    ctx.fill();
    ctx.stroke();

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
