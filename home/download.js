'use strict';

// The download area under the hero: one tab per platform. The page itself never
// links to an app file: it says "Coming soon" until the latest public release
// has the file, and only then turns that button into a download.

const RELEASES = 'https://github.com/studynotes-app/studynotes/releases/';
const SHA256_DIGEST = /^sha256:([0-9a-f]{64})$/;
// The Microsoft Store listing: set it once it is public. Empty: no button.
const STORE_URL = '';

// The app files of a release from GitHub's API: { notes, exe, zip, apk, ipa, sha256 },
// each only if it is there (sha256: one hash per file that has a well-formed one);
// null when the release has none of them.
function releaseFiles(release) {
  if (!release || !/^v\d+\.\d+\.\d+$/.test(release.tag_name) || !Array.isArray(release.assets)) return null;
  const tag = release.tag_name;
  const version = tag.slice(1);
  const wanted = {
    exe: (name) => name === `StudyNotes-Setup-${version}.exe`,
    zip: (name) => name === `StudyNotes-${version}-win-x64.zip`,
    apk: (name) => /^[\w.-]+\.apk$/.test(name),
    ipa: (name) => /^[\w.-]+\.ipa$/.test(name),
  };
  const files = { notes: `${RELEASES}tag/${tag}` };
  for (const [kind, matches] of Object.entries(wanted)) {
    // an upload that has not finished is still "open" and cannot be downloaded
    const asset = release.assets.find((a) => a && a.state !== 'open' && typeof a.name === 'string' && matches(a.name));
    if (!asset) continue;
    files[kind] = `${RELEASES}download/${tag}/${asset.name}`;
    const digest = typeof asset.digest === 'string' && SHA256_DIGEST.exec(asset.digest);
    if (digest) files.sha256 = { ...files.sha256, [kind]: digest[1] };
  }
  return Object.keys(files).length > 1 ? files : null;
}

// data-file: a link that gets the file's address. data-with: shown when the file
// exists. data-instead: what stands in until then.
function applyRelease(area, release) {
  const files = releaseFiles(release);
  if (!files) return;
  const all = (selector) => area.querySelectorAll(selector);
  for (const kind of ['exe', 'zip', 'apk', 'ipa']) {
    if (!files[kind]) continue;
    for (const link of all(`[data-file="${kind}"]`)) {
      link.href = files[kind];
      link.hidden = false;
    }
    for (const el of all(`[data-with="${kind}"]`)) el.hidden = false;
    for (const el of all(`[data-instead="${kind}"]`)) el.hidden = true;
  }
  for (const link of all('[data-notes]')) {
    link.href = files.notes;
    link.hidden = false;
  }
  // data-vt names the file the line is about.
  for (const line of all('[data-vt]')) {
    const sum = files.sha256 && files.sha256[line.dataset.vt];
    if (!sum) continue;
    line.querySelector('[data-vt-link]').href = 'https://www.virustotal.com/gui/file/' + sum;
    const hash = line.querySelector('[data-vt-hash]');
    hash.textContent = 'SHA-256 ' + sum.slice(0, 12);
    hash.title = 'SHA-256: ' + sum;
    line.hidden = false;
  }
}

// With a Store address its button takes the place of the "In development" row.
function applyStore(area, url) {
  if (!url) return;
  for (const link of area.querySelectorAll('[data-store]')) {
    link.href = url;
    link.hidden = false;
  }
  for (const el of area.querySelectorAll('[data-store-soon]')) el.hidden = true;
}

function detectSystem() {
  const ua = navigator.userAgent;
  const platform = ((navigator.userAgentData && navigator.userAgentData.platform) || '').toLowerCase();
  if (platform === 'android' || /android/i.test(ua)) return 'android';
  // iPadOS reports itself as a Mac, but a Mac has no touch screen.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (platform === 'windows' || /windows/i.test(ua)) return 'win';
  return 'web';
}

// Uses isLightTheme, lightQuery and RECORD_SCENE of home.js.
function setUpDownloads(area) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const bar = area.querySelector('.dl-tabs');
  const tabs = [...area.querySelectorAll('[role="tab"]')];
  const screen = area.querySelector('.dl-screen');
  const panels = [...area.querySelectorAll('.dl-panel')];

  // A downloaded file:// preview does not open a folder's index.html by itself.
  if (location.protocol === 'file:') {
    for (const link of area.querySelectorAll('a[data-guide]')) link.href += 'index.html';
  }

  // Screenshots follow the theme.
  function applyShots() {
    const theme = isLightTheme() ? 'light' : 'dark';
    for (const img of area.querySelectorAll('img[data-dl-themed]')) {
      const src = img.getAttribute('src');
      const next = `${src.slice(0, src.lastIndexOf('/') + 1)}${img.dataset.dlThemed}-${theme}.webp`;
      if (src !== next) img.src = next;
    }
  }
  lightQuery.addEventListener('change', applyShots);

  function place() {
    const tab = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
    bar.style.setProperty('--pill-x', tab.offsetLeft + 'px');
    bar.style.setProperty('--pill-w', tab.offsetWidth + 'px');
  }

  function choose(system, animate) {
    const from = screen.offsetHeight;
    screen.style.height = '';
    for (const tab of tabs) {
      const on = tab.dataset.os === system;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    }
    for (const panel of panels) {
      const on = panel.id === 'dl-panel-' + system;
      panel.classList.toggle('is-active', on);
      panel.inert = !on;
    }
    place();
    const to = screen.offsetHeight;
    if (!animate || still.matches || from === to) return;
    screen.style.height = from + 'px';
    void screen.offsetHeight;
    screen.style.height = to + 'px';
  }
  screen.addEventListener('transitionend', (e) => {
    if (e.target === screen && e.propertyName === 'height') screen.style.height = '';
  });

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => choose(tab.dataset.os, true));
    tab.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const next = tabs[(to + tabs.length) % tabs.length];
      next.focus();
      choose(next.dataset.os, true);
    });
  });

  area.classList.add('is-tabbed');
  choose(detectSystem(), false);
  applyShots();
  applyStore(area, STORE_URL);
  new ResizeObserver(place).observe(bar);
  document.fonts.ready.then(place);

  if (!RECORD_SCENE) {
    fetch('https://api.github.com/repos/studynotes-app/studynotes/releases/latest')
      .then((response) => (response.ok ? response.json() : null))
      .then((release) => applyRelease(area, release))
      .catch(() => {});
  }
}

const downloadArea = document.querySelector('.dl-a');
if (downloadArea) setUpDownloads(downloadArea);
