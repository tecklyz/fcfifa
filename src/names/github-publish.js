import {
  $,
  fb,
  fbNamesPush,
  fbUser,
  isAdmin,
  namesCount,
  pnames,
  pskills,
  setNamesFile,
  setRemoteNames,
} from '../game.js';

// ---- admin: write names.json into the GitHub repo ----
const GH_KEY = 'fcfifa-gh';
let gh = (() => {
  let v = {};
  try {
    v = JSON.parse(localStorage.getItem(GH_KEY) || '{}') || {};
  } catch (e) {}
  const guessRepo = /github\.io$/.test(location.hostname)
    ? location.hostname.split('.')[0] + '/' + (location.pathname.split('/').filter(Boolean)[0] || '')
    : 'tecklyz/fcfifa';
  return {
    token: v.token || '',
    repo: v.repo || guessRepo,
    branch: v.branch || 'main',
    path: v.path || 'names.json',
    auto: v.auto !== false,
  };
})();
const ghSave = () => {
  try {
    localStorage.setItem(GH_KEY, JSON.stringify(gh));
  } catch (e) {}
};
let ghTimer = null,
  ghBusy = false;
function ghStatus(t, ok) {
  const el = $('#ghStatus');
  if (el) {
    el.textContent = t;
    el.className = ok === true ? 'ok' : ok === false ? 'bad' : '';
  }
}
function ghQueue() {
  if (!isAdmin()) return;
  if (typeof fb !== 'undefined' && fb && fbUser) {
    clearTimeout(ghTimer);
    ghStatus('Sending names to everyone…');
    ghTimer = setTimeout(fbNamesPush, 1200);
    return;
  }
  if (!gh.token || !gh.auto) return;
  clearTimeout(ghTimer);
  ghStatus('Changes waiting to be sent to everyone…');
  ghTimer = setTimeout(ghPublish, 3000);
}
async function ghPublish() {
  if (!isAdmin()) return;
  if (!gh.token) {
    ghStatus('Add your GitHub token first.', false);
    return;
  }
  if (ghBusy) {
    ghQueue();
    return;
  }
  ghBusy = true;
  const t = Math.max(Date.now(), +localStorage.getItem('fcfifa-names-t') || 0),
    json = JSON.stringify({ v: 1, t, names: pnames, skills: pskills }, null, 1);
  const url = `https://api.github.com/repos/${gh.repo.replace(/^\/+|\/+$/g, '')}/contents/${gh.path.split('/').filter(Boolean).map(encodeURIComponent).join('/')}`;
  const H = {
    Authorization: 'Bearer ' + gh.token,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  ghStatus('Sending names to everyone…');
  try {
    let sha;
    const g = await fetch(url + '?ref=' + encodeURIComponent(gh.branch), { headers: H, cache: 'no-store' });
    if (g.ok) sha = (await g.json()).sha;
    else if (g.status !== 404) throw g.status;
    const body = {
      message: 'Update player names',
      content: btoa(unescape(encodeURIComponent(json))),
      branch: gh.branch,
    };
    if (sha) body.sha = sha;
    const r = await fetch(url, {
      method: 'PUT',
      headers: Object.assign({ 'Content-Type': 'application/json' }, H),
      body: JSON.stringify(body),
    });
    if (!r.ok) throw r.status;
    try {
      localStorage.setItem('fcfifa-names-t', String(t));
    } catch (e) {}
    setRemoteNames({ n: JSON.parse(JSON.stringify(pnames)), s: JSON.parse(JSON.stringify(pskills)), t });
    setNamesFile({ t, n: namesCount(pnames) });
    ghStatus(`Sent at ${new Date().toLocaleTimeString()}. Everyone sees it within a minute or two.`, true);
  } catch (e) {
    ghStatus(
      e === 401
        ? 'GitHub said the token is wrong or expired.'
        : e === 403
          ? 'That token isn\u2019t allowed to change this repo (it needs Contents: read and write).'
          : e === 404
            ? 'Repo or branch not found. Check the repo name and branch.'
            : e === 409 || e === 422
              ? 'GitHub was busy with another change. Trying again in a moment.'
              : 'Could not reach GitHub. Check your internet and try again.',
      false,
    );
    if (e === 409 || e === 422) {
      ghBusy = false;
      ghQueue();
      return;
    }
  }
  ghBusy = false;
}

export { gh, ghPublish, ghQueue, ghSave, ghStatus };
