/* Journey to the West — Nano UI Polish & Asset Bridge
   Registers painterly UI assets in window.NanoAssets, injects illustrated
   action-slot medallions, bar crests, gilded radar compass ring, non-scrolling
   corner ornaments, and lightweight reactive HUD glow/vignette states.
   Strictly preserves all DOM IDs, labels, key badges, click targets, and
   never touches #quiz-host or leaderboard DOM. */
(function (root) {
  'use strict';

  const ACTION_ICON_MAP = [
    ['slot-attack', 'icon-attack'],
    ['slot-special', 'icon-special'],
    ['slot-cast', 'icon-cast'],
    ['slot-dash', 'icon-dash'],
    ['slot-hex', 'icon-hex']
  ];

  const BAR_EMBLEM_MAP = [
    ['hp-bar', 'hp'],
    ['qi-bar', 'qi'],
    ['awaken-bar', 'awaken']
  ];

  const READY_RE = /Strike ready|近战就绪/i;

  let installed = false;
  let observer = null;
  let pollTimer = null;
  let vignetteEl = null;

  function registerAssets() {
    const nano = root.NanoAssets;
    if (!nano || typeof nano.register !== 'function') return false;
    nano.register('ui_action_icons', 'nano_assets/ui_action_icons.webp', { cols: 3, rows: 2 });
    nano.register('ui_ornaments', 'nano_assets/ui_ornaments.webp', { cols: 2, rows: 2 });
    nano.register('ui_bars_emblem', 'nano_assets/ui_bars_emblem.webp', { cols: 2, rows: 1 });
    nano.register('ui_corner', 'nano_assets/ui_corner.webp', { cols: 1, rows: 1 });
    nano.register('ui_seal', 'nano_assets/ui_seal.webp', { cols: 1, rows: 1 });
    nano.register('ui_compass', 'nano_assets/ui_compass.webp', { cols: 1, rows: 1 });
    nano.register('ui_divider', 'nano_assets/ui_divider.webp', { cols: 1, rows: 1 });
    nano.register('ui_emblem_hp', 'nano_assets/ui_emblem_hp.webp', { cols: 1, rows: 1 });
    nano.register('ui_emblem_qi', 'nano_assets/ui_emblem_qi.webp', { cols: 1, rows: 1 });
    return true;
  }

  function parsePercent(el) {
    if (!el) return null;
    const raw = el.style && el.style.width ? el.style.width.trim() : '';
    const m = /^([0-9]+(?:\.[0-9]+)?)%$/.exec(raw);
    if (!m) return null;
    const val = Number(m[1]);
    return Number.isFinite(val) ? val : null;
  }

  function injectActionIcons() {
    for (const [id, iconClass] of ACTION_ICON_MAP) {
      const slot = document.getElementById(id);
      if (!slot || slot.querySelector('.nano-slot-icon')) continue;
      const icon = document.createElement('span');
      icon.className = 'nano-slot-icon ' + iconClass;
      icon.setAttribute('aria-hidden', 'true');
      const label = slot.querySelector('.slot-label');
      if (label) {
        slot.insertBefore(icon, label);
      } else {
        slot.appendChild(icon);
      }
    }
  }

  function injectBarEmblems() {
    for (const [barId, kind] of BAR_EMBLEM_MAP) {
      const bar = document.getElementById(barId);
      const wrapper = bar && bar.closest('.bar-wrapper');
      if (!wrapper || wrapper.querySelector('.nano-bar-emblem')) continue;
      wrapper.classList.add('has-nano-emblem');
      const crest = document.createElement('span');
      crest.className = 'nano-bar-emblem ' + kind;
      crest.setAttribute('aria-hidden', 'true');
      wrapper.insertBefore(crest, wrapper.firstChild);
    }
  }

  function wrapRadarCompass() {
    const radar = document.getElementById('journey-radar');
    if (!radar || !radar.parentNode) return;
    if (radar.parentNode.classList && radar.parentNode.classList.contains('nano-radar-frame')) return;
    const frame = document.createElement('div');
    frame.className = 'nano-radar-frame';
    radar.parentNode.insertBefore(frame, radar);
    frame.appendChild(radar);
  }

  function addCorners(el, compact) {
    if (!el || el.querySelector(':scope > .nano-corner')) return;
    el.classList.add('nano-ornament-host');
    for (const pos of ['tl', 'tr', 'bl', 'br']) {
      const corner = document.createElement('span');
      corner.className = 'nano-corner ' + pos + (compact ? ' compact' : '');
      corner.setAttribute('aria-hidden', 'true');
      el.appendChild(corner);
    }
  }

  function injectPanelOrnaments() {
    // Only decorate non-scrolling shells so flourishes never drift during scroll.
    addCorners(document.querySelector('#pause-modal .pause-box'), false);
    addCorners(document.getElementById('guardian-tracker'), true);
  }

  function ensureVignette() {
    let el = document.getElementById('nano-vignette');
    if (!el) {
      el = document.createElement('div');
      el.id = 'nano-vignette';
      el.setAttribute('aria-hidden', 'true');
      const host = document.getElementById('game-container') || document.body;
      host.appendChild(el);
    }
    vignetteEl = el;
    return el;
  }

  function isInActiveGame() {
    const start = document.getElementById('start-screen');
    if (start) {
      const cs = getComputedStyle(start);
      if (cs.display !== 'none' && cs.visibility !== 'hidden') return false;
    }
    return true;
  }

  function refresh() {
    if (typeof document === 'undefined') return;
    const inGame = isInActiveGame();

    // 1. Dynamic low-HP / critical-HP vignette
    const vignette = vignetteEl || ensureVignette();
    const hpBar = document.getElementById('hp-bar');
    const hpPct = parsePercent(hpBar);
    const lowHp = inGame && hpPct !== null && hpPct > 0 && hpPct <= 30;
    const critHp = inGame && hpPct !== null && hpPct > 0 && hpPct <= 15;
    vignette.classList.toggle('is-low-hp', lowHp && !critHp);
    vignette.classList.toggle('is-critical-hp', critHp);

    // 2. Awakening 100% golden pulse
    const awakenBar = document.getElementById('awaken-bar');
    const awakenWrap = awakenBar && awakenBar.closest('.bar-wrapper');
    if (awakenWrap) {
      const awakenPct = parsePercent(awakenBar);
      const awakenReady = inGame && awakenPct !== null && awakenPct >= 99.5;
      awakenWrap.classList.toggle('is-awaken-ready', awakenReady);
    }

    // 3. Guardian Strike ready glow
    const tracker = document.getElementById('guardian-tracker');
    const meter = document.getElementById('guardian-meter');
    if (tracker && meter) {
      const ready = inGame && !tracker.hidden && READY_RE.test(meter.textContent || '');
      tracker.classList.toggle('is-guardian-ready', ready);
    }
  }

  function bindObservers() {
    if (observer || typeof MutationObserver !== 'function') return;
    observer = new MutationObserver(refresh);
    const targets = [
      document.getElementById('hp-bar'),
      document.getElementById('awaken-bar'),
      document.getElementById('guardian-meter'),
      document.getElementById('start-screen')
    ];
    for (const target of targets) {
      if (!target) continue;
      observer.observe(target, {
        attributes: true,
        attributeFilter: ['style', 'hidden', 'class'],
        childList: target.id === 'guardian-meter',
        characterData: target.id === 'guardian-meter',
        subtree: target.id === 'guardian-meter'
      });
    }
  }

  function install() {
    if (typeof document === 'undefined') return false;
    registerAssets();
    injectActionIcons();
    injectBarEmblems();
    wrapRadarCompass();
    injectPanelOrnaments();
    ensureVignette();
    bindObservers();
    refresh();

    if (!installed) {
      installed = true;
      // Lightweight fallback poll handles state transitions without using rAF.
      pollTimer = setInterval(() => {
        if (!document.hidden) refresh();
      }, 250);
    }
    return true;
  }

  function destroy() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    installed = false;
  }

  const api = {
    install,
    refresh,
    registerAssets,
    destroy
  };

  if (root.NanoAssets && root.NanoAssets.hooks) {
    root.NanoAssets.hooks.ui = api;
  }
  root.NanoUI = api;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', install, { once: true });
    } else {
      install();
    }
  }
})(globalThis);
