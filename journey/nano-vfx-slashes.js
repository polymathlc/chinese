/* Nano Banana 3 Melee Slash, Thrust, Claw, Spark, Staff Beam & Slam Ring VFX.
   Registers painted ink-and-gouache flipbooks into window.NanoAssets and exposes
   NanoAssets.hooks.slashes. Zero procedural fallback shapes are drawn here. */
(function (root) {
  'use strict';

  const NA = root.NanoAssets;
  if (!NA) return;

  const ASSETS = {
    sweep: 'nano_assets/slashes_sweep.webp',
    beam: 'nano_assets/slashes_beam.webp',
    spearClaw: 'nano_assets/slashes_spear_claw.webp',
    soulSparks: 'nano_assets/slashes_soul_sparks.webp',
    elemental: 'nano_assets/slashes_elemental_arcs.webp',
    slamRing: 'nano_assets/slashes_slam_ring.webp'
  };

  NA.register('slashes_sweep', ASSETS.sweep, { cols: 4, rows: 2 });
  NA.register('slashes_beam', ASSETS.beam, { cols: 4, rows: 2 });
  NA.register('slashes_spear_claw', ASSETS.spearClaw, { cols: 4, rows: 2 });
  NA.register('slashes_soul_sparks', ASSETS.soulSparks, { cols: 4, rows: 2 });
  NA.register('slashes_elemental_arcs', ASSETS.elemental, { cols: 4, rows: 2 });
  NA.register('slashes_slam_ring', ASSETS.slamRing, { cols: 4, rows: 2 });

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function parseHexRgb(color) {
    if (!color || typeof color !== 'string') return null;
    const c = color.trim();
    if (!c.startsWith('#')) return null;
    const hex = c.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16)
      ];
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
    }
    return null;
  }

  function classifyColor(color, variant) {
    if (variant) {
      const v = String(variant).toLowerCase();
      if (v === 'evil' || v === 'crimson' || v === 'demon' || v === 'phoenix' || v === 'crater_nova') return 'crimson';
      if (v === 'good' || v === 'cyan' || v === 'azure' || v === 'lightning' || v === 'thunder') return 'cyan';
      if (v === 'frost' || v === 'wind' || v === 'emerald' || v === 'jade' || v === 'ice') return 'emerald';
      if (v === 'violet' || v === 'soul' || v === 'purple' || v === 'nether') return 'violet';
      if (v === 'gold' || v === 'golden' || v === 'dragon' || v === 'pillar_drop' || v === 'ding_hai') return 'gold';
    }
    const rgb = parseHexRgb(color);
    if (!rgb) return 'gold';
    const r = rgb[0] / 255;
    const g = rgb[1] / 255;
    const b = rgb[2] / 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const d = mx - mn;
    if (mx < 0.01 || d / mx < 0.16) return 'gold';
    let h = 0;
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (mx === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;

    if (h >= 172 && h < 245) return 'cyan';
    if (h >= 95 && h < 172) return 'emerald';
    if (h >= 245 && h < 318) return 'violet';
    if (h >= 318 || h < 18) return 'crimson';
    return 'gold';
  }

  function tintForGoldBase(family) {
    if (family === 'cyan') return 'hue-rotate(155deg) saturate(1.25) brightness(1.08)';
    if (family === 'emerald') return 'hue-rotate(102deg) saturate(1.05) brightness(1.06)';
    if (family === 'violet') return 'hue-rotate(232deg) saturate(1.2) brightness(1.04)';
    if (family === 'crimson') return 'hue-rotate(-32deg) saturate(1.35)';
    return undefined;
  }

  function tintForCrimsonBase(family) {
    if (family === 'gold') return 'sepia(0.85) saturate(2.5) hue-rotate(14deg) brightness(1.22)';
    if (family === 'cyan') return 'hue-rotate(190deg) saturate(1.3) brightness(1.12)';
    if (family === 'emerald') return 'hue-rotate(140deg) saturate(1.05) brightness(1.12)';
    if (family === 'violet') return 'hue-rotate(270deg) saturate(1.15) brightness(1.08)';
    return undefined;
  }

  function tintForVioletBase(family) {
    if (family === 'gold') return 'hue-rotate(115deg) saturate(1.45) brightness(1.16)';
    if (family === 'crimson') return 'hue-rotate(78deg) saturate(1.55) brightness(1.05)';
    if (family === 'cyan') return 'hue-rotate(-88deg) saturate(1.25) brightness(1.12)';
    if (family === 'emerald') return 'hue-rotate(-132deg) saturate(1.05) brightness(1.14)';
    return undefined;
  }

  function getProgress(fx, fallbackMaxLife) {
    if (fx && typeof fx.progress === 'number' && Number.isFinite(fx.progress)) {
      return clamp01(fx.progress);
    }
    if (fx && typeof fx.maxDuration === 'number' && fx.maxDuration > 0 && typeof fx.duration === 'number') {
      return clamp01(1 - fx.duration / fx.maxDuration);
    }
    if (fx && typeof fx.maxLife === 'number' && fx.maxLife > 0 && typeof fx.life === 'number') {
      return clamp01(1 - fx.life / fx.maxLife);
    }
    if (fallbackMaxLife > 0 && fx && typeof fx.life === 'number') {
      return clamp01(1 - fx.life / fallbackMaxLife);
    }
    if (fx && typeof fx.alpha === 'number') {
      return clamp01(1 - fx.alpha);
    }
    return 0.5;
  }

  function frameFromProgress(p, cols) {
    const n = cols || 4;
    return Math.min(n - 1, Math.max(0, Math.floor(clamp01(p) * n)));
  }

  function beamFrameFromProgress(p) {
    // Snap quickly into blazing peak frames so fast beams read immediately.
    if (p < 0.14) return 0;
    if (p < 0.34) return 1;
    if (p < 0.72) return 2;
    return 3;
  }

  function pseudoAngle(fx) {
    if (fx && typeof fx.angle === 'number' && Number.isFinite(fx.angle)) return fx.angle;
    if (fx && typeof fx.rotation === 'number' && Number.isFinite(fx.rotation)) return fx.rotation;
    if (fx && Array.isArray(fx.particles) && fx.particles.length > 0) {
      const p0 = fx.particles[0];
      if (typeof p0.vx === 'number' && typeof p0.vy === 'number') {
        return Math.atan2(p0.vy, p0.vx);
      }
    }
    const seed = ((fx && fx.x) || 0) * 12.9898 + ((fx && fx.y) || 0) * 78.233;
    return Math.sin(seed) * Math.PI;
  }

  function estimateSparkRadius(fx) {
    if (fx && typeof fx.maxDist === 'number' && fx.maxDist > 0) return fx.maxDist;
    if (fx && typeof fx.radius === 'number' && fx.radius > 0) return fx.radius;
    if (fx && Array.isArray(fx.particles) && fx.particles.length > 0) {
      let maxSpd = 0;
      for (let i = 0; i < fx.particles.length; i++) {
        const p = fx.particles[i];
        const mag = Math.hypot((p.x || 0) + (p.vx || 0) * 0.45, (p.y || 0) + (p.vy || 0) * 0.45);
        if (mag > maxSpd) maxSpd = mag;
      }
      if (maxSpd > 0) return Math.max(24, Math.min(130, maxSpd * 1.15));
    }
    return 52;
  }

  /* AnimatedAttackSweep — directional crescent arcs (golden/good/evil/frost/soul)
     or 360-degree painted cleave rings when fx.isFullCircle is true. */
  function drawAttackSweep(ctx, fx) {
    if (!ctx || !fx) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const progress = getProgress(fx, 0.24);
    const col = frameFromProgress(progress, 4);
    const family = classifyColor(fx.color, fx.variant || fx.path || fx.style);
    const radius = Math.max(18, fx.radius || 120);
    const angle = fx.angle || 0;

    if (fx.isFullCircle) {
      if (!NA.isReady('slashes_slam_ring')) return false;
      const row = family === 'crimson' ? 1 : 0;
      const tintFilter = row === 0 ? tintForGoldBase(family) : undefined;
      const diam = radius * 2 * (0.82 + progress * 0.34);
      const ok = NA.drawFrame(ctx, 'slashes_slam_ring', col, row, {
        x: fx.x,
        y: fx.y,
        angle: angle + progress * 0.55,
        width: diam,
        height: diam,
        alpha: Math.min(1, alpha * 1.08),
        tintFilter
      });
      if (ok && progress < 0.65) {
        NA.drawFrame(ctx, 'slashes_slam_ring', col, row, {
          x: fx.x,
          y: fx.y,
          angle: angle + progress * 0.55,
          width: diam * 0.96,
          height: diam * 0.96,
          alpha: alpha * 0.36,
          composite: 'lighter',
          tintFilter
        });
      }
      return ok;
    }

    let key = 'slashes_sweep';
    let row = 0;
    if (family === 'crimson') {
      key = 'slashes_sweep';
      row = 1;
    } else if (family === 'cyan') {
      key = 'slashes_elemental_arcs';
      row = 0;
    } else if (family === 'emerald') {
      key = 'slashes_elemental_arcs';
      row = 1;
    } else if (family === 'violet') {
      key = 'slashes_soul_sparks';
      row = 0;
    }

    if (!NA.isReady(key)) return false;
    const size = radius * 2.12 * (0.9 + progress * 0.16);
    const fwd = radius * 0.14;
    const ox = fx.x + Math.cos(angle) * fwd;
    const oy = fx.y + Math.sin(angle) * fwd;

    const ok = NA.drawFrame(ctx, key, col, row, {
      x: ox,
      y: oy,
      angle,
      width: size,
      height: size,
      alpha: Math.min(1, alpha * 1.08)
    });
    if (ok && progress < 0.72) {
      NA.drawFrame(ctx, key, col, row, {
        x: ox,
        y: oy,
        angle,
        width: size * 1.02,
        height: size * 1.02,
        alpha: alpha * 0.34,
        composite: 'lighter'
      });
    }
    return ok;
  }

  /* ExtendedStaffBeam — stretches the painted golden-crimson Ruyi beam segment
     cleanly from origin along angle using NanoAssets.drawSpan. */
  function drawStaffBeam(ctx, fx) {
    if (!ctx || !fx || !NA.isReady('slashes_beam')) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const len = Math.max(12, fx.length || 0);
    const angle = fx.angle || 0;
    const x1 = fx.x + Math.cos(angle) * len;
    const y1 = fx.y + Math.sin(angle) * len;

    const progress = getProgress(fx, 0.28);
    const col = beamFrameFromProgress(progress);
    const family = classifyColor(fx.color, fx.variant);
    const tintFilter = family === 'gold' || family === 'crimson' ? undefined : tintForGoldBase(family);
    const pulse = 0.86 + 0.3 * Math.sin(progress * Math.PI);
    const baseThickness = fx.thickness || Math.max(46, Math.min(118, 66 + Math.min(26, len * 0.035)));
    const thickness = baseThickness * pulse;

    const ok = NA.drawSpan(ctx, 'slashes_beam', col, 0, fx.x, fx.y, x1, y1, thickness, {
      padLength: 14,
      alpha: Math.min(1, alpha * 1.06),
      tintFilter
    });

    if (ok && progress < 0.78) {
      NA.drawSpan(ctx, 'slashes_beam', Math.min(2, col), 0, fx.x, fx.y, x1, y1, thickness * 0.76, {
        padLength: 18,
        alpha: alpha * 0.48,
        composite: 'lighter',
        tintFilter
      });
    }

    if (ok && NA.isReady('slashes_soul_sparks') && progress < 0.75) {
      const tipSize = Math.max(38, Math.min(92, thickness * 0.92));
      NA.drawFrame(ctx, 'slashes_soul_sparks', frameFromProgress(progress, 4), 1, {
        x: x1,
        y: y1,
        angle,
        width: tipSize,
        height: tipSize,
        alpha: alpha * 0.78,
        composite: 'lighter',
        tintFilter
      });
    }

    return ok;
  }

  /* StaffMotionWaveFX — sleek painted ink-wind motion arc tip swipe. */
  function drawStaffMotionWave(ctx, fx) {
    if (!ctx || !fx || !NA.isReady('slashes_beam')) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const progress = getProgress(fx, 0.29);
    const col = frameFromProgress(progress, 4);
    const angle = fx.angle || 0;
    const reach = Math.max(40, fx.reach || 84);
    const family = classifyColor(fx.color, fx.variant);
    const tintFilter = tintForGoldBase(family);

    const tipOffset = Math.min(54, reach * 0.26) + progress * 14;
    const ox = fx.x + Math.cos(angle) * tipOffset;
    const oy = fx.y + Math.sin(angle) * tipOffset;
    const size = Math.max(66, Math.min(148, reach * 0.95)) * (0.9 + progress * 0.22);

    const ok = NA.drawFrame(ctx, 'slashes_beam', col, 1, {
      x: ox,
      y: oy,
      angle,
      width: size,
      height: size,
      alpha: Math.min(1, alpha * 0.96),
      tintFilter
    });

    if (ok && progress < 0.6) {
      NA.drawFrame(ctx, 'slashes_beam', col, 1, {
        x: ox,
        y: oy,
        angle,
        width: size * 0.98,
        height: size * 0.98,
        alpha: alpha * 0.3,
        composite: 'lighter',
        tintFilter
      });
    }
    return ok;
  }

  /* EnemySpearThrustFX — piercing golden celestial spear thrust energy flare. */
  function drawSpearThrust(ctx, fx) {
    if (!ctx || !fx || !NA.isReady('slashes_spear_claw')) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const progress = getProgress(fx, 0.28);
    const col = frameFromProgress(progress, 4);
    const angle = fx.angle || 0;
    const baseLen = Math.max(36, fx.length || 85);
    const currentLen = baseLen * (0.58 + progress * 0.62);
    const x1 = fx.x + Math.cos(angle) * currentLen;
    const y1 = fx.y + Math.sin(angle) * currentLen;
    const family = classifyColor(fx.color, fx.variant);
    const tintFilter = tintForGoldBase(family);
    const thickness = Math.max(46, Math.min(108, baseLen * 0.78));

    const ok = NA.drawSpan(ctx, 'slashes_spear_claw', col, 0, fx.x, fx.y, x1, y1, thickness, {
      padLength: 22,
      alpha: Math.min(1, alpha * 1.06),
      tintFilter
    });

    if (ok && progress >= 0.15 && progress < 0.72) {
      NA.drawSpan(ctx, 'slashes_spear_claw', col, 0, fx.x, fx.y, x1, y1, thickness * 0.84, {
        padLength: 24,
        alpha: alpha * 0.36,
        composite: 'lighter',
        tintFilter
      });
    }
    return ok;
  }

  /* EnemyClawSwipeFX — crimson demonic triple-claw swipe (or gold-tinted for allies). */
  function drawClawSwipe(ctx, fx) {
    if (!ctx || !fx || !NA.isReady('slashes_spear_claw')) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const progress = getProgress(fx, 0.24);
    const col = frameFromProgress(progress, 4);
    const angle = fx.angle || 0;
    const radius = Math.max(24, fx.radius || 65);
    const family = classifyColor(fx.color, fx.variant);
    const tintFilter = family === 'crimson' ? undefined : tintForCrimsonBase(family);

    const shift = radius * (0.24 + progress * 0.18);
    const ox = fx.x + Math.cos(angle) * shift;
    const oy = fx.y + Math.sin(angle) * shift;
    const size = radius * 1.98 * (0.9 + progress * 0.18);

    const ok = NA.drawFrame(ctx, 'slashes_spear_claw', col, 1, {
      x: ox,
      y: oy,
      angle,
      width: size,
      height: size,
      alpha: Math.min(1, alpha * 1.08),
      tintFilter
    });

    if (ok && progress < 0.65) {
      NA.drawFrame(ctx, 'slashes_spear_claw', col, 1, {
        x: ox,
        y: oy,
        angle,
        width: size,
        height: size,
        alpha: alpha * 0.32,
        composite: 'lighter',
        tintFilter
      });
    }
    return ok;
  }

  /* EnemySoulStrikeFX — violet nether soul crescent slash. */
  function drawSoulStrike(ctx, fx) {
    if (!ctx || !fx || !NA.isReady('slashes_soul_sparks')) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const progress = getProgress(fx, 0.3);
    const col = frameFromProgress(progress, 4);
    const angle = fx.angle || 0;
    const radius = Math.max(26, fx.radius || 70);
    const family = classifyColor(fx.color, fx.variant);
    const tintFilter = family === 'violet' ? undefined : tintForVioletBase(family);

    const shift = radius * (0.18 + progress * 0.16);
    const ox = fx.x + Math.cos(angle) * shift;
    const oy = fx.y + Math.sin(angle) * shift;
    const size = radius * 2.18 * (0.9 + progress * 0.16);

    const ok = NA.drawFrame(ctx, 'slashes_soul_sparks', col, 0, {
      x: ox,
      y: oy,
      angle,
      width: size,
      height: size,
      alpha: Math.min(1, alpha * 1.08),
      tintFilter
    });

    if (ok && progress < 0.72) {
      NA.drawFrame(ctx, 'slashes_soul_sparks', col, 0, {
        x: ox,
        y: oy,
        angle,
        width: size * 1.02,
        height: size * 1.02,
        alpha: alpha * 0.35,
        composite: 'lighter',
        tintFilter
      });
    }
    return ok;
  }

  /* SlashSparksFX — directional blazing golden-white impact sparks spray. */
  function drawSlashSparks(ctx, fx) {
    if (!ctx || !fx || !NA.isReady('slashes_soul_sparks')) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const progress = getProgress(fx, 0.22);
    const col = frameFromProgress(progress, 4);
    const angle = fx.angle || 0;
    const family = classifyColor(fx.color, fx.variant);
    const tintFilter = tintForGoldBase(family);

    const drift = 10 + progress * 34;
    const ox = fx.x + Math.cos(angle) * drift;
    const oy = fx.y + Math.sin(angle) * drift;
    const baseSize = 72 + progress * 48;

    const ok = NA.drawFrame(ctx, 'slashes_soul_sparks', col, 1, {
      x: ox,
      y: oy,
      angle,
      width: baseSize * 1.32,
      height: baseSize * 0.86,
      alpha: Math.min(1, alpha * 1.05),
      composite: 'lighter',
      tintFilter
    });

    if (ok) {
      const col2 = Math.min(3, col + 1);
      NA.drawFrame(ctx, 'slashes_soul_sparks', col2, 1, {
        x: ox + Math.cos(angle) * 12,
        y: oy + Math.sin(angle) * 12,
        angle: angle + 0.35,
        width: baseSize * 0.86,
        height: baseSize * 0.68,
        alpha: alpha * 0.68,
        composite: 'lighter',
        tintFilter
      });
    }
    return ok;
  }

  /* RadialSparksFX — symmetrical radiating hit sparks starburst. */
  function drawRadialSparks(ctx, fx) {
    if (!ctx || !fx || !NA.isReady('slashes_soul_sparks')) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const progress = getProgress(fx, 0.35);
    const col = frameFromProgress(progress, 4);
    const rot = pseudoAngle(fx) + progress * 0.4;
    const radius = estimateSparkRadius(fx);
    const size = Math.max(40, Math.min(180, radius * 2.15)) * (0.76 + progress * 0.44);
    const family = classifyColor(fx.color, fx.variant);
    const tintFilter = tintForGoldBase(family);

    const ok = NA.drawFrame(ctx, 'slashes_soul_sparks', col, 1, {
      x: fx.x,
      y: fx.y,
      angle: rot,
      width: size,
      height: size,
      alpha: Math.min(1, alpha * 0.92),
      tintFilter
    });

    if (ok && progress < 0.82) {
      NA.drawFrame(ctx, 'slashes_soul_sparks', col, 1, {
        x: fx.x,
        y: fx.y,
        angle: -rot * 0.5,
        width: size * 0.92,
        height: size * 0.92,
        alpha: alpha * 0.58,
        composite: 'lighter',
        tintFilter
      });
    }
    return ok;
  }

  /* drawSlamRing — replaces raw ctx.arc outer shockwave rings in
     RuyiStaffSpecialSlamFX and ColossalStaffNovaFX with painted 360° rings. */
  function drawSlamRing(ctx, fx, progressArg) {
    if (!ctx || !fx || !NA.isReady('slashes_slam_ring')) return false;
    const alpha = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    if (alpha <= 0.005) return false;

    const progress = typeof progressArg === 'number' && Number.isFinite(progressArg)
      ? clamp01(progressArg)
      : getProgress(fx, 0.5);

    const visualRadius = Math.min(165, Math.max(36, (fx.radius || 220) * 0.64));
    const diameter = visualRadius * 2 * (0.68 + progress * 0.58);
    const col = frameFromProgress(progress, 4);
    const family = classifyColor(fx.color, fx.style || fx.variant);
    const row = family === 'crimson' ? 1 : 0;
    const tintFilter = row === 0 ? tintForGoldBase(family) : undefined;
    const rot = (fx.rotation || 0) + progress * (row === 1 ? 1.1 : 0.65);

    const ok = NA.drawFrame(ctx, 'slashes_slam_ring', col, row, {
      x: fx.x,
      y: fx.y,
      angle: rot,
      width: diameter,
      height: diameter,
      alpha: Math.min(1, alpha * 1.05),
      tintFilter
    });

    if (ok && progress < 0.72) {
      NA.drawFrame(ctx, 'slashes_slam_ring', col, row, {
        x: fx.x,
        y: fx.y,
        angle: -rot * 0.5,
        width: diameter * 0.94,
        height: diameter * 0.94,
        alpha: alpha * 0.36,
        composite: 'lighter',
        tintFilter
      });
    }
    return ok;
  }

  NA.hooks.slashes = {
    drawAttackSweep,
    drawStaffBeam,
    drawStaffMotionWave,
    drawSpearThrust,
    drawClawSwipe,
    drawSoulStrike,
    drawSlashSparks,
    drawRadialSparks,
    drawSlamRing
  };
})(globalThis);
