import {
  $,
  SK,
  draftInv,
  ghQueue,
  isAdmin,
  pskills,
  renderClub,
  renderDraft,
  renderNames,
  setPskills,
  state,
  updateCaptains,
} from '../game.js';

/* ---------- Player names (typed by the player, saved in this browser) ---------- */
let pnames = {};
try {
  const v = JSON.parse(localStorage.getItem('fcfifa-names') || '{}');
  if (v && typeof v === 'object') pnames = v;
} catch (e) {}
const cleanName = (s) =>
  String(s || '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
function saveNames(stamp) {
  if (!isAdmin()) return;
  try {
    localStorage.setItem('fcfifa-names', JSON.stringify(pnames));
    localStorage.setItem('fcfifa-names-t', String(stamp || Date.now()));
  } catch (e) {}
  if (!stamp && typeof ghQueue === 'function') ghQueue();
}
// shared names: names.json in the same folder as the game (only the owner of the GitHub repo can change it)
function cleanShared(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [ab, m] of Object.entries(o)) {
    if (!/^[A-Z]{2,4}$/.test(ab) || !m || typeof m !== 'object') continue;
    for (const [n, v] of Object.entries(m)) {
      const k = parseInt(n, 10);
      if (k >= 1 && k <= 16 && typeof v === 'string' && v.trim()) {
        (out[ab] = out[ab] || {})[k] = v.trim().slice(0, 24);
      }
    }
  }
  return out;
}
// Player names and skill moves are set by the admin only.
// Shared copy: names.json in your GitHub repo (the admin's game writes it there automatically when a GitHub token is set up).
// Every account on every device loads it and checks again every minute. One rule for everyone: the newest names win.
let namesFile = null,
  remoteNames = null;
function cleanSkills(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [ab, m] of Object.entries(o))
    if (/^[A-Z]{2,4}$/.test(ab) && m && typeof m === 'object')
      for (const [n, v] of Object.entries(m)) if (SK[v] && +n >= 1 && +n <= 16) (out[ab] = out[ab] || {})[+n] = v;
  return out;
}
function localNames() {
  try {
    return {
      n: cleanShared(JSON.parse(localStorage.getItem('fcfifa-names') || '{}')),
      s: cleanSkills(JSON.parse(localStorage.getItem('fcfifa-skills') || '{}')),
      t: +localStorage.getItem('fcfifa-names-t') || 0,
    };
  } catch (e) {
    return { n: {}, s: {}, t: 0 };
  }
}
const namesCount = (N) => Object.values(N).reduce((s2, m) => s2 + Object.keys(m || {}).length, 0);
function applyNames() {
  const L = localNames();
  let use = L;
  if (remoteNames && (remoteNames.t > L.t || (!L.t && !namesCount(L.n)))) use = remoteNames;
  pnames = JSON.parse(JSON.stringify(use.n));
  setPskills(JSON.parse(JSON.stringify(use.s)));
  if (use === remoteNames && isAdmin()) {
    try {
      localStorage.setItem('fcfifa-names', JSON.stringify(pnames));
      localStorage.setItem('fcfifa-skills', JSON.stringify(pskills));
      localStorage.setItem('fcfifa-names-t', String(remoteNames.t || 1));
    } catch (e) {}
  }
  try {
    updateCaptains(); // looks follow the names
  } catch (e) {}
  try {
    if (!$('#clubOv').hidden && draftInv.myClub) renderClub();
    if (!$('#draftOv').hidden) renderDraft();
    if (!$('#namesOv').hidden && !namesTyping()) renderNames();
  } catch (e) {}
}
const namesTyping = () => {
  const a = document.activeElement;
  return !!(a && a.closest && a.closest('#namesGrid'));
};
applyNames();
window.addEventListener('storage', (e) => {
  if (e.key === 'fcfifa-names' || e.key === 'fcfifa-skills' || e.key === 'fcfifa-names-t') applyNames();
});
// where everyone reads names.json from: next to the game on your site, plus your GitHub Pages address so the copy inside Claude gets them too
const NAMES_URLS = (() => {
  const u = ['names.json'];
  if (!/github\.io$/.test(location.hostname)) u.push('https://tecklyz.github.io/fcfifa/names.json');
  return u;
})();
function fetchNames() {
  for (const u of NAMES_URLS) {
    try {
      fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d || typeof d !== 'object' || !d.names) return;
          const R = { n: cleanShared(d.names), s: cleanSkills(d.skills), t: +d.t || 0 };
          if (remoteNames && remoteNames.t > R.t) return;
          remoteNames = R;
          namesFile = { t: R.t, n: namesCount(R.n) };
          applyNames();
        })
        .catch(() => {});
    } catch (e) {}
  }
}
fetchNames();
setInterval(() => {
  if (state.mode === 'menu' || state.mode === 'end') fetchNames();
}, 60000);

// setters: other modules can read these variables but only this module can assign them
export function setNamesFile(v) {
  return (namesFile = v);
}
export function setRemoteNames(v) {
  return (remoteNames = v);
}

export { applyNames, cleanName, cleanShared, cleanSkills, namesCount, namesFile, pnames, remoteNames, saveNames };
