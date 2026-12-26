/* Nano Banana 3 world atmosphere, animated Daoist Exit Gate spirit portals,
   painted reward medallions, and grounded character aura lighting.
   Attaches hooks to window.NanoAssets.hooks.world with zero raw polygon beams,
   ellipse motes, arc rings, or emoji fallbacks. */
(function (root) {
  'use strict';

  const N = root.NanoAssets;
  if (!N) return;

  const ARENA_W = 2400;
  const ARENA_H = 1800;
  const HALF_W = ARENA_W / 2;
  const HALF_H = ARENA_H / 2;

  // Register hand-painted world atmosphere & portal assets.
  N.register('atmo_motes', 'nano_assets/atmo_motes.webp', { cols: 4, rows: 2 });
  N.register('atmo_sunbeam', 'nano_assets/atmo_sunbeam.webp', { cols: 2, rows: 1 });
  N.register('atmo_glow', 'nano_assets/atmo_glow.webp', { cols: 2, rows: 1 });
  N.register('gates_portal', 'nano_assets/gates_portal.webp', { cols: 4, rows: 2 });
  N.register('gates_rewards', 'nano_assets/gates_rewards.webp', { cols: 2, rows: 2 });

  // Sprite atlas coordinates for atmo_motes.webp (4x2):
  //   row 0: 0=peach petal, 1=ginkgo leaf, 2=jade firefly, 3=amber ember
  //   row 1: 0=golden cloud wisp, 1=silver snowflake, 2=violet mist wisp, 3=lotus dust spark
  const MOTE = {
    PETAL: { col: 0, row: 0, size: 22, driftX: 18, driftY: 22, spin: 0.9, sway: 28, alpha: 0.72, additive: false },
    GINKGO: { col: 1, row: 0, size: 25, driftX: 14, driftY: 18, spin: 0.65, sway: 32, alpha: 0.72, additive: false },
    FIREFLY: { col: 2, row: 0, size: 20, driftX: 9, driftY: -7, spin: 0.12, sway: 26, alpha: 0.85, additive: true },
    EMBER: { col: 3, row: 0, size: 24, driftX: 16, driftY: -36, spin: 0.35, sway: 22, alpha: 0.86, additive: true },
    CLOUD: { col: 0, row: 1, size: 112, driftX: 10, driftY: 0, spin: 0.0, sway: 10, alpha: 0.22, additive: false },
    SNOW: { col: 1, row: 1, size: 21, driftX: 11, driftY: 24, spin: 0.45, sway: 22, alpha: 0.74, additive: false },
    MIST: { col: 2, row: 1, size: 108, driftX: -8, driftY: -3, spin: 0.04, sway: 18, alpha: 0.24, additive: false },
    DUST: { col: 3, row: 1, size: 20, driftX: 7, driftY: -9, spin: 0.25, sway: 18, alpha: 0.8, additive: true }
  };

  // Biome atmosphere palettes mapped to CAMPAIGN_STAGES biome indices (0..26).
  // Beam tint uses a one-time cached offscreen canvas per tint key (never per-frame ctx.filter).
  const BIOME_PROFILES = {
    // Flower-Fruit Mountain
    0: { motes: [MOTE.PETAL, MOTE.FIREFLY, MOTE.DUST], beam: 'warm', beamAlpha: 0.16 },
    // Kunlun Immortal Stairs & Jade-Void Palace
    1: { motes: [MOTE.CLOUD, MOTE.MIST, MOTE.DUST], beam: 'celestial', beamAlpha: 0.14 },
    2: { motes: [MOTE.CLOUD, MOTE.DUST, MOTE.PETAL], beam: 'celestial', beamAlpha: 0.15 },
    // East Sea Dragon Palace & Treasure Vault
    3: { motes: [MOTE.FIREFLY, MOTE.DUST, MOTE.MIST], beam: 'aqua', beamAlpha: 0.16 },
    4: { motes: [MOTE.DUST, MOTE.FIREFLY, MOTE.CLOUD], beam: 'warm', beamAlpha: 0.17 },
    // Nine Heavens Lingxiao Palace
    5: { motes: [MOTE.CLOUD, MOTE.DUST, MOTE.PETAL], beam: 'warm', beamAlpha: 0.19 },
    // Five-Finger Mountain Valley
    7: { motes: [MOTE.GINKGO, MOTE.PETAL, MOTE.FIREFLY], beam: 'jade', beamAlpha: 0.15 },
    // Gao Village Bamboo Courtyard
    9: { motes: [MOTE.GINKGO, MOTE.FIREFLY, MOTE.DUST], beam: 'warm', beamAlpha: 0.15 },
    // Flowing-Sands River
    10: { motes: [MOTE.CLOUD, MOTE.MIST, MOTE.SNOW], beam: 'aqua', beamAlpha: 0.14 },
    // White-Bone Ridge
    11: { motes: [MOTE.MIST, MOTE.SNOW, MOTE.CLOUD], beam: 'moon', beamAlpha: 0.14 },
    // Webbed Hollow Spider Cave
    12: { motes: [MOTE.MIST, MOTE.FIREFLY, MOTE.DUST], beam: 'violet', beamAlpha: 0.15 },
    // Bull Demon Fortress, Fire-Cloud Cave, Flaming Mountains
    13: { motes: [MOTE.EMBER, MOTE.DUST, MOTE.MIST], beam: 'ember', beamAlpha: 0.17 },
    14: { motes: [MOTE.EMBER, MOTE.EMBER, MOTE.DUST], beam: 'ember', beamAlpha: 0.18 },
    15: { motes: [MOTE.EMBER, MOTE.EMBER, MOTE.GINKGO], beam: 'ember', beamAlpha: 0.19 },
    // Jade-Cloud Mountain Banana Cave
    16: { motes: [MOTE.PETAL, MOTE.FIREFLY, MOTE.MIST], beam: 'jade', beamAlpha: 0.15 },
    // Jisaiguo Golden Light Temple & Bipo Pool
    18: { motes: [MOTE.DUST, MOTE.GINKGO, MOTE.CLOUD], beam: 'warm', beamAlpha: 0.18 },
    // Small Thunderclap Temple
    19: { motes: [MOTE.MIST, MOTE.DUST, MOTE.CLOUD], beam: 'violet', beamAlpha: 0.16 },
    // Hundred-Eye Poison Grove
    20: { motes: [MOTE.FIREFLY, MOTE.MIST, MOTE.PETAL], beam: 'jade', beamAlpha: 0.14 },
    // Lion-Camel Ridge
    21: { motes: [MOTE.GINKGO, MOTE.EMBER, MOTE.DUST], beam: 'ember', beamAlpha: 0.16 },
    // Bottomless Cave
    22: { motes: [MOTE.SNOW, MOTE.MIST, MOTE.DUST], beam: 'aqua', beamAlpha: 0.14 },
    // Bamboo-Joint Mountain
    23: { motes: [MOTE.GINKGO, MOTE.FIREFLY, MOTE.PETAL], beam: 'jade', beamAlpha: 0.15 },
    // Jinping Lantern Festival
    24: { motes: [MOTE.EMBER, MOTE.DUST, MOTE.SNOW], beam: 'celestial', beamAlpha: 0.15 },
    // Broad Cold Moon Palace
    25: { motes: [MOTE.SNOW, MOTE.CLOUD, MOTE.MIST], beam: 'moon', beamAlpha: 0.16 },
    // Spirit Mountain Vulture Peak Thunder Monastery
    26: { motes: [MOTE.DUST, MOTE.CLOUD, MOTE.PETAL], beam: 'warm', beamAlpha: 0.2 }
  };

  const BEAM_TINTS = {
    warm: null, // Native champagne-gold painterly sunbeams
    celestial: 'rgba(186, 224, 255, 0.55)',
    aqua: 'rgba(72, 232, 240, 0.52)',
    jade: 'rgba(134, 239, 172, 0.44)',
    moon: 'rgba(196, 212, 255, 0.55)',
    violet: 'rgba(192, 132, 252, 0.52)',
    ember: 'rgba(255, 130, 62, 0.52)'
  };

  const tintedBeamCache = new Map();

  // Deterministic pseudo-random helper so motes never teleport or flicker across frames.
  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function wrap(val, min, span) {
    const r = (val - min) % span;
    return min + (r < 0 ? r + span : r);
  }

  const REWARD_CELL = {
    peach: { col: 0, row: 0 },
    shop: { col: 1, row: 0 },
    heart: { col: 0, row: 1 },
    ashes: { col: 1, row: 1 }
  };

  function getProfile(biomeIndex) {
    const b = Math.max(0, Math.floor(Number(biomeIndex) || 0));
    if (BIOME_PROFILES[b]) return BIOME_PROFILES[b];
    const fallbackKeys = [0, 1, 3, 5, 12, 15, 25, 26];
    return BIOME_PROFILES[fallbackKeys[b % fallbackKeys.length]];
  }

  function getBeamSheet(tintName) {
    const entry = N.get('atmo_sunbeam');
    if (!entry) return null;
    const tint = BEAM_TINTS[tintName];
    if (!tint) return { img: entry.img, cellW: entry.cellW, cellH: entry.cellH };
    if (tintedBeamCache.has(tintName)) return tintedBeamCache.get(tintName);
    if (typeof document === 'undefined' || !document.createElement) {
      return { img: entry.img, cellW: entry.cellW, cellH: entry.cellH };
    }
    try {
      const c = document.createElement('canvas');
      c.width = entry.img.naturalWidth;
      c.height = entry.img.naturalHeight;
      const g = c.getContext('2d');
      if (!g) return { img: entry.img, cellW: entry.cellW, cellH: entry.cellH };
      g.drawImage(entry.img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = tint;
      g.fillRect(0, 0, c.width, c.height);
      const cached = { img: c, cellW: entry.cellW, cellH: entry.cellH };
      tintedBeamCache.set(tintName, cached);
      return cached;
    } catch {
      return { img: entry.img, cellW: entry.cellW, cellH: entry.cellH };
    }
  }

  function drawSunbeams(ctx, profile, t, reduced) {
    const beam = getBeamSheet(profile.beam);
    if (!beam) return false;
    const count = reduced ? 3 : 4;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    for (let i = 0; i < count; i++) {
      const col = i % 2;
      const baseX = -880 + i * (reduced ? 760 : 580);
      const drift = reduced ? 0 : Math.sin(t * 0.11 + i * 1.7) * 54;
      const breath = reduced ? 1 : 0.86 + Math.sin(t * 0.28 + i * 2.1) * 0.14;
      const w = (col === 0 ? 960 : 880) * (0.94 + hash(i * 19) * 0.18);
      const h = 1580;
      ctx.globalAlpha = profile.beamAlpha * breath * (reduced ? 0.8 : 1);
      ctx.drawImage(
        beam.img,
        col * beam.cellW, 0, beam.cellW, beam.cellH,
        baseX + drift - w * 0.5, -HALF_H - 90, w, h
      );
    }
    ctx.restore();
    return true;
  }

  function drawMotes(ctx, profile, biomeIndex, t, reduced) {
    if (!N.isReady('atmo_motes')) return false;
    const count = reduced ? 12 : 28;
    const pool = profile.motes;
    for (let i = 0; i < count; i++) {
      const h1 = hash(i * 13 + biomeIndex * 7.3);
      const h2 = hash(i * 29 + biomeIndex * 11.1);
      const h3 = hash(i * 47 + biomeIndex * 3.7);
      const spec = pool[i % pool.length];

      const speedScale = 0.72 + h3 * 0.62;
      const swayX = reduced ? 0 : Math.sin(t * (0.55 + h1 * 0.55) + i * 2.3) * spec.sway;
      const swayY = reduced ? 0 : Math.cos(t * (0.45 + h2 * 0.45) + i * 1.9) * (spec.sway * 0.35);

      const x = wrap(h1 * ARENA_W - HALF_W + t * spec.driftX * speedScale + swayX, -HALF_W - 60, ARENA_W + 120);
      const y = wrap(h2 * ARENA_H - HALF_H + t * spec.driftY * speedScale + swayY, -HALF_H - 60, ARENA_H + 120);

      const scale = 0.78 + h3 * 0.52;
      const pulse = spec.additive
        ? (reduced ? 0.78 : 0.62 + 0.38 * Math.sin(t * (1.8 + h1 * 2.2) + i * 3.1))
        : (reduced ? 0.92 : 0.85 + 0.15 * Math.sin(t * 0.9 + i));
      const angle = reduced
        ? h3 * Math.PI * 2
        : (spec.spin ? t * spec.spin * (h1 > 0.5 ? 1 : -1) + h2 * 6.28 : 0) +
          (spec === MOTE.PETAL || spec === MOTE.GINKGO ? Math.sin(t * 1.1 + i) * 0.45 : 0);

      N.drawFrame(ctx, 'atmo_motes', spec.col, spec.row, {
        x,
        y,
        width: spec.size * scale,
        height: spec.size * scale,
        angle,
        alpha: spec.alpha * pulse,
        composite: spec.additive ? 'lighter' : undefined
      });
    }
    return true;
  }

  /* Draws biome-matched drifting painted motes + soft additive volumetric light shafts. */
  function drawAtmosphere(ctx, biomeIndex, clock, reduced) {
    const profile = getProfile(biomeIndex);
    const t = reduced ? 0 : (Number(clock) || 0);
    const drewBeams = drawSunbeams(ctx, profile, t, !!reduced);
    const drewMotes = drawMotes(ctx, profile, Number(biomeIndex) || 0, t, !!reduced);
    return drewBeams || drewMotes;
  }

  /* Helper: draws a single hand-painted reward medallion centered at (x, y). */
  function drawRewardIcon(ctx, rewardType, x, y, size, opts = {}) {
    const cell = REWARD_CELL[rewardType];
    if (!cell) return false;
    return N.drawFrame(ctx, 'gates_rewards', cell.col, cell.row, {
      x,
      y,
      width: size,
      height: size,
      alpha: opts.alpha,
      angle: opts.angle
    });
  }

  function drawGateLabel(ctx, gate, radius) {
    if (!gate || !gate.label) return;
    const raw = String(gate.label);
    const parts = raw.includes(' (') ? raw.replace(' (', '\n(').split('\n') : [raw];
    const vw = typeof root.innerWidth === 'number' ? root.innerWidth : 1280;
    const maxW = Math.max(120, Math.min(280, vw * 0.42));
    const fontFamily = '"Noto Serif SC", "Songti SC", "Microsoft YaHei", serif';

    ctx.save();
    ctx.font = `700 16px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10, 6, 18, 0.92)';
    ctx.fillStyle = '#fff2b2';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 6;
    parts.slice(0, 2).forEach((part, line) => {
      const ly = -radius - 20 + line * 19;
      ctx.strokeText(part, 0, ly, maxW);
      ctx.fillText(part, 0, ly, maxW);
    });
    ctx.restore();
  }

  /* Draws an animated swirling Daoist spirit portal + emerald lotus halo + painted
     reward medallion (or godDrawFn inside a circular mask) + dark-outlined floating label.
     Translates to (gate.x, gate.y) itself; caller should not pre-translate. */
  function drawExitGate(ctx, gate, clock, reduced, godDrawFn) {
    if (!gate || !N.isReady('gates_portal')) return false;
    const r = Number(gate.radius) || 56;
    const t = reduced ? 0 : (Number(clock) || 0);
    const pulse = reduced ? 1 : 1 + Math.sin(t * 2.8 + (gate.x || 0) * 0.01) * 0.045;
    const portalFrame = reduced ? 0 : Math.floor(t * 6.5) % 4;
    const haloFrame = reduced ? 1 : Math.floor(t * 3.8 + (gate.y || 0) * 0.005) % 4;
    const bobY = reduced ? 0 : Math.sin(t * 2.2 + (gate.x || 0) * 0.02) * 3.2;

    ctx.save();
    ctx.translate(gate.x || 0, gate.y || 0);

    // 1. Subtle floor light spill beneath the portal
    if (N.isReady('atmo_glow')) {
      N.drawFrame(ctx, 'atmo_glow', 0, 0, {
        width: r * 3.6 * pulse,
        height: r * 3.3 * pulse,
        alpha: reduced ? 0.34 : 0.42 + Math.sin(t * 2.4) * 0.06,
        composite: 'lighter'
      });
    }

    // 2. Radiant emerald-jade & gold cleared-chamber lotus halo burst
    N.drawFrame(ctx, 'gates_portal', haloFrame, 1, {
      width: r * 2.65 * (reduced ? 1 : 0.96 + (haloFrame === 2 ? 0.06 : 0)),
      height: r * 2.65 * (reduced ? 1 : 0.96 + (haloFrame === 2 ? 0.06 : 0)),
      angle: reduced ? 0 : -t * 0.22,
      alpha: 0.44
    });

    // 3. Swirling golden Daoist spirit portal vortex ring
    const ringSize = r * 2.6 * pulse;
    N.drawFrame(ctx, 'gates_portal', portalFrame, 0, {
      width: ringSize,
      height: ringSize,
      angle: reduced ? 0 : t * 0.32,
      alpha: 0.96
    });

    // 4. Reward medallion (or deity portrait clipped inside the portal aperture)
    const iconSize = r * 1.38;
    if (gate.rewardType === 'god') {
      if (typeof godDrawFn === 'function') {
        ctx.save();
        ctx.translate(0, bobY);
        ctx.beginPath();
        ctx.arc(0, 0, iconSize * 0.48, 0, Math.PI * 2);
        ctx.clip();
        godDrawFn(ctx, gate);
        ctx.restore();
      }
    } else if (REWARD_CELL[gate.rewardType]) {
      drawRewardIcon(ctx, gate.rewardType, 0, bobY, iconSize);
    }

    // 5. Crisp dark-outlined floating label
    drawGateLabel(ctx, gate, r);

    ctx.restore();
    return true;
  }

  function drawActorGlow(ctx, actor, isBoss, t, reduced) {
    if (!actor || actor.alive === false) return false;
    const x = Number(actor.x) || 0;
    const y = (Number(actor.y) || 0) + (isBoss ? 14 : 10);
    const radius = Number(actor.radius) || (isBoss ? 44 : 24);
    const transformed = !isBoss && (actor.isTransformed || actor.isManifested);
    const lowHp = !isBoss && actor.maxHp > 0 && (actor.hp / actor.maxHp) < 0.3;
    const col = isBoss || lowHp ? 1 : 0;

    const breathe = reduced ? 1 : 1 + Math.sin(t * (lowHp ? 5.2 : isBoss ? 2.4 : 2.1) + x * 0.01) * (lowHp ? 0.08 : 0.045);
    const w = radius * (isBoss ? 4.4 : transformed ? 4.6 : 3.9) * breathe;
    const h = w * 0.62;
    const alpha = isBoss ? 0.42 : (transformed ? 0.4 : (lowHp ? 0.34 : 0.28));

    return N.drawFrame(ctx, 'atmo_glow', col, 0, {
      x,
      y,
      width: w,
      height: h,
      angle: reduced ? 0 : t * (isBoss ? -0.25 : 0.2),
      alpha,
      composite: 'lighter'
    });
  }

  /* Draws subtle painted contact light glows beneath the hero and any active boss/miniboss.
     Works with 4 args (hero OR single boss) or 5 args (hero + enemies array). */
  function drawArenaGlow(ctx, player, clock, reduced, enemies) {
    if (!N.isReady('atmo_glow')) return false;
    const t = reduced ? 0 : (Number(clock) || 0);
    let drew = false;

    if (player) {
      const treatAsBoss = !!(player.isBoss || player.isMiniBoss || player.isEnemy);
      drew = drawActorGlow(ctx, player, treatAsBoss, t, !!reduced) || drew;
    }

    if (Array.isArray(enemies)) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || e.alive === false) continue;
        if (e.isBoss || e.isMiniBoss || (e.maxHp >= 650 && (e.radius || 0) >= 34)) {
          drew = drawActorGlow(ctx, e, true, t, !!reduced) || drew;
        }
      }
    }

    return drew;
  }

  N.hooks.world = {
    drawAtmosphere,
    drawExitGate,
    drawArenaGlow,
    drawRewardIcon
  };
})(globalThis);
