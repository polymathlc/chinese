/* Journey to the West — Gameplay Feel, Juice, Input Buffering,
   Hit-Flash/Squash-Stretch, Camera Recoil, Combo Momentum, Upgraded
   Enemy HP Bars & Floating Damage Typography.
   Zero gameplay-fairness or save mutations; strictly respects pause,
   hitstop, and reducedMotion. */
(function (root) {
  'use strict';

  const VERSION = '1.0.0';
  const ASSET_KEY = 'fx_crit_burst';
  const ASSET_SRC = 'nano_assets/fx_crit_burst.webp';

  const ARENA_HALF_W = 1160;
  const ARENA_HALF_H = 860;
  const WALL_EPS = 4;

  const INPUT_BUFFER_WINDOW = 0.12;   // 120ms responsive input buffer
  const COMBO_STREAK_WINDOW = 3.8;    // seconds before hitstreak decays
  const MAX_BURSTS = 18;
  const MAX_AFTERIMAGES = 14;
  const MAX_CAM_OFFSET = 10;
  const SPRING_STIFFNESS = 520;
  const SPRING_DAMPING = 28;
  const HIT_FLASH_DECAY = 5.4;
  const SQUASH_DECAY = 11.0;
  const HP_TRAIL_HOLD = 0.18;
  const HP_TRAIL_DRAIN_SPEED = 0.90;

  // Cell map inside 2x2 fx_crit_burst.webp
  const BURST_CELLS = Object.freeze({
    crit:  { col: 0, row: 0 },
    seal:  { col: 1, row: 0 },
    heal:  { col: 0, row: 1 },
    dodge: { col: 1, row: 1 }
  });

  function getNano() {
    return root.NanoAssets || null;
  }

  function registerAssets() {
    const nano = getNano();
    if (nano && typeof nano.register === 'function') {
      nano.register(ASSET_KEY, ASSET_SRC, { cols: 2, rows: 2 });
    }
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function drawSpriteCell(ctx, kind, x, y, size, opts = {}) {
    const nano = getNano();
    const cell = BURST_CELLS[kind] || BURST_CELLS.crit;
    if (!nano || typeof nano.drawFrame !== 'function') return false;
    return nano.drawFrame(ctx, ASSET_KEY, cell.col, cell.row, {
      x,
      y,
      width: size,
      height: size,
      angle: opts.angle || 0,
      scaleX: opts.scaleX,
      scaleY: opts.scaleY,
      alpha: opts.alpha !== undefined ? opts.alpha : 1,
      composite: opts.composite,
      tintFilter: opts.tintFilter
    });
  }

  // Fallback font helper matches journey/index.html getCanvasFont signature
  function resolveCanvasFont(envFontFn, gameObj, size, weight, display) {
    if (typeof envFontFn === 'function') return envFontFn(size, weight, display);
    if (typeof root.getCanvasFont === 'function') return root.getCanvasFont(size, weight, display);
    const isEn = gameObj && gameObj.language === 'en';
    const px = Math.max(9, Math.round(size));
    if (isEn) {
      return `${weight || 700} ${px}px ${display ? "Georgia, Cambria, serif" : "'Segoe UI', Arial, sans-serif"}`;
    }
    return `${weight || 700} ${px}px ${display ? "'Noto Serif SC', serif" : "'Ma Shan Zheng', 'Noto Serif SC', serif"}`;
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  // Standalone state stores usable even when draw helpers are invoked directly
  const sharedHpTrails = new WeakMap();
  const sharedFtMeta = new WeakMap();
  const sharedHitMeta = new WeakMap();
  let sharedScatterSeq = 0;

  function classifyFloatingText(ft) {
    if (ft && ft.kind) return ft.kind;
    const raw = String(ft && ft.text !== undefined ? ft.text : '');
    const color = String((ft && ft.color) || '').toLowerCase();
    const size = Number((ft && ft.size) || 15);
    const numeric = /^\s*-?\d+(?:\.\d+)?!?\s*$/.test(raw);
    const negative = /^\s*-\d/.test(raw);
    if (negative && (color.includes('ef4444') || color.includes('f87171') || color.includes('dc2626'))) {
      return 'damage_taken';
    }
    if (/\+\d|气血|\bh?p\b|heal|reviv|恢复|复活|莲印|compassion/i.test(raw) || color.includes('4ade80') || color.includes('6ee7b7')) {
      return 'heal';
    }
    if (/闪避|dodge|perfect|格挡|guard|shield|护盾|barrier|parry|弹反|反射|reflect/i.test(raw) || color.includes('93c5fd') || color.includes('67e8f9')) {
      return 'dodge';
    }
    if (/真气不足|not enough qi|冷却|cooldown/i.test(raw)) {
      return 'warning';
    }
    if (/伏地|subdued|魔躯|colossus|神掌|palm|认主|觉醒|awak/i.test(raw) || (size >= 20 && !numeric)) {
      return 'banner';
    }
    if (numeric && (size >= 17 || color.includes('facc15') || color.includes('fbbf24') || color.includes('f59e0b'))) {
      return 'crit';
    }
    if (numeric) return 'damage';
    if (color.includes('fde68a') || color.includes('facc15') || color.includes('fb923c')) return 'guardian';
    return 'callout';
  }

  function renderFloatingText(ctx, ft, opts = {}) {
    if (!ctx || !ft || ft.alpha <= 0) return false;
    const raw = ft.text !== undefined && ft.text !== null ? String(ft.text) : '';
    if (!raw) return false;

    const reduced = !!opts.reducedMotion;
    let meta = sharedFtMeta.get(ft);
    if (!meta) {
      const kind = classifyFloatingText(ft);
      // Alternating golden-angle horizontal scatter prevents simultaneous multi-hit stacking
      const slot = (sharedScatterSeq++) % 7;
      const scatterPattern = [0, -1, 1, -0.55, 0.55, -1.45, 1.45];
      const scatterMult = (kind === 'banner' || kind === 'callout' || kind === 'warning') ? 0 : (kind === 'crit' ? 14 : 18);
      meta = {
        kind,
        age: 0,
        lastAlpha: ft.alpha,
        offsetX: scatterPattern[slot] * scatterMult,
        tilt: (kind === 'crit' ? (slot % 2 === 0 ? -0.07 : 0.07) : 0),
        phase: slot * 1.13
      };
      sharedFtMeta.set(ft, meta);
    }

    // Track visual age from alpha decay (FloatingText.alpha decrements by dt * 1.5)
    // so paused frames freeze age naturally with zero external wall-clock drift!
    if (ft.alpha < meta.lastAlpha) {
      meta.age += (meta.lastAlpha - ft.alpha) / 1.5;
      meta.lastAlpha = ft.alpha;
    }

    const kind = meta.kind;
    const age = meta.age;
    const baseSize = Number(ft.size) || 15;
    const size = kind === 'crit' ? Math.max(20, Math.round(baseSize * 1.18))
      : kind === 'damage' ? Math.max(14, Math.round(baseSize * 1.06))
      : kind === 'banner' ? Math.max(18, Math.round(baseSize))
      : Math.max(13, Math.round(baseSize));

    // Pop-in spring curve: fast overshoot -> crisp settle
    let scale = 1;
    let jitterX = 0;
    let arcY = 0;
    if (!reduced) {
      if (age < 0.08) {
        const t = age / 0.08;
        scale = kind === 'crit' ? (0.65 + t * 0.92) : (kind === 'banner' ? (0.78 + t * 0.36) : (0.75 + t * 0.48));
      } else if (age < 0.24) {
        const t = (age - 0.08) / 0.16;
        const ease = 1 - Math.pow(1 - t, 3);
        const peak = kind === 'crit' ? 1.57 : (kind === 'banner' ? 1.14 : 1.23);
        const settle = kind === 'crit' ? 1.08 : 1.0;
        scale = peak + (settle - peak) * ease;
      } else {
        scale = kind === 'crit' ? 1.08 : 1.0;
      }
      if (kind === 'damage_taken' && age < 0.16) {
        jitterX = Math.sin(age * 85 + meta.phase) * 4.5 * (1 - age / 0.16);
      }
      if (kind === 'crit' || kind === 'damage' || kind === 'guardian') {
        arcY = -Math.sin(Math.min(1, age * 2.4) * Math.PI) * (kind === 'crit' ? 10 : 5);
      }
    }

    const alpha = clamp(ft.alpha < 0.32 ? ft.alpha / 0.32 : 1, 0, 1);
    const drawX = ft.x + meta.offsetX + jitterX;
    const drawY = ft.y + arcY;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(drawX, drawY);
    if (!reduced && meta.tilt && age < 0.3) {
      ctx.rotate(meta.tilt * (1 - age / 0.3));
    }
    ctx.scale(scale, scale);

    // Optional painted icon glint behind fresh crits / heals / dodges
    if (age < 0.24 && (kind === 'crit' || kind === 'heal' || kind === 'dodge')) {
      const glintAlpha = (1 - age / 0.24) * (reduced ? 0.28 : 0.48);
      const glintSize = (kind === 'crit' ? 54 : 38) * (0.7 + age * 2.1);
      drawSpriteCell(ctx, kind, 0, -size * 0.28, glintSize, {
        alpha: glintAlpha,
        composite: 'lighter'
      });
    }

    const displayText = kind === 'crit' && !raw.includes('!') && !raw.includes('✦')
      ? `${raw}!`
      : raw;
    const isBanner = kind === 'banner' || kind === 'callout' || kind === 'guardian';
    ctx.font = resolveCanvasFont(opts.getCanvasFont, opts.game, size, isBanner ? 800 : 900, kind === 'banner');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // Style tokens: crisp ink outline + rich top-to-bottom fill gradient
    let outlineColor = '#140c08';
    let outlineWidth = Math.max(3, Math.round(size * 0.24));
    let shadowColor = 'rgba(10, 6, 14, 0.72)';
    const grad = ctx.createLinearGradient(0, -size * 0.6, 0, size * 0.55);

    if (kind === 'crit') {
      outlineColor = '#2b0904';
      outlineWidth = Math.max(4.5, Math.round(size * 0.26));
      shadowColor = 'rgba(234, 88, 12, 0.65)';
      grad.addColorStop(0, '#fffbeb');
      grad.addColorStop(0.42, '#fde047');
      grad.addColorStop(1, '#ea580c');
    } else if (kind === 'heal') {
      outlineColor = '#052e1e';
      shadowColor = 'rgba(16, 185, 129, 0.55)';
      grad.addColorStop(0, '#ecfdf5');
      grad.addColorStop(0.5, '#6ee7b7');
      grad.addColorStop(1, '#10b981');
    } else if (kind === 'damage_taken') {
      outlineColor = '#2a0408';
      shadowColor = 'rgba(220, 38, 38, 0.55)';
      grad.addColorStop(0, '#ffe4e6');
      grad.addColorStop(0.45, '#f87171');
      grad.addColorStop(1, '#b91c1c');
    } else if (kind === 'dodge') {
      outlineColor = '#0a192f';
      shadowColor = 'rgba(56, 189, 248, 0.45)';
      grad.addColorStop(0, '#f0f9ff');
      grad.addColorStop(0.55, '#93c5fd');
      grad.addColorStop(1, '#38bdf8');
    } else if (kind === 'guardian') {
      outlineColor = '#261404';
      shadowColor = 'rgba(250, 204, 21, 0.45)';
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.55, '#fbbf24');
      grad.addColorStop(1, '#d97706');
    } else if (kind === 'warning') {
      outlineColor = '#290a0a';
      grad.addColorStop(0, '#fee2e2');
      grad.addColorStop(1, '#f87171');
    } else if (kind === 'banner') {
      outlineColor = '#1a0a06';
      outlineWidth = Math.max(4, Math.round(size * 0.25));
      shadowColor = 'rgba(0, 0, 0, 0.78)';
      const baseCol = ft.color || '#fde68a';
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, baseCol);
      grad.addColorStop(1, baseCol);
    } else if (kind === 'damage') {
      outlineColor = '#160d0a';
      grad.addColorStop(0, '#fffdf7');
      grad.addColorStop(0.7, '#f5efe2');
      grad.addColorStop(1, '#d6cbb8');
    } else {
      const col = ft.color || '#ffffff';
      outlineColor = '#140c18';
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, col);
      grad.addColorStop(1, col);
    }

    // Subtle dark backing pill for long warning/banner phrases so they read over bright floors
    if (kind === 'banner' && raw.length >= 6) {
      const metrics = ctx.measureText(displayText);
      const padX = 16;
      const pillW = Math.min(480, metrics.width + padX * 2);
      const pillH = size + 12;
      ctx.save();
      ctx.globalAlpha *= 0.62;
      ctx.fillStyle = '#120810';
      roundedRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = kind === 'crit' ? 8 : (kind === 'banner' ? 10 : 4);
    ctx.shadowOffsetY = 1.5;
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineWidth;
    ctx.strokeText(displayText, 0, 0);

    // Crisp inner fill without muddy shadow blur
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = grad;
    ctx.fillText(displayText, 0, 0);

    // Tiny calligraphic icon badge for heals/dodges/guardian
    if (kind === 'crit') {
      ctx.font = resolveCanvasFont(opts.getCanvasFont, opts.game, Math.max(10, Math.round(size * 0.45)), 900, false);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.5;
      const leftX = -ctx.measureText(displayText).width * 0.72 - 12;
      ctx.strokeText('✦', leftX, -size * 0.25);
      ctx.fillStyle = '#fef08a';
      ctx.fillText('✦', leftX, -size * 0.25);
    }

    ctx.restore();
    return true;
  }

  function updateHpTrailRecord(enemy, hpPct, dt, frameSeq, clockNow) {
    let rec = sharedHpTrails.get(enemy);
    if (!rec) {
      rec = {
        trailPct: hpPct,
        lastPct: hpPct,
        holdTimer: 0,
        lastFrame: frameSeq,
        lastClock: clockNow
      };
      sharedHpTrails.set(enemy, rec);
      return rec;
    }
    if (hpPct < rec.lastPct - 0.001) {
      // Enemy just took a hit: keep trail anchored briefly so damage visibly chunks
      rec.holdTimer = HP_TRAIL_HOLD;
    } else if (hpPct > rec.trailPct) {
      rec.trailPct = hpPct;
    }
    rec.lastPct = hpPct;

    let stepDt = 0;
    if (typeof clockNow === 'number') {
      if (typeof rec.lastClock === 'number') stepDt = Math.max(0, clockNow - rec.lastClock);
      else stepDt = Math.max(0, dt);
      rec.lastClock = clockNow;
    } else if (dt > 0 && (frameSeq === undefined || rec.lastFrame !== frameSeq)) {
      rec.lastFrame = frameSeq;
      stepDt = dt;
    }

    if (stepDt > 0) {
      if (rec.holdTimer > 0) {
        const consumed = Math.min(rec.holdTimer, stepDt);
        rec.holdTimer -= consumed;
        stepDt -= consumed;
      }
      if (stepDt > 0 && rec.trailPct > hpPct) {
        rec.trailPct = Math.max(hpPct, rec.trailPct - stepDt * HP_TRAIL_DRAIN_SPEED);
      }
    }
    return rec;
  }

  function renderEnemyHealthBar(ctx, enemy, barW, opts = {}) {
    if (!ctx || !enemy || enemy.isDying) return false;
    const maxHp = Math.max(1, Number(enemy.maxHp) || 1);
    const hpPct = clamp((Number(enemy.hp) || 0) / maxHp, 0, 1);
    const isBoss = !!enemy.isBoss;
    const isElite = !isBoss && ((Number(enemy.radius) || 0) >= 38);
    const w = Math.max(isBoss ? 88 : (isElite ? 66 : 44), Number(barW) || ((enemy.radius || 24) * 2));
    const h = isBoss ? 10 : (isElite ? 8 : 6.5);
    const x = -w / 2;
    const y = opts.y !== undefined ? opts.y : (-(enemy.radius || 24) - (isBoss ? 22 : 16));
    const dt = opts.paused ? 0 : Math.max(0, Number(opts.dt) || 0);
    const clockNow = opts.paused ? undefined : opts.clock;
    const rec = updateHpTrailRecord(enemy, hpPct, dt, opts.frameSeq, clockNow);
    const isChunking = rec.trailPct > hpPct + 0.015;

    ctx.save();

    // Subtle dark drop halo for contrast over light courtyard tiles
    ctx.fillStyle = 'rgba(6, 4, 12, 0.72)';
    roundedRectPath(ctx, x - 2, y - 2, w + 4, h + 4, 4);
    ctx.fill();

    // Inner recessed lacquer trough
    ctx.fillStyle = '#18101c';
    roundedRectPath(ctx, x, y, w, h, 2.5);
    ctx.fill();

    // Clip bar interior for clean rounded fills
    ctx.save();
    roundedRectPath(ctx, x, y, w, h, 2.5);
    ctx.clip();

    // Delayed white-gold damage-drain trail bar
    if (isChunking) {
      const trailGrad = ctx.createLinearGradient(x, y, x, y + h);
      trailGrad.addColorStop(0, '#ffffff');
      trailGrad.addColorStop(0.55, '#fde68a');
      trailGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = trailGrad;
      ctx.fillRect(x, y, w * clamp(rec.trailPct, 0, 1), h);
    }

    // Active HP fill gradient
    if (hpPct > 0) {
      const fillGrad = ctx.createLinearGradient(x, y, x, y + h);
      if (enemy.isAlly) {
        fillGrad.addColorStop(0, '#bbf7d0');
        fillGrad.addColorStop(0.45, '#4ade80');
        fillGrad.addColorStop(1, '#15803d');
      } else if (isBoss) {
        fillGrad.addColorStop(0, '#fde047');
        fillGrad.addColorStop(0.32, '#f97316');
        fillGrad.addColorStop(1, '#991b1b');
      } else if (isElite) {
        fillGrad.addColorStop(0, '#fed7aa');
        fillGrad.addColorStop(0.4, '#ea580c');
        fillGrad.addColorStop(1, '#7c2d12');
      } else {
        fillGrad.addColorStop(0, '#fca5a5');
        fillGrad.addColorStop(0.42, '#ef4444');
        fillGrad.addColorStop(1, '#7f1d1d');
      }
      ctx.fillStyle = fillGrad;
      ctx.fillRect(x, y, w * hpPct, h);

      // Subtle glossy top highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.fillRect(x, y, w * hpPct, Math.max(1.2, h * 0.32));
    }

    // Boss phase tick marks (and elite half-mark)
    if (isBoss) {
      const ticks = enemy.isBuddhaBoss
        ? [enemy.typeKey === 'campaign_buddha' ? 0.5 : 0.08]
        : (enemy.isFinalBoss ? [0.25, 0.5, 0.75] : [0.5]);
      ctx.fillStyle = 'rgba(12, 6, 16, 0.85)';
      for (const pct of ticks) {
        const tx = Math.round(x + w * pct);
        ctx.fillRect(tx - 1, y, 2, h);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.8)';
        ctx.fillRect(tx - 0.5, y, 1, h * 0.55);
        ctx.fillStyle = 'rgba(12, 6, 16, 0.85)';
      }
    } else if (isElite) {
      const tx = Math.round(x + w * 0.5);
      ctx.fillStyle = 'rgba(10, 6, 14, 0.65)';
      ctx.fillRect(tx, y, 1, h);
    }

    ctx.restore();

    // Ink-gold frame stroke
    roundedRectPath(ctx, x - 0.5, y - 0.5, w + 1, h + 1, 3);
    ctx.strokeStyle = enemy.isAlly
      ? 'rgba(134, 239, 172, 0.75)'
      : (isBoss ? '#facc15' : (isElite ? '#fbbf24' : 'rgba(220, 195, 160, 0.52)'));
    ctx.lineWidth = isBoss || isElite ? 1.4 : 1;
    ctx.stroke();

    // Crisp side status pips (burn / freeze / Third Eye mark)
    let pipX = x + w + 6;
    const pipY = y + h / 2;
    const pips = [];
    if (enemy.burnTimer > 0) pips.push('#fb923c');
    if (enemy.freezeTimer > 0) pips.push('#38bdf8');
    if (enemy.judgmentMarkTimer > 0) pips.push('#93c5fd');
    if (enemy.stunTimer > 0) pips.push('#fde047');
    for (const col of pips) {
      ctx.fillStyle = '#0f0a14';
      ctx.fillRect(pipX - 3.5, pipY - 3.5, 7, 7);
      ctx.fillStyle = col;
      ctx.fillRect(pipX - 2, pipY - 2, 4, 4);
      pipX += 8;
    }

    ctx.restore();
    return true;
  }

  function install(env = {}) {
    registerAssets();

    const Player = env.Player || root.Player;
    const Enemy = env.Enemy || root.Enemy;
    const FloatingText = env.FloatingText || root.FloatingText;
    const getGame = () => (typeof env.game === 'function' ? env.game() : (root.gameState || {}));
    const getPlayer = () => (typeof env.player === 'function' ? env.player() : root.player);
    const getEnemies = () => (typeof env.enemies === 'function' ? env.enemies() : (root.enemies || []));
    const isReduced = () => {
      if (typeof env.reducedMotion === 'function') return !!env.reducedMotion();
      return !!getGame().reducedMotion;
    };
    const isPausedFn = () => {
      if (typeof env.paused === 'function') return !!env.paused();
      const g = getGame();
      return !!(g.isPaused || g.dialogueActive || g.rewardSelectionActive || g.bossOutcomeActive);
    };
    const isHitStopFn = () => {
      if (typeof env.inHitStop === 'function') return !!env.inHitStop();
      return false;
    };

    let paused = isPausedFn();
    let simDt = 0;
    let frameSeq = 0;
    let clock = 0;

    // Directional camera recoil spring state
    const cam = { x: 0, y: 0, vx: 0, vy: 0, shiver: 0, shiverTime: 0 };

    // Active hit-flash / squash-and-stretch entities for O(active) decay
    const activeHitEntities = new Set();

    // Active painted VFX bursts & dash dust wisps (zero procedural shapes)
    let bursts = [];
    let afterimages = [];
    let dashDustTimer = 0;

    // Combo momentum tracking
    let comboStreak = 0;
    let comboTimer = 0;
    let comboPulse = 0;

    // Boss entrance / phase tracking
    let seenBosses = new WeakSet();
    let bossPhases = new WeakMap();
    let bossBanner = null; // { text, color, timer, duration, isPhase }
    let wallVelTrack = new WeakMap();

    // DOM boss bar delayed drain trail state
    let hudBossTrailPct = 100;
    let hudBossLastPct = 100;
    let hudBossHold = 0;

    // 120ms responsive input buffer
    let bufferedAction = null; // { action, timer, token, comboMove }
    let consumingBuffer = false;

    function clearBuffer() {
      bufferedAction = null;
    }

    function bufferInput(action, meta = {}) {
      if (paused) return false;
      const g = getGame();
      if (!g.hasStarted) return false;
      if (action !== 'melee' && action !== 'special' && action !== 'right' && action !== 'dash' && action !== 'cast') {
        return false;
      }
      bufferedAction = {
        action,
        timer: INPUT_BUFFER_WINDOW,
        token: meta.token || (action === 'right' ? 'R' : 'L'),
        comboMove: meta.comboMove || null
      };
      return true;
    }

    function canExecuteActionNow(p, action) {
      if (!p || paused || isHitStopFn()) return false;
      if (p.isDashing || p.isAttacking || p.isCastingSpell || p.isSpecialActive) return false;
      if (action === 'melee') return (p.attackCooldown || 0) <= 0;
      if (action === 'dash') return (p.dashCharges || 0) > 0 || !!(p.hasActiveFormSkill && p.hasActiveFormSkill('roc_supreme'));
      if (action === 'special') return (p.specialCooldown || 0) <= 0;
      if (action === 'right') {
        return getGame().playableHero === 'erlang' ? (p.houndCooldown || 0) <= 0 : (p.specialCooldown || 0) <= 0;
      }
      if (action === 'cast') return (p.castCooldown || 0) <= 0;
      return false;
    }

    function flushBufferedInput() {
      if (!bufferedAction || consumingBuffer || paused) return false;
      const g = getGame();
      const p = getPlayer();
      if (!g.hasStarted || !p) {
        clearBuffer();
        return false;
      }
      if (!canExecuteActionNow(p, bufferedAction.action)) return false;

      const req = bufferedAction;
      bufferedAction = null;
      consumingBuffer = true;
      try {
        if (req.action === 'dash' && typeof p.performDash === 'function') {
          p.performDash();
        } else if (req.action === 'special' && typeof p.performQSkill === 'function') {
          p.performQSkill();
        } else if (req.action === 'right' && typeof p.performRightClickSkill === 'function') {
          p.performRightClickSkill();
        } else if (req.action === 'cast' && typeof p.performCast === 'function') {
          p.performCast();
        } else if (req.action === 'melee' && typeof p.handleCombatInput === 'function') {
          p.handleCombatInput(req.token || 'L');
        }
        return true;
      } finally {
        consumingBuffer = false;
      }
    }

    function addRecoil(angle, strength = 1, isHeavy = false) {
      if (paused || isReduced()) {
        cam.x = 0; cam.y = 0; cam.vx = 0; cam.vy = 0; cam.shiver = 0;
        return;
      }
      const mag = clamp(Number(strength) || 0, 0, 3.5);
      const kick = (isHeavy ? 155 : 92) * mag;
      cam.vx += Math.cos(angle) * kick;
      cam.vy += Math.sin(angle) * kick;
      if (isHeavy) {
        cam.shiver = Math.max(cam.shiver, clamp(mag * 1.45, 0, 3.2));
      } else {
        cam.shiver = Math.max(cam.shiver, clamp(mag * 0.55, 0, 1.5));
      }
    }

    function punchCamera(angle, strength = 1.6, shiver = 2.4) {
      if (paused || isReduced()) {
        cam.x = 0; cam.y = 0; cam.vx = 0; cam.vy = 0; cam.shiver = 0;
        return;
      }
      addRecoil(angle, strength, true);
      cam.shiver = Math.max(cam.shiver, clamp(shiver, 0, 3.5));
    }

    function getCameraOffset() {
      if (paused || isReduced()) return { x: 0, y: 0 };
      let sx = 0;
      let sy = 0;
      if (cam.shiver > 0.05) {
        sx = Math.sin(cam.shiverTime * 197) * cam.shiver;
        sy = Math.cos(cam.shiverTime * 233) * cam.shiver;
      }
      return {
        x: clamp(cam.x + sx, -MAX_CAM_OFFSET, MAX_CAM_OFFSET),
        y: clamp(cam.y + sy, -MAX_CAM_OFFSET, MAX_CAM_OFFSET)
      };
    }

    function recordBurst(kind, x, y, opts = {}) {
      if (paused) return false;
      const reduced = isReduced();
      if (reduced && opts.optional) return false;
      if (bursts.length >= MAX_BURSTS) bursts.shift();
      const duration = opts.duration || (kind === 'seal' ? 0.58 : (kind === 'crit' ? 0.30 : 0.36));
      bursts.push({
        kind: BURST_CELLS[kind] ? kind : 'crit',
        x,
        y,
        age: 0,
        duration,
        startSize: opts.startSize || (kind === 'seal' ? 76 : (kind === 'crit' ? 38 : 34)),
        endSize: opts.endSize || (kind === 'seal' ? 230 : (kind === 'crit' ? 128 : 96)),
        angle: opts.angle !== undefined ? opts.angle : ((bursts.length * 0.85) % (Math.PI * 2)),
        spin: reduced ? 0 : (opts.spin !== undefined ? opts.spin : (kind === 'seal' ? 1.15 : 0.55)),
        alpha: opts.alpha !== undefined ? opts.alpha : (reduced ? 0.6 : 0.96),
        composite: opts.composite || (kind === 'seal' ? 'source-over' : 'lighter')
      });
      return true;
    }

    function recordHit(entity, strength = 1, isCrit = false, angle = 0) {
      if (!entity || paused) return;
      const s = clamp(Number(strength) || 1, 0.3, 2.5);
      const reduced = isReduced();
      let meta = sharedHitMeta.get(entity);
      if (!meta) {
        meta = { scaleX: 1, scaleY: 1, flash: 0, offsetX: 0, offsetY: 0 };
        sharedHitMeta.set(entity, meta);
      }
      meta.flash = Math.max(meta.flash, isCrit ? 1.0 : clamp(0.68 + s * 0.14, 0.55, 0.95));
      if (!reduced) {
        const deform = clamp((isCrit ? 0.24 : 0.15) * s, 0.08, 0.28);
        // Directional squash along blow axis, stretch perpendicular
        const horizontal = Math.abs(Math.cos(angle)) >= Math.abs(Math.sin(angle));
        if (horizontal) {
          meta.scaleX = clamp(1 - deform, 0.76, 1.32);
          meta.scaleY = clamp(1 + deform * 0.9, 0.76, 1.32);
        } else {
          meta.scaleX = clamp(1 + deform * 0.9, 0.76, 1.32);
          meta.scaleY = clamp(1 - deform, 0.76, 1.32);
        }
        const jolt = clamp((isCrit ? 6 : 3.5) * s, 1, 7);
        meta.offsetX = Math.cos(angle) * jolt;
        meta.offsetY = Math.sin(angle) * jolt;
      }
      activeHitEntities.add(entity);

      // Update combo momentum when player damages a hostile enemy
      if (!entity.isAlly && entity !== getPlayer()) {
        comboStreak++;
        comboTimer = COMBO_STREAK_WINDOW;
        comboPulse = Math.min(1, isCrit ? 1 : 0.65);

        if (isCrit) {
          recordBurst('crit', entity.x, entity.y, {
            startSize: 42,
            endSize: entity.isBoss ? 156 : 122,
            duration: 0.30,
            angle
          });
          addRecoil(angle, entity.isBoss ? 1.6 : 1.1, true);
        } else {
          addRecoil(angle, 0.42 * s, false);
        }
      }
    }

    function getTransform(entity) {
      const meta = entity && sharedHitMeta.get(entity);
      if (!meta) return { scaleX: 1, scaleY: 1, flash: 0, offsetX: 0, offsetY: 0 };
      return {
        scaleX: meta.scaleX,
        scaleY: meta.scaleY,
        flash: meta.flash,
        offsetX: meta.offsetX,
        offsetY: meta.offsetY
      };
    }

    function recordHeal(target, amount = 0) {
      const who = target || getPlayer();
      if (!who || paused) return;
      recordBurst('heal', who.x, who.y - 6, {
        startSize: 30,
        endSize: 92 + clamp(amount * 0.6, 0, 40),
        duration: 0.44,
        composite: 'source-over',
        alpha: 0.88
      });
    }

    function recordDodge(target, isPerfect = false) {
      const who = target || getPlayer();
      if (!who || paused) return;
      recordBurst('dodge', who.x, who.y, {
        startSize: isPerfect ? 34 : 26,
        endSize: isPerfect ? 124 : 74,
        duration: isPerfect ? 0.36 : 0.24,
        alpha: isPerfect ? 0.96 : 0.60,
        optional: !isPerfect
      });
      if (isPerfect) punchCamera(0, 0.9, 1.8);
    }

    function recordPerfectDodge(target) {
      recordDodge(target, true);
    }

    function recordWallImpact(entity, side, speed = 220) {
      if (!entity || paused || isReduced()) return;
      const intensity = clamp(speed / 300, 0.45, 1.4);
      const angle = side === 'left' ? 0 : (side === 'right' ? Math.PI : (side === 'top' ? Math.PI / 2 : -Math.PI / 2));
      addRecoil(angle, 0.65 * intensity, intensity > 1.0);
      recordBurst('dodge', entity.x, entity.y, {
        startSize: 24,
        endSize: 64 * intensity,
        duration: 0.22,
        alpha: 0.72,
        optional: true
      });
      // Notify elements/world FX hooks when exposed by sibling modules
      const nano = getNano();
      if (nano && nano.hooks && nano.hooks.elements && typeof nano.hooks.elements.spawnDust === 'function') {
        nano.hooks.elements.spawnDust(entity.x, entity.y + 8, intensity);
      } else if (typeof env.spawnDust === 'function') {
        env.spawnDust(entity.x, entity.y + 8);
      }
    }

    function onDashStart(p) {
      if (!p || paused || isReduced()) return;
      dashDustTimer = 0;
      const dirX = (p.dashTargetX || p.x) - p.x;
      const dirY = (p.dashTargetY || p.y) - p.y;
      const dashAngle = Math.hypot(dirX, dirY) > 1 ? Math.atan2(dirY, dirX) : (p.attackAngle || 0);
      addRecoil(dashAngle + Math.PI, 0.36, false);
      const nano = getNano();
      if (nano && nano.hooks && nano.hooks.elements && typeof nano.hooks.elements.spawnDust === 'function') {
        nano.hooks.elements.spawnDust(p.x, p.y + 12, 0.8);
      } else if (typeof env.spawnDust === 'function') {
        env.spawnDust(p.x, p.y + 12);
      }
      if (nano && nano.hooks && nano.hooks.slashes && typeof nano.hooks.slashes.spawnTrail === 'function') {
        nano.hooks.slashes.spawnTrail(p.x, p.y, dashAngle);
      }
    }

    function onBossSpawn(boss) {
      if (!boss || paused) return;
      seenBosses.add(boss);
      bossPhases.set(boss, boss.phase || 1);
      recordBurst('seal', boss.x, boss.y, {
        startSize: 96,
        endSize: Math.max(250, (boss.radius || 64) * 3.8),
        duration: 0.72,
        composite: 'source-over',
        alpha: 0.92
      });
      punchCamera(Math.PI / 2, 1.8, 2.8);
      const p = getPlayer();
      const label = boss.nameEn && getGame().language === 'en' ? boss.nameEn : (boss.name || '');
      bossBanner = {
        text: label,
        color: '#fde047',
        timer: 1.55,
        duration: 1.55,
        isPhase: false,
        x: p ? p.x : boss.x,
        y: p ? p.y : boss.y
      };
    }

    function onBossPhase(boss, phase = 2) {
      if (!boss || paused) return;
      seenBosses.add(boss);
      bossPhases.set(boss, phase);
      recordBurst('seal', boss.x, boss.y, {
        startSize: 108,
        endSize: Math.max(290, (boss.radius || 75) * 4.2),
        duration: 0.82,
        composite: 'source-over',
        alpha: 0.98
      });
      recordBurst('crit', boss.x, boss.y, {
        startSize: 68,
        endSize: Math.max(210, (boss.radius || 75) * 3.0),
        duration: 0.45,
        alpha: 0.92
      });
      punchCamera(Math.PI / 2, 2.6, 3.4);
      const isEn = getGame().language === 'en';
      bossBanner = {
        text: isEn ? `PHASE ${phase} · AWAKENED` : `第二形态 · 法相觉醒`,
        color: '#fb7185',
        timer: 1.45,
        duration: 1.45,
        isPhase: true
      };
    }

    function reset() {
      cam.x = 0; cam.y = 0; cam.vx = 0; cam.vy = 0; cam.shiver = 0; cam.shiverTime = 0;
      for (const entity of activeHitEntities) sharedHitMeta.delete(entity);
      activeHitEntities.clear();
      bursts = [];
      afterimages = [];
      dashDustTimer = 0;
      comboStreak = 0;
      comboTimer = 0;
      comboPulse = 0;
      bossBanner = null;
      seenBosses = new WeakSet();
      bossPhases = new WeakMap();
      wallVelTrack = new WeakMap();
      hudBossTrailPct = 100;
      hudBossLastPct = 100;
      hudBossHold = 0;
      simDt = 0;
      clearBuffer();
    }

    function setPaused(val) {
      const next = !!val;
      if (paused !== next) {
        paused = next;
        if (paused) {
          simDt = 0;
          cam.x = 0; cam.y = 0; cam.vx = 0; cam.vy = 0; cam.shiver = 0;
          clearBuffer();
        }
      }
    }

    function tickHitStop(rawDt) {
      if (paused || isReduced()) return;
      const dt = clamp(Number(rawDt) || 0, 0, 0.05);
      cam.shiverTime += dt;
      cam.shiver = Math.max(0, cam.shiver - dt * 6);
    }

    function tick(rawDt) {
      if (paused || isPausedFn()) return;
      const dt = clamp(Number(rawDt) || 0, 0, 0.05);
      if (dt <= 0) return;
      simDt = dt;
      frameSeq++;
      clock += dt;

      // 1. Directional camera spring decay
      if (isReduced()) {
        cam.x = 0; cam.y = 0; cam.vx = 0; cam.vy = 0; cam.shiver = 0;
      } else {
        const ax = -SPRING_STIFFNESS * cam.x - SPRING_DAMPING * cam.vx;
        const ay = -SPRING_STIFFNESS * cam.y - SPRING_DAMPING * cam.vy;
        cam.vx += ax * dt;
        cam.vy += ay * dt;
        cam.x += cam.vx * dt;
        cam.y += cam.vy * dt;
        if (Math.abs(cam.x) < 0.04 && Math.abs(cam.vx) < 0.2) { cam.x = 0; cam.vx = 0; }
        if (Math.abs(cam.y) < 0.04 && Math.abs(cam.vy) < 0.2) { cam.y = 0; cam.vy = 0; }
        cam.shiverTime += dt;
        cam.shiver = Math.max(0, cam.shiver - dt * 11.5);
      }

      // 2. Hit-flash & squash-stretch decay
      for (const entity of activeHitEntities) {
        const meta = sharedHitMeta.get(entity);
        if (!meta) { activeHitEntities.delete(entity); continue; }
        meta.flash = Math.max(0, meta.flash - dt * HIT_FLASH_DECAY);
        const lerp = Math.min(1, dt * SQUASH_DECAY);
        meta.scaleX += (1 - meta.scaleX) * lerp;
        meta.scaleY += (1 - meta.scaleY) * lerp;
        meta.offsetX += (0 - meta.offsetX) * lerp;
        meta.offsetY += (0 - meta.offsetY) * lerp;
        if (
          meta.flash <= 0.01 &&
          Math.abs(meta.scaleX - 1) < 0.005 &&
          Math.abs(meta.scaleY - 1) < 0.005 &&
          Math.abs(meta.offsetX) < 0.1 &&
          Math.abs(meta.offsetY) < 0.1
        ) {
          meta.flash = 0; meta.scaleX = 1; meta.scaleY = 1; meta.offsetX = 0; meta.offsetY = 0;
          activeHitEntities.delete(entity);
        }
      }

      // 3. Combo momentum window
      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) {
          comboTimer = 0;
          comboStreak = 0;
        }
      }
      if (comboPulse > 0) comboPulse = Math.max(0, comboPulse - dt * 3.2);

      // 4. Painted bursts update
      for (let i = bursts.length - 1; i >= 0; i--) {
        bursts[i].age += dt;
        if (bursts[i].age >= bursts[i].duration) bursts.splice(i, 1);
      }

      // 5. Dash afterimage wisps
      const p = getPlayer();
      if (p && p.isDashing && !isReduced()) {
        dashDustTimer -= dt;
        if (dashDustTimer <= 0) {
          dashDustTimer = 0.045;
          if (afterimages.length >= MAX_AFTERIMAGES) afterimages.shift();
          afterimages.push({
            x: p.x,
            y: p.y + 8,
            age: 0,
            duration: 0.24,
            angle: clock * 2.5 + afterimages.length,
            size: 38
          });
        }
      }
      for (let i = afterimages.length - 1; i >= 0; i--) {
        afterimages[i].age += dt;
        if (afterimages[i].age >= afterimages[i].duration) afterimages.splice(i, 1);
      }

      // 6. Auto-detect boss spawn, phase shifts, and enemy wall slams
      const list = getEnemies();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e || !e.alive || e.isDying) continue;
        if (e.isBoss && !e.isSubdued) {
          if (!seenBosses.has(e)) {
            onBossSpawn(e);
          } else {
            const prevPhase = bossPhases.get(e) || 1;
            const curPhase = e.phase || 1;
            if (curPhase > prevPhase) onBossPhase(e, curPhase);
          }
        }
        // Knockback wall-impact detection
        const kbSpeed = Math.hypot(e.knockbackX || 0, e.knockbackY || 0);
        const prev = wallVelTrack.get(e);
        if (prev && prev.kbSpeed > 150) {
          if (e.x <= -ARENA_HALF_W + WALL_EPS && prev.x > -ARENA_HALF_W + WALL_EPS) recordWallImpact(e, 'left', prev.kbSpeed);
          else if (e.x >= ARENA_HALF_W - WALL_EPS && prev.x < ARENA_HALF_W - WALL_EPS) recordWallImpact(e, 'right', prev.kbSpeed);
          if (e.y <= -ARENA_HALF_H + WALL_EPS && prev.y > -ARENA_HALF_H + WALL_EPS) recordWallImpact(e, 'top', prev.kbSpeed);
          else if (e.y >= ARENA_HALF_H - WALL_EPS && prev.y < ARENA_HALF_H - WALL_EPS) recordWallImpact(e, 'bottom', prev.kbSpeed);
        }
        if (prev) {
          prev.x = e.x; prev.y = e.y; prev.kbSpeed = kbSpeed;
        } else {
          wallVelTrack.set(e, { x: e.x, y: e.y, kbSpeed });
        }
      }

      // 7. Boss entrance / phase banner countdown
      if (bossBanner) {
        bossBanner.timer -= dt;
        if (bossBanner.timer <= 0) bossBanner = null;
      }

      // 8. Input buffer countdown & immediate execution when hero becomes free
      if (bufferedAction) {
        bufferedAction.timer -= dt;
        if (!flushBufferedInput() && bufferedAction && bufferedAction.timer <= 0) {
          bufferedAction = null;
        }
      }

      // 9. DOM boss HP bar delayed trail decay
      if (hudBossHold > 0) hudBossHold = Math.max(0, hudBossHold - dt);
      else if (hudBossTrailPct > hudBossLastPct) {
        hudBossTrailPct = Math.max(hudBossLastPct, hudBossTrailPct - dt * 52);
      }
    }

    function updateBossBarTrail(bossBarFillEl, pct) {
      if (!bossBarFillEl || !bossBarFillEl.parentElement) return;
      const cur = clamp(Number(pct) || 0, 0, 100);
      if (cur < hudBossLastPct - 0.1) hudBossHold = HP_TRAIL_HOLD;
      else if (cur > hudBossTrailPct) hudBossTrailPct = cur;
      hudBossLastPct = cur;

      let trailEl = bossBarFillEl.parentElement.querySelector('.nano-boss-trail');
      if (!trailEl) {
        trailEl = root.document && root.document.createElement ? root.document.createElement('div') : null;
        if (trailEl) {
          trailEl.className = 'nano-boss-trail';
          trailEl.style.cssText = 'position:absolute;inset:0 auto 0 0;height:100%;background:linear-gradient(180deg,#fff,#fde68a,#f59e0b);pointer-events:none;z-index:0;border-radius:inherit;transition:none;';
          bossBarFillEl.style.position = bossBarFillEl.style.position || 'relative';
          bossBarFillEl.style.zIndex = bossBarFillEl.style.zIndex || '1';
          bossBarFillEl.parentElement.style.position = bossBarFillEl.parentElement.style.position || 'relative';
          bossBarFillEl.parentElement.insertBefore(trailEl, bossBarFillEl);
        }
      }
      if (trailEl) trailEl.style.width = `${hudBossTrailPct}%`;
    }

    function drawHeroMomentum(ctx, playerObj) {
      const p = playerObj || getPlayer();
      if (!ctx || !p) return false;
      const jc = root.journeyCombat;
      const rhythmCount = jc && typeof jc.getState === 'function' ? (jc.getState().rhythm || 0) : 0;
      const finisherReady = rhythmCount >= 2 || (p.comboStep === 1 && !!p.comboInputSequence);
      if (!finisherReady && comboStreak < 5 && comboPulse <= 0.05) return false;

      const reduced = isReduced();
      const pulse = reduced ? 1 : (1 + Math.sin(clock * 11) * 0.10);
      const radius = finisherReady ? 78 * pulse : (58 + Math.min(20, comboStreak)) * pulse;
      const alpha = finisherReady ? 0.56 : clamp(0.20 + comboPulse * 0.25, 0, 0.48);

      ctx.save();
      ctx.translate(p.x, p.y + 8);
      ctx.scale(1, 0.52);
      drawSpriteCell(ctx, finisherReady ? 'crit' : 'dodge', 0, 0, radius, {
        alpha,
        angle: reduced ? 0 : clock * (finisherReady ? 1.8 : 0.7),
        composite: 'lighter'
      });
      ctx.restore();
      return true;
    }

    function drawBursts(ctx) {
      if (!ctx) return false;
      let drew = false;

      // Dash afterimage painted dust wisps
      for (let i = 0; i < afterimages.length; i++) {
        const w = afterimages[i];
        const t = clamp(w.age / w.duration, 0, 1);
        const size = w.size * (0.75 + t * 0.9);
        const alpha = (1 - t) * 0.45;
        if (drawSpriteCell(ctx, 'dodge', w.x, w.y, size, {
          angle: w.angle + t * 0.9,
          alpha,
          composite: 'lighter'
        })) drew = true;
      }

      // Active impact/seal/heal/dodge bursts
      for (let i = 0; i < bursts.length; i++) {
        const b = bursts[i];
        const t = clamp(b.age / b.duration, 0, 1);
        const easeOut = 1 - Math.pow(1 - t, 3);
        const size = b.startSize + (b.endSize - b.startSize) * easeOut;
        const alpha = b.alpha * (t < 0.18 ? (t / 0.18) : (1 - (t - 0.18) / 0.82));
        if (drawSpriteCell(ctx, b.kind, b.x, b.y, size, {
          angle: b.angle + b.spin * b.age,
          alpha: clamp(alpha, 0, 1),
          composite: b.composite
        })) drew = true;
      }
      return drew;
    }

    function drawScreenOverlay(ctx, viewW, viewH) {
      if (!ctx || !bossBanner || !viewW || !viewH) return false;
      const elapsed = bossBanner.duration - bossBanner.timer;
      const t = clamp(elapsed / bossBanner.duration, 0, 1);
      const fadeIn = clamp(t / 0.15, 0, 1);
      const fadeOut = clamp((1 - t) / 0.28, 0, 1);
      const alpha = Math.min(fadeIn, fadeOut);
      const reduced = isReduced();
      const cx = viewW * 0.5;
      const cy = Math.min(viewH * 0.24, 210);

      ctx.save();
      ctx.globalAlpha = alpha * (bossBanner.isPhase ? 0.95 : 0.88);
      // Imperial vermilion-gold seal flash emblem behind title
      const sealSize = reduced ? 132 : (112 + (1 - Math.pow(1 - fadeIn, 3)) * 34 + t * 18);
      drawSpriteCell(ctx, 'seal', cx, cy, sealSize, {
        angle: reduced ? 0 : elapsed * 0.55,
        alpha: alpha * 0.82
      });

      if (bossBanner.text) {
        const fontSize = Math.min(28, Math.max(18, Math.round(viewW * 0.025)));
        ctx.font = resolveCanvasFont(env.getCanvasFont, getGame(), fontSize, 900, true);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1b0704';
        ctx.lineWidth = 6;
        ctx.strokeText(bossBanner.text, cx, cy);
        const grad = ctx.createLinearGradient(cx, cy - fontSize * 0.6, cx, cy + fontSize * 0.6);
        grad.addColorStop(0, '#fffbeb');
        grad.addColorStop(0.5, bossBanner.color);
        grad.addColorStop(1, '#ea580c');
        ctx.fillStyle = grad;
        ctx.fillText(bossBanner.text, cx, cy);
      }
      ctx.restore();
      return true;
    }

    function drawFloatingText(ctx, ft) {
      return renderFloatingText(ctx, ft, {
        reducedMotion: isReduced(),
        getCanvasFont: env.getCanvasFont,
        game: getGame()
      });
    }

    function drawEnemyHealthBar(ctx, enemy, barW, opts) {
      return renderEnemyHealthBar(ctx, enemy, barW, {
        paused: paused || isPausedFn(),
        dt: simDt,
        frameSeq,
        clock,
        ...(opts || {})
      });
    }

    // Non-destructive prototype hooks on Player / Enemy / FloatingText
    const installedProtos = [];
    if (Player && Player.prototype && !Player.prototype.__nanoGameplayWrapped) {
      Player.prototype.__nanoGameplayWrapped = true;

      if (typeof Player.prototype.resetForRun === 'function') {
        const origReset = Player.prototype.resetForRun;
        Player.prototype.resetForRun = function (...args) {
          reset();
          return origReset.apply(this, args);
        };
      }

      if (typeof Player.prototype.performDash === 'function') {
        const origDash = Player.prototype.performDash;
        Player.prototype.performDash = function (...args) {
          const wasDashing = this.isDashing;
          const res = origDash.apply(this, args);
          if (!wasDashing && this.isDashing) onDashStart(this);
          return res;
        };
      }

      if (typeof Player.prototype.requestDash === 'function') {
        const origReqDash = Player.prototype.requestDash;
        Player.prototype.requestDash = function (...args) {
          if (isHitStopFn() && !this.isDashing) bufferInput('dash');
          return origReqDash.apply(this, args);
        };
      }

      if (typeof Player.prototype.performQSkill === 'function') {
        const origQ = Player.prototype.performQSkill;
        Player.prototype.performQSkill = function (...args) {
          if (!consumingBuffer && (this.isDashing || this.isAttacking || this.isCastingSpell || this.isSpecialActive || isHitStopFn() || ((this.specialCooldown || 0) > 0 && (this.specialCooldown || 0) <= INPUT_BUFFER_WINDOW))) {
            bufferInput('special');
          }
          return origQ.apply(this, args);
        };
      }

      if (typeof Player.prototype.performCast === 'function') {
        const origCast = Player.prototype.performCast;
        Player.prototype.performCast = function (...args) {
          if (!consumingBuffer && (this.isDashing || this.isAttacking || this.isCastingSpell || this.isSpecialActive || isHitStopFn() || ((this.castCooldown || 0) > 0 && (this.castCooldown || 0) <= INPUT_BUFFER_WINDOW))) {
            bufferInput('cast');
          }
          return origCast.apply(this, args);
        };
      }

      if (typeof Player.prototype.handleCombatInput === 'function') {
        const origCombatInput = Player.prototype.handleCombatInput;
        Player.prototype.handleCombatInput = function (token, ...rest) {
          // Only buffer unchained right-click skill; 'L' is already queued by Player.combatInputQueue
          if (!consumingBuffer && token === 'R' && !this.comboInputSequence) {
            if (this.isDashing || this.isAttacking || this.isCastingSpell || this.isSpecialActive || isHitStopFn()) {
              bufferInput('right', { token: 'R' });
            }
          }
          return origCombatInput.call(this, token, ...rest);
        };
      }

      if (typeof Player.prototype.healFromDamage === 'function') {
        const origHeal = Player.prototype.healFromDamage;
        Player.prototype.healFromDamage = function (...args) {
          const gained = origHeal.apply(this, args);
          if (gained >= 2) recordHeal(this, gained);
          return gained;
        };
      }

      installedProtos.push('Player');
    }

    if (FloatingText && FloatingText.prototype && !FloatingText.prototype.__nanoGameplayWrapped && env.patchFloatingText !== false) {
      FloatingText.prototype.__nanoGameplayWrapped = true;
      FloatingText.prototype.draw = function (ctx) {
        return drawFloatingText(ctx, this);
      };
      installedProtos.push('FloatingText');
    }

    if (Enemy && Enemy.prototype && !Enemy.prototype.__nanoGameplayWrapped && env.patchEnemyTakeDamage === true) {
      Enemy.prototype.__nanoGameplayWrapped = true;
      const origTake = Enemy.prototype.takeDamage;
      if (typeof origTake === 'function') {
        Enemy.prototype.takeDamage = function (amount, isCrit, forceKnockdown) {
          const prevPhase = this.phase || 1;
          const prevHp = this.hp;
          const res = origTake.apply(this, arguments);
          if (this.hp < prevHp) {
            const p = getPlayer();
            const angle = p ? Math.atan2(this.y - p.y, this.x - p.x) : 0;
            const strength = isCrit ? 1.45 : (forceKnockdown ? 1.15 : 0.85);
            recordHit(this, strength, !!isCrit, angle);
            if (this.isBoss && (this.phase || 1) > prevPhase) {
              onBossPhase(this, this.phase);
            }
          }
          return res;
        };
      }
      installedProtos.push('Enemy');
    }

    const controller = {
      VERSION,
      install,
      tick,
      tickHitStop,
      setPaused,
      reset,
      bufferInput,
      clearBuffer,
      getCameraOffset,
      addRecoil,
      punchCamera,
      recordHit,
      getTransform,
      recordBurst,
      recordHeal,
      recordDodge,
      recordPerfectDodge,
      recordWallImpact,
      onDashStart,
      onBossSpawn,
      onBossPhase,
      drawBursts,
      drawHeroMomentum,
      drawFloatingText,
      drawEnemyHealthBar,
      drawScreenOverlay,
      updateBossBarTrail,
      getState: () => ({
        paused,
        comboStreak,
        comboTimer,
        activeBursts: bursts.length,
        activeAfterimages: afterimages.length,
        bufferedAction: bufferedAction ? bufferedAction.action : null,
        camOffset: getCameraOffset(),
        hasBossBanner: !!bossBanner,
        installedProtos: installedProtos.slice()
      })
    };

    const nano = getNano();
    if (nano && nano.hooks) {
      nano.hooks.gameplay = controller;
    }
    return controller;
  }

  registerAssets();

  const api = {
    VERSION,
    ASSET_KEY,
    ASSET_SRC,
    BURST_CELLS,
    INPUT_BUFFER_WINDOW,
    install,
    drawFloatingText: (ctx, ft, opts) => renderFloatingText(ctx, ft, opts),
    drawEnemyHealthBar: (ctx, enemy, barW, opts) => renderEnemyHealthBar(ctx, enemy, barW, opts)
  };

  if (root.NanoAssets && root.NanoAssets.hooks) {
    root.NanoAssets.hooks.gameplay = api;
  }
  root.NanoGameplay = api;
})(globalThis);
