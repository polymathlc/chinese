/* Journey to the West — Elemental, Explosion, Lightning, Water, Shockwave,
   Fissure, Dust, Death-Soul, Portal & Hair-Trail VFX rendered exclusively from
   Nano Banana 3 hand-painted RGBA WebP flipbooks via NanoAssets.
   Zero procedural canvas polygons/circles/lines are drawn here. */
(function (root) {
  'use strict';

  const NA = root.NanoAssets;
  if (!NA) return;

  const SHEETS = {
    lightningFire: { key: 'elem_lightning_fire', src: 'nano_assets/elem_lightning_fire.webp', cols: 4, rows: 2 },
    waterShock:    { key: 'elem_water_shock',    src: 'nano_assets/elem_water_shock.webp',    cols: 4, rows: 2 },
    fissureDust:   { key: 'elem_fissure_dust',   src: 'nano_assets/elem_fissure_dust.webp',   cols: 4, rows: 2 },
    soulsPortal:   { key: 'elem_souls_portal',   src: 'nano_assets/elem_souls_portal.webp',   cols: 4, rows: 2 },
    hairWisp:      { key: 'elem_hair_wisp',      src: 'nano_assets/elem_hair_wisp.webp',      cols: 2, rows: 2 }
  };

  Object.values(SHEETS).forEach((s) => {
    NA.register(s.key, s.src, { cols: s.cols, rows: s.rows });
  });

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function frameIndex(progress, count) {
    const p = clamp01(progress);
    const idx = Math.floor(p * count);
    return idx >= count ? count - 1 : (idx < 0 ? 0 : idx);
  }

  function parseHexRgb(hex) {
    if (!hex || typeof hex !== 'string' || hex[0] !== '#') return null;
    const h = hex.slice(1);
    if (h.length === 3) {
      return [
        parseInt(h[0] + h[0], 16),
        parseInt(h[1] + h[1], 16),
        parseInt(h[2] + h[2], 16)
      ];
    }
    if (h.length === 6) {
      return [
        parseInt(h.slice(0, 2), 16),
        parseInt(h.slice(2, 4), 16),
        parseInt(h.slice(4, 6), 16)
      ];
    }
    return null;
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const mx = Math.max(rn, gn, bn);
    const mn = Math.min(rn, gn, bn);
    const l = (mx + mn) * 0.5;
    const d = mx - mn;
    if (d < 0.0001) return [0, 0, l];
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = 0;
    if (mx === rn) h = ((gn - bn) / d) + (gn < bn ? 6 : 0);
    else if (mx === gn) h = ((bn - rn) / d) + 2;
    else h = ((rn - gn) / d) + 4;
    return [h * 60, s, l];
  }

  const filterCache = new Map();

  /* Returns a lightweight CSS filter string shifting a sprite's native hue
     toward fx.color, or null when the color already harmonizes natively. */
  function tintFilterFor(color, baseHue, neutralToleranceDeg = 28) {
    if (!color || typeof color !== 'string') return null;
    const ck = `${color}|${baseHue}|${neutralToleranceDeg}`;
    if (filterCache.has(ck)) return filterCache.get(ck);

    const rgb = parseHexRgb(color);
    let result = null;
    if (rgb) {
      const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
      if (s < 0.22 && l > 0.72) {
        result = 'saturate(0.35) brightness(1.22)';
      } else {
        let delta = ((h - baseHue + 540) % 360) - 180;
        if (Math.abs(delta) > neutralToleranceDeg) {
          const deg = Math.round(delta);
          const satBoost = s > 0.65 ? ' saturate(1.22)' : '';
          result = `hue-rotate(${deg}deg)${satBoost}`;
        }
      }
    }
    filterCache.set(ck, result);
    return result;
  }

  function seedAngle(fx) {
    if (fx._nanoRot === undefined) {
      fx._nanoRot = (((Math.sin((fx.x || 0) * 12.9898 + (fx.y || 0) * 78.233) * 43758.5453) % 1) + 1) % 1 * Math.PI * 2;
    }
    return fx._nanoRot;
  }

  /* 1. AnimatedLightningStrike — heavenly golden-cyan thunderbolt slamming ground */
  function drawLightningStrike(ctx, fx) {
    if (!NA.isReady(SHEETS.lightningFire.key)) return false;
    const rawAlpha = fx.alpha !== undefined ? fx.alpha : 1;
    if (rawAlpha <= 0.01) return true;
    const progress = clamp01(1 - rawAlpha);
    const col = frameIndex(progress, 4);
    const fade = progress < 0.72 ? 1 : clamp01((1 - progress) / 0.28);

    // Tall vertical thunderbolt anchored at impact ground point (fx.x, fx.y)
    const drawH = 420;
    const drawW = 290;
    const ok = NA.drawFrame(ctx, SHEETS.lightningFire.key, col, 0, {
      x: fx.x,
      y: fx.y + 18,
      width: drawW,
      height: drawH,
      anchorX: 0.5,
      anchorY: 0.94,
      alpha: fade
    });
    if (!ok) return false;

    // Additive peak impact bloom echo on strike frames 1 & 2
    if (col === 1 || col === 2) {
      NA.drawFrame(ctx, SHEETS.lightningFire.key, col, 0, {
        x: fx.x,
        y: fx.y + 18,
        width: drawW * 1.12,
        height: drawH * 1.02,
        anchorX: 0.5,
        anchorY: 0.94,
        alpha: fade * 0.42,
        composite: 'lighter'
      });
    }
    return true;
  }

  /* 2. AnimatedFireExplosion — blazing crimson-amber Samadhi flame burst */
  function drawFireExplosion(ctx, fx) {
    if (!NA.isReady(SHEETS.lightningFire.key)) return false;
    const rawAlpha = fx.alpha !== undefined ? fx.alpha : 1;
    if (rawAlpha <= 0.01) return true;
    const progress = clamp01(1 - rawAlpha);
    const col = frameIndex(progress, 4);
    const r = fx.radius || 50;
    const size = r * (2.05 + progress * 1.05);
    const fade = progress < 0.7 ? 1 : clamp01((1 - progress) / 0.3);
    const rot = seedAngle(fx) + progress * 0.25;

    const ok = NA.drawFrame(ctx, SHEETS.lightningFire.key, col, 1, {
      x: fx.x,
      y: fx.y,
      width: size,
      height: size,
      angle: rot,
      alpha: fade
    });
    if (!ok) return false;

    if (col <= 2) {
      NA.drawFrame(ctx, SHEETS.lightningFire.key, col, 1, {
        x: fx.x,
        y: fx.y,
        width: size * 0.88,
        height: size * 0.88,
        angle: -rot * 0.6,
        alpha: fade * (0.38 - progress * 0.22),
        composite: 'lighter'
      });
    }
    return true;
  }

  /* 3. AnimatedWaterWave — surging azure East-Sea ink tidal wave crescent */
  function drawWaterWave(ctx, fx) {
    if (!NA.isReady(SHEETS.waterShock.key)) return false;
    const rawAlpha = fx.alpha !== undefined ? fx.alpha : 1;
    if (rawAlpha <= 0.01) return true;
    const progress = clamp01(1 - rawAlpha);
    const col = frameIndex(progress, 4);
    const angle = fx.angle || 0;
    const dist = fx.dist || 0;
    const wx = fx.x + Math.cos(angle) * dist;
    const wy = fx.y + Math.sin(angle) * dist;
    const fade = clamp01(rawAlpha * 1.15);

    const w = 112 + progress * 58;
    const h = 118 + progress * 48;
    return NA.drawFrame(ctx, SHEETS.waterShock.key, col, 0, {
      x: wx,
      y: wy,
      width: w,
      height: h,
      angle: angle,
      anchorX: 0.56,
      anchorY: 0.5,
      alpha: fade
    });
  }

  /* 4. Shockwave — expanding painted golden-jade circular shockwave ring */
  function drawShockwave(ctx, fx) {
    if (!NA.isReady(SHEETS.waterShock.key)) return false;
    const rawAlpha = fx.alpha !== undefined ? fx.alpha : 1;
    if (rawAlpha <= 0.01) return true;
    const progress = clamp01(1 - rawAlpha);
    const col = frameIndex(progress, 4);
    const radius = Math.max(10, fx.currentRadius || 20);
    // Ring spans ~84% of cell diameter, so scale slightly above 2x radius
    const diameter = radius * 2.24;
    const tint = tintFilterFor(fx.color, 95, 34);
    const fade = Math.min(0.72, clamp01(rawAlpha * 0.85));
    const rot = seedAngle(fx) + progress * 0.45;

    return NA.drawFrame(ctx, SHEETS.waterShock.key, col, 1, {
      x: fx.x,
      y: fx.y,
      width: diameter,
      height: diameter,
      angle: rot,
      alpha: fade,
      tintFilter: tint || undefined
    });
  }

  /* 5. GroundFissureFX — shattered dark stone fissure cracking with molten gold */
  function drawGroundFissure(ctx, fx) {
    if (!NA.isReady(SHEETS.fissureDust.key)) return false;
    const life = fx.life !== undefined ? fx.life : 1.5;
    const rawAlpha = fx.alpha !== undefined ? fx.alpha : clamp01(life / 1.5);
    if (rawAlpha <= 0.01) return true;
    const progress = clamp01(1 - life / 1.5);

    // Quick crack-open sequence, hold dramatic chasm peak, then cool out
    let col = 2;
    if (progress < 0.08) col = 0;
    else if (progress < 0.22) col = 1;
    else if (progress < 0.68) col = 2;
    else col = 3;

    const len = fx.length || 120;
    const drawW = Math.max(76, len * 1.24);
    const drawH = Math.max(60, drawW * 0.72);
    const fade = clamp01(rawAlpha * 1.35);
    const tint = tintFilterFor(fx.color, 44, 28);

    return NA.drawFrame(ctx, SHEETS.fissureDust.key, col, 0, {
      x: fx.x,
      y: fx.y,
      width: drawW,
      height: drawH,
      angle: fx.angle || 0,
      alpha: fade,
      tintFilter: tint || undefined
    });
  }

  /* 6. KnockdownDustFX — billowing tan-ink scroll cloud dust puff burst */
  function drawKnockdownDust(ctx, fx) {
    if (!NA.isReady(SHEETS.fissureDust.key)) return false;
    const life = fx.life !== undefined ? fx.life : 0.45;
    if (life <= 0) return true;
    const progress = clamp01(1 - life / 0.45);
    const col = frameIndex(progress, 4);
    const fade = progress < 0.6 ? 0.92 : clamp01((1 - progress) / 0.4) * 0.92;

    const particles = fx.particles;
    if (Array.isArray(particles) && particles.length > 0) {
      // Cluster 5 lush painted cloud puffs along particle drift vectors
      const step = Math.max(1, Math.floor(particles.length / 5));
      let drewAny = false;
      for (let i = 0; i < particles.length; i += step) {
        const p = particles[i];
        const puffSize = (p.radius || 7) * (5.2 + progress * 4.4);
        const puffCol = Math.min(3, col + (i % 2 === 1 && col < 3 && progress > 0.35 ? 1 : 0));
        const ok = NA.drawFrame(ctx, SHEETS.fissureDust.key, puffCol, 1, {
          x: fx.x + (p.x || 0) * 1.15,
          y: fx.y + (p.y || 0) * 1.15 - progress * 6,
          width: puffSize,
          height: puffSize * 0.88,
          angle: (i * 1.37) + progress * (i % 2 === 0 ? 0.4 : -0.4),
          alpha: fade * (i === 0 ? 0.9 : 0.72)
        });
        if (ok) drewAny = true;
      }
      return drewAny;
    }

    const size = 66 + progress * 58;
    return NA.drawFrame(ctx, SHEETS.fissureDust.key, col, 1, {
      x: fx.x,
      y: fx.y - progress * 8,
      width: size,
      height: size * 0.82,
      angle: seedAngle(fx),
      alpha: fade
    });
  }

  /* 7. DeathSoulFX — ascending jade/violet (or golden heavenly) spirit wisp */
  function drawDeathSoul(ctx, fx) {
    if (!NA.isReady(SHEETS.soulsPortal.key)) return false;
    const life = fx.life !== undefined ? fx.life : 0.65;
    if (life <= 0) return true;
    const progress = clamp01(1 - life / 0.65);
    const col = frameIndex(progress, 4);
    const r = fx.radius || 30;
    const isHeaven = fx.color && fx.color.toLowerCase() === '#facc15';
    const wispTint = isHeaven ? 'hue-rotate(-118deg) saturate(1.45) brightness(1.18)' : undefined;
    const ringTint = isHeaven ? 'hue-rotate(-235deg) saturate(1.35) brightness(1.15)' : undefined;
    const fade = progress < 0.68 ? 1 : clamp01((1 - progress) / 0.32);

    // Subtle rising vortex halo under the ascending spirit flame
    const ringSize = r * (2.2 + progress * 1.65);
    NA.drawFrame(ctx, SHEETS.soulsPortal.key, col, 0, {
      x: fx.x,
      y: fx.y - progress * 18,
      width: ringSize,
      height: ringSize * 0.62,
      angle: progress * 1.6,
      alpha: fade * 0.62,
      tintFilter: ringTint
    });

    // Main ascending spirit lantern flame
    const wispSize = r * (2.55 + progress * 0.95);
    return NA.drawFrame(ctx, SHEETS.soulsPortal.key, col, 1, {
      x: fx.x,
      y: fx.y - progress * 44,
      width: wispSize,
      height: wispSize * 1.18,
      alpha: fade,
      tintFilter: wispTint
    });
  }

  /* 8. PortalSummonFX — swirling Daoist golden-violet summoning vortex ring */
  function drawPortalSummon(ctx, fx) {
    if (!NA.isReady(SHEETS.soulsPortal.key)) return false;
    const life = fx.life !== undefined ? fx.life : 0.45;
    const rawAlpha = fx.alpha !== undefined ? fx.alpha : clamp01(life / 0.45);
    if (rawAlpha <= 0.01) return true;
    const progress = clamp01(1 - life / 0.45);
    const col = frameIndex(progress, 4);
    const pulse = Math.sin(life * 20) * 10;
    const size = 114 + pulse;
    const isGold = fx.color && (fx.color.toLowerCase() === '#facc15' || fx.color.toLowerCase() === '#fbbf24');
    const tint = isGold ? 'hue-rotate(-232deg) saturate(1.32) brightness(1.14)' : tintFilterFor(fx.color, 275, 28);
    const fade = clamp01(rawAlpha * 1.18);

    // Draw isometric floor ellipse vortex using transform squash
    ctx.save();
    ctx.translate(fx.x, fx.y);
    ctx.scale(1, 0.6);
    const ok = NA.drawFrame(ctx, SHEETS.soulsPortal.key, col, 0, {
      width: size,
      height: size,
      angle: progress * Math.PI * 1.5,
      alpha: fade,
      tintFilter: tint || undefined
    });
    if (ok && col <= 2) {
      NA.drawFrame(ctx, SHEETS.soulsPortal.key, col, 0, {
        width: size * 0.82,
        height: size * 0.82,
        angle: -progress * Math.PI * 1.2,
        alpha: fade * 0.45,
        composite: 'lighter',
        tintFilter: tint || undefined
      });
    }
    ctx.restore();
    return ok;
  }

  /* 9. NetherGhostSoulAOEFX — expanding violet-gold spirit blast ring & mist */
  function drawGhostSoulAOE(ctx, fx) {
    if (!NA.isReady(SHEETS.soulsPortal.key)) return false;
    const life = fx.life !== undefined ? fx.life : 0.45;
    const rawAlpha = fx.alpha !== undefined ? fx.alpha : clamp01(life / 0.45);
    if (rawAlpha <= 0.01) return true;
    const progress = clamp01(1 - life / 0.45);
    const col = frameIndex(progress, 4);
    const radius = Math.max(20, fx.radius || 80);
    const diameter = radius * 2.4;
    const fade = clamp01(rawAlpha * 1.12);

    // Ethereal soul mist core filling inside the AOE
    NA.drawFrame(ctx, SHEETS.soulsPortal.key, Math.min(3, col), 1, {
      x: fx.x,
      y: fx.y - 6,
      width: radius * 1.45,
      height: radius * 1.45,
      alpha: fade * 0.36,
      composite: 'lighter'
    });

    // Expanding outer Daoist vortex blast ring
    const ok = NA.drawFrame(ctx, SHEETS.soulsPortal.key, col, 0, {
      x: fx.x,
      y: fx.y,
      width: diameter,
      height: diameter,
      angle: progress * 1.4,
      alpha: fade
    });
    if (ok && col <= 2) {
      NA.drawFrame(ctx, SHEETS.soulsPortal.key, col, 0, {
        x: fx.x,
        y: fx.y,
        width: diameter * 0.9,
        height: diameter * 0.9,
        angle: -progress * 1.8,
        alpha: fade * 0.35,
        composite: 'lighter'
      });
    }
    return ok;
  }

  /* 10. GlowingHairTrailFX — Sun Wukong enchanted golden feather-wisp trail */
  function drawHairTrail(ctx, fx) {
    if (!NA.isReady(SHEETS.hairWisp.key)) return false;
    const rawAlpha = fx.alpha !== undefined ? fx.alpha : 1;
    if (rawAlpha <= 0.01) return true;
    const t = clamp01(fx.progress !== undefined ? fx.progress : 0.5);

    // Tangent direction along the quadratic Bezier flight arc
    let angle = 0;
    if (fx.startX !== undefined && fx.targetX !== undefined) {
      const curve = fx.curve || 0;
      const midX = (fx.startX + fx.targetX) * 0.5 - curve;
      const midY = (fx.startY + fx.targetY) * 0.5 - 60;
      const dx = 2 * (1 - t) * (midX - fx.startX) + 2 * t * (fx.targetX - midX);
      const dy = 2 * (1 - t) * (midY - fx.startY) + 2 * t * (fx.targetY - midY);
      if (Math.hypot(dx, dy) > 0.5) angle = Math.atan2(dy, dx);
    }

    const f = Math.floor(t * 4) % 4;
    const col = f % 2;
    const row = Math.floor(f / 2);
    const tint = tintFilterFor(fx.color, 44, 24);
    const fade = t < 0.78 ? 1 : clamp01((1 - t) / 0.22);

    const w = 48 + Math.sin(t * Math.PI) * 18;
    const h = 24 + Math.sin(t * Math.PI) * 8;
    return NA.drawFrame(ctx, SHEETS.hairWisp.key, col, row, {
      x: fx.x,
      y: fx.y,
      width: w,
      height: h,
      angle: angle,
      anchorX: 0.88,
      anchorY: 0.5,
      alpha: fade * rawAlpha,
      tintFilter: tint || undefined
    });
  }

  NA.hooks.elements = {
    drawLightningStrike,
    drawFireExplosion,
    drawWaterWave,
    drawShockwave,
    drawGroundFissure,
    drawKnockdownDust,
    drawDeathSoul,
    drawPortalSummon,
    drawGhostSoulAOE,
    drawHairTrail
  };
})(globalThis);
