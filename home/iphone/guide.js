'use strict';
// The install guide: progress ticks, Windows/Mac tabs, the section rail and the
// language menu. The page reads fine without it.
(() => {
  const root = document.documentElement;
  root.classList.add('js');

  // Storage may be blocked (private windows): the page then forgets on reload.
  const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } };

  // Language menu (same behaviour and saved choice as on the project page).
  const lang = document.querySelector('.lang');
  if (lang) {
    for (const link of lang.querySelectorAll('a[data-lang]')) {
      link.addEventListener('click', () => write('studynotes-site-lang', link.dataset.lang));
    }
    addEventListener('click', (e) => { if (!lang.contains(e.target)) lang.open = false; });
    lang.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !lang.open) return;
      lang.open = false;
      lang.querySelector('summary').focus();
    });
  }

  // Ticked steps.
  const DONE_KEY = 'studynotes-iphone-guide-done';
  const boxes = [...document.querySelectorAll('input[data-done]')];
  let saved = [];
  try { saved = JSON.parse(read(DONE_KEY) || '[]'); } catch { /* not ours any more */ }
  if (!Array.isArray(saved)) saved = [];
  for (const box of boxes) box.checked = saved.includes(box.dataset.done);

  const counted = (box) => !box.closest('[hidden]');
  function showProgress() {
    for (const box of boxes) box.closest('.step').classList.toggle('is-done', box.checked);
    for (const label of document.querySelectorAll('[data-count]')) {
      const own = boxes.filter((b) => counted(b) && b.closest('.chapter').id === label.dataset.count);
      const done = own.filter((b) => b.checked).length;
      label.textContent = own.length ? `${done}/${own.length}` : '';
      label.closest('a').classList.toggle('full', own.length > 0 && done === own.length);
    }
    const all = boxes.filter(counted);
    const done = all.filter((b) => b.checked).length;
    document.querySelector('.rail-count').textContent = `${done} / ${all.length}`;
    document.querySelector('.rail-bar i').style.width = `${(done / all.length) * 100}%`;
  }
  const save = () => write(DONE_KEY, JSON.stringify(boxes.filter((b) => b.checked).map((b) => b.dataset.done)));
  for (const box of boxes) box.addEventListener('change', () => { save(); showProgress(); });
  document.querySelector('.rail-reset').addEventListener('click', () => {
    for (const box of boxes) box.checked = false;
    save();
    showProgress();
  });

  // Windows or Mac.
  const OS_KEY = 'studynotes-iphone-guide-os';
  const tabs = [...document.querySelectorAll('.os-tabs [role="tab"]')];
  function showOs(os) {
    for (const tab of tabs) {
      const on = tab.dataset.os === os;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !on;
    }
    showProgress();
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => { write(OS_KEY, tab.dataset.os); showOs(tab.dataset.os); });
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = tabs[(tabs.indexOf(tab) + 1) % tabs.length];
      next.focus();
      next.click();
    });
  }
  const onMac = /Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;
  const os = read(OS_KEY);
  showOs(os === 'mac' || os === 'win' ? os : onMac ? 'mac' : 'win');

  // The rail marks the section being read; on narrow windows it scrolls along.
  const links = [...document.querySelectorAll('.rail a')];
  const chapters = [...document.querySelectorAll('.chapter')];
  let current = null;
  function mark() {
    // the last section whose top has passed the upper third; the last one at the very bottom
    let now = chapters[0];
    for (const chapter of chapters) if (chapter.getBoundingClientRect().top < innerHeight / 3) now = chapter;
    if (innerHeight + scrollY >= root.scrollHeight - 2) now = chapters[chapters.length - 1];
    if (now === current) return;
    current = now;
    for (const link of links) {
      if (link.hash === `#${now.id}`) {
        link.setAttribute('aria-current', 'location');
        const list = link.closest('ol');
        list.scrollLeft = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2;
      } else link.removeAttribute('aria-current');
    }
  }
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  mark();
})();
