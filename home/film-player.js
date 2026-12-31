'use strict';

/* Plays a "film": a guide clip described as plain data (see tools/guide/film.js, which makes it).
   Screens of the real app are the layers; the cursor, ink, typing, dragging and the camera are drawn here.
   Everything is a pure function of the time, so the recorder (tools/guide/films.js) and the website
   show exactly the same picture for the same millisecond. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Film = make();
})(typeof self === 'undefined' ? this : self, () => {
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  // Minimum jerk: how a hand moves. Speed and acceleration are zero at both ends.
  const calm = (u) => { const t = clamp(u); return t * t * t * (t * (t * 6 - 15) + 10); };
  const out = (u) => 1 - (1 - clamp(u)) ** 3;
  const span = (t, { t0, t1 }) => (t1 > t0 ? clamp((t - t0) / (t1 - t0)) : t >= t1 ? 1 : 0);
  const mix = (a, b, u) => a + (b - a) * u;

  function lengths(path) {
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    return cum;
  }
  // The path up to the part `u` of its length; the last point is the tip.
  function upTo(path, u) {
    const cum = lengths(path), goal = cum.at(-1) * clamp(u), cut = [path[0]];
    for (let i = 1; i < path.length; i++) {
      if (cum[i] < goal) { cut.push(path[i]); continue; }
      const f = clamp((goal - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]));
      cut.push(path[i].map((v, k) => mix(path[i - 1][k] ?? v, v, f)));
      break;
    }
    return cut;
  }

  function cursorAt(film, ms) {
    let at = film.start;
    for (const move of film.moves) {
      if (ms < move.t0) break;
      if (move.samples) {
        const f = span(ms, move) * (move.samples.length - 1), i = Math.min(move.samples.length - 2, Math.floor(f)), [a, b] = [move.samples[i], move.samples[i + 1]];
        at = [mix(a[0], b[0], f - i), mix(a[1], b[1], f - i)];
        continue;
      }
      const u = calm(span(ms, move));
      if (move.path) { at = upTo(move.path, u).at(-1); continue; }
      const [x0, y0] = move.a, [x1, y1] = move.b, side = 4 * u * (1 - u) * move.bend; // a slight arc
      at = [mix(x0, x1, u) - (y1 - y0) * side, mix(y0, y1, u) + (x1 - x0) * side];
    }
    return [at[0], at[1]];
  }
  function cameraAt(film, ms) {
    let cam = { x: film.w / 2, y: film.h / 2, z: 1 };
    for (const c of film.camera) {
      if (ms < c.t0) break;
      const u = calm(span(ms, c));
      cam = { x: mix(cam.x, c.x, u), y: mix(cam.y, c.y, u), z: Math.exp(mix(Math.log(cam.z), Math.log(c.z), u)) };
    }
    return cam;
  }
  function bezier(x1, y1, x2, y2) {
    const bx = (t) => 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3;
    const by = (t) => 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3;
    return (u) => {
      const x = clamp(u);
      let lo = 0, hi = 1;
      for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; }
      return by((lo + hi) / 2);
    };
  }

  // Exact geometry and smoothing of the eyes in src/renderer/notch-signs.js (drawn in a 74 x 18 viewBox).
  const EYE_W = 74, EYE_H = 18, EYE_C = EYE_H / 2;
  const EYE_SHUT = 75, EYE_HOLD = 35, EYE_REOPEN = 150, EYE_BLINK = EYE_SHUT + EYE_HOLD + EYE_REOPEN;
  const EYE_CATCH = { wide: 520, blink: 330 }, EYE_GULP = { blink: 210, away: 330 };
  const eyeSoft = (x) => x * x * (3 - 2 * x);
  const eyeLids = (a) => (a < 0 || a >= EYE_BLINK ? 1 : a < EYE_SHUT ? 1 - eyeSoft(a / EYE_SHUT) : a < EYE_SHUT + EYE_HOLD ? 0 : eyeSoft((a - EYE_SHUT - EYE_HOLD) / EYE_REOPEN));
  const eyeCaught = (a) => ({ lid: eyeLids(a - EYE_CATCH.blink), wide: a > 0 && a < EYE_CATCH.wide ? Math.sin(a / EYE_CATCH.wide * Math.PI) : 0 });
  const eyeAim = (dx, dy) => { const far = Math.hypot(dx, dy) || 1, k = Math.min(1, far / 60) / far; return { x: dx * k, y: dy * k }; };

  function eyeRectAt(item, ms) {
    let cur = item.states[0];
    for (let i = 1; i < item.states.length; i++) {
      const st = item.states[i];
      if (ms < st.t0) break;
      const e = st.ease ? bezier(st.ease[0], st.ease[1], st.ease[2], st.ease[3]) : calm;
      const u = e(span(ms, st));
      cur = {
        x: mix(cur.x, st.x, u), y: mix(cur.y, st.y, u),
        w: mix(cur.w, st.w, u), h: mix(cur.h, st.h, u),
        opacity: mix(cur.opacity, st.opacity, u),
      };
    }
    return cur;
  }

  function simulateEyes(film, item) {
    const dt = 10, n = Math.ceil(film.duration / dt) + 1;
    const events = [...(item.events || [])].sort((a, b) => a.t - b.t);
    const out = new Array(n);
    const r0 = eyeRectAt(item, 0), c0 = cursorAt(film, 0);
    const look = eyeAim(c0[0] - (r0.x + r0.w / 2), c0[1] - (r0.y + r0.h / 2));
    let ei = 0, began = -1e9, gulped = -1e9, blinked = -1e9, seeing = false;
    for (let i = 0; i < n; i++) {
      const t = Math.min(film.duration, i * dt);
      while (ei < events.length && events[ei].t <= t) {
        const ev = events[ei++];
        if (ev.kind === 'catch') began = ev.t;
        else if (ev.kind === 'see') seeing = true;
        else if (ev.kind === 'gulp') { seeing = false; gulped = ev.t; }
        else if (ev.kind === 'blink') blinked = ev.t;
      }
      const r = eyeRectAt(item, t), cur = cursorAt(film, t);
      const aim = eyeAim(cur[0] - (r.x + r.w / 2), cur[1] - (r.y + r.h / 2));
      const c = eyeCaught(t - began);
      const to = seeing || t - gulped < EYE_GULP.away ? { x: 0.95, y: 0.1 } : aim;
      if (i > 0) {
        const near = 1 - Math.exp(-Math.min(50, dt) / 55);
        for (const k of ['x', 'y']) look[k] = Math.abs(to[k] - look[k]) < 0.02 ? to[k] : look[k] + (to[k] - look[k]) * near;
      }
      const lid = Math.min(c.lid, eyeLids(t - gulped - EYE_GULP.blink), eyeLids(t - blinked));
      out[i] = { x: look.x, y: look.y, lid, wide: c.wide, r, cur };
    }
    return { dt, samples: out };
  }

  function eyeSampleAt(sim, ms) {
    const f = clamp(ms / sim.dt, 0, sim.samples.length - 1);
    const i = Math.min(sim.samples.length - 2, Math.floor(f)), u = f - i;
    const a = sim.samples[i], b = sim.samples[Math.max(0, i + 1)];
    if (!b || u === 0) return a;
    return {
      x: mix(a.x, b.x, u), y: mix(a.y, b.y, u),
      lid: mix(a.lid, b.lid, u), wide: mix(a.wide, b.wide, u),
      r: {
        x: mix(a.r.x, b.r.x, u), y: mix(a.r.y, b.r.y, u),
        w: mix(a.r.w, b.r.w, u), h: mix(a.r.h, b.r.h, u),
        opacity: mix(a.r.opacity, b.r.opacity, u),
      },
      cur: [mix(a.cur[0], b.cur[0], u), mix(a.cur[1], b.cur[1], u)],
    };
  }

  /** Where a point of the app is in the picture (the camera may be close). */
  const project = (film, cam, [x, y]) => [(x - cam.x) * cam.z + film.w / 2, (y - cam.y) * cam.z + film.h / 2];

  // Ink with the width of the pressure and thin ends, as an outline.
  function ribbon(pts, width) {
    if (pts.length < 2) return '';
    const left = [], right = [];
    pts.forEach(([x, y, p = 0.6], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const r = width * 0.62 * (0.55 + 0.75 * p) * (0.55 + 0.45 * Math.min(1, i / 3, (pts.length - 1 - i) / 3));
      const nx = -(b[1] - a[1]) / len * r, ny = (b[0] - a[0]) / len * r;
      left.push([x + nx, y + ny]); right.unshift([x - nx, y - ny]);
    });
    return 'M' + [...left, ...right].map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z';
  }

  const SVG = 'http://www.w3.org/2000/svg';
  const add = (parent, tag, cls, svg) => {
    const el = svg ? document.createElementNS(SVG, tag) : document.createElement(tag);
    if (cls) el.setAttribute('class', cls);
    parent.append(el);
    return el;
  };
  const px = (n) => `${n.toFixed(2)}px`;

  class Player {
    /** `src(name)` gives the address of a picture. The host element has the size of the film's picture. */
    constructor(host, film, src) {
      this.film = film;
      this.host = host;
      host.classList.add('film');
      host.dataset.kind = film.kind;
      this.world = add(host, 'div', 'film-world');
      this.world.style.width = px(film.w);
      this.world.style.height = px(film.h);
      const picture = (parent, name) => { const img = add(parent, 'img'); img.alt = ''; img.draggable = false; img.decoding = 'sync'; img.src = src(name); return img; };
      const crop = (cls, name, box) => {
        const el = add(this.world, 'div', cls), img = picture(el, name);
        Object.assign(el.style, { left: px(box.x), top: px(box.y), width: px(box.w), height: px(box.h) });
        Object.assign(img.style, { width: px(film.w), height: px(film.h), left: px(-box.x), top: px(-box.y) });
        return el;
      };
      const drawInk = (item) => {
        const svg = add(this.world, 'svg', 'film-ink', true);
        svg.setAttribute('viewBox', `0 0 ${film.w} ${film.h}`);
        if (item.blend) svg.style.mixBlendMode = item.blend;
        return { svg, path: add(svg, 'path', '', true), item };
      };
      // The ink of the app's own next picture, uncovered along the way of the pen.
      const drawPen = (item) => {
        const svg = add(this.world, 'svg', 'film-ink', true), id = `film-pen-${this.pens.length}`;
        svg.setAttribute('viewBox', `0 0 ${film.w} ${film.h}`);
        const lines = add(svg, item.img ? 'mask' : 'g', '', true);
        lines.setAttribute('style', `fill:none;stroke:${item.img ? '#fff' : item.color};stroke-width:${item.width * (item.img ? 2 : 1)};stroke-linecap:round;stroke-linejoin:round`);
        if (item.img) {
          Object.entries({ id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: film.w, height: film.h }).forEach(([k, v]) => lines.setAttribute(k, v));
          const img = add(svg, 'image', '', true);
          Object.entries({ href: src(item.img), width: film.w, height: film.h, mask: `url(#${id})` }).forEach(([k, v]) => img.setAttribute(k, v));
        }
        return { svg, lines: item.strokes.map(() => add(lines, 'path', '', true)), item };
      };
      // In the order of the film, so a later picture covers what was drawn before it.
      this.layers = []; this.pens = []; this.ink = []; this.typed = []; this.ghosts = []; this.glides = []; this.scrolls = []; this.trans = []; this.marks = []; this.reveals = []; this.flies = []; this.eyesList = []; this.dotsList = [];
      for (const item of film.items) {
        if (item.type === 'layer') {
          const el = add(this.world, 'div', 'film-layer');
          picture(el, item.img);
          this.layers.push({ el, item, pop: item.box ? crop('film-pop', item.img, item.box) : null });
        } else if (item.type === 'ink') this.ink.push(drawInk(item));
        else if (item.type === 'pen') this.pens.push(drawPen(item));
        else if (item.type === 'text') {
          const el = add(this.world, 'div', 'film-text');
          Object.assign(el.style, { left: px(item.x), top: px(item.y), width: item.w ? px(item.w) : 'max-content', color: item.color, font: item.font });
          this.typed.push({ el, item, run: add(el, 'span'), caret: add(el, 'i') });
        } else if (item.type === 'ghost') this.ghosts.push({ el: crop('film-ghost', item.img, item.box), item });
        else if (item.type === 'glide') this.glides.push({ el: crop('film-ghost', item.img, item.box), item });
        else if (item.type === 'reveal') {
          const el = crop('film-ghost', item.img, { ...item.box, w: 0, h: 0 });
          el.style.borderRadius = '0';
          el.style.outline = item.outline;
          this.reveals.push({ el, item });
        } else if (item.type === 'scroll') {
          const el = add(this.world, 'div', 'film-scroll'), b = item.box;
          Object.assign(el.style, { left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });
          const pane = (name) => {
            const p = add(el, 'div', 'film-scroll-pane'), img = picture(p, name);
            Object.assign(img.style, { width: px(film.w), height: px(film.h), left: px(-b.x), top: px(-b.y) });
            return p;
          };
          this.scrolls.push({ el, was: pane(item.was), next: pane(item.img), item });
        } else if (item.type === 'trans') {
          const el = add(this.world, 'div', 'film-trans');
          if (item.mode === 'push' || item.mode === 'pop') {
            const top = item.top || 0, push = item.mode === 'push';
            if (top > 0) {
              const cap = add(el, 'div', 'film-cap');
              cap.style.height = px(top);
              const ci = picture(cap, item.img);
              Object.assign(ci.style, { width: px(film.w), height: px(film.h) });
            }
            const body = add(el, 'div', 'film-trans-body');
            body.style.top = px(top);
            const pane = (cls, name) => {
              const p = add(body, 'div', cls), im = picture(p, name);
              Object.assign(im.style, { width: px(film.w), height: px(film.h), top: px(-top) });
              return p;
            };
            const under = pane('film-trans-pane', push ? item.was : item.img);
            const scrim = add(under, 'div', 'film-scrim');
            const over = pane('film-trans-pane film-trans-over', push ? item.img : item.was);
            this.trans.push({ el, under, scrim, over, item });
          } else if (item.mode === 'sheet' || item.mode === 'closeSheet') {
            const open = item.mode === 'sheet', b = item.box;
            const under = add(el, 'div', 'film-trans-pane');
            picture(under, open ? item.was : item.img);
            const scrim = add(el, 'div', 'film-scrim');
            const card = add(el, 'div', 'film-sheet-card');
            Object.assign(card.style, { left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });
            const ci = picture(card, open ? item.img : item.was);
            Object.assign(ci.style, { width: px(film.w), height: px(film.h), left: px(-b.x), top: px(-b.y) });
            this.trans.push({ el, scrim, card, item });
          } else if (item.mode === 'switchSheet') {
            const under = add(el, 'div', 'film-trans-pane');
            picture(under, item.under);
            const scrim = add(el, 'div', 'film-scrim');
            const card = (box, img) => {
              const el = add(under.parentNode, 'div', 'film-sheet-card');
              Object.assign(el.style, { left: px(box.x), top: px(box.y), width: px(box.w), height: px(box.h) });
              const im = picture(el, img);
              Object.assign(im.style, { width: px(film.w), height: px(film.h), left: px(-box.x), top: px(-box.y) });
              return el;
            };
            const oldCard = card(item.from, item.was), newCard = card(item.to, item.img);
            this.trans.push({ el, scrim, oldCard, newCard, item });
          } else if (item.mode === 'swap') {
            const b = item.box || { x: 0, y: item.top || 0, w: film.w, h: film.h - (item.top || 0) };
            const baseWas = add(el, 'div', 'film-trans-pane');
            picture(baseWas, item.was);
            const baseImg = add(el, 'div', 'film-trans-pane');
            picture(baseImg, item.img);
            const boxEl = add(el, 'div', 'film-swap-box');
            Object.assign(boxEl.style, { left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });
            const [bgA, bgB] = Array.isArray(item.bg) ? item.bg : [item.bg || '#f2f2f7', null];
            boxEl.style.background = bgA;
            const bg2 = bgB ? add(boxEl, 'div', 'film-swap-bg') : null;
            if (bg2) bg2.style.background = bgB;
            const cut = (name) => {
              const p = add(boxEl, 'div', 'film-trans-pane'), im = picture(p, name);
              Object.assign(im.style, { width: px(film.w), height: px(film.h), left: px(-b.x), top: px(-b.y) });
              return p;
            };
            const paneWas = cut(item.was), paneImg = cut(item.img);
            this.trans.push({ el, baseImg, bg2, paneWas, paneImg, item });
          }
        } else if (item.type === 'mark') {
          const el = add(this.world, 'div', 'film-mark ' + item.cls);
          Object.assign(el.style, { left: px(item.x), top: px(item.y), width: px(item.w), height: px(item.h), background: item.color || '' });
          this.marks.push({ el, item });
        } else if (item.type === 'fly') {
          this.flies.push({ item });
        } else if (item.type === 'eyes') {
          this.eyesList.push({ item, sim: simulateEyes(film, item) });
        } else if (item.type === 'dots') {
          this.dotsList.push({ item });
        }
      }
      // Flying cards and eyes sit above all layers/pops inside world so they track camera zoom and never get covered by a layer update.
      for (const entry of this.flies) {
        const { item } = entry, el = crop('film-fly', item.img, item.box);
        if (item.border) el.style.border = item.border;
        if (item.shadow === false) el.style.boxShadow = 'none';
        entry.el = el;
      }
      // Eyes sit above all layers/pops inside world so they track camera zoom and stay visible on top of the notch.
      for (const entry of this.eyesList) {
        const svg = add(this.world, 'svg', 'film-eyes', true);
        svg.setAttribute('viewBox', `0 0 ${EYE_W} ${EYE_H}`);
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        const defs = add(svg, 'defs', '', true);
        const parts = [-1, 1].map((side, i) => {
          const id = `film-eye-${this.eyesList.indexOf(entry)}-${i}`;
          const cp = add(defs, 'clipPath', '', true);
          cp.setAttribute('id', id);
          const clipEl = add(cp, 'ellipse', '', true);
          const sclera = add(svg, 'ellipse', '', true);
          sclera.setAttribute('fill', 'rgba(236,239,244,0.96)');
          const pupil = add(svg, 'circle', '', true);
          pupil.setAttribute('fill', '#0b0c0e');
          pupil.setAttribute('clip-path', `url(#${id})`);
          pupil.setAttribute('r', '2.7');
          return { side, clipEl, sclera, pupil };
        });
        entry.svg = svg;
        entry.parts = parts;
      }
      // Five-dot notch sign (exact geometry and pulse of src/renderer/notch-signs.js) above layers.
      for (const entry of this.dotsList) {
        const svg = add(this.world, 'svg', 'film-eyes', true);
        svg.setAttribute('viewBox', `0 0 ${EYE_W} ${EYE_H}`);
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        entry.svg = svg;
        entry.bars = Array.from({ length: 5 }, (_, i) => {
          const rect = add(svg, 'rect', '', true);
          rect.setAttribute('x', (EYE_W / 2 + (i - 2) * 9 - 1.8).toFixed(2));
          rect.setAttribute('width', '3.6');
          rect.setAttribute('rx', '1.8');
          return rect;
        });
      }
      this.keys = film.keys.map((item) => {
        const el = add(host, 'div', 'film-keys');
        item.text.split('+').forEach((key) => { add(el, 'kbd').textContent = key; });
        return { el, item };
      });
      host.dataset.theme = film.theme || 'light';
      this.says = (film.says || []).map((item) => {
        const el = add(host, 'div', 'film-say'), haze = add(el, 'div', 'film-haze'), words = add(el, 'div', 'film-words');
        if (typeof item.dark === 'boolean') el.dataset.theme = item.dark ? 'dark' : 'light';
        for (let i = 0; i < 3; i++) add(haze, 'i');
        words.textContent = item.text;
        return { el, haze, words, item };
      });
      this.cursor = add(host, 'div', 'film-cursor');
      this.ripple = add(this.cursor, 'span', 'film-ripple');
      this.dot = add(this.cursor, 'span', 'film-dot');
      this.right = add(this.cursor, 'span', 'film-right');
      this.right.textContent = film.presses.find((p) => typeof p.right === 'string')?.right || 'Right-click';
    }

    ready() { return Promise.all([...this.host.querySelectorAll('img')].map((img) => img.decode())); }

    seek(ms) {
      const { film } = this, t = clamp(ms, 0, film.duration), scale = (this.host.clientWidth || film.w) / film.w;
      const cam = cameraAt(film, t);
      // never look past the edge of the window
      cam.x = clamp(cam.x, film.w / 2 / cam.z, film.w - film.w / 2 / cam.z);
      cam.y = clamp(cam.y, film.h / 2 / cam.z, film.h - film.h / 2 / cam.z);
      const z = cam.z * scale;
      this.world.style.transform = `translate(${px(film.w / 2 * scale - cam.x * z)}, ${px(film.h / 2 * scale - cam.y * z)}) scale(${z.toFixed(5)})`;

      for (const { el, item } of this.reveals) {
        const [x, y] = cursorAt(film, t);
        el.style.visibility = t >= item.t0 && t <= item.t1 ? 'visible' : 'hidden';
        el.style.width = px(Math.max(0, x - item.box.x));
        el.style.height = px(Math.max(0, y - item.box.y));
      }
      let covered = false;
      for (let i = this.layers.length - 1; i >= 0; i--) {
        const { el, item, pop } = this.layers[i], u = item.t1 ? span(t, item) : 1;
        el.style.visibility = covered || u <= 0 ? 'hidden' : 'visible';
        el.style.opacity = calm(u).toFixed(4);
        const x = item.slide ? (1 - calm(u)) * item.slide[0] : 0, y = item.slide ? (1 - calm(u)) * item.slide[1] : 0;
        el.style.transform = item.slide && !pop ? `translate(${px(x)}, ${px(y)})` : '';
        if (pop) {
          const moving = u > 0 && u < 1 && !covered, b = item.box;
          pop.style.visibility = moving ? 'visible' : 'hidden';
          // while the menu, sheet or dialog enters, its place in the full picture stays empty
          el.style.clipPath = moving ? `path(evenodd, "M0 0H${film.w}V${film.h}H0ZM${b.x} ${b.y}h${b.w}v${b.h}h${-b.w}Z")` : '';
          pop.style.opacity = out(u * 1.4).toFixed(4);
          if (item.slide) {
            pop.style.transformOrigin = '50% 100%';
            pop.style.transform = `translate(${px(x)}, ${px(y)})`;
          } else {
            pop.style.transformOrigin = `${px(item.from[0] - b.x)} ${px(item.from[1] - b.y)}`;
            // a dialog in the middle only fades in: smaller than its place, it would have a bright frame while the rest gets dark
            const dialog = Math.abs(b.x + b.w / 2 - film.w / 2) < film.w * 0.03;
            pop.style.transform = dialog ? '' : `scale(${mix(0.9, 1, calm(u)).toFixed(4)})`;
          }
        }
        if (u >= 1) covered = true;
      }
      const life = (item) => (t < item.t0 ? 0 : item.off ? 1 - calm((t - item.off) / (item.fade || 260)) : 1);
      for (const { svg, lines, item } of this.pens) {
        const on = t >= item.t0 ? life(item) : 0;
        svg.style.visibility = on > 0 ? 'visible' : 'hidden';
        if (on <= 0) continue;
        svg.style.opacity = on.toFixed(4);
        const now = t - item.t0;
        item.strokes.forEach((s, i) => {
          if (now < s[0][2]) { lines[i].setAttribute('d', ''); return; }
          let d = `M${s[0][0]} ${s[0][1]}`;
          for (let k = 1; k < s.length; k++) {
            if (s[k][2] <= now) { d += `L${s[k][0]} ${s[k][1]}`; continue; }
            const a = s[k - 1], f = (now - a[2]) / (s[k][2] - a[2]);
            d += `L${mix(a[0], s[k][0], f).toFixed(2)} ${mix(a[1], s[k][1], f).toFixed(2)}`;
            break;
          }
          lines[i].setAttribute('d', d);
        });
      }
      for (const { svg, path, item } of this.ink) {
        const u = item.even ? span(t, item) : calm(span(t, item)), on = u > 0 ? life(item) : 0;
        svg.style.visibility = on > 0 ? 'visible' : 'hidden';
        if (on <= 0) continue;
        const cut = upTo(item.path, u);
        svg.style.opacity = (on * (item.opacity ?? 1)).toFixed(4);
        if (item.line) {
          path.setAttribute('d', 'M' + cut.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L'));
          path.setAttribute('style', `fill:${item.fill || 'none'};stroke:${item.color};stroke-width:${item.width};stroke-linecap:${item.cap || 'round'};stroke-linejoin:round;stroke-dasharray:${item.dash || 'none'}`);
        } else { path.setAttribute('d', ribbon(cut, item.width)); path.setAttribute('style', `fill:${item.color};stroke:none`); }
      }
      for (const { el, item, run, caret } of this.typed) {
        const on = life(item);
        el.style.visibility = on > 0 ? 'visible' : 'hidden';
        el.style.opacity = on.toFixed(4);
        run.textContent = item.text.slice(0, Math.round(item.text.length * span(t, item)));
        caret.style.opacity = t < item.t1 || Math.floor((t - item.t1) / 500) % 2 === 0 ? 1 : 0;
      }
      const at = cursorAt(film, t);
      for (const { el, item } of this.ghosts) {
        // `hold`: stays until the next picture, which has it in its new place, is all there
        const fall = calm((t - item.t1) / (item.into ? 280 : 200));
        const on = t < item.t0 ? 0 : item.hold ? +(t < item.hold) : 1 - fall;
        el.style.visibility = on > 0 ? 'visible' : 'hidden';
        if (on <= 0) continue;
        const a = cursorAt(film, item.t0), b = cursorAt(film, Math.min(t, item.t1));
        const lift = calm((t - item.t0) / 220) * (1 - calm((t - item.t1 + 160) / 160));
        el.style.opacity = on.toFixed(4);
        el.style.transform = `translate(${px(b[0] - a[0])}, ${px(b[1] - a[1])}) scale(${((1 + (item.grow ?? 0.04) * lift) * (item.into ? 1 - 0.65 * fall : 1)).toFixed(4)})`;
        el.style.boxShadow = item.flat ? 'none' : `0 ${px(14 * lift)} ${px(34 * lift)} rgba(15,23,42,${(0.28 * lift).toFixed(3)})`;
      }
      for (const { el, item } of this.glides) {
        const u = calm(span(t, item)), on = t < item.t0 - (item.fresh ? 0 : 1) || t > item.t1 + (item.gone ? 0 : 20) ? 0 : item.fresh ? u : item.gone ? 1 - u : 1;
        el.style.visibility = on > 0 ? 'visible' : 'hidden';
        el.style.opacity = on.toFixed(4);
        el.style.transform = item.fresh ? `scale(${mix(0.9, 1, u).toFixed(4)})` : `translate(${px((item.to[0] - item.box.x) * u)}, ${px((item.to[1] - item.box.y) * u)})`;
      }
      for (const { el, was, next, item } of this.scrolls) {
        const on = t >= item.t0 && t < item.t1;
        el.style.visibility = on ? 'visible' : 'hidden';
        if (!on) continue;
        const u = calm(span(t, item));
        was.style.transform = `translate(${px(u * item.by[0])}, ${px(u * item.by[1])})`;
        next.style.transform = `translate(${px((u - 1) * item.by[0])}, ${px((u - 1) * item.by[1])})`;
      }
      for (const tr of this.trans) {
        const { el, item } = tr, on = t >= item.t0 && t < item.t1;
        el.style.visibility = on ? 'visible' : 'hidden';
        if (!on) continue;
        const u = calm(span(t, item));
        if (item.mode === 'push' || item.mode === 'pop') {
          const p = item.mode === 'push' ? u : 1 - u;
          tr.under.style.transform = `translateX(${px(-p * film.w * 0.25)})`;
          tr.scrim.style.opacity = (p * 0.14).toFixed(4);
          tr.over.style.transform = `translateX(${px((1 - p) * film.w)})`;
        } else if (item.mode === 'sheet' || item.mode === 'closeSheet') {
          const p = item.mode === 'sheet' ? u : 1 - u, dist = film.h - item.box.y;
          tr.scrim.style.opacity = (p * (item.dim ?? 0.3)).toFixed(4);
          tr.card.style.transform = `translateY(${px((1 - p) * dist)})`;
        } else if (item.mode === 'switchSheet') {
          tr.scrim.style.opacity = (item.dim * (1 - calm((u - 0.8) / 0.2))).toFixed(4);
          tr.oldCard.style.transform = `translateY(${px(u * (film.h - item.from.y))})`;
          tr.newCard.style.transform = `translateY(${px((1 - u) * (film.h - item.to.y))})`;
        } else if (item.mode === 'swap') {
          const raw = span(t, item);
          tr.baseImg.style.opacity = u.toFixed(4);
          if (tr.bg2) tr.bg2.style.opacity = calm((raw - 0.35) / 0.3).toFixed(4);
          tr.paneWas.style.opacity = raw < 0.5 ? (1 - calm(raw * 2)).toFixed(4) : '0';
          tr.paneImg.style.opacity = raw > 0.5 ? calm((raw - 0.5) * 2).toFixed(4) : '0';
        }
      }
      for (const { el, item } of this.marks) {
        const on = calm((t - item.t0) / 220) * (item.t1 ? 1 - calm((t - item.t1) / 260) : 1);
        el.style.opacity = on.toFixed(4);
        if (item.grow) el.style.transform = `scaleX(${calm(span(t, { t0: item.t0, t1: item.grow })).toFixed(4)})`;
      }
      for (const { el, item } of this.flies) {
        const raw = span(t, item), on = t >= item.t0 && t <= item.t1;
        el.style.visibility = on ? 'visible' : 'hidden';
        if (!on) continue;
        const u = calm(raw), b = item.box, cx0 = b.x + b.w / 2, cy0 = b.y + b.h / 2;
        const [x0, y0] = item.from || [cx0, cy0], [x1, y1] = item.to;
        const side = 4 * u * (1 - u) * item.bend;
        const dx = mix(x0, x1, u) - (y1 - y0) * side - cx0;
        const dy = mix(y0, y1, u) + (x1 - x0) * side - cy0;
        const op = out(raw / 0.14) * (1 - calm((raw - 0.72) / 0.28));
        el.style.opacity = op.toFixed(4);
        el.style.transform = `translate(${px(dx)}, ${px(dy)}) scale(${mix(item.startScale ?? 1, item.scale ?? 0.25, u).toFixed(4)})`;
      }
      for (const { svg, parts, sim } of this.eyesList) {
        const s = eyeSampleAt(sim, t), r = s.r;
        svg.style.visibility = r.opacity > 0.005 ? 'visible' : 'hidden';
        if (r.opacity <= 0.005) continue;
        Object.assign(svg.style, { left: px(r.x), top: px(r.y), width: px(r.w), height: px(r.h), opacity: r.opacity.toFixed(4) });
        const rx = 5.6 + 0.5 * s.wide, ry = 6.5 + 1.1 * s.wide;
        for (const p of parts) {
          const x = EYE_W / 2 + p.side * (8.5 + 0.4 * s.wide);
          const open = Math.max(0.7, ry * s.lid);
          const y = EYE_C + (1 - s.lid) * 1.4;
          for (const e of [p.clipEl, p.sclera]) {
            e.setAttribute('cx', x.toFixed(2));
            e.setAttribute('cy', y.toFixed(2));
            e.setAttribute('rx', rx.toFixed(2));
            e.setAttribute('ry', open.toFixed(2));
          }
          p.pupil.setAttribute('visibility', s.lid > 0.3 ? 'visible' : 'hidden');
          p.pupil.setAttribute('cx', (x + s.x * 2.7).toFixed(2));
          p.pupil.setAttribute('cy', (y + s.y * 3.2 * s.lid).toFixed(2));
        }
      }
      for (const { svg, bars, item } of this.dotsList) {
        const r = eyeRectAt(item, t);
        svg.style.visibility = r.opacity > 0.005 ? 'visible' : 'hidden';
        if (r.opacity <= 0.005) continue;
        Object.assign(svg.style, { left: px(r.x), top: px(r.y), width: px(r.w), height: px(r.h), opacity: r.opacity.toFixed(4) });
        let lastPulse = -1e9;
        for (const ev of item.events || []) if (ev.kind === 'pulse' && ev.t <= t) lastPulse = ev.t;
        const a = t - lastPulse;
        for (let i = 0; i < 5; i++) {
          const d = Math.abs(i - 2) / 2, p = a - d * 330;
          const e = p > 0 && p < 640 ? Math.sin(p / 640 * Math.PI) ** 1.3 : 0;
          const wave = 0.5 + 0.5 * Math.sin(t / 560 - i * 6 / 5);
          const tall = 3.6 * (1 + 0.9 * wave ** 3), h = tall + e * (15 * (1 - 0.55 * d) - tall);
          const k = clamp(e * 1.3), alpha = (0.36 + 0.46 * wave) * (1 - e) + e;
          const cr = Math.round(236 + (120 - 236) * k), cg = Math.round(239 + (178 - 239) * k), cb = Math.round(244 + (255 - 244) * k);
          bars[i].setAttribute('y', (EYE_C - h / 2).toFixed(2));
          bars[i].setAttribute('height', h.toFixed(2));
          bars[i].setAttribute('fill', `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`);
        }
      }
      for (const { el, item } of this.keys) {
        const on = calm((t - item.t0) / 200) * (1 - calm((t - item.t1) / 240));
        el.style.opacity = on.toFixed(4);
        el.style.transform = `translate(-50%, ${px((1 - on) * 10)})`;
      }

      for (const { el, haze, words, item } of this.says) {
        const h = calm((t - item.t0) / 600) * (1 - calm((t - item.t1 - 80) / 600)), a = calm((t - item.t0 - 160) / 560), b = calm((t - item.t1) / 420);
        el.style.visibility = h > 0 ? 'visible' : 'hidden';
        haze.style.opacity = h.toFixed(4);
        words.style.opacity = (a * (1 - b)).toFixed(4);
        words.style.transform = `translateY(${((1 - a) * 1.4 + b * 0.6).toFixed(3)}cqw)`;
      }

      const [cx, cy] = project(film, cam, at);
      this.cursor.style.transform = `translate(${px(cx * scale)}, ${px(cy * scale)})`;
      let press = 0, wave = 0, right = 0, pen = 0, seen = film.kind === 'finger' ? 0 : 1;
      for (const p of film.presses) {
        if (film.kind === 'finger' && t >= p.t0 - 250 && t <= p.t1 + 250) {
          seen = Math.max(seen, calm((t - (p.t0 - 250)) / 250) * (1 - calm((t - p.t1) / 250)));
        }
        if (t < p.t0 - 90 || t > p.t1 + 480) continue;
        press = Math.max(press, calm((t - p.t0 + 90) / 90) * (1 - calm((t - p.t1) / 160)));
        if (p.pen) pen = Math.max(pen, calm((t - p.t0 + 90) / 90) * (1 - calm((t - p.t1) / 160)));
        if (p.wave && t >= p.t0) wave = clamp((t - p.t0) / 480);
        if (p.right) right = calm((t - p.t0 + 90) / 120) * (1 - calm((t - p.t1 - 260) / 200));
      }
      this.dot.style.opacity = (film.kind === 'finger' ? seen * (0.72 + 0.28 * press) : 1).toFixed(3);
      const lift = film.kind === 'finger' ? (1 - seen) * 0.18 : 0;
      this.dot.style.transform = `translate(-50%, -50%) scale(${(1 + lift - 0.24 * press - (film.kind === 'mouse' ? 0.3 : 0.12) * pen).toFixed(4)})`;
      this.ripple.style.opacity = wave > 0 && wave < 1 ? ((1 - wave) * 0.7).toFixed(3) : 0;
      this.ripple.style.transform = `translate(-50%, -50%) scale(${mix(0.6, 2.4, out(wave)).toFixed(4)})`;
      this.right.style.opacity = right.toFixed(3);
    }
  }

  return { Player, cursorAt, cameraAt, project, calm, simulateEyes, eyeSampleAt };
});
