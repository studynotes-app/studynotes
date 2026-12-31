'use strict';

// A downloaded file:// preview cannot run the web editor from a file URL.
if (location.protocol === 'file:') {
  // ("../" on the English page, "../../" one language down; the switcher also has a "../")
  for (const link of document.querySelectorAll('a[href="../"]:not([data-lang]), a[href="../../"]')) {
    link.href = 'https://studynotes-app.github.io/studynotes/';
  }
  for (const link of document.querySelectorAll('a[data-lang]')) link.href += 'index.html';
}

// Language switcher: a choice is remembered and beats the browser language.
const langMenu = document.querySelector('.lang');
if (langMenu) {
  for (const link of langMenu.querySelectorAll('a[data-lang]')) {
    link.addEventListener('click', () => {
      try { localStorage.setItem('studynotes-site-lang', link.dataset.lang); } catch { /* storage blocked */ }
    });
  }
  addEventListener('click', e => { if (!langMenu.contains(e.target)) langMenu.open = false; });
  langMenu.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !langMenu.open) return;
    langMenu.open = false;
    langMenu.querySelector('summary').focus();
  });
}

const params = new URLSearchParams(location.search);
const RECORD_SCENE = params.get('record') || '';
const THEME_PARAM = params.get('theme') || '';
if (THEME_PARAM === 'light' || THEME_PARAM === 'dark' || THEME_PARAM === 'black') {
  document.documentElement.dataset.theme = THEME_PARAM;
}
const lightQuery = matchMedia('(prefers-color-scheme: light)');
const isLightTheme = () => {
  const forced = document.documentElement.dataset.theme;
  if (forced === 'light') return true;
  if (forced === 'dark' || forced === 'black') return false;
  return lightQuery.matches;
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Shared Tour component used by BOTH the main product tour and the Pro Black-theme tour.
 * - Single continuous clock (totalElapsed) across scenes: constant speed within each scene,
 *   zero freeze or jump-back across scene boundaries, resets only at the loop end.
 * - Hovering never pauses; only Space/Escape on a focused tab and leaving the viewport pause.
 * - Responsive tab bar with smooth left/right scroll fades and active-tab auto-centering.
 * - A scene is a film (scenes.js) that draws its own cursor; the cursor goes on from scene to scene.
 * - Deterministic seek(scene, ms) + ?record=<scene>&theme=light for in-app Guide recording.
 */
class Tour {
  constructor(root, scenes) {
    this.root = root;
    this.scenes = scenes;
    this.barWrap = root.querySelector('.tour-bar-wrap');
    this.tabsEl = root.querySelector('.tour-tabs');
    this.pillEl = root.querySelector('.tour-pill');
    this.progressEl = root.querySelector('.tour-progress-fill');
    this.statusEl = root.querySelector('.tour-status');
    this.stageEl = root.querySelector('.tour-stage');
    this.viewportEl = root.querySelector('.tour-viewport');
    this.desktopEl = root.querySelector('.tour-desktop-wrap');
    this.phoneEl = root.querySelector('.tour-phone');
    this.cursorEl = root.querySelector('.tour-cursor');
    this.tabBtns = [...root.querySelectorAll('[role="tab"]')];
    this.panels = new Map(
      [...root.querySelectorAll('[data-scene-panel]')].map(el => [el.dataset.scenePanel, el]),
    );
    this.near = false; // nothing is loaded before the tour is close

    // Build single-clock timeline offsets
    this.sceneStarts = [];
    let acc = 0;
    for (const s of this.scenes) {
      this.sceneStarts.push(acc);
      acc += s.duration;
    }
    this.totalDuration = Math.max(acc, 1);

    this.index = -1;
    this.totalElapsed = 0;
    this.localElapsed = 0;
    this.lastTime = 0;
    this.visible = false;
    this.keyPaused = false;
    this.deterministic = Boolean(RECORD_SCENE);
    this.manualFocus = null; // 'phone' | 'desktop' | null
    this.tabSegments = [];

    this.initScenes();
    this.bindEvents();
    this.measure();
    this.applySceneIndex(0, { deterministicEntry: true, instantScroll: true });
    this.renderFrame();

    this.io = new IntersectionObserver(
      ([entry]) => {
        this.visible = entry.isIntersecting;
        this.lastTime = performance.now();
      },
      { threshold: 0.02 },
    );
    this.io.observe(this.root);
    this.nearIo = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      this.nearIo.disconnect();
      this.near = true;
      this.prepare();
    }, { rootMargin: '700px' });
    this.nearIo.observe(this.root);

    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(this.stageEl);
    this.ro.observe(this.tabsEl);
    if (this.barWrap) this.ro.observe(this.barWrap);

    this._raf = requestAnimationFrame(t => this.tick(t));
  }

  initScenes() {
    for (const s of this.scenes) {
      s.panel = this.panels.get(s.id);
      if (s.init) s.init(s.panel, this);
    }
  }

  bindEvents() {
    this.tabBtns.forEach((btn, i) => {
      btn.addEventListener('click', () => {
        this.deterministic = false;
        this.manualFocus = null;
        this.jumpToScene(i);
      });
      btn.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const next = (i + 1) % this.scenes.length;
          this.tabBtns[next].focus();
          this.deterministic = false;
          this.jumpToScene(next);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const prev = (i - 1 + this.scenes.length) % this.scenes.length;
          this.tabBtns[prev].focus();
          this.deterministic = false;
          this.jumpToScene(prev);
        } else if (e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          this.keyPaused = !this.keyPaused;
          this.root.dataset.paused = String(this.keyPaused);
          if (this.statusEl) {
            this.statusEl.textContent = this.statusEl.dataset[this.keyPaused ? 'paused' : 'playing'];
          }
          this.lastTime = performance.now();
        }
      });
    });

    if (this.barWrap) {
      this.barWrap.addEventListener('scroll', () => this.updateBarFades(), { passive: true });
    }

    if (this.phoneEl) {
      this.phoneEl.addEventListener('click', () => {
        const driveIdx = this.scenes.findIndex(s => s.id === 'drive');
        if (this.index !== driveIdx && driveIdx >= 0) this.jumpToScene(driveIdx);
        this.manualFocus = this.stageEl.classList.contains('phone-focus') ? 'desktop' : 'phone';
        this.setPhoneFocus(this.manualFocus === 'phone');
      });
    }
    if (this.desktopEl) {
      this.desktopEl.addEventListener('click', () => {
        if (this.scenes[this.index].id === 'drive' && this.stageEl.classList.contains('phone-focus')) {
          this.manualFocus = 'desktop';
          this.setPhoneFocus(false);
        }
      });
    }
  }

  measure() {
    const barW = this.tabsEl.clientWidth || 1;
    const edges = [0];
    for (let i = 0; i < this.tabBtns.length - 1; i++) {
      const a = this.tabBtns[i];
      const b = this.tabBtns[i + 1];
      const mid = (a.offsetLeft + a.offsetWidth + b.offsetLeft) * 0.5;
      edges.push(clamp(mid / barW));
    }
    edges.push(1);
    this.tabSegments = this.tabBtns.map((_, i) => [edges[i], edges[i + 1]]);
    this.updatePill();
    this.updateBarFades();
    if (this.index >= 0) this.renderFrame();
  }

  updateBarFades() {
    if (!this.barWrap) return;
    const maxScroll = this.barWrap.scrollWidth - this.barWrap.clientWidth;
    if (maxScroll <= 2) {
      this.barWrap.classList.remove('has-left', 'has-right');
      return;
    }
    this.barWrap.classList.toggle('has-left', this.barWrap.scrollLeft > 4);
    this.barWrap.classList.toggle('has-right', this.barWrap.scrollLeft < maxScroll - 4);
  }

  ensureActiveTabVisible(instant = false) {
    if (!this.barWrap) return;
    const btn = this.tabBtns[this.index];
    if (!btn) return;
    const maxScroll = this.barWrap.scrollWidth - this.barWrap.clientWidth;
    if (maxScroll <= 2) {
      this.updateBarFades();
      return;
    }
    const pad = 38;
    const left = btn.offsetLeft - pad;
    const right = btn.offsetLeft + btn.offsetWidth + pad;
    const viewL = this.barWrap.scrollLeft;
    const viewR = viewL + this.barWrap.clientWidth;
    let target = viewL;
    if (left < viewL) target = Math.max(0, left);
    else if (right > viewR) target = Math.min(maxScroll, right - this.barWrap.clientWidth);
    if (Math.abs(target - viewL) > 1) {
      this.barWrap.scrollTo({ left: target, behavior: instant ? 'auto' : 'smooth' });
    }
    this.updateBarFades();
  }

  updatePill() {
    const btn = this.tabBtns[this.index];
    if (!btn || !this.pillEl) return;
    this.pillEl.style.setProperty('--pill-x', btn.offsetLeft + 'px');
    this.pillEl.style.setProperty('--pill-w', btn.offsetWidth + 'px');
  }

  /** Loads the scene that is shown and then the next one; the others give their pictures back. */
  prepare() {
    if (!this.near) return Promise.resolve();
    const theme = isLightTheme() ? 'light' : 'dark';
    const count = this.scenes.length, shown = this.scenes[this.index];
    const next = this.scenes[(this.index + 1) % count], last = this.scenes[(this.index + count - 1) % count];
    // (the last one is still fading out)
    for (const scene of this.scenes) if (scene !== shown && scene !== next && scene !== last) scene.drop();
    return shown.load(theme).then(() => {
      if (this.scenes[this.index] !== shown) return;
      this.showCursor();
      this.renderFrame();
      if (!this.deterministic) next.load(theme);
    });
  }

  // One cursor above all scenes, so that it does not fade when they change.
  showCursor() {
    const { players } = this.scenes[this.index];
    if (players && this.cursorEl.firstChild !== players[0].cursor) this.cursorEl.replaceChildren(players[0].cursor);
  }

  setPhoneFocus(on) {
    this.stageEl.classList.toggle('phone-focus', on);
    if (this.phoneEl) this.phoneEl.setAttribute('aria-pressed', String(on));
  }

  applySceneIndex(idx, { deterministicEntry = false, instantScroll = false } = {}) {
    const nextIdx = ((idx % this.scenes.length) + this.scenes.length) % this.scenes.length;
    if (nextIdx === this.index && !deterministicEntry) return;
    const before = this.scenes[this.index];
    this.index = nextIdx;
    this.manualFocus = null;
    const active = this.scenes[this.index];
    if (!deterministicEntry && before) active.enter(before.cursor(this.shownAt));

    this.tabBtns.forEach((b, i) => {
      b.setAttribute('aria-selected', String(i === this.index));
      b.tabIndex = i === this.index ? 0 : -1;
    });
    for (const s of this.scenes) {
      s.panel.classList.toggle('is-active', s === active);
    }

    const isDrive = active.id === 'drive';
    this.stageEl.classList.toggle('is-drive', isDrive);
    if (!isDrive) this.setPhoneFocus(false);

    this.updatePill();
    this.ensureActiveTabVisible(instantScroll);
    this.showCursor();
    this.prepare();
  }

  jumpToScene(idx) {
    const nextIdx = ((idx % this.scenes.length) + this.scenes.length) % this.scenes.length;
    this.totalElapsed = this.sceneStarts[nextIdx];
    this.localElapsed = 0;
    this.lastTime = performance.now();
    this.applySceneIndex(nextIdx);
    this.renderFrame();
  }

  // Deterministic seek for in-app Guide recording & visual tests (no wall clock)
  seek(sceneId, ms = 0) {
    const idx = typeof sceneId === 'number'
      ? clamp(sceneId, 0, this.scenes.length - 1)
      : this.scenes.findIndex(s => s.id === sceneId);
    if (idx < 0) return null;
    this.deterministic = true;
    this.near = true;
    document.documentElement.classList.add('is-seeking');
    const scene = this.scenes[idx];
    const clampedMs = clamp(Number(ms) || 0, 0, scene.duration);
    this.localElapsed = clampedMs;
    this.totalElapsed = this.sceneStarts[idx] + clampedMs;
    this.applySceneIndex(idx, { deterministicEntry: true, instantScroll: true });
    this.renderFrame();
    return {
      scene: scene.id,
      ms: clampedMs,
      duration: scene.duration,
      progress: parseFloat(this.root.dataset.progress || '0'),
    };
  }

  renderFrame() {
    const scene = this.scenes[this.index];
    const t = clamp(this.localElapsed / scene.duration);

    // Constant velocity within each scene; zero jump or pause across scene edges
    const seg = this.tabSegments[this.index] || [this.index / this.scenes.length, (this.index + 1) / this.scenes.length];
    const progress = lerp(seg[0], seg[1], t);
    this.progressEl.style.clipPath = `inset(0 ${((1 - progress) * 100).toFixed(3)}% 0 0)`;
    this.root.dataset.progress = progress.toFixed(5);
    this.root.dataset.scene = scene.id;

    this.shownAt = this.localElapsed;
    scene.render(this.localElapsed, this);
  }

  tick(now) {
    // Only Space/Escape pause, leaving the viewport, or deterministic seek/record pause the clock.
    // Hovering over the tab bar NEVER pauses playback.
    // (a scene waits for its pictures)
    const paused = !this.visible || this.keyPaused || this.deterministic || !(this.scenes[this.index].players || this.scenes[this.index].failed);
    if (!paused) {
      const dt = this.lastTime ? Math.min(100, Math.max(0, now - this.lastTime)) : 0;
      if (dt > 0) {
        this.totalElapsed = (this.totalElapsed + dt) % this.totalDuration;
        let idx = this.scenes.length - 1;
        for (let i = 0; i < this.scenes.length; i++) {
          if (this.totalElapsed < this.sceneStarts[i] + this.scenes[i].duration) {
            idx = i;
            break;
          }
        }
        this.localElapsed = this.totalElapsed - this.sceneStarts[idx];
        if (idx !== this.index) {
          this.shownAt = this.scenes[this.index].duration;
          this.applySceneIndex(idx);
        }
        this.renderFrame();
      }
    }
    this.lastTime = now;
    this._raf = requestAnimationFrame(ts => this.tick(ts));
  }
}

