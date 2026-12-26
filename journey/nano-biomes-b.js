/* Late-campaign & finale Nano Banana 3 arena backgrounds (biomes 13..26)
   and ornate corner imperial pillar frame renderer for Journey to the West. */
(function (root) {
  'use strict';

  const Nano = root.NanoAssets;
  if (!Nano) return;

  const BIOME_IDS = [13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26];
  const BIOME_KEYS = new Map();

  for (const id of BIOME_IDS) {
    const key = 'biome_' + String(id).padStart(2, '0');
    BIOME_KEYS.set(id, key);
    Nano.register(key, 'nano_assets/' + key + '.webp', { cols: 1, rows: 1 });
  }

  const PILLAR_SHEET = 'frame_corner_pillars';
  Nano.register(PILLAR_SHEET, 'nano_assets/frame_corner_pillars.webp', {
    cols: 2,
    rows: 2
  });

  // Maps biome index -> [col, row] in frame_corner_pillars.webp (2x2)
  // (0,0) jade mountain lantern | (1,0) gilded celestial dragon pillar
  // (0,1) obsidian flame brazier | (1,1) sacred lotus gold temple pillar
  const PILLAR_CELLS = {
    0: [0, 0],
    1: [1, 0],
    2: [1, 0],
    3: [1, 0],
    4: [1, 0],
    5: [1, 0],
    7: [0, 0],
    9: [0, 0],
    10: [0, 0],
    11: [1, 0],
    12: [1, 0],
    13: [0, 1],
    14: [0, 1],
    15: [0, 1],
    16: [0, 0],
    18: [1, 1],
    19: [1, 1],
    20: [0, 1],
    21: [0, 1],
    22: [1, 0],
    23: [0, 0],
    24: [1, 0],
    25: [1, 0],
    26: [1, 1]
  };

  // Soft warm ambient glow color per pillar style for corner grounding
  const PILLAR_GLOWS = {
    '0,0': 'rgba(253, 224, 128, 0.24)',
    '1,0': 'rgba(226, 238, 255, 0.22)',
    '0,1': 'rgba(255, 132, 54, 0.30)',
    '1,1': 'rgba(254, 215, 102, 0.28)'
  };

  function getBiome(idx) {
    const id = Number(idx);
    if (!Number.isFinite(id)) return null;
    const key = BIOME_KEYS.get(id);
    if (!key) return null;
    const entry = Nano.get(key);
    return entry ? entry.img : null;
  }

  function getPillarCell(biomeIndex) {
    const id = Number(biomeIndex);
    return PILLAR_CELLS[id] || [1, 1];
  }

  function drawEdgeVignette(ctx, halfW, halfH) {
    const arenaW = halfW * 2;
    const arenaH = halfH * 2;
    const outerR = Math.hypot(halfW, halfH);
    const innerR = Math.min(halfW, halfH) * 0.58;
    const grad = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.76, 'rgba(8, 6, 14, 0.08)');
    grad.addColorStop(1, 'rgba(4, 3, 10, 0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(-halfW, -halfH, arenaW, arenaH);
  }

  function drawGildedBorderFrame(ctx, halfW, halfH, accent) {
    const arenaW = halfW * 2;
    const arenaH = halfH * 2;
    const trim = accent || '#facc15';

    // 1. Soft dark cast shadow along outer perimeter ledge
    ctx.save();
    ctx.strokeStyle = 'rgba(6, 4, 12, 0.68)';
    ctx.lineWidth = 22;
    ctx.strokeRect(-halfW - 2, -halfH - 2, arenaW + 4, arenaH + 4);

    // 2. Sculpted dark lacquer backing band
    ctx.strokeStyle = 'rgba(20, 14, 24, 0.72)';
    ctx.lineWidth = 14;
    ctx.strokeRect(-halfW, -halfH, arenaW, arenaH);

    // 3. Primary chapter-tinted beveled band
    ctx.strokeStyle = trim;
    ctx.globalAlpha = 0.66;
    ctx.lineWidth = 5;
    ctx.strokeRect(-halfW, -halfH, arenaW, arenaH);

    // 4. Inner antique gold hairline molding
    const goldGrad = ctx.createLinearGradient(-halfW, -halfH, halfW, halfH);
    goldGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
    goldGrad.addColorStop(0.5, 'rgba(217, 169, 68, 0.34)');
    goldGrad.addColorStop(1, 'rgba(254, 240, 138, 0.72)');
    ctx.strokeStyle = goldGrad;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.strokeRect(-halfW + 14, -halfH + 14, arenaW - 28, arenaH - 28);

    // 5. Delicate inner shadow under rim for subtle depth
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.globalAlpha = 1;
    ctx.lineWidth = 6;
    ctx.strokeRect(-halfW + 19, -halfH + 19, arenaW - 38, arenaH - 38);

    // 6. Subtle stepped corner scroll brackets inside corners
    const bLen = 84;
    const inset = 14;
    const bStep = 14;
    const signs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    ctx.strokeStyle = '#fde68a';
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    for (const [sx, sy] of signs) {
      const ox = sx * (halfW - inset);
      const oy = sy * (halfH - inset);
      ctx.beginPath();
      ctx.moveTo(ox - sx * bLen, oy);
      ctx.lineTo(ox - sx * bStep, oy);
      ctx.lineTo(ox - sx * bStep, oy - sy * bStep);
      ctx.lineTo(ox, oy - sy * bStep);
      ctx.lineTo(ox, oy - sy * bLen);
      ctx.stroke();
    }

    // 7. Subtle cardinal keystone clasps at N/S/E/W midpoints
    const clasps = [
      [0, -halfH, 42, 16],
      [0, halfH, 42, 16],
      [-halfW, 0, 16, 42],
      [halfW, 0, 16, 42]
    ];
    for (const [cx, cy, cw, ch] of clasps) {
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = 'rgba(28, 22, 30, 0.86)';
      ctx.fillRect(cx - cw / 2, cy - ch / 2, cw, ch);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - cw / 2 + 4, cy - ch / 2 + 4, cw - 8, ch - 8);
    }

    ctx.restore();
  }

  function drawCornerPillars(ctx, halfW, halfH, biomeIndex, accent) {
    const [col, row] = getPillarCell(biomeIndex);
    const hasSheet = Nano.isReady(PILLAR_SHEET);
    const size = hasSheet ? 96 : 64;
    const offset = 18;
    const corners = [
      [-halfW + offset, -halfH + offset],
      [halfW - offset, -halfH + offset],
      [-halfW + offset, halfH - offset],
      [halfW - offset, halfH - offset]
    ];

    const glowColor = PILLAR_GLOWS[col + ',' + row] || 'rgba(254, 215, 102, 0.25)';

    for (const [cx, cy] of corners) {
      // Soft ambient corner light pool hugging the pillar base
      ctx.save();
      const glow = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 1.15);
      glow.addColorStop(0, glowColor);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Grounded drop shadow underneath the pillar cap
      ctx.fillStyle = 'rgba(5, 3, 10, 0.56)';
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy + 7, size * 0.44, size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (hasSheet) {
        Nano.drawFrame(ctx, PILLAR_SHEET, col, row, {
          x: cx,
          y: cy,
          width: size,
          height: size,
          anchorX: 0.5,
          anchorY: 0.5
        });
      } else {
        // Minimal dignified plinth while sheet loads (never flat raw fillRect squares)
        ctx.save();
        ctx.fillStyle = 'rgba(28, 22, 34, 0.92)';
        ctx.strokeStyle = accent || '#fde68a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(cx - 26, cy - 26, 52, 52, 8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - 19, cy - 19, 38, 38, 5);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawArenaFrame(ctx, halfW, halfH, biomeIndex, accent) {
    if (!ctx || !Number.isFinite(halfW) || !Number.isFinite(halfH)) return false;
    drawEdgeVignette(ctx, halfW, halfH);
    drawGildedBorderFrame(ctx, halfW, halfH, accent);
    drawCornerPillars(ctx, halfW, halfH, biomeIndex, accent);
    return true;
  }

  Nano.hooks.biomesB = {
    biomes: BIOME_IDS.slice(),
    getBiome,
    drawArenaFrame
  };
})(globalThis);
