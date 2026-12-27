/* Pure Web Audio Chinese pentatonic sound design, layered combat SFX enhancers,
   and zero-fatigue biome ambience for Journey to the West.
   Zero external audio fetches, zero direct destination routing, strict
   mute/pause/hidden/volume guards, and full node cleanup on ended. */
(function (root) {
  'use strict';

  const VERSION = '1.0.0';
  const MAX_VOICES = 32;

  // D-major pentatonic (bright mythic Journey to the West palette).
  const D_MAJOR_PENT = Object.freeze([
    146.83, 164.81, 185.00, 220.00, 246.94,
    293.66, 329.63, 369.99, 440.00, 493.88,
    587.33, 659.25, 739.99, 880.00, 987.77,
    1174.66, 1318.51, 1479.98, 1760.00
  ]);

  // D-minor pentatonic (Yu mode for shadow, nether, and boss tension).
  const D_MINOR_PENT = Object.freeze([
    146.83, 174.61, 196.00, 220.00, 261.63,
    293.66, 349.23, 392.00, 440.00, 523.25,
    587.33, 698.46, 783.99, 880.00, 1046.50
  ]);

  // Inharmonic bronze bell/gong partial ratios modeled on traditional bianzhong/gong spectra.
  const BRONZE_PARTIALS = Object.freeze([1.0, 1.503, 2.021, 2.712, 3.89, 5.14]);

  const COOLDOWNS = Object.freeze({
    playStaffSwing: 0.065,
    playStaffHit: 0.045,
    playStaffSmash: 0.09,
    playDash: 0.08,
    playHoundBark: 0.14,
    playAnvilClang: 0.07,
    playBowShoot: 0.07,
    playGong: 0.25,
    playJadeChime: 0.12,
    playPeachBite: 0.15,
    playLightning: 0.08,
    playFire: 0.08,
    playAwaken: 0.35,
    comboFinisher: 0.08,
    perfectDodge: 0.18,
    guardianReady: 0.35,
    guardianTrigger: 0.22,
    bossEntrance: 0.8,
    bossPhase: 0.6,
    gateClear: 0.45,
    pickup: 0.055,
    'impact:fire': 0.065,
    'impact:thunder': 0.065,
    'impact:water': 0.07,
    'impact:frost': 0.06,
    'impact:soul': 0.075,
    'impact:wind': 0.065,
    'impact:earth': 0.08,
    'impact:default': 0.06
  });

  const BIOME_PROFILES = Object.freeze({
    mountain: {
      windFreq: 420, windQ: 1.5, windGain: 0.024,
      droneFreqA: 146.83, droneFreqB: 220.00, droneType: 'sine', droneFilter: 380, droneGain: 0.016,
      lfoRate: 0.09, lfoDepth: 110,
      moteScale: [587.33, 659.25, 739.99, 880.00, 1174.66], moteKind: 'guzheng', moteInterval: [6.5, 11.5]
    },
    celestial: {
      windFreq: 680, windQ: 2.1, windGain: 0.018,
      droneFreqA: 146.83, droneFreqB: 220.00, droneType: 'sine', droneFilter: 540, droneGain: 0.019,
      lfoRate: 0.07, lfoDepth: 140,
      moteScale: [739.99, 880.00, 987.77, 1174.66, 1318.51], moteKind: 'jade', moteInterval: [7.0, 12.5]
    },
    sea: {
      windFreq: 280, windQ: 0.9, windGain: 0.032,
      droneFreqA: 110.00, droneFreqB: 164.81, droneType: 'sine', droneFilter: 320, droneGain: 0.017,
      lfoRate: 0.14, lfoDepth: 165,
      moteScale: [440.00, 587.33, 659.25, 880.00], moteKind: 'jade', moteInterval: [6.0, 10.5]
    },
    fire: {
      windFreq: 310, windQ: 1.1, windGain: 0.028,
      droneFreqA: 98.00, droneFreqB: 146.83, droneType: 'triangle', droneFilter: 240, droneGain: 0.018,
      lfoRate: 0.11, lfoDepth: 95,
      moteScale: [293.66, 369.99, 440.00], moteKind: 'ember', moteInterval: [3.2, 6.4]
    },
    shadow: {
      windFreq: 510, windQ: 2.8, windGain: 0.022,
      droneFreqA: 146.83, droneFreqB: 174.61, droneType: 'sine', droneFilter: 360, droneGain: 0.017,
      lfoRate: 0.06, lfoDepth: 135,
      moteScale: [293.66, 349.23, 392.00, 440.00, 523.25], moteKind: 'xiao', moteInterval: [7.5, 13.0]
    },
    temple: {
      windFreq: 460, windQ: 1.9, windGain: 0.015,
      droneFreqA: 146.83, droneFreqB: 220.00, droneType: 'sine', droneFilter: 420, droneGain: 0.022,
      lfoRate: 0.05, lfoDepth: 75,
      moteScale: [293.66, 440.00, 587.33], moteKind: 'bell', moteInterval: [10.0, 16.0]
    },
    moon: {
      windFreq: 760, windQ: 2.6, windGain: 0.018,
      droneFreqA: 196.00, droneFreqB: 293.66, droneType: 'sine', droneFilter: 640, droneGain: 0.014,
      lfoRate: 0.08, lfoDepth: 150,
      moteScale: [587.33, 739.99, 880.00, 1174.66, 1479.98], moteKind: 'xiao', moteInterval: [6.8, 12.0]
    }
  });

  const WRAPPED_METHODS = [
    'playStaffSwing', 'playStaffHit', 'playStaffSmash',
    'playHoundBark', 'playAnvilClang', 'playBowShoot',
    'playGong', 'playJadeChime', 'playPeachBite',
    'playDash', 'playLightning', 'playFire', 'playAwaken'
  ];

  function wallNow() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now() * 0.001;
    }
    return Date.now() * 0.001;
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function safeDisconnect(node) {
    if (!node) return;
    try { node.disconnect(); } catch (_) {}
  }

  function safeStop(src, when) {
    if (!src) return;
    try {
      if (when !== undefined) src.stop(when);
      else src.stop();
    } catch (_) {}
  }

  function biomeProfileKey(biomeIndex) {
    const idx = Math.floor(Number(biomeIndex) || 0);
    if (idx === 3 || idx === 4 || idx === 10) return 'sea';
    if (idx === 13 || idx === 14 || idx === 15) return 'fire';
    if (idx === 11 || idx === 12 || idx === 20 || idx === 21) return 'shadow';
    if (idx === 18 || idx === 19 || idx === 26) return 'temple';
    if (idx === 22 || idx === 25) return 'moon';
    if (idx === 1 || idx === 2 || idx === 5 || idx === 6 || idx === 8 || idx === 24) return 'celestial';
    return 'mountain';
  }

  function normalizeElement(type) {
    const raw = String(type || '').toLowerCase();
    if (raw === 'fire' || raw === 'samadhi' || raw === 'alchemy' || raw === 'burn' || raw === 'ember') return 'fire';
    if (raw === 'thunder' || raw === 'lightning' || raw === 'bolt' || raw === 'shock' || raw === 'storm') return 'thunder';
    if (raw === 'water' || raw === 'tide' || raw === 'sea' || raw === 'wave' || raw === 'aqua') return 'water';
    if (raw === 'frost' || raw === 'ice' || raw === 'snow' || raw === 'cold' || raw === 'freeze') return 'frost';
    if (raw === 'soul' || raw === 'nether' || raw === 'spirit' || raw === 'shadow' || raw === 'ghost' || raw === 'dark') return 'soul';
    if (raw === 'wind' || raw === 'gale' || raw === 'air' || raw === 'fan') return 'wind';
    if (raw === 'earth' || raw === 'stone' || raw === 'anvil' || raw === 'rock' || raw === 'iron') return 'earth';
    return 'default';
  }

  // Active controller reference when installed.
  let activeController = null;

  function createController(sound, getGameState) {
    const stateFn = typeof getGameState === 'function' ? getGameState : () => null;
    // Cosmetic variation must never consume the loot / encounter RNG.
    let seed = 0x351a2;
    const audioRandom = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const originals = new Map();
    const lastFired = new Map();
    const activeVoiceEnds = [];
    let boundCtx = null;
    let boundOutput = null;
    let bus = null;
    let noiseBuffer = null;
    let pinkBuffer = null;
    let ambience = null;
    let currentBiomeKey = null;
    let ambienceMoteTimer = 4.5;
    let ambienceActive = false;
    let manualPaused = false;
    let installed = true;
    let totalVoicesCreated = 0;

    function isHidden() {
      return typeof document !== 'undefined' && !!document.hidden;
    }

    function canPlay() {
      if (!installed || !sound) return false;
      if (!sound.ctx || sound.muted || sound.paused || isHidden() || sound.volume <= 0) return false;
      if (!Number.isFinite(sound.volume)) return false;
      if (!sound.output || sound.ctx.state==='suspended' || sound.ctx.state==='interrupted') return false;
      return true;
    }

    function checkCooldown(key, overrideSec) {
      const limit = overrideSec !== undefined ? overrideSec : (COOLDOWNS[key] || 0.05);
      const now = wallNow();
      const prev = lastFired.get(key);
      if (prev !== undefined && now - prev < limit) return false;
      lastFired.set(key, now);
      return true;
    }

    function pruneVoices() {
      const now = wallNow();
      for (let i = activeVoiceEnds.length - 1; i >= 0; i--) {
        if (now >= activeVoiceEnds[i]) activeVoiceEnds.splice(i, 1);
      }
    }

    function canAllocateVoice(cost = 1) {
      pruneVoices();
      return activeVoiceEnds.length + cost <= MAX_VOICES;
    }

    function trackVoice(src, nodes, durationSec) {
      const expireAt = wallNow() + Math.max(0.05, durationSec + 0.15);
      activeVoiceEnds.push(expireAt);
      totalVoicesCreated++;
      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        const idx = activeVoiceEnds.indexOf(expireAt);
        if (idx !== -1) activeVoiceEnds.splice(idx, 1);
        for (let i = 0; i < nodes.length; i++) safeDisconnect(nodes[i]);
        safeDisconnect(src);
        try { src.onended = null; } catch (_) {}
      };
      src.onended = cleanup;
      return cleanup;
    }

    function buildNoiseBuffers(ctx) {
      const sr = ctx.sampleRate || 44100;
      const length = Math.max(1024, Math.floor(sr * 2.0));

      const white = ctx.createBuffer(1, length, sr);
      const wData = white.getChannelData(0);
      for (let i = 0; i < length; i++) wData[i] = audioRandom() * 2 - 1;

      const pink = ctx.createBuffer(1, length, sr);
      const pData = pink.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let peak = 0.001;
      for (let i = 0; i < length; i++) {
        const w = audioRandom() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        const val = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
        b6 = w * 0.115926;
        pData[i] = val;
        const abs = val < 0 ? -val : val;
        if (abs > peak) peak = abs;
      }
      const norm = 0.85 / peak;
      for (let i = 0; i < length; i++) pData[i] *= norm;

      noiseBuffer = white;
      pinkBuffer = pink;
    }

    function disposeAmbience() {
      if (!ambience) return;
      const a = ambience;
      ambience = null;
      ambienceActive = false;
      currentBiomeKey = null;
      safeStop(a.noiseSrc);
      safeStop(a.droneA);
      safeStop(a.droneB);
      safeStop(a.lfo);
      safeDisconnect(a.noiseSrc);
      safeDisconnect(a.noiseFilter);
      safeDisconnect(a.noiseGain);
      safeDisconnect(a.droneA);
      safeDisconnect(a.droneB);
      safeDisconnect(a.droneFilter);
      safeDisconnect(a.droneGain);
      safeDisconnect(a.lfo);
      safeDisconnect(a.lfoGain);
      safeDisconnect(a.master);
    }

    function ensureBus() {
      if (!canPlay()) return null;
      const ctx = sound.ctx;
      const output = sound.mix?.input || sound.output;
      if (boundCtx === ctx && boundOutput === output && bus) return bus;

      disposeAmbience();
      safeDisconnect(bus);
      boundCtx = ctx;
      boundOutput = output;
      noiseBuffer = null;
      pinkBuffer = null;

      try {
        // Gentle safety bus preventing clipping on stacked AoE hits; ALWAYS feeds sound.output.
        if (typeof ctx.createDynamicsCompressor === 'function') {
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.setValueAtTime(-14, ctx.currentTime);
          comp.knee.setValueAtTime(18, ctx.currentTime);
          comp.ratio.setValueAtTime(4, ctx.currentTime);
          comp.attack.setValueAtTime(0.004, ctx.currentTime);
          comp.release.setValueAtTime(0.14, ctx.currentTime);
          comp.connect(output);
          bus = comp;
        } else {
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.9, ctx.currentTime);
          g.connect(output);
          bus = g;
        }
        buildNoiseBuffers(ctx);
      } catch (_) {
        bus = null;
      }
      return bus;
    }

    function maybePan(ctx, lastNode, panValue, nodes) {
      if (!panValue || typeof ctx.createStereoPanner !== 'function') return lastNode;
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamp(panValue, -0.85, 0.85), ctx.currentTime);
      lastNode.connect(panner);
      nodes.push(panner);
      return panner;
    }

    // --- Traditional Chinese instrument synth helpers ---

    function playGuzheng(freq, delay = 0, opts = {}) {
      if (!canPlay() || !canAllocateVoice(2)) return false;
      const target = ensureBus();
      if (!target) return false;
      const ctx = sound.ctx;
      const t = ctx.currentTime + Math.max(0, delay);
      const dur = clamp(opts.duration || 0.85, 0.18, 2.5);
      const vol = clamp(opts.gain || 0.12, 0.005, 0.45);
      const bend = opts.bendSemitones || 0;
      const f0 = clamp(freq, 75, 4200);
      const fStart = bend ? f0 * Math.pow(2, bend / 12) : f0;
      const nodes = [];

      try {
        const out = ctx.createGain();
        out.gain.setValueAtTime(0.0001, t);
        out.gain.linearRampToValueAtTime(vol, t + 0.005);
        out.gain.exponentialRampToValueAtTime(vol * 0.42, t + 0.09);
        out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        const body = ctx.createBiquadFilter();
        body.type = 'peaking';
        body.frequency.setValueAtTime(clamp(f0 * 0.9, 240, 720), t);
        body.Q.setValueAtTime(2.2, t);
        body.gain.setValueAtTime(opts.bodyBoost || 5.5, t);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(clamp(f0 * (opts.brightness || 6.5), 900, 7500), t);
        lp.frequency.exponentialRampToValueAtTime(clamp(f0 * 1.9, 450, 2600), t + dur * 0.82);

        const osc1 = ctx.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(fStart, t);
        if (bend) osc1.frequency.exponentialRampToValueAtTime(f0, t + Math.min(0.11, dur * 0.25));

        const osc2 = ctx.createOscillator();
        osc2.type = 'sawtooth';
        osc2.frequency.setValueAtTime(fStart * 2.003, t);
        if (bend) osc2.frequency.exponentialRampToValueAtTime(f0 * 2.003, t + Math.min(0.11, dur * 0.25));

        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.28, t);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.28, dur * 0.55));

        nodes.push(out, body, lp, g2);
        osc1.connect(lp);
        osc2.connect(g2);
        g2.connect(lp);
        lp.connect(body);
        body.connect(out);
        maybePan(ctx, out, opts.pan || 0, nodes).connect(target);

        trackVoice(osc1, nodes, delay + dur);
        trackVoice(osc2, [], delay + dur);
        osc1.start(t);
        osc2.start(t);
        osc1.stop(t + dur + 0.02);
        osc2.stop(t + dur + 0.02);
        return true;
      } catch (_) {
        for (let i = 0; i < nodes.length; i++) safeDisconnect(nodes[i]);
        return false;
      }
    }

    function playTaiko(baseFreq = 62, delay = 0, opts = {}) {
      if (!canPlay() || !canAllocateVoice(2)) return false;
      const target = ensureBus();
      if (!target) return false;
      const ctx = sound.ctx;
      const t = ctx.currentTime + Math.max(0, delay);
      const dur = clamp(opts.duration || 0.48, 0.16, 1.4);
      const vol = clamp(opts.gain || 0.24, 0.01, 0.55);
      const f = clamp(baseFreq, 38, 180);
      const nodes = [];

      try {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * (opts.punchRatio || 2.1), t);
        osc.frequency.exponentialRampToValueAtTime(f, t + 0.045);
        osc.frequency.exponentialRampToValueAtTime(f * 0.62, t + dur);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(f * 4.5, t);
        lp.frequency.exponentialRampToValueAtTime(f * 1.8, t + dur * 0.8);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        nodes.push(lp, gain);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(target);
        trackVoice(osc, nodes, delay + dur);
        osc.start(t);
        osc.stop(t + dur + 0.02);

        // Filtered mallet transient.
        if (pinkBuffer) {
          const hitDur = Math.min(0.09, dur * 0.35);
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = pinkBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(opts.rim ? 1200 : 280, t);
          bp.Q.setValueAtTime(opts.rim ? 2.4 : 1.1, t);
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(vol * (opts.rim ? 0.42 : 0.32), t);
          nGain.gain.exponentialRampToValueAtTime(0.0001, t + hitDur);
          nSrc.connect(bp);
          bp.connect(nGain);
          nGain.connect(target);
          trackVoice(nSrc, [bp, nGain], delay + hitDur);
          nSrc.start(t, audioRandom() * 1.1, hitDur + 0.01);
        }
        return true;
      } catch (_) {
        for (let i = 0; i < nodes.length; i++) safeDisconnect(nodes[i]);
        return false;
      }
    }

    function playTempleBell(baseFreq = 180, delay = 0, opts = {}) {
      const partialCount = clamp(Math.floor(opts.partials || 5), 2, BRONZE_PARTIALS.length);
      if (!canPlay() || !canAllocateVoice(partialCount)) return false;
      const target = ensureBus();
      if (!target) return false;
      const ctx = sound.ctx;
      const t = ctx.currentTime + Math.max(0, delay);
      const dur = clamp(opts.duration || 2.1, 0.3, 4.2);
      const vol = clamp(opts.gain || 0.14, 0.005, 0.4);
      const sag = opts.sag !== undefined ? opts.sag : 0.985;
      const fBase = clamp(baseFreq, 65, 2200);

      try {
        const master = ctx.createGain();
        master.gain.setValueAtTime(vol, t);
        const masterNodes = [master];
        maybePan(ctx, master, opts.pan || 0, masterNodes).connect(target);

        let startedAny = false;
        for (let i = 0; i < partialCount; i++) {
          const ratio = BRONZE_PARTIALS[i];
          const pFreq = fBase * ratio;
          if (pFreq > 9500) continue;
          const pDur = dur / Math.pow(ratio, opts.highDamp || 0.68);
          const pVol = (i === 0 ? 1.0 : 0.62 / (i + 0.65));

          const osc = ctx.createOscillator();
          osc.type = i === 0 || i === 2 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(pFreq, t);
          if (sag < 1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, pFreq * sag), t + pDur);

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(pVol, t + 0.007 + i * 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, t + pDur);

          osc.connect(g);
          g.connect(master);
          trackVoice(osc, i === 0 ? [g].concat(masterNodes) : [g], delay + pDur);
          osc.start(t);
          osc.stop(t + pDur + 0.02);
          startedAny = true;
        }

        if (opts.shimmer && noiseBuffer && canAllocateVoice(1)) {
          const sDur = Math.min(0.9, dur * 0.5);
          const nSrc = ctx.createBufferSource();
          nSrc.buffer = noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.setValueAtTime(clamp(fBase * 5.5, 1400, 4800), t);
          hp.Q.setValueAtTime(3.2, t);
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.0001, t);
          ng.gain.linearRampToValueAtTime(vol * 0.22, t + 0.03);
          ng.gain.exponentialRampToValueAtTime(0.0001, t + sDur);
          nSrc.connect(hp);
          hp.connect(ng);
          ng.connect(target);
          trackVoice(nSrc, [hp, ng], delay + sDur);
          nSrc.start(t, audioRandom() * 0.9, sDur + 0.02);
        }

        return startedAny;
      } catch (_) {
        return false;
      }
    }

    function playXiaoFlute(freq = 587.33, delay = 0, opts = {}) {
      if (!canPlay() || !canAllocateVoice(2)) return false;
      const target = ensureBus();
      if (!target) return false;
      const ctx = sound.ctx;
      const t = ctx.currentTime + Math.max(0, delay);
      const dur = clamp(opts.duration || 0.9, 0.22, 3.0);
      const atk = Math.min(dur * 0.35, opts.attack || 0.11);
      const vol = clamp(opts.gain || 0.09, 0.004, 0.3);
      const f0 = clamp(freq, 190, 2600);
      const nodes = [];

      try {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0 * (opts.scoop ? 0.96 : 1), t);
        if (opts.scoop) osc.frequency.exponentialRampToValueAtTime(f0, t + atk);
        if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(clamp(opts.endFreq, 180, 3200), t + dur);

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(opts.vibratoRate || 4.8, t);
        lfoGain.gain.setValueAtTime(0.0001, t);
        lfoGain.gain.linearRampToValueAtTime(f0 * 0.0085, t + Math.min(0.28, dur * 0.45));
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol, t + atk);
        gain.gain.setValueAtTime(vol * 0.88, t + Math.max(atk, dur * 0.65));
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        nodes.push(lfoGain, gain);
        osc.connect(gain);
        maybePan(ctx, gain, opts.pan || 0, nodes).connect(target);

        trackVoice(osc, nodes, delay + dur);
        trackVoice(lfo, [], delay + dur);
        osc.start(t);
        lfo.start(t);
        osc.stop(t + dur + 0.02);
        lfo.stop(t + dur + 0.02);

        // Airy bamboo breath layer.
        if (noiseBuffer && canAllocateVoice(1)) {
          const bSrc = ctx.createBufferSource();
          bSrc.buffer = noiseBuffer;
          bSrc.loop = true;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(clamp(f0 * 1.03, 280, 3600), t);
          bp.Q.setValueAtTime(7.5, t);
          const bGain = ctx.createGain();
          bGain.gain.setValueAtTime(0.0001, t);
          bGain.gain.linearRampToValueAtTime(vol * 0.28, t + atk);
          bGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          bSrc.connect(bp);
          bp.connect(bGain);
          bGain.connect(target);
          trackVoice(bSrc, [bp, bGain], delay + dur);
          bSrc.start(t, audioRandom() * 0.8);
          bSrc.stop(t + dur + 0.02);
        }
        return true;
      } catch (_) {
        for (let i = 0; i < nodes.length; i++) safeDisconnect(nodes[i]);
        return false;
      }
    }

    function playSilkWhoosh(delay = 0, opts = {}) {
      if (!canPlay() || !canAllocateVoice(1)) return false;
      const target = ensureBus();
      if (!target) return false;
      const ctx = sound.ctx;
      const buf = opts.white ? noiseBuffer : pinkBuffer;
      if (!buf) return false;
      const t = ctx.currentTime + Math.max(0, delay);
      const dur = clamp(opts.duration || 0.22, 0.05, 1.4);
      const vol = clamp(opts.gain || 0.12, 0.005, 0.42);
      const fStart = clamp(opts.freqStart || 520, 90, 9000);
      const fEnd = clamp(opts.freqEnd || 1900, 90, 9500);
      const reverse = !!opts.reverse;
      const nodes = [];

      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filter = ctx.createBiquadFilter();
        filter.type = opts.filterType || 'bandpass';
        filter.Q.setValueAtTime(clamp(opts.q || 1.8, 0.4, 14), t);
        filter.frequency.setValueAtTime(fStart, t);
        filter.frequency.exponentialRampToValueAtTime(fEnd, t + dur);

        const gain = ctx.createGain();
        if (reverse) {
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(vol, t + dur * 0.78);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        } else {
          const atk = Math.min(0.035, dur * 0.22);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(vol, t + atk);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        }

        nodes.push(filter, gain);
        src.connect(filter);
        filter.connect(gain);
        maybePan(ctx, gain, opts.pan || 0, nodes).connect(target);

        trackVoice(src, nodes, delay + dur);
        const offset = audioRandom() * Math.max(0.05, buf.duration - dur - 0.05);
        src.start(t, offset, dur + 0.02);
        return true;
      } catch (_) {
        for (let i = 0; i < nodes.length; i++) safeDisconnect(nodes[i]);
        return false;
      }
    }

    function playJadePing(freq = 880, delay = 0, opts = {}) {
      if (!canPlay() || !canAllocateVoice(2)) return false;
      const target = ensureBus();
      if (!target) return false;
      const ctx = sound.ctx;
      const t = ctx.currentTime + Math.max(0, delay);
      const dur = clamp(opts.duration || 0.65, 0.14, 2.0);
      const vol = clamp(opts.gain || 0.1, 0.004, 0.35);
      const f0 = clamp(freq, 220, 4800);
      const overtoneRatio = opts.crystal ? 2.756 : 2.0;

      try {
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const g = ctx.createGain();
        const go = ctx.createGain();
        osc.type = 'sine';
        over.type = 'sine';
        osc.frequency.setValueAtTime(f0, t);
        over.frequency.setValueAtTime(Math.min(10000, f0 * overtoneRatio), t);

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        go.gain.setValueAtTime(0.0001, t);
        go.gain.linearRampToValueAtTime(vol * 0.28, t + 0.004);
        go.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.48);

        const nodes = [g, go];
        osc.connect(g);
        over.connect(go);
        maybePan(ctx, g, opts.pan || 0, nodes).connect(target);
        go.connect(target);

        trackVoice(osc, nodes, delay + dur);
        trackVoice(over, [], delay + dur * 0.5);
        osc.start(t);
        over.start(t);
        osc.stop(t + dur + 0.02);
        over.stop(t + dur * 0.5 + 0.02);
        return true;
      } catch (_) {
        return false;
      }
    }

    function playCrackle(delay = 0, opts = {}) {
      if (!canPlay() || !canAllocateVoice(1)) return false;
      const target = ensureBus();
      if (!target || !noiseBuffer) return false;
      const ctx = sound.ctx;
      const t = ctx.currentTime + Math.max(0, delay);
      const dur = clamp(opts.duration || 0.045, 0.015, 0.14);
      const vol = clamp(opts.gain || 0.11, 0.005, 0.35);

      try {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(opts.freq || 2400, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(hp);
        hp.connect(g);
        g.connect(target);
        trackVoice(src, [hp, g], delay + dur);
        src.start(t, audioRandom() * 1.4, dur + 0.01);
        return true;
      } catch (_) {
        return false;
      }
    }

    // --- Layered Combat SFX Enhancers ---

    function impactElement(type = 'fire') {
      if (!canPlay()) return false;
      const elem = normalizeElement(type);
      if (!checkCooldown('impact:' + elem)) return false;

      if (elem === 'fire') {
        playSilkWhoosh(0, { freqStart: 220, freqEnd: 880, q: 1.1, duration: 0.24, gain: 0.11 });
        playCrackle(0.01, { freq: 2200, duration: 0.035, gain: 0.08 });
        playCrackle(0.065, { freq: 3100, duration: 0.028, gain: 0.065 });
        return true;
      }
      if (elem === 'thunder') {
        playCrackle(0, { freq: 2800, duration: 0.06, gain: 0.16 });
        playSilkWhoosh(0.01, { white: true, freqStart: 4200, freqEnd: 640, q: 1.5, duration: 0.14, gain: 0.12 });
        if (canAllocateVoice(1)) {
          const target = ensureBus();
          if (target) {
            const ctx = sound.ctx;
            const t = ctx.currentTime;
            const osc = ctx.createOscillator();
            const lp = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(1480, t);
            osc.frequency.exponentialRampToValueAtTime(118, t + 0.11);
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(2400, t);
            g.gain.setValueAtTime(0.09, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
            osc.connect(lp);
            lp.connect(g);
            g.connect(target);
            trackVoice(osc, [lp, g], 0.13);
            osc.start(t);
            osc.stop(t + 0.13);
          }
        }
        return true;
      }
      if (elem === 'water') {
        playSilkWhoosh(0, { freqStart: 380, freqEnd: 1550, q: 2.0, duration: 0.22, gain: 0.12 });
        playSilkWhoosh(0.06, { freqStart: 1200, freqEnd: 320, q: 1.6, duration: 0.18, gain: 0.09 });
        if (canAllocateVoice(1)) {
          const target = ensureBus();
          if (target) {
            const ctx = sound.ctx;
            const t = ctx.currentTime + 0.02;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(420, t);
            osc.frequency.exponentialRampToValueAtTime(880, t + 0.09);
            g.gain.setValueAtTime(0.055, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
            osc.connect(g);
            g.connect(target);
            trackVoice(osc, [g], 0.13);
            osc.start(t);
            osc.stop(t + 0.13);
          }
        }
        return true;
      }
      if (elem === 'frost') {
        playJadePing(1479.98, 0, { crystal: true, duration: 0.36, gain: 0.085, pan: -0.15 });
        playJadePing(1975.53, 0.028, { crystal: true, duration: 0.32, gain: 0.065, pan: 0.15 });
        playCrackle(0, { freq: 4800, duration: 0.075, gain: 0.055 });
        return true;
      }
      if (elem === 'soul') {
        playXiaoFlute(293.66, 0, { endFreq: 261.63, attack: 0.04, duration: 0.42, gain: 0.085, vibratoRate: 6.2 });
        playJadePing(349.23, 0.02, { crystal: true, duration: 0.48, gain: 0.065 });
        playSilkWhoosh(0, { freqStart: 900, freqEnd: 340, q: 3.4, duration: 0.3, gain: 0.065 });
        return true;
      }
      if (elem === 'wind') {
        playSilkWhoosh(0, { freqStart: 1200, freqEnd: 2900, q: 2.2, duration: 0.16, gain: 0.11 });
        return true;
      }
      if (elem === 'earth') {
        playTaiko(72, 0, { duration: 0.24, gain: 0.16, rim: true });
        playCrackle(0, { freq: 1100, duration: 0.06, gain: 0.08 });
        return true;
      }
      playSilkWhoosh(0, { freqStart: 620, freqEnd: 1380, q: 1.8, duration: 0.13, gain: 0.075 });
      return true;
    }

    function comboFinisher(comboStep = 0, isCrit = false, element = '') {
      if (!canPlay() || !checkCooldown('comboFinisher')) return false;
      const step = Math.floor(Number(comboStep) || 0);
      if (step >= 2) {
        // 3rd combo finisher: rising D-major pentatonic harmonic chime + heavy taiko thump!
        playTaiko(58, 0, { duration: 0.52, gain: 0.26, punchRatio: 2.3, rim: true });
        playJadePing(587.33, 0.0, { duration: 0.65, gain: 0.09, pan: -0.18 });
        playJadePing(739.99, 0.032, { duration: 0.68, gain: 0.085, pan: 0.0 });
        playJadePing(880.00, 0.064, { duration: 0.72, gain: 0.085, pan: 0.18 });
        playJadePing(1174.66, 0.096, { crystal: true, duration: 0.85, gain: 0.095 });
        playTempleBell(293.66, 0.01, { duration: 0.95, partials: 3, gain: 0.065 });
      } else if (step === 1) {
        playJadePing(739.99, 0, { duration: 0.36, gain: 0.065, pan: -0.12 });
        playJadePing(880.00, 0.03, { duration: 0.4, gain: 0.06, pan: 0.12 });
        playSilkWhoosh(0, { freqStart: 760, freqEnd: 2100, q: 2.0, duration: 0.16, gain: 0.075 });
      } else {
        playJadePing(587.33, 0, { duration: 0.28, gain: 0.055 });
        playSilkWhoosh(0, { freqStart: 620, freqEnd: 1450, q: 1.8, duration: 0.12, gain: 0.06 });
      }

      if (isCrit) {
        playJadePing(1760.00, 0.012, { crystal: true, duration: 0.42, gain: 0.085 });
        playCrackle(0, { freq: 3400, duration: 0.03, gain: 0.08 });
      }
      if (element) impactElement(element);
      return true;
    }

    function perfectDodge() {
      if (!canPlay() || !checkCooldown('perfectDodge')) return false;
      // Crystalline jade chime + reverse-envelope ethereal wind shimmer.
      playSilkWhoosh(0, { freqStart: 540, freqEnd: 2800, q: 2.4, duration: 0.26, gain: 0.13, reverse: true });
      playJadePing(880.00, 0.02, { crystal: true, duration: 0.72, gain: 0.105, pan: -0.18 });
      playJadePing(1174.66, 0.068, { crystal: true, duration: 0.85, gain: 0.10, pan: 0.18 });
      playJadePing(1318.51, 0.12, { crystal: true, duration: 0.92, gain: 0.08 });
      return true;
    }

    function guardianReady() {
      if (!canPlay() || !checkCooldown('guardianReady')) return false;
      playTempleBell(293.66, 0, { duration: 1.25, partials: 4, gain: 0.095 });
      playJadePing(587.33, 0.02, { duration: 0.58, gain: 0.075, pan: -0.2 });
      playJadePing(880.00, 0.09, { duration: 0.65, gain: 0.08, pan: 0.0 });
      playJadePing(1174.66, 0.16, { crystal: true, duration: 0.82, gain: 0.09, pan: 0.2 });
      return true;
    }

    function guardianTrigger(id = 'dragon') {
      if (!canPlay() || !checkCooldown('guardianTrigger')) return false;
      const g = String(id || 'dragon').toLowerCase();

      if (g === 'tiger') {
        // White Tiger: guttural low-saw roar + heavy war drum + claw slash wind.
        playTaiko(54, 0, { duration: 0.62, gain: 0.28, punchRatio: 2.2, rim: true });
        playSilkWhoosh(0, { freqStart: 1400, freqEnd: 380, q: 1.5, duration: 0.24, gain: 0.13 });
        if (canAllocateVoice(2)) {
          const target = ensureBus();
          if (target) {
            const ctx = sound.ctx;
            const t = ctx.currentTime + 0.015;
            const dur = 0.68;
            const saw = ctx.createOscillator();
            const growl = ctx.createOscillator();
            const growlGain = ctx.createGain();
            const formant = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            saw.type = 'sawtooth';
            saw.frequency.setValueAtTime(168, t);
            saw.frequency.exponentialRampToValueAtTime(92, t + 0.26);
            saw.frequency.exponentialRampToValueAtTime(56, t + dur);

            growl.type = 'triangle';
            growl.frequency.setValueAtTime(26, t);
            growlGain.gain.setValueAtTime(24, t);
            growl.connect(growlGain);
            growlGain.connect(saw.frequency);

            formant.type = 'bandpass';
            formant.frequency.setValueAtTime(520, t);
            formant.frequency.exponentialRampToValueAtTime(240, t + dur);
            formant.Q.setValueAtTime(2.6, t);

            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.linearRampToValueAtTime(0.20, t + 0.045);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

            saw.connect(formant);
            formant.connect(gain);
            gain.connect(target);
            trackVoice(saw, [growlGain, formant, gain], dur);
            trackVoice(growl, [], dur);
            saw.start(t);
            growl.start(t);
            saw.stop(t + dur + 0.02);
            growl.stop(t + dur + 0.02);
          }
        }
        return true;
      }

      if (g === 'phoenix') {
        // Vermilion Phoenix: soaring bamboo flute-chime chord + fiery ascending wingbeat.
        playSilkWhoosh(0, { freqStart: 320, freqEnd: 2400, q: 1.4, duration: 0.48, gain: 0.14 });
        playXiaoFlute(587.33, 0.02, { scoop: true, endFreq: 880.00, attack: 0.09, duration: 0.92, gain: 0.10, pan: -0.15 });
        playXiaoFlute(880.00, 0.08, { scoop: true, endFreq: 1174.66, attack: 0.10, duration: 0.88, gain: 0.085, pan: 0.15 });
        playJadePing(739.99, 0.04, { crystal: true, duration: 0.9, gain: 0.075 });
        playJadePing(1174.66, 0.11, { crystal: true, duration: 1.0, gain: 0.085 });
        playJadePing(1479.98, 0.18, { crystal: true, duration: 1.05, gain: 0.075 });
        return true;
      }

      // Azure Dragon (default): thunder crack + resonant bronze temple bell + surging wind.
      playCrackle(0, { freq: 2600, duration: 0.09, gain: 0.18 });
      playSilkWhoosh(0.01, { white: true, freqStart: 3400, freqEnd: 460, q: 1.3, duration: 0.28, gain: 0.13 });
      playTempleBell(146.83, 0.02, { duration: 1.9, partials: 5, gain: 0.17, shimmer: true });
      playTaiko(64, 0.01, { duration: 0.42, gain: 0.20 });
      return true;
    }

    function bossEntrance() {
      if (!canPlay() || !checkCooldown('bossEntrance')) return false;
      // Deep resonant temple gong + slow war-drum pulse + shimmering halo overtone.
      playTempleBell(110.00, 0, { duration: 2.9, partials: 6, gain: 0.21, sag: 0.978, highDamp: 0.6, shimmer: true });
      playTaiko(46, 0.02, { duration: 0.85, gain: 0.26, punchRatio: 1.8 });
      playXiaoFlute(587.33, 0.14, { attack: 0.28, duration: 1.9, gain: 0.065, pan: -0.25 });
      playXiaoFlute(880.00, 0.24, { attack: 0.30, duration: 1.8, gain: 0.055, pan: 0.25 });
      return true;
    }

    function bossPhase() {
      if (!canPlay() || !checkCooldown('bossPhase')) return false;
      // Tighter D3 gong + twin urgent war drums + tense shimmering minor halo.
      playTempleBell(146.83, 0, { duration: 2.2, partials: 5, gain: 0.18, sag: 0.982, shimmer: true });
      playTaiko(62, 0, { duration: 0.36, gain: 0.22, rim: true });
      playTaiko(54, 0.17, { duration: 0.56, gain: 0.25, rim: true });
      playJadePing(698.46, 0.08, { crystal: true, duration: 1.15, gain: 0.065, pan: -0.2 });
      playJadePing(1046.50, 0.16, { crystal: true, duration: 1.25, gain: 0.06, pan: 0.2 });
      return true;
    }

    function gateClear() {
      if (!canPlay() || !checkCooldown('gateClear')) return false;
      if (sound.mix) return sound.cue('clear');
      // Celebratory ascending D-major pentatonic guzheng arpeggio.
      const arp = [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25, 739.99, 880.00];
      for (let i = 0; i < arp.length; i++) {
        const pan = -0.32 + (i / (arp.length - 1)) * 0.64;
        playGuzheng(arp[i], i * 0.058, {
          duration: 0.75 + i * 0.06,
          gain: 0.085 + (i === arp.length - 1 ? 0.025 : 0),
          bendSemitones: i === arp.length - 1 ? -0.25 : 0,
          pan
        });
      }
      playJadePing(1174.66, arp.length * 0.058, { crystal: true, duration: 1.15, gain: 0.085 });
      return true;
    }

    function readComboCount(explicitCombo) {
      if (Number.isFinite(Number(explicitCombo)) && Number(explicitCombo) >= 0) {
        return Math.floor(Number(explicitCombo));
      }
      try {
        const gs = stateFn();
        if (!gs) return 0;
        const val = gs.comboCount ?? gs.combo ?? gs.hitStreak ?? gs.currentCombo ?? 0;
        return Number.isFinite(Number(val)) ? Math.max(0, Math.floor(Number(val))) : 0;
      } catch (_) {
        return 0;
      }
    }

    function pickup(type = 'merit', comboCount) {
      if (!canPlay() || !checkCooldown('pickup')) return false;
      const combo = readComboCount(comboCount);
      const scaleIdx = 9 + (combo % 7); // B4 .. E6 rising across D-major pentatonic.
      const freq = D_MAJOR_PENT[Math.min(D_MAJOR_PENT.length - 1, scaleIdx)];
      const kind = String(type || 'merit').toLowerCase();

      if (kind === 'peach' || kind === 'heal' || kind === 'hp') {
        playJadePing(freq, 0, { duration: 0.65, gain: 0.095 });
        playJadePing(freq * 1.25, 0.045, { crystal: true, duration: 0.72, gain: 0.08 });
        playXiaoFlute(freq, 0.02, { duration: 0.45, attack: 0.06, gain: 0.05 });
      } else if (kind === 'qi' || kind === 'spirit' || kind === 'mana') {
        playJadePing(freq, 0, { crystal: true, duration: 0.5, gain: 0.085 });
        playXiaoFlute(freq, 0, { duration: 0.36, attack: 0.04, gain: 0.055 });
      } else if (kind === 'guardian' || kind === 'seal' || kind === 'orb') {
        playTempleBell(freq * 0.5, 0, { duration: 0.78, partials: 3, gain: 0.09 });
        playJadePing(freq, 0.03, { crystal: true, duration: 0.55, gain: 0.08 });
      } else {
        playGuzheng(freq, 0, { duration: 0.46, gain: 0.09, brightness: 7.2 });
        playJadePing(freq * 1.5 <= 3520 ? freq * 1.5 : freq, 0.02, { crystal: true, duration: 0.35, gain: 0.045 });
      }
      return true;
    }

    // --- Subtle zero-fatigue biome ambience generator ---

    function silenceAmbience() {
      if (!ambience || !sound || !sound.ctx) return;
      const now = sound.ctx.currentTime;
      try {
        ambience.master.gain.cancelScheduledValues(now);
        ambience.master.gain.setValueAtTime(0, now);
      } catch (_) {}
      ambienceActive = false;
    }

    function ensureAmbience(profileKey) {
      if (!canPlay()) return null;
      const target = ensureBus();
      if (!target || !pinkBuffer) return null;
      const ctx = sound.ctx;
      const p = BIOME_PROFILES[profileKey] || BIOME_PROFILES.mountain;

      if (!ambience) {
        try {
          const master = ctx.createGain();
          master.gain.setValueAtTime(0, ctx.currentTime);
          master.connect(target);

          const noiseSrc = ctx.createBufferSource();
          noiseSrc.buffer = pinkBuffer;
          noiseSrc.loop = true;

          const noiseFilter = ctx.createBiquadFilter();
          noiseFilter.type = 'bandpass';
          noiseFilter.frequency.setValueAtTime(p.windFreq, ctx.currentTime);
          noiseFilter.Q.setValueAtTime(p.windQ, ctx.currentTime);

          const noiseGain = ctx.createGain();
          noiseGain.gain.setValueAtTime(p.windGain, ctx.currentTime);

          const lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(p.lfoRate, ctx.currentTime);

          const lfoGain = ctx.createGain();
          lfoGain.gain.setValueAtTime(p.lfoDepth, ctx.currentTime);

          lfo.connect(lfoGain);
          lfoGain.connect(noiseFilter.frequency);
          noiseSrc.connect(noiseFilter);
          noiseFilter.connect(noiseGain);
          noiseGain.connect(master);

          const droneA = ctx.createOscillator();
          droneA.type = p.droneType;
          droneA.frequency.setValueAtTime(p.droneFreqA, ctx.currentTime);

          const droneB = ctx.createOscillator();
          droneB.type = 'sine';
          droneB.frequency.setValueAtTime(p.droneFreqB, ctx.currentTime);

          const droneFilter = ctx.createBiquadFilter();
          droneFilter.type = 'lowpass';
          droneFilter.frequency.setValueAtTime(p.droneFilter, ctx.currentTime);

          const droneGain = ctx.createGain();
          droneGain.gain.setValueAtTime(p.droneGain*.35, ctx.currentTime);

          droneA.connect(droneFilter);
          droneB.connect(droneFilter);
          droneFilter.connect(droneGain);
          droneGain.connect(master);

          noiseSrc.start(ctx.currentTime);
          droneA.start(ctx.currentTime);
          droneB.start(ctx.currentTime);
          lfo.start(ctx.currentTime);

          ambience = {
            master, noiseSrc, noiseFilter, noiseGain,
            droneA, droneB, droneFilter, droneGain, lfo, lfoGain
          };
          currentBiomeKey = profileKey;
        } catch (_) {
          disposeAmbience();
          return null;
        }
      } else if (currentBiomeKey !== profileKey) {
        const now = ctx.currentTime;
        try {
          ambience.noiseFilter.frequency.setTargetAtTime(p.windFreq, now, 0.8);
          ambience.noiseFilter.Q.setTargetAtTime(p.windQ, now, 0.8);
          ambience.noiseGain.gain.setTargetAtTime(p.windGain, now, 0.8);
          ambience.lfo.frequency.setTargetAtTime(p.lfoRate, now, 0.8);
          ambience.lfoGain.gain.setTargetAtTime(p.lfoDepth, now, 0.8);
          ambience.droneA.type = p.droneType;
          ambience.droneA.frequency.setTargetAtTime(p.droneFreqA, now, 0.8);
          ambience.droneB.frequency.setTargetAtTime(p.droneFreqB, now, 0.8);
          ambience.droneFilter.frequency.setTargetAtTime(p.droneFilter, now, 0.8);
          ambience.droneGain.gain.setTargetAtTime(p.droneGain*.35, now, 0.8);
          currentBiomeKey = profileKey;
          ambienceMoteTimer = 2.5 + audioRandom() * 2.5;
        } catch (_) {}
      }
      return ambience;
    }

    function playAmbientMote(profile) {
      if (!canPlay() || !canAllocateVoice(3)) return;
      const scale = profile.moteScale;
      const freq = scale[Math.floor(audioRandom() * scale.length)];
      const pan = (audioRandom() * 1.4 - 0.7);
      if (profile.moteKind === 'guzheng') {
        playGuzheng(freq, 0, { duration: 1.4, gain: 0.022, bendSemitones: 0.15, brightness: 3.4, pan });
      } else if (profile.moteKind === 'bell') {
        playTempleBell(freq * 0.5, 0, { duration: 2.6, partials: 3, gain: 0.024, pan });
      } else if (profile.moteKind === 'xiao') {
        playXiaoFlute(freq, 0, { duration: 1.9, attack: 0.35, gain: 0.020, pan });
      } else if (profile.moteKind === 'ember') {
        playCrackle(0, { freq: 1800 + audioRandom() * 1800, duration: 0.028, gain: 0.022 });
      } else {
        playJadePing(freq, 0, { crystal: true, duration: 1.1, gain: 0.018, pan });
      }
    }

    function updateBiome(biomeIndex = 0, dt = 0) {
      const gs = (() => { try { return stateFn(); } catch (_) { return null; } })();
      const gamePaused = manualPaused || !!(gs && gs.isPaused);
      if (!canPlay() || gamePaused) {
        silenceAmbience();
        return false;
      }

      const key = biomeProfileKey(biomeIndex);
      const a = ensureAmbience(key);
      if (!a) return false;

      if (!ambienceActive) {
        try {
          a.master.gain.cancelScheduledValues(sound.ctx.currentTime);
          a.master.gain.setTargetAtTime(0.52, sound.ctx.currentTime, 0.45);
          ambienceActive = true;
        } catch (_) {}
      }

      const step = Number.isFinite(Number(dt)) ? clamp(Number(dt), 0, 0.25) : 0;
      if (step <= 0) return true;

      ambienceMoteTimer -= step;
      if (ambienceMoteTimer <= 0) {
        const profile = BIOME_PROFILES[key] || BIOME_PROFILES.mountain;
        playAmbientMote(profile);
        const [minT, maxT] = profile.moteInterval;
        ambienceMoteTimer = minT + audioRandom() * (maxT - minT);
      }
      return true;
    }

    function setPaused(paused) {
      manualPaused = !!paused;
      if (manualPaused) silenceAmbience();
    }

    function onVisibilityChange() {
      if (isHidden()) silenceAmbience();
    }

    // --- Non-destructive wrappers on SoundEngine methods ---
    // Every wrapper checks canPlay() BEFORE calling orig or creating ANY node.
    // sound.init is intentionally left untouched so combat-arts.js owns it cleanly.
    const enhancers = {
      playStaffSwing(combo = 0, isHeavy = false) {
        if (!checkCooldown('playStaffSwing')) return;
        const c = Number(combo) || 0;
        playSilkWhoosh(0, {
          freqStart: isHeavy ? 280 : 480 + c * 110,
          freqEnd: isHeavy ? 1100 : 1950 + c * 220,
          q: isHeavy ? 1.2 : 1.9,
          duration: isHeavy ? 0.26 : 0.14,
          gain: isHeavy ? 0.13 : 0.085
        });
      },
      playStaffHit(isHeavy = false) {
        if (!checkCooldown('playStaffHit')) return;
        playCrackle(0, { freq: isHeavy ? 1400 : 2100, duration: isHeavy ? 0.04 : 0.025, gain: isHeavy ? 0.095 : 0.06 });
        if (isHeavy) playTaiko(72, 0, { duration: 0.22, gain: 0.14, rim: true });
      },
      playStaffSmash(isTitanic = false) {
        if (!checkCooldown('playStaffSmash')) return;
        playTaiko(isTitanic ? 48 : 64, 0, { duration: isTitanic ? 0.62 : 0.42, gain: isTitanic ? 0.24 : 0.18, rim: true });
        if (isTitanic) playTempleBell(146.83, 0.015, { duration: 1.15, partials: 3, gain: 0.08 });
      },
      playDash() {
        if (!checkCooldown('playDash')) return;
        playSilkWhoosh(0, { freqStart: 560, freqEnd: 2300, q: 1.6, duration: 0.19, gain: 0.12 });
      },
      playHoundBark() {
        if (!checkCooldown('playHoundBark')) return;
        playSilkWhoosh(0, { freqStart: 780, freqEnd: 340, q: 2.0, duration: 0.11, gain: 0.07 });
      },
      playAnvilClang() {
        if (!checkCooldown('playAnvilClang')) return;
        playTempleBell(587.33, 0, { duration: 0.62, partials: 4, gain: 0.08, sag: 0.995 });
      },
      playBowShoot() {
        if (!checkCooldown('playBowShoot')) return;
        playGuzheng(587.33, 0, { duration: 0.22, gain: 0.065, bendSemitones: 1.2, brightness: 5.0 });
        playSilkWhoosh(0, { freqStart: 1200, freqEnd: 2900, q: 2.5, duration: 0.10, gain: 0.06 });
      },
      playGong() {
        if (!checkCooldown('playGong')) return;
        playTempleBell(180, 0, { duration: 2.0, partials: 5, gain: 0.085, shimmer: true });
      },
      playJadeChime() {
        if (!checkCooldown('playJadeChime')) return;
        playJadePing(1174.66, 0.05, { crystal: true, duration: 0.72, gain: 0.055 });
      },
      playPeachBite() {
        if (!checkCooldown('playPeachBite')) return;
        playXiaoFlute(587.33, 0.03, { attack: 0.05, duration: 0.42, gain: 0.05 });
      },
      playLightning() {
        if (!checkCooldown('playLightning')) return;
        playCrackle(0, { freq: 2700, duration: 0.055, gain: 0.13 });
        playSilkWhoosh(0, { white: true, freqStart: 3600, freqEnd: 580, q: 1.3, duration: 0.16, gain: 0.09 });
      },
      playFire() {
        if (!checkCooldown('playFire')) return;
        playSilkWhoosh(0, { freqStart: 240, freqEnd: 920, q: 1.1, duration: 0.24, gain: 0.10 });
        playCrackle(0.02, { freq: 2400, duration: 0.032, gain: 0.06 });
      },
      playAwaken() {
        if (!checkCooldown('playAwaken')) return;
        playTaiko(52, 0, { duration: 0.65, gain: 0.18 });
        playXiaoFlute(587.33, 0.08, { attack: 0.14, duration: 0.95, gain: 0.055, pan: -0.2 });
        playXiaoFlute(880.00, 0.14, { attack: 0.16, duration: 0.90, gain: 0.05, pan: 0.2 });
      }
    };

    // A missing impact script or failed Web Audio node must still leave
    // action feedback. Share the same cooldowns as the legacy entry points.
    const fallback = {
      swing:'playStaffSwing', spin:'playStaffSwing', thrust:'playStaffSwing', throw:'playStaffSwing',
      enemy:'playStaffSwing', hit:'playStaffHit', spinHit:'playStaffHit', finish:'playStaffHit',
      fall:'playStaffHit', hurt:'playStaffHit', quake:'playStaffSmash', slam:'playStaffSmash',
      smash:'playStaffSmash', charge:'playSilkWhoosh', inhale:'playSilkWhoosh', vortex:'playGong',
      burst:'playFire', fire:'playFire', guard:'playAnvilClang', catch:'playAnvilClang',
      bow:'playBowShoot', roar:'playHoundBark', dash:'playDash', warning:'playGong',
      awaken:'playAwaken', magic:'playJadeChime', jade:'playJadeChime', heal:'playPeachBite',
      gong:'playGong', bolt:'playLightning', clear:'playJadeChime'
    };
    sound.fallbackCue = name => {
      if (!canPlay()) return false;
      const method = fallback[name];
      if (method === 'playSilkWhoosh') {
        if (!checkCooldown('charge', .1)) return false;
        return playSilkWhoosh(0, {freqStart:260, freqEnd:1700, duration:.22, gain:.1});
      }
      if (!method) return false;
      enhancers[method]();
      return true;
    };
    for (let i = 0; i < WRAPPED_METHODS.length; i++) {
      const name = WRAPPED_METHODS[i];
      if (typeof sound[name] !== 'function') continue;
      const orig = sound[name];
      originals.set(name, orig);
      sound[name] = function () {
        if (!canPlay()) return;
        // The impact mixer already supplies the attack, body and decay.
        // Use the older instruments only as a fallback if its script failed.
        if (sound.cue) return orig.apply(this, arguments);
        const result = orig.apply(this, arguments);
        if (enhancers[name]) enhancers[name].apply(this, arguments);
        return result;
      };
    }

    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    const controller = {
      version: VERSION,
      instruments: {
        guzheng: playGuzheng,
        taiko: playTaiko,
        templeBell: playTempleBell,
        xiaoFlute: playXiaoFlute,
        silkWhoosh: playSilkWhoosh,
        jadePing: playJadePing,
        crackle: playCrackle
      },
      comboFinisher,
      perfectDodge,
      guardianReady,
      guardianTrigger,
      bossEntrance,
      bossPhase,
      gateClear,
      pickup,
      impactElement,
      updateBiome,
      setPaused,
      silence: silenceAmbience,
      uninstall() {
        if (!installed) return;
        installed = false;
        disposeAmbience();
        for (const [name, orig] of originals.entries()) {
          sound[name] = orig;
        }
        originals.clear();
        delete sound.fallbackCue;
        if (typeof document !== 'undefined' && document.removeEventListener) {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
        safeDisconnect(bus);
        bus = null;
        boundCtx = null;
        boundOutput = null;
        noiseBuffer = null;
        pinkBuffer = null;
        if (activeController === controller) activeController = null;
      },
      getDiagnostics() {
        pruneVoices();
        return {
          installed,
          canPlay: canPlay(),
          activeVoices: activeVoiceEnds.length,
          totalVoicesCreated,
          ambienceActive,
          currentBiomeKey,
          wrappedCount: originals.size
        };
      }
    };

    return controller;
  }

  function install(sound, getGameState) {
    if (!sound) return null;
    if (activeController) activeController.uninstall();
    activeController = createController(sound, getGameState);
    return activeController;
  }

  function delegate(method) {
    return function () {
      if (!activeController || typeof activeController[method] !== 'function') return false;
      return activeController[method].apply(activeController, arguments);
    };
  }

  const instrumentsProxy = {
    guzheng: (...args) => activeController ? activeController.instruments.guzheng(...args) : false,
    taiko: (...args) => activeController ? activeController.instruments.taiko(...args) : false,
    templeBell: (...args) => activeController ? activeController.instruments.templeBell(...args) : false,
    xiaoFlute: (...args) => activeController ? activeController.instruments.xiaoFlute(...args) : false,
    silkWhoosh: (...args) => activeController ? activeController.instruments.silkWhoosh(...args) : false,
    jadePing: (...args) => activeController ? activeController.instruments.jadePing(...args) : false,
    crackle: (...args) => activeController ? activeController.instruments.crackle(...args) : false
  };

  root.NanoAssets = root.NanoAssets || { hooks: {} };
  root.NanoAssets.hooks = root.NanoAssets.hooks || {};
  root.NanoAssets.hooks.audio = {
    version: VERSION,
    scale: Object.freeze({ D_MAJOR_PENT, D_MINOR_PENT }),
    install,
    uninstall: () => { if (activeController) activeController.uninstall(); },
    instruments: instrumentsProxy,
    comboFinisher: delegate('comboFinisher'),
    perfectDodge: delegate('perfectDodge'),
    guardianReady: delegate('guardianReady'),
    guardianTrigger: delegate('guardianTrigger'),
    bossEntrance: delegate('bossEntrance'),
    bossPhase: delegate('bossPhase'),
    gateClear: delegate('gateClear'),
    pickup: delegate('pickup'),
    impactElement: delegate('impactElement'),
    updateBiome: delegate('updateBiome'),
    setPaused: delegate('setPaused'),
    silence: delegate('silence'),
    getDiagnostics: () => activeController ? activeController.getDiagnostics() : { installed: false, canPlay: false, activeVoices: 0, totalVoicesCreated: 0, ambienceActive: false, currentBiomeKey: null, wrappedCount: 0 }
  };
})(globalThis);
