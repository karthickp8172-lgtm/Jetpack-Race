import {
  ARENA_BOUNDS,
  COLORS,
  GAME_CONFIG,
  PLATFORM_CONFIG,
} from './config.js';

const BACKGROUND_STRUCTURES = Object.freeze([
  Object.freeze({ x: 60, w: 68, h: 120 }),
  Object.freeze({ x: 150, w: 44, h: 85 }),
  Object.freeze({ x: 250, w: 90, h: 150 }),
  Object.freeze({ x: 410, w: 54, h: 95 }),
  Object.freeze({ x: 540, w: 110, h: 170 }),
  Object.freeze({ x: 720, w: 64, h: 110 }),
  Object.freeze({ x: 840, w: 96, h: 145 }),
  Object.freeze({ x: 1010, w: 72, h: 130 }),
  Object.freeze({ x: 1140, w: 86, h: 105 }),
]);

const FLOOR_ROW_OFFSETS = Object.freeze([0.08, 0.19, 0.34, 0.54, 0.78]);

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

    this.cachedBackdropKey = '';
    this.cachedBackdropGrad = null;
    this.cachedThemeKey = '';
    this.cachedSkyGrad = null;
    this.cachedFloorGrad = null;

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

    this.cachedBackdropKey = '';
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
    this.drawBackdropFill(sceneState.theme);

    // Apply consistent virtual coordinate system transform (+ subtle hit screen shake).
    const shakeX = sceneState.shakeOffset?.x ?? 0;
    const shakeY = sceneState.shakeOffset?.y ?? 0;
    ctx.save();
    ctx.translate(this.offsetX + shakeX * this.scale, this.offsetY + shakeY * this.scale);
    ctx.scale(this.scale, this.scale);

    ctx.beginPath();
    ctx.rect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);
    ctx.clip();

    this.drawAtmosphericBackground(sceneState.arenaTime, sceneState.theme);
    this.drawStarfield(sceneState.stars, sceneState.arenaTime);
    this.drawArenaEnvironment(
      sceneState.gridOffset,
      sceneState.arenaTime,
      sceneState.theme
    );
    this.drawPlatforms(sceneState.platforms, sceneState.arenaTime);
    this.drawFinishLine(
      sceneState.finishLine,
      sceneState.isFinishUnlocked,
      sceneState.arenaTime
    );
    this.drawCheckpoints(sceneState.checkpoints);
    this.drawHazards(sceneState.hazards, sceneState.arenaTime);
    this.drawParticles(sceneState.player.particles);
    this.drawParticles(sceneState.checkpointEffects?.particles);
    this.drawParticles(sceneState.hazardParticles);
    this.drawPlayer(sceneState.player, sceneState.arenaTime, sceneState.platforms);
    this.drawShockwaves(sceneState.checkpointEffects?.shockwaves);
    this.drawShockwaves(sceneState.hazardShockwaves);
    this.drawFloatingTexts(sceneState.checkpointEffects?.floatingTexts);

    ctx.restore();
  }

  drawBackdropFill(theme) {
    const { ctx, viewportWidth, viewportHeight } = this;
    const top = theme?.bgTop ?? COLORS.BG_TOP;
    const mid = theme?.bgMid ?? COLORS.BG_MID;
    const bottom = theme?.bgBottom ?? COLORS.BG_BOTTOM;
    const key = `${viewportHeight}|${top}|${mid}|${bottom}`;

    if (this.cachedBackdropKey !== key || !this.cachedBackdropGrad) {
      const gradient = ctx.createLinearGradient(0, 0, 0, viewportHeight);
      gradient.addColorStop(0, top);
      gradient.addColorStop(0.6, mid);
      gradient.addColorStop(1, bottom);
      this.cachedBackdropGrad = gradient;
      this.cachedBackdropKey = key;
    }

    ctx.fillStyle = this.cachedBackdropGrad;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
  }

  drawAtmosphericBackground(arenaTime, theme) {
    const { ctx } = this;
    const width = GAME_CONFIG.VIRTUAL_WIDTH;
    const height = GAME_CONFIG.VIRTUAL_HEIGHT;
    const top = theme?.bgTop ?? COLORS.BG_TOP;
    const mid = theme?.bgMid ?? COLORS.BG_MID;
    const bottom = theme?.bgBottom ?? COLORS.BG_BOTTOM;
    const themeKey = `${top}|${mid}|${bottom}`;

    if (this.cachedThemeKey !== themeKey || !this.cachedSkyGrad) {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, top);
      skyGrad.addColorStop(0.58, mid);
      skyGrad.addColorStop(1, bottom);
      this.cachedSkyGrad = skyGrad;
      this.cachedThemeKey = themeKey;
    }

    ctx.fillStyle = this.cachedSkyGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle pulsing neon nebulae
    const pulse = 0.85 + Math.sin(arenaTime * 0.8) * 0.15;
    const primaryRgb = theme?.nebulaPrimary ?? '0, 245, 255';
    const secondaryRgb = theme?.nebulaSecondary ?? '255, 43, 214';

    const cyanNebula = ctx.createRadialGradient(
      width * 0.28,
      height * 0.28,
      20,
      width * 0.28,
      height * 0.28,
      360
    );
    cyanNebula.addColorStop(0, `rgba(${primaryRgb}, ${0.14 * pulse})`);
    cyanNebula.addColorStop(1, `rgba(${primaryRgb}, 0)`);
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
    magentaNebula.addColorStop(0, `rgba(${secondaryRgb}, ${0.15 * pulse})`);
    magentaNebula.addColorStop(1, `rgba(${secondaryRgb}, 0)`);
    ctx.fillStyle = magentaNebula;
    ctx.fillRect(0, 0, width, height);
  }

  drawStarfield(stars, arenaTime) {
    const { ctx } = this;
    for (const star of stars) {
      const twinkle =
        0.65 + 0.35 * Math.sin(arenaTime * star.twinkleSpeed + star.twinklePhase);
      const alpha = star.alpha * twinkle;
      ctx.fillStyle = star.color;

      // Soft neon halo + motion streak on brighter foreground stars
      if (star.speed > 50) {
        ctx.globalAlpha = alpha * 0.24;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius * 2.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.fillRect(
          star.x,
          star.y - star.radius * 0.4,
          star.radius * 5.2,
          star.radius * 0.8
        );
      } else {
        ctx.globalAlpha = alpha;
      }

      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawArenaEnvironment(gridOffset, arenaTime, theme) {
    const { ctx } = this;
    const width = GAME_CONFIG.VIRTUAL_WIDTH;
    const height = GAME_CONFIG.VIRTUAL_HEIGHT;
    const horizonY = 470;
    const towerAccent = theme?.towerAccent ?? 'rgba(0, 245, 255, 0.25)';
    const laneColor = theme?.laneLine ?? 'rgba(0, 245, 255, 0.12)';
    const gridColor = theme?.gridLine ?? COLORS.GRID_LINE;
    const horizonColor = theme?.horizonColor ?? COLORS.NEON_MAGENTA;

    // Distant futuristic arena towers batched into two fillStyle passes
    ctx.fillStyle = 'rgba(11, 18, 46, 0.9)';
    for (const s of BACKGROUND_STRUCTURES) {
      ctx.fillRect(s.x, horizonY - s.h, s.w, s.h);
      ctx.fillRect(s.x + s.w * 0.5 - 2, horizonY - s.h - 14, 4, 14);
    }

    ctx.fillStyle = towerAccent;
    for (const s of BACKGROUND_STRUCTURES) {
      ctx.fillRect(s.x + 6, horizonY - s.h + 10, s.w - 12, 3);
      ctx.fillRect(s.x + 10, horizonY - s.h + 22, s.w - 20, 2);
      ctx.fillRect(s.x + s.w * 0.5 - 2, horizonY - s.h - 16, 4, 3);
    }

    // Upper aerial racing lane guide lines
    ctx.save();
    ctx.strokeStyle = laneColor;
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

    // Cached arena floor gradient below horizon
    if (!this.cachedFloorGrad) {
      const floorGrad = ctx.createLinearGradient(0, horizonY, 0, height);
      floorGrad.addColorStop(0, 'rgba(20, 14, 52, 0.92)');
      floorGrad.addColorStop(1, 'rgba(5, 7, 19, 0.98)');
      this.cachedFloorGrad = floorGrad;
    }
    ctx.fillStyle = this.cachedFloorGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Scrolling perspective floor grid
    ctx.save();
    ctx.strokeStyle = gridColor;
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

    for (const ratio of FLOOR_ROW_OFFSETS) {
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
    ctx.strokeStyle = horizonColor;
    ctx.lineWidth = 3;
    ctx.shadowColor = horizonColor;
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

  drawPlatforms(platforms, arenaTime) {
    const list =
      platforms && platforms.length > 0
        ? platforms
        : [
            {
              x: PLATFORM_CONFIG.X,
              y: PLATFORM_CONFIG.Y,
              width: PLATFORM_CONFIG.WIDTH,
              height: PLATFORM_CONFIG.HEIGHT,
              label: 'START PAD',
              isRechargePad: true,
              kind: 'start',
            },
          ];

    for (const platform of list) {
      this.drawSinglePlatform(platform, arenaTime);
    }
  }

  drawSinglePlatform(platform, arenaTime) {
    const { ctx } = this;
    const { x, y, width, height, kind, isRechargePad, label } = platform;

    const accentColor =
      kind === 'finish'
        ? COLORS.NEON_LIME
        : isRechargePad
          ? COLORS.NEON_CYAN
          : COLORS.NEON_MAGENTA;

    // Support pylons beneath deck
    const pylonGrad = ctx.createLinearGradient(0, y + height, 0, GAME_CONFIG.VIRTUAL_HEIGHT);
    pylonGrad.addColorStop(0, '#18244d');
    pylonGrad.addColorStop(1, 'rgba(9, 14, 36, 0.15)');
    ctx.fillStyle = pylonGrad;
    ctx.fillRect(x + 22, y + height, 18, GAME_CONFIG.VIRTUAL_HEIGHT - (y + height));
    ctx.fillRect(
      x + width - 40,
      y + height,
      18,
      GAME_CONFIG.VIRTUAL_HEIGHT - (y + height)
    );

    ctx.fillStyle = isRechargePad
      ? 'rgba(0, 245, 255, 0.45)'
      : 'rgba(255, 43, 214, 0.28)';
    ctx.fillRect(x + 29, y + height, 4, GAME_CONFIG.VIRTUAL_HEIGHT - (y + height));
    ctx.fillRect(
      x + width - 33,
      y + height,
      4,
      GAME_CONFIG.VIRTUAL_HEIGHT - (y + height)
    );

    // Main platform hull
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 12, y);
    ctx.lineTo(x + width - 12, y);
    ctx.lineTo(x + width, y + 10);
    ctx.lineTo(x + width - 8, y + height);
    ctx.lineTo(x + 8, y + height);
    ctx.lineTo(x, y + 10);
    ctx.closePath();

    const deckGrad = ctx.createLinearGradient(x, y, x, y + height);
    deckGrad.addColorStop(0, '#1e2c5c');
    deckGrad.addColorStop(1, COLORS.PLATFORM_DARK);
    ctx.fillStyle = deckGrad;
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();

    // Pad deck chevrons
    ctx.fillStyle =
      kind === 'finish'
        ? 'rgba(57, 255, 20, 0.55)'
        : isRechargePad
          ? 'rgba(255, 190, 11, 0.72)'
          : 'rgba(0, 245, 255, 0.38)';
    const chevronCount = Math.max(2, Math.floor((width - 48) / 34));
    for (let i = 0; i < chevronCount; i += 1) {
      const cx = x + 28 + i * 34;
      ctx.beginPath();
      ctx.moveTo(cx, y + 8);
      ctx.lineTo(cx + 12, y + 8);
      ctx.lineTo(cx + 6, y + 18);
      ctx.lineTo(cx - 6, y + 18);
      ctx.closePath();
      ctx.fill();
    }

    // Pad label
    if (label) {
      ctx.save();
      ctx.font = '700 9px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(244, 247, 255, 0.75)';
      ctx.fillText(
        isRechargePad ? `${label} • REFUEL` : label,
        x + width * 0.5,
        y + height - 6
      );
      ctx.restore();
    }

    // Animated launch/pad beacons
    const beaconPulse = 0.55 + 0.45 * Math.sin(arenaTime * 4);
    ctx.save();
    ctx.fillStyle = accentColor;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 10 * beaconPulse;
    ctx.beginPath();
    ctx.arc(x + 16, y + 5, 3.5, 0, Math.PI * 2);
    ctx.arc(x + width - 16, y + 5, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draw the futuristic Level 1 Finish Line gate (locked vs. unlocked state).
   * @param {{ x: number, y: number, width: number, height: number } | undefined} finishLine
   * @param {boolean} isUnlocked
   * @param {number} arenaTime
   */
  drawFinishLine(finishLine, isUnlocked, arenaTime) {
    if (!finishLine) {
      return;
    }

    const { ctx } = this;
    const { x, y, width, height } = finishLine;
    const pulse = 0.75 + 0.25 * Math.sin(arenaTime * 5);
    const gateColor = isUnlocked ? COLORS.NEON_LIME : COLORS.NEON_AMBER;

    ctx.save();

    // Inner portal energy field
    const fieldGrad = ctx.createLinearGradient(x, y, x, y + height);
    if (isUnlocked) {
      fieldGrad.addColorStop(0, 'rgba(57, 255, 20, 0.28)');
      fieldGrad.addColorStop(0.5, 'rgba(0, 245, 255, 0.18)');
      fieldGrad.addColorStop(1, 'rgba(57, 255, 20, 0.32)');
    } else {
      fieldGrad.addColorStop(0, 'rgba(255, 190, 11, 0.14)');
      fieldGrad.addColorStop(1, 'rgba(255, 43, 214, 0.12)');
    }
    ctx.fillStyle = fieldGrad;
    ctx.fillRect(x + 6, y + 18, width - 12, height - 18);

    // Laser barrier lines inside gate when locked, or racing chevrons when open
    if (!isUnlocked) {
      ctx.strokeStyle = 'rgba(255, 190, 11, 0.48)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      for (let ly = y + 36; ly < y + height - 8; ly += 22) {
        ctx.beginPath();
        ctx.moveTo(x + 8, ly);
        ctx.lineTo(x + width - 8, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = `rgba(57, 255, 20, ${0.75 * pulse})`;
      ctx.lineWidth = 2.5;
      const offset = (arenaTime * 60) % 24;
      for (let cy = y + 32 + offset; cy < y + height - 8; cy += 24) {
        ctx.beginPath();
        ctx.moveTo(x + width * 0.5 - 14, cy + 8);
        ctx.lineTo(x + width * 0.5, cy);
        ctx.lineTo(x + width * 0.5 + 14, cy + 8);
        ctx.stroke();
      }

      // Rising victory portal motes
      ctx.fillStyle = `rgba(232, 251, 255, ${0.65 * pulse})`;
      for (let i = 0; i < 5; i += 1) {
        const mx = x + 16 + ((i * 17) % (width - 32));
        const my = y + height - 10 - (((arenaTime * 75 + i * 26) % (height - 34)));
        ctx.beginPath();
        ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Left and right glowing gate pillars
    ctx.fillStyle = '#142047';
    ctx.strokeStyle = gateColor;
    ctx.lineWidth = 2;
    ctx.shadowColor = gateColor;
    ctx.shadowBlur = 14 * pulse;
    ctx.fillRect(x, y + 14, 8, height - 14);
    ctx.strokeRect(x, y + 14, 8, height - 14);
    ctx.fillRect(x + width - 8, y + 14, 8, height - 14);
    ctx.strokeRect(x + width - 8, y + 14, 8, height - 14);

    // Checkered neon header banner
    const bannerH = 20;
    ctx.fillStyle = '#0c1430';
    ctx.fillRect(x - 6, y - 2, width + 12, bannerH);
    ctx.strokeRect(x - 6, y - 2, width + 12, bannerH);

    // Checkered accent blocks on top bar
    const cell = 10;
    for (let cx = x - 4; cx < x + width + 2; cx += cell) {
      const idx = Math.floor((cx - (x - 4)) / cell);
      ctx.fillStyle =
        idx % 2 === 0 ? 'rgba(244, 247, 255, 0.85)' : 'rgba(0, 245, 255, 0.25)';
      ctx.fillRect(cx, y, Math.min(cell - 1, x + width + 4 - cx), 5);
    }

    // Pulsing corner gate beacons
    ctx.fillStyle = gateColor;
    ctx.beginPath();
    ctx.arc(x - 6, y + 8, 3.5 * pulse, 0, Math.PI * 2);
    ctx.arc(x + width + 6, y + 8, 3.5 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Gate status label
    ctx.shadowBlur = 0;
    ctx.font = '800 10px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = gateColor;
    ctx.fillText(
      isUnlocked ? 'FINISH • OPEN' : 'FINISH • LOCKED',
      x + width * 0.5,
      y + 12
    );

    ctx.restore();
  }

  /**
   * Draw futuristic neon checkpoint rings (distinct states for active vs. collected)
   * without per-frame gradient or shadowBlur overhead.
   * @param {Array<object>} checkpoints
   */
  drawCheckpoints(checkpoints) {
    if (!checkpoints || checkpoints.length === 0) {
      return;
    }

    const { ctx } = this;
    let foundNextTarget = false;

    for (const cp of checkpoints) {
      ctx.save();
      ctx.translate(cp.x, cp.y);

      if (cp.collected) {
        const popScale =
          cp.collectProgress < 1
            ? 1 + Math.sin(cp.collectProgress * Math.PI) * 0.24
            : 1;
        ctx.scale(popScale, popScale);

        // Collected state: calm translucent emerald ring with crisp checkmark
        ctx.fillStyle = 'rgba(57, 255, 20, 0.06)';
        ctx.beginPath();
        ctx.arc(0, 0, cp.radius - 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(57, 255, 20, 0.26)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, cp.radius, cp.rotation, cp.rotation + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Crisp neon checkmark
        ctx.strokeStyle = 'rgba(57, 255, 20, 0.78)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, 1);
        ctx.lineTo(-2, 9);
        ctx.lineTo(12, -8);
        ctx.stroke();

        ctx.restore();
        continue;
      }

      const isNextTarget = !foundNextTarget;
      foundNextTarget = true;

      const pulse = 0.76 + 0.24 * Math.sin(cp.animTime * 4.2);
      const breathScale = 1 + 0.025 * Math.sin(cp.animTime * 3.1);
      ctx.scale(breathScale, breathScale);

      // Soft interior energy portal tint (lightweight layered circles)
      ctx.fillStyle = `rgba(0, 245, 255, ${0.07 * pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius - 2, 0, Math.PI * 2);
      ctx.fill();

      // Outer layered neon glow rings (fast alternative to shadowBlur)
      ctx.strokeStyle = `rgba(0, 245, 255, ${0.14 * pulse})`;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(0, 245, 255, ${0.32 * pulse})`;
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating segmented outer cyber-ring (clockwise)
      ctx.save();
      ctx.rotate(cp.rotation);
      ctx.strokeStyle = isNextTarget ? COLORS.NEON_AMBER : COLORS.NEON_MAGENTA;
      ctx.lineWidth = 2.8;
      for (let i = 0; i < 4; i += 1) {
        const start = i * (Math.PI * 0.5) + 0.16;
        const end = start + Math.PI * 0.26;
        ctx.beginPath();
        ctx.arc(0, 0, cp.radius + 7, start, end);
        ctx.stroke();
      }

      // Highlight nodes on outer cyber-ring
      ctx.fillStyle = isNextTarget ? COLORS.NEON_AMBER : COLORS.NEON_MAGENTA;
      for (let i = 0; i < 4; i += 1) {
        const nodeAngle = i * (Math.PI * 0.5) + 0.16;
        ctx.beginPath();
        ctx.arc(
          Math.cos(nodeAngle) * (cp.radius + 7),
          Math.sin(nodeAngle) * (cp.radius + 7),
          2.2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();

      // Counter-rotating inner holographic reticle ring
      ctx.save();
      ctx.rotate(-cp.rotation * 0.7);
      ctx.strokeStyle = `rgba(0, 245, 255, ${0.42 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius - 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Main glowing cyan checkpoint ring
      ctx.strokeStyle = COLORS.NEON_CYAN;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Bright inner edge highlight
      ctx.strokeStyle = 'rgba(244, 247, 255, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, cp.radius - 3, 0, Math.PI * 2);
      ctx.stroke();

      // Checkpoint number & point tag
      ctx.font = '700 13px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(244, 247, 255, 0.94)';
      ctx.fillText(String(cp.order).padStart(2, '0'), 0, -5);

      ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.NEON_AMBER;
      ctx.fillText(`+${cp.points}`, 0, 10);

      ctx.restore();
    }
  }

  /**
   * Draw moving hazard drones and plasma barriers with visible patrol rails.
   * @param {Array<object> | undefined} hazards
   * @param {number} arenaTime
   */
  drawHazards(hazards, arenaTime) {
    if (!hazards || hazards.length === 0) {
      return;
    }

    const { ctx } = this;
    const pulse = 0.75 + 0.25 * Math.sin(arenaTime * 7);

    for (const h of hazards) {
      // Predictable patrol track guide
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 59, 92, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      if (h.axis === 'x') {
        ctx.moveTo(h.baseX - h.amplitude, h.baseY);
        ctx.lineTo(h.baseX + h.amplitude, h.baseY);
      } else {
        ctx.moveTo(h.baseX, h.baseY - h.amplitude);
        ctx.lineTo(h.baseX, h.baseY + h.amplitude);
      }
      ctx.stroke();
      ctx.restore();

      const cx = h.x + h.width * 0.5;
      const cy = h.y + h.height * 0.5;

      ctx.save();
      ctx.translate(cx, cy);

      if (h.kind === 'drone') {
        // Spinning crimson/amber orbital defense drone
        const outerRadius = Math.min(h.width, h.height) * 0.5;
        ctx.rotate(arenaTime * 2.8);

        ctx.strokeStyle = '#ff3b5c';
        ctx.fillStyle = '#2b0918';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#ff3b5c';
        ctx.shadowBlur = 14 * pulse;

        ctx.beginPath();
        for (let i = 0; i < 8; i += 1) {
          const angle = (Math.PI * 2 * i) / 8;
          const r = i % 2 === 0 ? outerRadius + 3 : outerRadius * 0.68;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (i === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing amber core eye
        ctx.fillStyle = COLORS.NEON_AMBER;
        ctx.shadowColor = COLORS.NEON_AMBER;
        ctx.beginPath();
        ctx.arc(0, 0, outerRadius * 0.34, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Neon plasma hazard barrier
        const halfW = h.width * 0.5;
        const halfH = h.height * 0.5;

        ctx.fillStyle = '#290a1b';
        ctx.strokeStyle = '#ff3b5c';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#ff3b5c';
        ctx.shadowBlur = 14 * pulse;
        this.drawRoundedRect(-halfW, -halfH, h.width, h.height, 6);
        ctx.fill();
        ctx.stroke();

        // Inner high-energy plasma core strip
        ctx.fillStyle = COLORS.NEON_AMBER;
        ctx.shadowColor = COLORS.NEON_AMBER;
        ctx.shadowBlur = 8;
        if (h.width >= h.height) {
          ctx.fillRect(-halfW + 6, -3, h.width - 12, 6);
        } else {
          ctx.fillRect(-3, -halfH + 6, 6, h.height - 12);
        }
      }

      ctx.restore();
    }
  }

  /**
   * Draw expanding neon shockwaves (shared by checkpoints and hazard collisions).
   * @param {Array<object> | undefined} shockwaves
   */
  drawShockwaves(shockwaves) {
    if (!shockwaves || shockwaves.length === 0) {
      return;
    }

    const { ctx } = this;
    for (const wave of shockwaves) {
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

  /**
   * Draw floating score popup text.
   * @param {Array<object> | undefined} floatingTexts
   */
  drawFloatingTexts(floatingTexts) {
    if (!floatingTexts || floatingTexts.length === 0) {
      return;
    }

    const { ctx } = this;
    for (const ft of floatingTexts) {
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

  /**
   * Draw exhaust and movement trail particles without per-particle shadowBlur overhead.
   * Uses additive blending and a two-pass halo + core for smooth 60fps glow.
   * @param {Array<object>} particles
   */
  drawParticles(particles) {
    if (!particles || particles.length === 0) {
      return;
    }

    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      const progress = Math.min(1, p.life / p.maxLife);
      const fade = 1 - progress;
      const alpha = fade * (0.45 + 0.55 * fade);
      const sizeScale = Math.max(0.25, 1 + (p.grow ?? -0.45) * progress);
      const radius = Math.max(0.5, p.radius * sizeScale);
      const baseAlpha = alpha * (p.kind === 'exhaust' ? 0.85 : 0.68);

      ctx.fillStyle = p.color;

      ctx.globalAlpha = baseAlpha * 0.25;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = baseAlpha;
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
   * @param {ReadonlyArray<object>} [platforms]
   */
  drawPlayer(player, arenaTime, platforms = []) {
    const { ctx } = this;
    const drawX = player.position.x;
    const drawY = player.position.y + player.hoverOffset;

    // Dynamic ground shadow on nearest platform below player or arena floor
    let shadowY = ARENA_BOUNDS.FLOOR + 2;
    for (const platform of platforms) {
      if (
        drawX >= platform.x &&
        drawX <= platform.x + platform.width &&
        drawY + player.halfHeight <= platform.y + 4 &&
        platform.y + 2 < shadowY
      ) {
        shadowY = platform.y + 2;
      }
    }
    const altitude = Math.max(0, shadowY - (drawY + player.halfHeight));
    const shadowFactor = Math.max(0.25, 1 - altitude / 420);
    const thrustGlow = player.thrustBlend ?? (player.isThrusting ? 1 : 0);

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

    // Subtle warm exhaust light splash on surface beneath racer when thrusting low
    if (thrustGlow > 0.05 && altitude < 160) {
      const splashFactor = (1 - altitude / 160) * thrustGlow;
      ctx.fillStyle = `rgba(255, 140, 24, ${0.24 * splashFactor})`;
      ctx.beginPath();
      ctx.ellipse(
        drawX - 10,
        shadowY,
        30 * (0.7 + 0.5 * splashFactor),
        5.5,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.rotate(player.tiltAngle);

    // Invulnerability / hit cooldown visual flicker and subtle warning ring
    if (player.isInvulnerable()) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(arenaTime * 26);
      ctx.save();
      ctx.strokeStyle = player.isStunned() ? '#ff3b5c' : COLORS.NEON_AMBER;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 39, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle character glow & thruster halo while jetpack thrust is active
    if (thrustGlow > 0.02) {
      ctx.save();
      ctx.globalAlpha *= thrustGlow;
      ctx.fillStyle = 'rgba(0, 245, 255, 0.12)';
      ctx.beginPath();
      ctx.ellipse(0, -2, 30, 40, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0, 183, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(-14, 30, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 123, 0, 0.2)';
      ctx.beginPath();
      ctx.arc(-14, 32, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Back leg (layered behind torso for smooth running/flying/falling depth)
    ctx.save();
    ctx.translate(-3, 16);
    ctx.rotate(player.backLegAngle ?? player.legAngle);
    ctx.fillStyle = '#121b3a';
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.68)';
    ctx.lineWidth = 1.4;
    this.drawRoundedRect(-5, 0, 9, 19, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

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
      const igniteScale = 0.55 + 0.45 * thrustGlow;
      const flutterA = Math.sin(arenaTime * 48) * 5 + Math.cos(arenaTime * 73) * 3;
      const flutterB = Math.sin(arenaTime * 61 + 1.1) * 2.5;
      const swayX = Math.sin(arenaTime * 38) * 2.2;
      const outerLen = (32 + flutterA) * igniteScale;
      const midLen = (23 + flutterA * 0.72) * igniteScale;
      const coreLen = (14 + flutterA * 0.45) * igniteScale;
      const nozzleY = 27 + player.breathingOffset;

      // Outer orange flame plume + subtle side wisps
      ctx.fillStyle = 'rgba(255, 123, 0, 0.78)';
      ctx.beginPath();
      ctx.moveTo(-22, nozzleY);
      ctx.lineTo(-6, nozzleY);
      ctx.lineTo(-10 + swayX * 0.5, nozzleY + outerLen * 0.55);
      ctx.lineTo(-14 + swayX, nozzleY + outerLen);
      ctx.lineTo(-18 + swayX * 0.5, nozzleY + outerLen * 0.55);
      ctx.closePath();
      ctx.fill();

      // Warm amber transition layer
      ctx.fillStyle = 'rgba(255, 190, 11, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-20, nozzleY);
      ctx.lineTo(-8, nozzleY);
      ctx.lineTo(-14 + swayX * 0.7, nozzleY + (outerLen * 0.82 + flutterB));
      ctx.closePath();
      ctx.fill();

      // Middle electric blue flame cone
      ctx.fillStyle = 'rgba(0, 183, 255, 0.92)';
      ctx.beginPath();
      ctx.moveTo(-18.5, nozzleY);
      ctx.lineTo(-9.5, nozzleY);
      ctx.lineTo(-14 + swayX * 0.45, nozzleY + midLen);
      ctx.closePath();
      ctx.fill();

      // Inner white-blue plasma core
      ctx.fillStyle = COLORS.THRUST_CORE;
      ctx.beginPath();
      ctx.moveTo(-16.5, nozzleY);
      ctx.lineTo(-11.5, nozzleY);
      ctx.lineTo(-14 + swayX * 0.2, nozzleY + coreLen);
      ctx.closePath();
      ctx.fill();
    }

    // Front leg / racing boot
    ctx.save();
    ctx.translate(6, 16);
    ctx.rotate(player.legAngle);
    ctx.fillStyle = '#18244a';
    ctx.strokeStyle = COLORS.NEON_CYAN;
    ctx.lineWidth = 1.6;
    this.drawRoundedRect(-4, 0, 9, 19, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Aerodynamic torso suit
    ctx.fillStyle = '#253872';
    ctx.strokeStyle =
      thrustGlow > 0.35 ? 'rgba(130, 252, 255, 0.95)' : COLORS.NEON_CYAN;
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
    ctx.shadowBlur = 10 + 4 * thrustGlow;
    ctx.fillRect(4, -24 + player.breathingOffset, 9, 3);
    ctx.restore();

    // Forward arm (smoothly articulates across idle, flying, and falling)
    ctx.save();
    ctx.translate(2, -7 + player.breathingOffset);
    ctx.rotate(player.armAngle ?? (player.animationState === 'flying' ? -0.18 : 0));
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
    const w = Math.max(0, width);
    const h = Math.max(0, height);
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, radius);
      return;
    }

    const r = Math.min(radius, w * 0.5, h * 0.5);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
