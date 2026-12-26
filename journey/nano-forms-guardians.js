/* Nano Banana 3 assets and Canvas 2D renderers for 72 Transformations spell VFX,
   rotating elemental ground auras, skill rune medallions, Guardian combat VFX,
   and Beast telegraph warnings. Zero procedural polygon/circle/dash fallbacks. */
(function (root) {
  'use strict';

  const NA = root.NanoAssets;
  if (!NA) return;

  // Register all 6 transparent WebP sheets owned by forms-auras.
  NA.register('forms_auras_a', 'nano_assets/forms_auras_a.webp', {
    cols: 2, rows: 2, cellW: 256, cellH: 256
  });
  NA.register('forms_auras_b', 'nano_assets/forms_auras_b.webp', {
    cols: 2, rows: 2, cellW: 256, cellH: 256
  });
  NA.register('forms_guardian_fx', 'nano_assets/forms_guardian_fx.webp', {
    cols: 4, rows: 2, cellW: 256, cellH: 192
  });
  NA.register('forms_phoenix_shield', 'nano_assets/forms_phoenix_shield.webp', {
    cols: 4, rows: 2, cellW: 192, cellH: 192
  });
  NA.register('telegraph_strips', 'nano_assets/telegraph_strips.webp', {
    cols: 1, rows: 2, cellW: 1024, cellH: 224
  });
  NA.register('telegraph_ring', 'nano_assets/telegraph_ring.webp', {
    cols: 4, rows: 2, cellW: 192, cellH: 192
  });

  // Lookup table for the 6 elemental ground sigils.
  const SIGIL_MAP = {
    dragon:   { key: 'forms_auras_a', col: 0, row: 0, baseR: 54 },
    tiger:    { key: 'forms_auras_a', col: 1, row: 0, baseR: 54 },
    roc:      { key: 'forms_auras_a', col: 0, row: 1, baseR: 54 },
    ape:      { key: 'forms_auras_a', col: 1, row: 1, baseR: 70 },
    tortoise: { key: 'forms_auras_b', col: 0, row: 0, baseR: 54 },
    eye:      { key: 'forms_auras_b', col: 1, row: 0, baseR: 54 }
  };

  const FOX_SPREAD = [-0.31, 0, 0.31];
  const BOAR_LANE_RADIUS = 25;
  const BOAR_RUSH_DIST = 365;

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function inferSigilFromColor(color) {
    if (!color || typeof color !== 'string') return 'eye';
    const c = color.toLowerCase();
    if (c.includes('38bdf8') || c.includes('60e7dc') || c.includes('67e8f9') || c.includes('cyan') || c.includes('sky')) return 'dragon';
    if (c.includes('ea580c') || c.includes('f97316') || c.includes('ef4444') || c.includes('fb7185') || c.includes('ff9478') || c.includes('red') || c.includes('orange')) return 'ape';
    if (c.includes('f59e0b') || c.includes('ffcf64') || c.includes('amber')) return 'tiger';
    if (c.includes('fde047') || c.includes('fbbf24') || c.includes('facc15') || c.includes('gold') || c.includes('yellow')) return 'roc';
    if (c.includes('10b981') || c.includes('34d399') || c.includes('84cc16') || c.includes('emerald') || c.includes('green')) return 'tortoise';
    return 'eye';
  }

  function getHaloTint(color) {
    if (!color || typeof color !== 'string') return undefined;
    const c = color.toLowerCase();
    if (c === '#ff9478' || c.includes('ff9478') || c.includes('f97316') || c.includes('ef4444') || c.includes('ea580c')) {
      return 'hue-rotate(-85deg) saturate(1.35)';
    }
    if (c === '#ffcf64' || c.includes('ffcf64') || c.includes('fbbf24') || c.includes('f59e0b')) {
      return 'hue-rotate(-36deg) saturate(1.25)';
    }
    if (c === '#60e7dc' || c.includes('60e7dc') || c.includes('38bdf8') || c.includes('67e8f9')) {
      return 'hue-rotate(16deg) saturate(1.2)';
    }
    return undefined;
  }

  /* Rotating isometric Daoist elemental ground aura under transformed hero / Erlang eye. */
  function drawAura(ctx, form, x, y, clock, reduced) {
    const spec = SIGIL_MAP[form] || SIGIL_MAP.eye;
    if (!NA.isReady(spec.key)) return false;

    const t = reduced ? 0 : (clock || 0);
    const pulse = reduced ? 1 : (1 + Math.sin(t * 2.6) * 0.035);
    const diameter = (spec.baseR + 22) * 2 * pulse;

    ctx.save();
    ctx.translate(x, y + 8);
    ctx.scale(1, 0.44);

    // Base hand-painted Daoist ground sigil.
    NA.drawFrame(ctx, spec.key, spec.col, spec.row, {
      width: diameter,
      height: diameter,
      angle: t * 0.28,
      alpha: 0.76
    });

    // Subtle additive counter-rotating inner resonance glow.
    if (!reduced) {
      NA.drawFrame(ctx, spec.key, spec.col, spec.row, {
        width: diameter * 0.92,
        height: diameter * 0.92,
        angle: -t * 0.16,
        alpha: 0.22,
        composite: 'lighter'
      });
    }

    ctx.restore();
    return true;
  }

  /* Renders TransformationSpellFX and FormPulseDamageFX using painted sigils & bursts. */
  function drawFormSpell(ctx, fx) {
    if (!fx) return false;
    const isPulse = !fx.form && (fx.pulsesRemaining !== undefined || fx.pulseIndex !== undefined);
    const formKey = fx.form || inferSigilFromColor(fx.color);
    const spec = SIGIL_MAP[formKey] || SIGIL_MAP.eye;
    if (!NA.isReady(spec.key)) return false;

    const alphaRaw = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    const p = clamp01(1 - alphaRaw);
    const radius = fx.radius || 100;
    const ang = fx.angle || 0;

    if (isPulse) {
      const pulseSize = radius * (0.42 + p * 0.72) * 2;
      const fade = alphaRaw * 0.58;
      if (fade <= 0.01) return true;

      // Ground halo ring from forms_auras_b (1,1) + subtle matching elemental sigil.
      const drawnHalo = NA.drawFrame(ctx, 'forms_auras_b', 1, 1, {
        x: fx.x,
        y: fx.y,
        width: pulseSize,
        height: pulseSize,
        angle: p * 1.4,
        alpha: fade * 0.85,
        tintFilter: getHaloTint(fx.color)
      });
      NA.drawFrame(ctx, spec.key, spec.col, spec.row, {
        x: fx.x,
        y: fx.y,
        width: pulseSize * 0.88,
        height: pulseSize * 0.88,
        angle: -p * 1.8,
        alpha: fade * 0.36,
        composite: 'lighter'
      });
      return drawnHalo || true;
    }

    // TransformationSpellFX: smooth sine bell fade over spell duration.
    const fade = Math.sin(p * Math.PI) * 0.90;
    if (fade <= 0.01) return true;
    const size = radius * (0.36 + p * 0.74) * 2;

    NA.drawFrame(ctx, spec.key, spec.col, spec.row, {
      x: fx.x,
      y: fx.y,
      width: size,
      height: size,
      angle: ang * 0.35,
      alpha: fade * 0.82
    });

    // Distinctive secondary hand-painted burst layer per transformation form.
    if (formKey === 'dragon' && NA.isReady('forms_guardian_fx')) {
      const col = Math.floor(p * 12) % 4;
      for (let i = 0; i < 3; i++) {
        const a = ang * 0.45 + (i * Math.PI * 2) / 3;
        const reach = radius * (0.38 + p * 0.62);
        NA.drawSpan(
          ctx,
          'forms_guardian_fx',
          (col + i) % 4,
          0,
          fx.x + Math.cos(a) * reach * 0.14,
          fx.y + Math.sin(a) * reach * 0.14,
          fx.x + Math.cos(a) * reach,
          fx.y + Math.sin(a) * reach,
          Math.max(30, reach * 0.42),
          { alpha: fade * 0.88, composite: 'lighter' }
        );
      }
    } else if (formKey === 'tiger' && NA.isReady('forms_guardian_fx')) {
      const frame = Math.min(3, Math.floor(p * 4));
      NA.drawFrame(ctx, 'forms_guardian_fx', frame, 1, {
        x: fx.x,
        y: fx.y,
        width: size * 0.92,
        height: size * 0.72,
        angle: ang * 0.15,
        alpha: fade * 0.95,
        composite: 'lighter'
      });
    } else if (formKey === 'roc' && NA.isReady('forms_auras_b')) {
      NA.drawFrame(ctx, 'forms_auras_b', 0, 1, {
        x: fx.x,
        y: fx.y,
        width: size * 1.06,
        height: size * 1.06,
        angle: -ang * 0.85,
        alpha: fade * 0.72,
        composite: 'lighter'
      });
    } else if (formKey === 'ape' && NA.isReady('forms_phoenix_shield')) {
      const frame = Math.min(3, Math.floor(p * 4));
      NA.drawFrame(ctx, 'forms_phoenix_shield', frame, 1, {
        x: fx.x,
        y: fx.y,
        width: size * 1.08,
        height: size * 1.08,
        angle: ang * 0.2,
        alpha: fade * 0.92,
        composite: 'lighter'
      });
    } else if (formKey === 'tortoise' && NA.isReady('forms_auras_b')) {
      NA.drawFrame(ctx, 'forms_auras_b', 1, 1, {
        x: fx.x,
        y: fx.y,
        width: size * 1.05,
        height: size * 1.05,
        angle: -ang * 0.4,
        alpha: fade * 0.65,
        composite: 'lighter'
      });
    } else {
      NA.drawFrame(ctx, spec.key, spec.col, spec.row, {
        x: fx.x,
        y: fx.y,
        width: size * 0.86,
        height: size * 0.86,
        angle: -ang * 0.5,
        alpha: fade * 0.38,
        composite: 'lighter'
      });
    }
    return true;
  }

  /* Ornate gilded calligraphy talisman medallion backing + crisp glyph for FormSkillRuneFX. */
  function drawSkillRune(ctx, fx) {
    if (!fx || !NA.isReady('forms_auras_b')) return false;
    const alphaRaw = fx.alpha !== undefined ? clamp01(fx.alpha) : 1;
    const progress = clamp01(1 - alphaRaw);
    const fade = Math.sin(progress * Math.PI) * 0.95;
    if (fade <= 0.01) return true;

    const scale = fx.scale || 1;
    const diameter = (28 + progress * 20) * scale * 2;
    const tint = getHaloTint(fx.color);

    ctx.save();
    ctx.translate(fx.x, fx.y);

    // Ornate gilded talisman rune ring.
    NA.drawFrame(ctx, 'forms_auras_b', 0, 1, {
      width: diameter,
      height: diameter,
      angle: fx.angle || 0,
      alpha: fade,
      tintFilter: tint
    });

    // Luminous additive rim shimmer.
    NA.drawFrame(ctx, 'forms_auras_b', 0, 1, {
      width: diameter * 1.06,
      height: diameter * 1.06,
      angle: -(fx.angle || 0) * 0.5,
      alpha: fade * 0.38,
      composite: 'lighter',
      tintFilter: tint
    });

    // Crisp centered glyph inside the open ring interior.
    if (fx.glyph) {
      ctx.globalAlpha *= fade;
      ctx.font = `${Math.round(20 * scale)}px "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2, 3 * scale);
      ctx.strokeStyle = 'rgba(20, 12, 8, 0.85)';
      ctx.strokeText(fx.glyph, 0, 1);
      ctx.fillStyle = '#fff9e6';
      ctx.fillText(fx.glyph, 0, 1);
    }

    ctx.restore();
    return true;
  }

  /* Pulsing golden-jade lotus floor halo beneath dropped Guardian seals. */
  function drawGuardianDropHalo(ctx, x, y, color, age, reduced) {
    if (!NA.isReady('forms_auras_b')) return false;
    const t = age || 0;
    if (t >= 14) return true;
    const pulse = reduced ? 1 : (1 + Math.sin(t * 5.2) * 0.12);
    const size = 48 * pulse;
    const fade = Math.min(1, Math.max(0, 14 - t));
    const tint = getHaloTint(color);

    ctx.save();
    ctx.translate(x, y + 12);
    ctx.scale(1, 0.38);

    NA.drawFrame(ctx, 'forms_auras_b', 1, 1, {
      width: size,
      height: size,
      angle: reduced ? 0 : t * 0.9,
      alpha: fade * 0.92,
      tintFilter: tint
    });

    if (!reduced) {
      NA.drawFrame(ctx, 'forms_auras_b', 1, 1, {
        width: size * 1.15,
        height: size * 1.15,
        angle: -t * 0.55,
        alpha: fade * 0.34 * (0.65 + 0.35 * Math.sin(t * 7)),
        composite: 'lighter',
        tintFilter: tint
      });
    }

    ctx.restore();
    return true;
  }

  /* Translucent vermilion-gold Phoenix feather-flame spherical barrier shield + floor halo. */
  function drawGuardianShield(ctx, x, y, radius, clock, reduced) {
    if (!NA.isReady('forms_phoenix_shield')) return false;
    const r = radius || 50;
    const t = reduced ? 0 : (clock || 0);
    const frame = reduced ? 1 : (Math.floor(t * 9) % 4);
    const pulse = reduced ? 1 : (1 + Math.sin(t * 4.5) * 0.035);
    const size = r * 2.42 * pulse;

    // Ground floor lotus halo under shielded hero.
    if (NA.isReady('forms_auras_b')) {
      ctx.save();
      ctx.translate(x, y + 30);
      ctx.scale(1, 0.33);
      NA.drawFrame(ctx, 'forms_auras_b', 1, 1, {
        width: r * 2.05 * pulse,
        height: r * 2.05 * pulse,
        angle: t * 0.45,
        alpha: 0.72,
        tintFilter: 'hue-rotate(-85deg) saturate(1.3)'
      });
      ctx.restore();
    }

    // Translucent swirling Phoenix feather sphere.
    NA.drawFrame(ctx, 'forms_phoenix_shield', frame, 0, {
      x,
      y,
      width: size,
      height: size,
      angle: t * 0.55,
      alpha: 0.74
    });

    // Subtle additive shimmering counter-layer.
    NA.drawFrame(ctx, 'forms_phoenix_shield', (frame + 2) % 4, 0, {
      x,
      y,
      width: size * 1.03,
      height: size * 1.03,
      angle: -t * 0.35,
      alpha: 0.34,
      composite: 'lighter'
    });
    return true;
  }

  /* Crackling cyan-white Azure Dragon chain-lightning bolt strip stretched via drawSpan. */
  function drawGuardianLightning(ctx, x0, y0, x1, y1, time, reduced) {
    if (!NA.isReady('forms_guardian_fx')) return false;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    if (dist < 1) return true;

    const rem = time !== undefined ? time : 0.34;
    const alpha = clamp01(rem * 5.2);
    if (alpha <= 0.01) return true;

    const frame = reduced ? 1 : (Math.abs(Math.floor(rem * 28)) % 4);
    const thickness = Math.max(40, Math.min(96, dist * 0.36));

    // Crisp outer painted dragon-lightning arc.
    NA.drawSpan(ctx, 'forms_guardian_fx', frame, 0, x0, y0, x1, y1, thickness, {
      padLength: 10,
      alpha
    });

    // High-energy electric-white additive core pass.
    if (!reduced) {
      NA.drawSpan(ctx, 'forms_guardian_fx', (frame + 2) % 4, 0, x0, y0, x1, y1, thickness * 0.76, {
        padLength: 14,
        alpha: alpha * 0.75,
        composite: 'lighter'
      });
    }
    return true;
  }

  /* Guardian trigger impact burst for dragon / tiger / phoenix. */
  function drawGuardianBurst(ctx, id, x, y, progress, reduced) {
    const p = reduced ? 0.5 : clamp01(progress);
    const fade = Math.min(1, p * 8) * clamp01((1 - p) * 2.2);
    if (fade <= 0.01) return true;

    if (id === 'tiger') {
      if (!NA.isReady('forms_guardian_fx')) return false;
      const frame = Math.min(3, Math.floor(p * 4));
      const size = 148 + p * 78;

      if (NA.isReady('forms_auras_a')) {
        NA.drawFrame(ctx, 'forms_auras_a', 1, 0, {
          x,
          y,
          width: 110 + p * 95,
          height: 110 + p * 95,
          angle: p * 1.1,
          alpha: fade * 0.48,
          composite: 'lighter'
        });
      }
      NA.drawFrame(ctx, 'forms_guardian_fx', frame, 1, {
        x,
        y,
        width: size,
        height: size * 0.78,
        alpha: fade
      });
      if (frame >= 1 && frame <= 2) {
        NA.drawFrame(ctx, 'forms_guardian_fx', frame, 1, {
          x,
          y,
          width: size * 1.06,
          height: size * 0.82,
          alpha: fade * 0.48,
          composite: 'lighter'
        });
      }
      return true;
    }

    if (id === 'phoenix') {
      if (!NA.isReady('forms_phoenix_shield')) return false;
      const frame = Math.min(3, Math.floor(p * 4));
      const size = 175 + p * 95;
      NA.drawFrame(ctx, 'forms_phoenix_shield', frame, 1, {
        x,
        y,
        width: size,
        height: size,
        angle: p * 0.55,
        alpha: fade
      });
      NA.drawFrame(ctx, 'forms_phoenix_shield', frame, 1, {
        x,
        y,
        width: size * 0.92,
        height: size * 0.92,
        angle: -p * 0.35,
        alpha: fade * 0.42,
        composite: 'lighter'
      });
      return true;
    }

    // Dragon default burst: expanding Azure Dragon water-thunder bagua seal + lightning cross.
    if (!NA.isReady('forms_auras_a')) return false;
    const sealSize = 104 + p * 145;
    NA.drawFrame(ctx, 'forms_auras_a', 0, 0, {
      x,
      y,
      width: sealSize,
      height: sealSize,
      angle: p * 1.6,
      alpha: fade * 0.85
    });
    if (NA.isReady('forms_guardian_fx')) {
      const f = Math.min(3, Math.floor(p * 6) % 4);
      const reach = 52 + p * 74;
      for (let i = 0; i < 4; i++) {
        const a = p * 0.8 + (i * Math.PI) / 2;
        NA.drawSpan(
          ctx,
          'forms_guardian_fx',
          (f + i) % 4,
          0,
          x,
          y,
          x + Math.cos(a) * reach,
          y + Math.sin(a) * reach,
          44,
          { alpha: fade * 0.85, composite: 'lighter' }
        );
      }
    }
    return true;
  }

  /* Mist Fox 3 spirit-ink sightlines + Ember Boar charge-lane banner + painted windup ring. */
  function drawBeastWarning(ctx, e) {
    if (!e) return false;
    const w = e.intent;
    if (!w || !w.windup || e.isDying || e.isKnockedDown) return false;
    if (!NA.isReady('telegraph_strips') && !NA.isReady('telegraph_ring')) return false;

    const total = w.time || 1;
    const progress = clamp01(1 - w.windup / total);
    const fox = e.behavior === 'foxfire';

    ctx.save();
    ctx.translate(e.x, e.y);

    // Painted directional lane / sightlines rotated to telegraph angle.
    ctx.save();
    ctx.rotate(w.angle || 0);

    if (fox) {
      if (NA.isReady('telegraph_strips')) {
        const baseAlpha = 0.56 + progress * 0.42;
        for (let i = 0; i < FOX_SPREAD.length; i++) {
          const offset = FOX_SPREAD[i];
          ctx.save();
          ctx.rotate(offset);
          NA.drawSpan(ctx, 'telegraph_strips', 0, 0, 24, 0, 444, 0, 62, {
            alpha: baseAlpha
          });
          if (progress > 0.55) {
            NA.drawSpan(ctx, 'telegraph_strips', 0, 0, 24, 0, 444, 0, 68, {
              alpha: (progress - 0.55) * 1.45,
              composite: 'lighter'
            });
          }
          ctx.restore();
        }
      }
    } else if (NA.isReady('telegraph_strips')) {
      const startX = -BOAR_LANE_RADIUS;
      const endX = BOAR_RUSH_DIST + BOAR_LANE_RADIUS;
      const spanLen = endX - startX;
      // Inner crimson body occupies ~56% of strip height, so 94 matches laneRadius*2 = 50 nicely.
      const bannerH = 94;

      // Subtle translucent full charge banner track.
      NA.drawSpan(ctx, 'telegraph_strips', 0, 1, startX, 0, endX, 0, bannerH, {
        alpha: 0.42
      });

      // Clipped left-to-right advancing bright charge banner fill (invisible clip mask only).
      ctx.save();
      ctx.beginPath();
      ctx.rect(startX, -bannerH * 0.65, spanLen * progress, bannerH * 1.3);
      ctx.clip();
      NA.drawSpan(ctx, 'telegraph_strips', 0, 1, startX, 0, endX, 0, bannerH, {
        alpha: 0.96
      });
      if (progress > 0.62) {
        NA.drawSpan(ctx, 'telegraph_strips', 0, 1, startX, 0, endX, 0, bannerH * 1.04, {
          alpha: (progress - 0.62) * 1.35,
          composite: 'lighter'
        });
      }
      ctx.restore();
    }

    ctx.restore();

    // Painted circular ink-brush windup countdown ring (unrotated so 12 o'clock is always UP).
    if (NA.isReady('telegraph_ring')) {
      const row = fox ? 0 : 1;
      const ringRadius = (e.radius || 28) + 15;
      // Ring art diameter fills ~84% of each 192x192 cell.
      const ringSize = (ringRadius * 2) / 0.84;
      const stage = Math.min(3, Math.max(0, Math.floor(progress * 4)));

      // Soft ghost guide track of the complete painted ring.
      NA.drawFrame(ctx, 'telegraph_ring', 3, row, {
        width: ringSize,
        height: ringSize,
        alpha: 0.18
      });

      // Smooth clockwise wedge clip revealing the full painted fire/spirit ring.
      if (progress > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, ringSize * 0.72, -Math.PI / 2, progress * Math.PI * 2 - Math.PI / 2);
        ctx.closePath();
        ctx.clip();
        NA.drawFrame(ctx, 'telegraph_ring', 3, row, {
          width: ringSize,
          height: ringSize,
          alpha: 0.94
        });
        ctx.restore();

        // Layer the matching painted stage brush-tip arc for living flame flare.
        NA.drawFrame(ctx, 'telegraph_ring', stage, row, {
          width: ringSize,
          height: ringSize,
          alpha: progress > 0.82 ? 0.85 : 0.45,
          composite: 'lighter'
        });
      }
    }

    ctx.restore();
    return true;
  }

  NA.hooks.forms = {
    drawAura,
    drawFormSpell,
    drawSkillRune,
    drawGuardianDropHalo,
    drawGuardianShield,
    drawGuardianLightning,
    drawGuardianBurst,
    drawBeastWarning
  };
})(globalThis);
