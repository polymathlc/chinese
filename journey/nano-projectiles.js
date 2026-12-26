/* Hand-painted Nano Banana 3 projectile, feather, rocket, boss bolt, and ribbon trail renderer.
   Registers four 4x2 transparent WebP flipbooks in window.NanoAssets and attaches
   window.NanoAssets.hooks.projectiles. Zero procedural circle/line/triangle fallbacks. */
(function (root) {
  'use strict';

  const N = root.NanoAssets;
  if (!N) return;

  const SHEET_COLS = 4;
  const SHEET_ROWS = 2;

  const ASSETS = {
    boltsA: 'proj_bolts_a',
    boltsB: 'proj_bolts_b',
    rocketBoss: 'proj_rocket_boss',
    ribbons: 'proj_ribbon_trail'
  };

  N.register(ASSETS.boltsA, 'nano_assets/proj_bolts_a.webp', { cols: SHEET_COLS, rows: SHEET_ROWS });
  N.register(ASSETS.boltsB, 'nano_assets/proj_bolts_b.webp', { cols: SHEET_COLS, rows: SHEET_ROWS });
  N.register(ASSETS.rocketBoss, 'nano_assets/proj_rocket_boss.webp', { cols: SHEET_COLS, rows: SHEET_ROWS });
  N.register(ASSETS.ribbons, 'nano_assets/proj_ribbon_trail.webp', { cols: SHEET_COLS, rows: SHEET_ROWS });

  // Measured core anchors inside each 192x192 cell so hitbox (x, y) aligns with
  // the luminous projectile head while tails flow cleanly opposite velocity.
  const ANCHOR = {
    playerBolt: { x: 0.79, y: 0.53 },
    enemyBolt: { x: 0.81, y: 0.53 },
    homingStar: { x: 0.70, y: 0.50 },
    feather: { x: 0.72, y: 0.50 },
    rocket: { x: 0.68, y: 0.50 },
    bossBolt: { x: 0.70, y: 0.55 }
  };

  // Native hues (degrees) of each sprite row for minimal hue-rotate tinting.
  const BASE_HUE = {
    playerBolt: 40,
    enemyBolt: 6,
    homingStar: 174,
    feather: 34,
    bossBolt: 285,
    ribbonGold: 36,
    ribbonCool: 225
  };

  // proj_ribbon_trail occupies ~30% of each cell's height and ~90% of its width.
  const RIBBON_HEIGHT_SCALE = 3.2;
  const RIBBON_PAD_FRAC = 0.06;
  const MAX_TRAIL_SEG_DIST = 260;

  const hslCache = new Map();

  function parseColorHSL(color) {
    if (typeof color !== 'string') return null;
    const key = color.trim().toLowerCase();
    if (!key) return null;
    if (hslCache.has(key)) return hslCache.get(key);

    let r, g, b;
    if (key.startsWith('#')) {
      const hex = key.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        r = parseInt(hex[0] + hex[0], 16);
        g = parseInt(hex[1] + hex[1], 16);
        b = parseInt(hex[2] + hex[2], 16);
      } else if (hex.length === 6 || hex.length === 8) {
        r = parseInt(hex.slice(0, 2), 16);
        g = parseInt(hex.slice(2, 4), 16);
        b = parseInt(hex.slice(4, 6), 16);
      } else {
        hslCache.set(key, null);
        return null;
      }
    } else {
      const m = key.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/);
      if (!m) {
        hslCache.set(key, null);
        return null;
      }
      r = Number(m[1]);
      g = Number(m[2]);
      b = Number(m[3]);
    }

    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
      hslCache.set(key, null);
      return null;
    }

    const rn = Math.max(0, Math.min(255, r)) / 255;
    const gn = Math.max(0, Math.min(255, g)) / 255;
    const bn = Math.max(0, Math.min(255, b)) / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    const l = (max + min) * 0.5;
    let h = 0;
    let s = 0;
    if (d > 1e-5) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
      else if (max === gn) h = ((bn - rn) / d + 2) * 60;
      else h = ((rn - gn) / d + 4) * 60;
    }
    const out = { h, s, l };
    hslCache.set(key, out);
    return out;
  }

  function hueShiftFilter(color, baseHue, minDelta = 22, saturateBoost = null) {
    const hsl = parseColorHSL(color);
    if (!hsl || hsl.s < 0.18 || hsl.l > 0.94 || hsl.l < 0.08) return undefined;
    const delta = ((hsl.h - baseHue + 540) % 360) - 180;
    if (Math.abs(delta) < minDelta) return undefined;
    const rounded = Math.round(delta / 5) * 5;
    return saturateBoost
      ? `hue-rotate(${rounded}deg) saturate(${saturateBoost})`
      : `hue-rotate(${rounded}deg)`;
  }

  function getFrame(clock, proj, fps, reduced) {
    if (reduced) return 0;
    const seed = proj && Number.isFinite(proj.life) ? Math.max(0, 4 - proj.life) : 0;
    const t = Number.isFinite(clock) ? clock + seed * 0.25 : seed;
    return Math.abs(Math.floor(t * fps)) % SHEET_COLS;
  }

  function getAngle(entity, fallback = 0) {
    if (!entity) return fallback;
    if (Number.isFinite(entity.vx) && Number.isFinite(entity.vy)) {
      if (Math.abs(entity.vx) > 0.01 || Math.abs(entity.vy) > 0.01) {
        return Math.atan2(entity.vy, entity.vx);
      }
    }
    if (Number.isFinite(entity.angle)) return entity.angle;
    return fallback;
  }

  function isCoolOrViolet(hsl) {
    if (!hsl) return false;
    return hsl.h >= 150 && hsl.h <= 325;
  }

  function drawRibbonSpan(ctx, col, row, x0, y0, x1, y1, visibleThickness, alpha, tintFilter) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (!Number.isFinite(dist) || dist < 2 || dist > MAX_TRAIL_SEG_DIST) return false;
    const ux = dx / dist;
    const uy = dy / dist;
    const padLead = dist * RIBBON_PAD_FRAC;
    const padTrail = dist * (RIBBON_PAD_FRAC + 0.14);
    return N.drawSpan(
      ctx,
      ASSETS.ribbons,
      col,
      row,
      x0 - ux * padTrail,
      y0 - uy * padTrail,
      x1 + ux * padLead,
      y1 + uy * padLead,
      visibleThickness * RIBBON_HEIGHT_SCALE,
      {
        alpha,
        tintFilter,
        padLength: 0
      }
    );
  }

  /* Renders the painted flipbook core for all standard, reflected, homing,
     foxfire, thunder, ice, poison, and purple projectiles. */
  function drawProjectile(ctx, proj, clock, reduced) {
    if (!proj || proj.alive === false) return false;
    if (!Number.isFinite(proj.x) || !Number.isFinite(proj.y)) return false;

    const hsl = parseColorHSL(proj.color);
    const isHoming = Boolean(proj.journeyHoming);
    const isFoxfire = Boolean(proj.foxfire);
    const isEnemy = Boolean(proj.isEnemy);
    const radius = Number.isFinite(proj.radius) ? proj.radius : 9;
    const angle = getAngle(proj);
    const frame = getFrame(clock, proj, 14, reduced);

    let key = ASSETS.boltsA;
    let row = 0;
    let anchor = ANCHOR.playerBolt;
    let size = Math.max(54, radius * 7.2);
    let tintFilter;

    if (isHoming) {
      // Homing stars (Monkey Constellation, Sealbreaker Verdict, Mirror Thunderstep)
      key = ASSETS.boltsB;
      row = 0;
      anchor = ANCHOR.homingStar;
      size = Math.max(50, radius * 8.2);
      tintFilter = hueShiftFilter(proj.color, BASE_HUE.homingStar, 20, 1.12);
    } else if (isFoxfire) {
      // Mist Fox violet spirit bolts reuse the vivid painterly flame silhouette
      key = ASSETS.boltsA;
      row = 1;
      anchor = ANCHOR.enemyBolt;
      size = Math.max(60, radius * 7.3);
      tintFilter = hueShiftFilter(proj.color || '#eb87ff', BASE_HUE.enemyBolt, 18, 1.2);
    } else if (!isEnemy) {
      // Friendly / reflected shots
      if (hsl && hsl.s >= 0.18 && hsl.h >= 120 && hsl.h <= 250) {
        key = ASSETS.boltsB;
        row = 0;
        anchor = ANCHOR.homingStar;
        size = Math.max(54, radius * 7.4);
        tintFilter = hueShiftFilter(proj.color, BASE_HUE.homingStar, 22, 1.08);
      } else {
        key = ASSETS.boltsA;
        row = 0;
        anchor = ANCHOR.playerBolt;
        size = Math.max(58, radius * 7.3);
        tintFilter = hueShiftFilter(proj.color, BASE_HUE.playerBolt, 24, 1.08);
      }
    } else {
      // Enemy projectiles stay visually distinct from player gold bolts
      if (hsl && hsl.s >= 0.18 && hsl.h >= 75 && hsl.h <= 245) {
        // Poison jade/emerald, thunder cyan, or frost blue enemy comets
        key = ASSETS.boltsA;
        row = 0;
        anchor = ANCHOR.playerBolt;
        size = Math.max(58, radius * 7.3);
        tintFilter = hueShiftFilter(proj.color, BASE_HUE.playerBolt, 22, 1.15);
      } else {
        // Crimson-vermilion demonic bolt (amber/yellow/violet shifted cleanly)
        key = ASSETS.boltsA;
        row = 1;
        anchor = ANCHOR.enemyBolt;
        size = Math.max(60, radius * 7.4);
        tintFilter = hueShiftFilter(proj.color, BASE_HUE.enemyBolt, 22, 1.12);
      }
    }

    if (!N.isReady(key)) return false;

    const pulse = reduced ? 1 : 1 + Math.sin((Number.isFinite(clock) ? clock : 0) * 16 + radius) * 0.03;
    return N.drawFrame(ctx, key, frame, row, {
      x: proj.x,
      y: proj.y,
      angle,
      width: size * pulse,
      height: size * pulse,
      anchorX: anchor.x,
      anchorY: anchor.y,
      tintFilter
    });
  }

  /* Renders a flowing painted ribbon wake along proj.journeyTrail. */
  function drawTrail(ctx, proj, reduced) {
    if (!proj || proj.alive === false) return false;
    if (reduced) return true;
    if (!N.isReady(ASSETS.ribbons)) return false;

    const rawTrail = proj.journeyTrail;
    if (!Array.isArray(rawTrail) || rawTrail.length === 0) return true;
    if (!Number.isFinite(proj.x) || !Number.isFinite(proj.y)) return true;

    const hsl = parseColorHSL(proj.color);
    const useCool = Boolean(proj.journeyHoming || proj.foxfire || isCoolOrViolet(hsl));
    const row = useCool ? 1 : 0;
    const baseHue = useCool ? BASE_HUE.ribbonCool : BASE_HUE.ribbonGold;
    const tintFilter = hueShiftFilter(proj.color, baseHue, 24, 1.12);
    const radius = Number.isFinite(proj.radius) ? proj.radius : 9;
    const headWidth = Math.max(12, Math.min(26, radius * (proj.isEnemy ? 2.15 : 1.9)));
    const baseFrame = Math.abs(Math.floor(((Number.isFinite(proj.life) ? 4 - proj.life : 0) * 12))) % SHEET_COLS;

    const pts = [];
    for (let i = 0; i < rawTrail.length; i++) {
      const pt = rawTrail[i];
      if (pt && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
        pts.push(pt);
      }
    }
    pts.push([proj.x, proj.y]);

    const segCount = pts.length - 1;
    if (segCount <= 0) return true;

    let drew = false;
    for (let i = 0; i < segCount; i++) {
      const t = (i + 1) / segCount;
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const width = headWidth * (0.42 + t * 0.58);
      const alpha = (proj.isEnemy ? 0.24 : 0.22) + t * 0.44;
      const col = (baseFrame + i) % SHEET_COLS;
      if (drawRibbonSpan(ctx, col, row, p0[0], p0[1], p1[0], p1[1], width, alpha, tintFilter)) {
        drew = true;
      }
    }
    return drew || true;
  }

  /* Renders razor-sharp golden-amber Roc/Garuda blazing spirit feathers. */
  function drawFeather(ctx, proj, clock, reduced) {
    if (!proj || proj.alive === false) return false;
    if (!Number.isFinite(proj.x) || !Number.isFinite(proj.y)) return false;
    if (!N.isReady(ASSETS.boltsB)) return false;

    const angle = Number.isFinite(proj.angle) ? proj.angle : getAngle(proj);
    const frame = getFrame(clock, proj, 16, reduced);
    const radius = Number.isFinite(proj.radius) ? proj.radius : 10;
    const size = Math.max(54, radius * 5.8);
    const tintFilter = hueShiftFilter(proj.color, BASE_HUE.feather, 25, 1.1);

    return N.drawFrame(ctx, ASSETS.boltsB, frame, 1, {
      x: proj.x,
      y: proj.y,
      angle,
      width: size,
      height: size,
      anchorX: ANCHOR.feather.x,
      anchorY: ANCHOR.feather.y,
      tintFilter
    });
  }

  /* Renders Lu Ban wooden-and-brass clockwork firecracker homing rockets. */
  function drawRocket(ctx, rocket, clock, reduced) {
    if (!rocket || rocket.alive === false) return false;
    if (!Number.isFinite(rocket.x) || !Number.isFinite(rocket.y)) return false;
    if (!N.isReady(ASSETS.rocketBoss)) return false;

    const angle = Number.isFinite(rocket.angle) ? rocket.angle : getAngle(rocket);
    const frame = getFrame(clock, rocket, 18, reduced);
    const radius = Number.isFinite(rocket.radius) ? rocket.radius : 12;
    const size = Math.max(66, radius * 5.8);
    const flipY = Math.cos(angle) < 0 ? -1 : 1;

    return N.drawFrame(ctx, ASSETS.rocketBoss, frame, 0, {
      x: rocket.x,
      y: rocket.y,
      angle,
      width: size,
      height: size,
      scaleY: flipY,
      anchorX: ANCHOR.rocket.x,
      anchorY: ANCHOR.rocket.y
    });
  }

  /* Renders the golden silk-flame sweeping wake behind RuyiBoomerangProjectile. */
  function drawRuyiTrail(ctx, boom) {
    if (!boom || boom.alive === false) return false;
    if (!Number.isFinite(boom.x) || !Number.isFinite(boom.y)) return false;
    if (!N.isReady(ASSETS.ribbons)) return false;

    const elapsed = Number.isFinite(boom.elapsed) ? boom.elapsed : 0;
    const lastElapsed = Number.isFinite(boom._nanoRuyiElapsed) ? boom._nanoRuyiElapsed : -1;
    let trail = Array.isArray(boom._nanoRuyiTrail) ? boom._nanoRuyiTrail : null;
    if (!trail || elapsed < lastElapsed) {
      trail = [];
      boom._nanoRuyiTrail = trail;
    }
    boom._nanoRuyiElapsed = elapsed;

    const prevX = Number.isFinite(boom.prevX) ? boom.prevX : boom.x;
    const prevY = Number.isFinite(boom.prevY) ? boom.prevY : boom.y;

    const last = trail[trail.length - 1];
    if (!last || Math.hypot(boom.x - last[0], boom.y - last[1]) >= 4) {
      if (last && Math.hypot(boom.x - last[0], boom.y - last[1]) > MAX_TRAIL_SEG_DIST) {
        trail.length = 0;
      }
      if (trail.length === 0 && Math.hypot(boom.x - prevX, boom.y - prevY) >= 2) {
        trail.push([prevX, prevY]);
      }
      trail.push([boom.x, boom.y]);
      if (trail.length > 7) trail.shift();
    }

    const hsl = parseColorHSL(boom.color);
    const useCool = isCoolOrViolet(hsl);
    const row = useCool ? 1 : 0;
    const baseHue = useCool ? BASE_HUE.ribbonCool : BASE_HUE.ribbonGold;
    const tintFilter = hueShiftFilter(boom.color, baseHue, 24, 1.15);
    const headWidth = boom.isTitan ? 42 : 29;
    const baseFrame = Math.abs(Math.floor(elapsed * 18)) % SHEET_COLS;

    let drew = false;
    if (trail.length >= 2) {
      const segCount = trail.length - 1;
      for (let i = 0; i < segCount; i++) {
        const t = (i + 1) / segCount;
        const p0 = trail[i];
        const p1 = trail[i + 1];
        const width = headWidth * (0.40 + t * 0.60);
        const alpha = 0.24 + t * 0.56;
        if (drawRibbonSpan(ctx, (baseFrame + i) % SHEET_COLS, row, p0[0], p0[1], p1[0], p1[1], width, alpha, tintFilter)) {
          drew = true;
        }
      }
    } else if (Math.hypot(boom.x - prevX, boom.y - prevY) >= 1) {
      const dx = boom.x - prevX;
      const dy = boom.y - prevY;
      const d = Math.hypot(dx, dy);
      const back = Math.max(d, boom.isTitan ? 76 : 56);
      const tx = boom.x - (dx / d) * back;
      const ty = boom.y - (dy / d) * back;
      drew = drawRibbonSpan(ctx, baseFrame, row, tx, ty, boom.x, boom.y, headWidth, 0.72, tintFilter);
    } else if (Number.isFinite(boom.vx) && Number.isFinite(boom.vy)) {
      const speed = Math.hypot(boom.vx, boom.vy);
      if (speed > 10) {
        const back = boom.isTitan ? 76 : 56;
        const tx = boom.x - (boom.vx / speed) * back;
        const ty = boom.y - (boom.vy / speed) * back;
        drew = drawRibbonSpan(ctx, baseFrame, row, tx, ty, boom.x, boom.y, headWidth, 0.72, tintFilter);
      }
    }

    // Add a warm subtle highlight ribbon right behind the spinning staff on normal warm throws
    if (!useCool && drew && trail.length >= 2) {
      const p0 = trail[Math.max(0, trail.length - 3)];
      const p1 = trail[trail.length - 1];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawRibbonSpan(ctx, baseFrame, 0, p0[0], p0[1], p1[0], p1[1], headWidth * 0.65, 0.24, tintFilter);
      ctx.restore();
    }

    return drew;
  }

  /* Renders colossal violet-gold celestial demon skull-orb boss projectiles. */
  function drawBossBolt(ctx, proj, clock, reduced) {
    if (!proj || proj.alive === false) return false;
    if (!Number.isFinite(proj.x) || !Number.isFinite(proj.y)) return false;
    if (!N.isReady(ASSETS.rocketBoss)) return false;

    const angle = getAngle(proj);
    const animTime = Number.isFinite(proj.animClock) ? proj.animClock : (Number.isFinite(clock) ? clock : 0);
    const frame = reduced ? 0 : Math.abs(Math.floor(animTime * 14)) % SHEET_COLS;
    const radius = Number.isFinite(proj.radius) ? proj.radius : 15;
    const size = Math.max(88, radius * 6.4);
    const flipY = Math.cos(angle) < 0 ? -1 : 1;
    const pulse = reduced ? 1 : 1 + Math.sin(animTime * 14) * 0.04;
    const tintFilter = hueShiftFilter(proj.color, BASE_HUE.bossBolt, 26, 1.08);

    return N.drawFrame(ctx, ASSETS.rocketBoss, frame, 1, {
      x: proj.x,
      y: proj.y,
      angle,
      width: size * pulse,
      height: size * pulse,
      scaleY: flipY,
      anchorX: ANCHOR.bossBolt.x,
      anchorY: ANCHOR.bossBolt.y,
      tintFilter
    });
  }

  N.hooks.projectiles = {
    drawProjectile,
    drawTrail,
    drawFeather,
    drawRocket,
    drawRuyiTrail,
    drawBossBolt
  };
})(globalThis);
