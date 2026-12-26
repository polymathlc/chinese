/* Shared Nano Banana 3 asset registry and flipbook sprite renderer.
   All visual modules register generated WebP sheets here so zero default
   procedural canvas effects ever ship in gameplay. */
(function (root) {
  'use strict';

  const registry = new Map();
  const loading = new Set();

  function register(key, src, meta = {}) {
    if (!key || !src) return null;
    if (registry.has(key)) return registry.get(key);
    const img = new Image();
    img.decoding = 'async';
    const entry = {
      key,
      src,
      img,
      cols: meta.cols || 1,
      rows: meta.rows || 1,
      cellW: meta.cellW || 0,
      cellH: meta.cellH || 0,
      ready: false
    };
    img.addEventListener('load', () => {
      entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
      if (entry.ready && !entry.cellW) entry.cellW = img.naturalWidth / entry.cols;
      if (entry.ready && !entry.cellH) entry.cellH = img.naturalHeight / entry.rows;
    });
    img.src = src;
    loading.add(entry);
    registry.set(key, entry);
    return entry;
  }

  function get(key) {
    const entry = registry.get(key);
    if (!entry) return null;
    if (!entry.ready && entry.img.complete && entry.img.naturalWidth > 0) {
      entry.ready = true;
      if (!entry.cellW) entry.cellW = entry.img.naturalWidth / entry.cols;
      if (!entry.cellH) entry.cellH = entry.img.naturalHeight / entry.rows;
    }
    return entry.ready ? entry : null;
  }

  function isReady(key) {
    return !!get(key);
  }

  function drawFrame(ctx, key, col, row, opts = {}) {
    const entry = get(key);
    if (!entry) return false;
    const c = Math.max(0, Math.min(entry.cols - 1, Math.floor(col)));
    const r = Math.max(0, Math.min(entry.rows - 1, Math.floor(row)));
    const sx = c * entry.cellW;
    const sy = r * entry.cellH;
    const dw = opts.width || entry.cellW;
    const dh = opts.height || entry.cellH;
    const ax = opts.anchorX !== undefined ? opts.anchorX : 0.5;
    const ay = opts.anchorY !== undefined ? opts.anchorY : 0.5;

    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha *= Math.max(0, Math.min(1, opts.alpha));
    if (opts.composite) ctx.globalCompositeOperation = opts.composite;
    if (opts.x || opts.y) ctx.translate(opts.x || 0, opts.y || 0);
    if (opts.angle) ctx.rotate(opts.angle);
    if (opts.scaleX !== undefined || opts.scaleY !== undefined) {
      ctx.scale(opts.scaleX !== undefined ? opts.scaleX : 1, opts.scaleY !== undefined ? opts.scaleY : 1);
    }
    if (opts.tintFilter) ctx.filter = opts.tintFilter;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      entry.img,
      sx, sy, entry.cellW, entry.cellH,
      -dw * ax, -dh * ay, dw, dh
    );
    ctx.restore();
    return true;
  }

  /* Draws a sprite strip stretched cleanly from (x0,y0) to (x1,y1), used for
     lightning arcs, staff beams, charge lanes, and comet trails. */
  function drawSpan(ctx, key, col, row, x0, y0, x1, y1, thickness, opts = {}) {
    const entry = get(key);
    if (!entry) return false;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return false;
    return drawFrame(ctx, key, col, row, {
      x: x0,
      y: y0,
      angle: Math.atan2(dy, dx),
      width: dist + (opts.padLength || 0),
      height: thickness,
      anchorX: 0,
      anchorY: 0.5,
      alpha: opts.alpha,
      composite: opts.composite,
      tintFilter: opts.tintFilter
    });
  }

  const hooks = {
    slashes: null,
    elements: null,
    projectiles: null,
    forms: null,
    world: null,
    biomesA: null,
    biomesB: null,
    gameplay: null,
    audio: null,
    ui: null
  };

  function getBiomeImage(biomeIndex) {
    const a = hooks.biomesA && hooks.biomesA.getBiome(biomeIndex);
    if (a) return a;
    const b = hooks.biomesB && hooks.biomesB.getBiome(biomeIndex);
    if (b) return b;
    return null;
  }

  function stats() {
    let loaded = 0;
    for (const e of registry.values()) {
      if (e.ready || (e.img.complete && e.img.naturalWidth > 0)) loaded++;
    }
    return { total: registry.size, loaded };
  }

  root.NanoAssets = {
    register,
    get,
    isReady,
    drawFrame,
    drawSpan,
    getBiomeImage,
    hooks,
    stats
  };
})(globalThis);
