import {
  nmOf,
  $,
  CLUBS,
  CLUB_N,
  NATIONS,
  SK,
  SK_KEYS,
  UCL_EXTRA,
  autoSkill,
  cleanName,
  gh,
  ghPublish,
  ghSave,
  ghStatus,
  namesFile,
  ovrFor,
  pnames,
  pskills,
  roleOfNum,
  saveNames,
  saveSkills,
  show,
  teams,
} from '../game.js';

/* names editor */
function namesClubs() {
  return [
    ['Clubs', CLUBS.slice(0, CLUB_N)],
    ['National teams', NATIONS],
    ['Champions League clubs', UCL_EXTRA],
  ];
}
function renderNames() {
  const ab = $('#namesClub').value,
    m = pnames[ab] || {},
    g = $('#namesGrid');
  g.textContent = '';
  for (let n = 1; n <= 16; n++) {
    const l = document.createElement('label'),
      s = document.createElement('span'),
      i = document.createElement('input');
    {
      const rl = roleOfNum(ab, n),
        ov = ovrFor(ab, n, rl);
      s.textContent = (n === 1 ? '#1 · Keeper' : n >= 12 ? `#${n} · Sub` : `#${n}`) + ` · OVR ${ov}`;
    }
    i.type = 'text';
    i.maxLength = 24;
    i.value = m[n] || '';
    i.placeholder = nmOf(ab, n) || `Number ${n}`;
    i.autocomplete = 'off';
    i.spellcheck = false;
    i.addEventListener('input', () => {
      const v = cleanName(i.value);
      pnames[ab] = pnames[ab] || {};
      if (v) pnames[ab][n] = v;
      else delete pnames[ab][n];
      if (!Object.keys(pnames[ab]).length) delete pnames[ab];
      saveNames();
    });
    l.append(s, i);
    if (n !== 1) {
      const sel = document.createElement('select'),
        cur = (pskills[ab] || {})[n],
        auto = autoSkill(ab, n, roleOfNum(ab, n));
      sel.setAttribute('aria-label', `Skill move for number ${n}`);
      sel.innerHTML =
        `<option value="">${SK[auto].name} (auto)</option>` +
        SK_KEYS.map((k) => `<option value="${k}">${SK[k].name}</option>`).join('');
      sel.value = SK[cur] ? cur : '';
      sel.addEventListener('change', () => {
        pskills[ab] = pskills[ab] || {};
        if (sel.value) pskills[ab][n] = sel.value;
        else delete pskills[ab][n];
        if (!Object.keys(pskills[ab]).length) delete pskills[ab];
        saveSkills();
      });
      l.append(sel);
    }
    g.append(l);
  }
}
function namesInfo() {
  let lt = 0;
  try {
    lt = +localStorage.getItem('fcfifa-names-t') || 0;
  } catch (e) {}
  const n = Object.values(pnames).reduce((s2, m) => s2 + Object.keys(m || {}).length, 0);
  return `${n} name${n === 1 ? '' : 's'} in use. Saved on this device: ${lt ? new Date(lt).toLocaleString() : 'never'}. names.json on this site: ${namesFile ? `found (${namesFile.n} names${namesFile.t ? ', made ' + new Date(namesFile.t).toLocaleString() : ', no date'})` : 'not found'}.`;
}
function openNames() {
  const sel = $('#namesClub');
  setTimeout(() => {
    const i = $('#namesInfo');
    if (i) i.textContent = namesInfo();
  }, 0);
  if (!sel.options.length) {
    for (const [lbl, list] of namesClubs()) {
      const og = document.createElement('optgroup');
      og.label = lbl;
      for (const c of list) {
        const o = document.createElement('option');
        o.value = c.abbr;
        o.textContent = c.name;
        og.append(o);
      }
      sel.append(og);
    }
  }
  try {
    if (teams[0] && teams[0].abbr) sel.value = teams[0].abbr;
  } catch (e) {}
  $('#namesMsg').textContent = '';
  $('#namesPasteBox').hidden = true;
  renderNames();
  show('#menu', false);
  show('#namesOv', true);
  $('#namesOv').scrollTop = 0;
}
function closeNames() {
  show('#namesOv', false);
  show('#menu', true);
}
$('#namesBtn').addEventListener('click', openNames);
{
  const fill = () => {
    $('#ghRepo').value = gh.repo;
    $('#ghBranch').value = gh.branch;
    $('#ghPath').value = gh.path;
    $('#ghToken').value = gh.token;
    $('#ghAuto').checked = !!gh.auto;
  };
  fill();
  if (gh.token)
    ghStatus(
      'GitHub is set up. Changes are sent to everyone' +
        (gh.auto ? ' automatically.' : ' when you press Send names now.'),
      true,
    );
  else ghStatus('Not set up yet: names only change on this device until you add a token.');
  ['ghRepo', 'ghBranch', 'ghPath', 'ghToken'].forEach((id) =>
    $('#' + id).addEventListener('keydown', (e) => e.stopPropagation()),
  );
  $('#ghSaveBtn').onclick = () => {
    gh.repo = $('#ghRepo').value.trim();
    gh.branch = $('#ghBranch').value.trim() || 'main';
    gh.path = $('#ghPath').value.trim() || 'names.json';
    gh.token = $('#ghToken').value.trim();
    gh.auto = $('#ghAuto').checked;
    ghSave();
    ghStatus(gh.token ? 'Saved. Press Send names now to test it.' : 'Saved (no token yet).', !!gh.token);
  };
  $('#ghPubBtn').onclick = () => {
    $('#ghSaveBtn').click();
    ghPublish();
  };
}
/* quick add: "POR 7 Name" per line */
function teamFrom(txt) {
  const t = txt.trim().toLowerCase().replace(/[.']/g, '');
  if (!t) return null;
  return (
    CLUBS.find((c) => c.abbr.toLowerCase() === t) ||
    CLUBS.find((c) => c.name.toLowerCase().replace(/[.']/g, '') === t) ||
    CLUBS.find((c) => c.short && c.short.toLowerCase().replace(/[.']/g, '') === t) ||
    null
  );
}
function quickAdd() {
  const lines = $('#quickText').value.split(/\r?\n/),
    bad = [];
  let n = 0;
  const touched = new Set();
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(.+?)[\s,;:]+#?(\d{1,2})[\s,;:\-–]+(.+)$/);
    const club = m && teamFrom(m[1].replace(/[,;:]+$/, '')),
      num = m ? parseInt(m[2], 10) : 0,
      nm = m ? cleanName(m[3].replace(/^[-–:,\s]+/, '')) : '';
    if (!club || num < 1 || num > 16 || !nm) {
      bad.push(line);
      continue;
    }
    pnames[club.abbr] = pnames[club.abbr] || {};
    pnames[club.abbr][num] = nm;
    touched.add(club.abbr);
    n++;
  }
  saveNames();
  renderNames();
  $('#quickMsg').textContent =
    (n
      ? `Added ${n} ${n === 1 ? 'name' : 'names'} for ${touched.size} ${touched.size === 1 ? 'team' : 'teams'}.`
      : 'No names added.') +
    (bad.length
      ? ` Couldn't read ${bad.length} ${bad.length === 1 ? 'line' : 'lines'}, left in the box: check the team code and that the number is 1 to 16.`
      : '');
  $('#quickText').value = bad.join('\n');
}
$('#quickAdd').addEventListener('click', quickAdd);
(() => {
  const box = $('#quickCodes');
  for (const [lbl, list] of namesClubs())
    for (const c of list) {
      const d = document.createElement('div'),
        b = document.createElement('b');
      b.textContent = c.abbr;
      d.append(b, document.createTextNode(c.name));
      box.append(d);
    }
})();
$('#namesDone').addEventListener('click', closeNames);
$('#namesClub').addEventListener('change', renderNames);
$('#namesClear').addEventListener('click', () => {
  delete pnames[$('#namesClub').value];
  saveNames();
  delete pskills[$('#namesClub').value];
  saveSkills();
  renderNames();
  $('#namesMsg').textContent = 'Names cleared for this club.';
});
$('#namesCopy').addEventListener('click', async () => {
  const code = 'FCN1:' + btoa(unescape(encodeURIComponent(JSON.stringify(pnames))));
  try {
    await navigator.clipboard.writeText(code);
    $('#namesMsg').textContent = 'Copied. Send the code to a friend, and they can tap Paste names.';
  } catch (e) {
    $('#namesPasteBox').hidden = false;
    $('#namesPaste').value = code;
    $('#namesPaste').select();
    $('#namesMsg').textContent = 'Copy this code from the box.';
  }
});
$('#namesPasteBtn').addEventListener('click', () => {
  $('#namesPasteBox').hidden = false;
  $('#namesPaste').value = '';
  $('#namesPaste').focus();
});
$('#namesLoad').addEventListener('click', () => {
  try {
    const raw = $('#namesPaste')
        .value.trim()
        .replace(/^FCN1:/, ''),
      v = JSON.parse(decodeURIComponent(escape(atob(raw))));
    if (!v || typeof v !== 'object') throw 0;
    let n = 0;
    const codes = new Set(CLUBS.map((c) => c.abbr));
    for (const [ab, m] of Object.entries(v)) {
      if (!codes.has(ab) || !m || typeof m !== 'object') continue;
      for (const [num, name] of Object.entries(m)) {
        const k = parseInt(num, 10),
          nm = cleanName(name);
        if (k >= 1 && k <= 16 && nm) {
          pnames[ab] = pnames[ab] || {};
          pnames[ab][k] = nm;
          n++;
        }
      }
    }
    saveNames();
    renderNames();
    $('#namesMsg').textContent = n ? `Loaded ${n} names.` : 'No names found in that code.';
    $('#namesPasteBox').hidden = !!n;
  } catch (e) {
    $('#namesMsg').textContent = 'That code did not work. Check you copied all of it.';
  }
});

export { namesClubs, renderNames };
