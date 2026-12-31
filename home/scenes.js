'use strict';

/* The scenes of the two tours. A scene is a film: pictures of the real app with a cursor, ink and a camera,
   described in films/<id>.js (made by tools/guide/films.js, "site") and drawn by film-player.js.
   The pictures of a scene are only loaded when it is shown or comes next. */
(() => {
  const BASE = new URL('.', document.currentScript.src).href; // the language pages are one folder deeper
  const { calm } = Film;
  const folder = window.SITE_SCENE_LANGUAGES.includes(document.documentElement.lang) ? document.documentElement.lang + '/' : '';
  const scripts = new Map();
  // a page opened from the disk may load a script, but no JSON
  function data(id) {
    if (!scripts.has(id)) {
      scripts.set(id, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${BASE}films/${folder}${id}.js`;
        script.onload = () => resolve(window.SITE_FILMS[id]);
        script.onerror = () => { scripts.delete(id); script.remove(); reject(new Error('film ' + id)); };
        document.head.append(script);
      }));
    }
    return scripts.get(id);
  }

  class Scene {
    /** `theme`: always this one; otherwise the theme of the page. `phone`: a second film, on the phone beside the window. */
    constructor(id, { theme, phone } = {}) {
      this.id = id;
      this.fixed = theme;
      this.parts = [id, ...phone ? [phone] : []];
      this.duration = window.SITE_FILM_MS[id];
      this.entry = null;
      this.players = null;
      this.theme = null;
    }

    init(panel, tour) {
      this.panel = panel;
      this.hosts = [panel, tour.phoneEl && tour.phoneEl.querySelector('.phone-screen')];
      this.notes = [...panel.querySelectorAll('[data-from]')];
    }

    /** Loads the film and its pictures; resolves when all of them can be shown at once. */
    load(pageTheme) {
      const theme = this.fixed || pageTheme;
      if (this.theme === theme) return this.loading;
      this.drop();
      this.theme = theme;
      this.failed = false;
      const loading = this.build(theme, () => this.loading === loading).catch((err) => {
        if (this.loading === loading) { this.drop(); this.failed = true; } // the tour goes on without it
        console.warn(err.message);
      });
      this.loading = loading;
      return loading;
    }

    async build(theme, wanted) {
      const films = await Promise.all(this.parts.map(data));
      if (!wanted()) return;
      const players = films.map((film, i) => {
        const host = document.createElement('div');
        host.dataset.theme = theme;
        this.hosts[i].prepend(host);
        return new Film.Player(host, film, (name) => `${BASE}shots/${folder}${this.parts[i]}-${name}-${theme}.webp`);
      });
      this.built = players;
      await Promise.all(players.map((player) => player.ready()));
      if (!wanted()) return;
      this.films = films;
      this.players = players;
      this.enter(this.entry);
    }

    drop() {
      for (const player of this.built || []) { player.host.remove(); player.cursor.remove(); }
      this.built = this.players = this.theme = this.loading = null;
    }

    /** The cursor comes from `at` (0 to 1 of the window): where the scene before left it. */
    enter(at) {
      this.entry = at;
      if (!this.players || !at) return;
      const [film] = this.films, start = [at[0] * film.w, at[1] * film.h], [first, ...rest] = film.moves;
      this.players[0].film = { ...film, start, moves: first ? [{ ...first, a: start }, ...rest] : [] };
    }

    /** Where the cursor is now, 0 to 1 of the window. */
    cursor(ms) {
      if (!this.players) return this.entry;
      const { film } = this.players[0];
      const [x, y] = Film.project(film, Film.cameraAt(film, ms), Film.cursorAt(film, ms));
      return [x / film.w, y / film.h];
    }

    render(ms, tour) {
      if (!this.players) return;
      for (const player of this.players) player.seek(ms);
      const phone = this.films[1];
      if (phone) { // it comes forward shortly before the finger touches it
        const from = phone.presses[0].t0 - 900;
        tour.setPhoneFocus(tour.manualFocus ? tour.manualFocus === 'phone' : ms >= from && ms < phone.duration);
      }
      for (const el of this.notes) {
        const from = el.dataset.from * this.duration, to = (el.dataset.to || 2) * this.duration;
        const on = calm((ms - from) / 420) * (1 - calm((ms - to) / 320));
        el.style.opacity = on.toFixed(3);
        el.style.translate = `0 ${((1 - on) * 8).toFixed(2)}px`;
      }
    }
  }

  const black = { theme: 'black' };
  window.__tourScenes = {
    mainScenes: [new Scene('paper'), new Scene('ink'), new Scene('erase'), new Scene('shapes'), new Scene('formula'), new Scene('cards'), new Scene('drive', { phone: 'drive-phone' })],
    proScenes: [new Scene('voice', black), new Scene('scans', black), new Scene('ai', black), new Scene('chat', black), new Scene('study', black)],
  };
})();