const { mainScenes, proScenes } = window.__tourScenes;
const mainTour = new Tour(document.getElementById('main-tour'), mainScenes);
const proTour = new Tour(document.getElementById('pro-tour'), proScenes);

lightQuery.addEventListener('change', () => mainTour.prepare());

// Public deterministic API for the in-app Guide recorder & automated checks
window.__tour = {
  seek(sceneId, ms = 0) {
    if (mainScenes.some(s => s.id === sceneId)) return mainTour.seek(sceneId, ms);
    if (proScenes.some(s => s.id === sceneId)) return proTour.seek(sceneId, ms);
    return null;
  },
  /** Resolves when the scenes that are shown have their pictures. */
  ready() { return Promise.all([mainTour, proTour].map(t => t.near && t.prepare())).then(() => {}); },
  play() {
    document.documentElement.classList.remove('is-seeking');
    mainTour.deterministic = false;
    proTour.deterministic = false;
    const now = performance.now();
    mainTour.lastTime = now;
    proTour.lastTime = now;
    mainTour.prepare();
    proTour.prepare();
  },
  scenes() {
    return [
      ...mainScenes.map(s => ({ id: s.id, tour: 'main', duration: s.duration })),
      ...proScenes.map(s => ({ id: s.id, tour: 'pro', duration: s.duration })),
    ];
  },
};

// Recording mode: ?record=<scene>&theme=light shows only that scene's window filling 1280x800
if (RECORD_SCENE) {
  const isMain = mainScenes.some(s => s.id === RECORD_SCENE);
  const isPro = proScenes.some(s => s.id === RECORD_SCENE);
  if (isMain || isPro) {
    document.documentElement.classList.add('is-record');
    const host = document.getElementById(isMain ? 'demo' : 'pro');
    if (host) host.classList.add('is-record-host');
    const targetTour = isMain ? mainTour : proTour;
    requestAnimationFrame(() => {
      targetTour.measure();
      window.__tour.seek(RECORD_SCENE, 0);
    });
  }
}
