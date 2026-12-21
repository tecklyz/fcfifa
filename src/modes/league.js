import {
  nmOf,
  $,
  AK,
  CLUBS,
  CLUB_N,
  banner,
  chip2,
  clubIdx,
  clubOf,
  esc,
  pickIdx,
  psAwards,
  psBoard,
  psRecordPlayed,
  psSync,
  setMatchup,
  setWcSavedLen,
  setWcSavedPick,
  show,
  shuffle,
  startMatch,
  startTrophy,
  state,
  toHome,
  toMenu,
  uName,
  uSim,
  updateBoard,
  wcRestorePick,
  wcSavedLen,
  wcSettings,
} from '../game.js';

/* ---------- League: a season of the 13 clubs, home and away (26 matchdays, one club rests each matchday) ---------- */
const LG_KEY = AK('fcfifa-league');
let lg = null;
try {
  const sv = JSON.parse(localStorage.getItem(LG_KEY) || 'null');
  if (sv && sv.v === 1 && Array.isArray(sv.fixtures)) lg = sv;
} catch (e) {}
let lgPick = 'RMA',
  lgPlaying = null;
function lgSave() {
  try {
    if (lg) localStorage.setItem(LG_KEY, JSON.stringify(lg));
    else localStorage.setItem(LG_KEY, 'null'); // saved as empty so the change also reaches other devices
  } catch (e) {}
}
const lgCodes = () => CLUBS.slice(0, CLUB_N).map((c) => c.abbr);
function lgNew(me) {
  // round robin (circle method) with a rest slot for the odd club out; second half has home and away swapped
  const T = shuffle(lgCodes());
  T.push(null);
  const n = T.length,
    R = [],
    fx = [];
  let arr = T.slice();
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i],
        b = arr[n - 1 - i];
      if (a && b) pairs.push(r % 2 ? [b, a] : [a, b]);
    }
    R.push(pairs);
    arr = [arr[0], arr[n - 1]].concat(arr.slice(1, n - 1));
  }
  R.forEach((pairs, r) =>
    pairs.forEach(([a, b]) => {
      fx.push({ md: r + 1, a, b, res: null });
      fx.push({ md: r + 1 + (n - 1), a: b, b: a, res: null });
    }),
  );
  lg = { v: 1, me, fixtures: fx, md: 1, mds: 2 * (n - 1), ps: { g: {}, a: {}, cs: {} }, champion: null };
  lgSave();
}
const lgFix = (md) => lg.fixtures.filter((f) => f.md === md);
const lgMine = () => (lg && lg.md <= lg.mds ? lgFix(lg.md).find((f) => f.a === lg.me || f.b === lg.me) || null : null);
function lgTable() {
  const T = {};
  for (const c of lgCodes()) T[c] = { c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] };
  for (const f of lg.fixtures.slice().sort((x, y) => x.md - y.md))
    if (f.res && T[f.a] && T[f.b]) {
      const A = T[f.a],
        B = T[f.b],
        r = f.res;
      A.p++;
      B.p++;
      A.gf += r.a;
      A.ga += r.b;
      B.gf += r.b;
      B.ga += r.a;
      if (r.a > r.b) {
        A.w++;
        B.l++;
        A.pts += 3;
        A.form.push('W');
        B.form.push('L');
      } else if (r.a < r.b) {
        B.w++;
        A.l++;
        B.pts += 3;
        A.form.push('L');
        B.form.push('W');
      } else {
        A.d++;
        B.d++;
        A.pts++;
        B.pts++;
        A.form.push('D');
        B.form.push('D');
      }
    }
  return Object.values(T).sort(
    (x, y) => y.pts - x.pts || y.gf - y.ga - (x.gf - x.ga) || y.gf - x.gf || clubOf(y.c).rating - clubOf(x.c).rating,
  );
}
// simulated goals go to a likely scorer (strikers and wingers most, defenders least)
const LG_W = { 9: 6, 7: 4, 11: 4, 10: 4, 8: 2, 6: 1.2, 4: 0.6, 5: 0.6, 2: 0.4, 3: 0.4 };
const LG_W_TEC = { 7: 6, 10: 4, 9: 4, 6: 4, 8: 2, 4: 1.2, 5: 0.6, 3: 0.6, 2: 0.4, 11: 0.4 };
function lgScorer(c) {
  const W = c === 'TEC' ? LG_W_TEC : LG_W;
  let tot = 0;
  for (const k in W) tot += W[k];
  let r = Math.random() * tot;
  for (const k in W) {
    r -= W[k];
    if (r <= 0) return +k;
  }
  return 9;
}
function lgAddGoals(c, n) {
  for (let i = 0; i < n; i++) {
    const key = c + '#' + lgScorer(c);
    lg.goals[key] = (lg.goals[key] || 0) + 1;
  }
}
function lgSim(f) {
  f.res = uSim(f.a, f.b, false);
}
// finish the current matchday (everything not played yet is simulated) and move on
function lgNextMD() {
  for (const f of lgFix(lg.md)) if (!f.res) lgSim(f);
  lg.md++;
  if (lg.md > lg.mds) {
    lg.champion = lgTable()[0].c;
  }
  lgSave();
}
const lgOrd = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const lgScorerName = (key) => {
  const [c, nm] = key.split('#'),
    nmTxt = nmOf(c, nm);
  return `${chip2(c)}<span>${nmTxt ? esc(nmTxt) + ' ' : ''}<small>#${nm} ${esc(clubOf(c).short || clubOf(c).name)}</small></span>`;
};
function renderLG() {
  const el = $('#lgBody');
  if (!lg) {
    el.innerHTML = `<div class="kick">League</div><h2 class="wcH">Pick your club</h2>
      <p class="sub">A full season against the other ${CLUB_N - 1} clubs, home and away: ${2 * CLUB_N} matchdays (one club rests each matchday). 3 points for a win, 1 for a draw, and a draw stays a draw. The top of the table at the end wins the league.</p>
      <div class="wcGrid" role="radiogroup" aria-label="Club">${lgCodes()
        .map(
          (c) => `<button type="button" role="radio" data-c="${c}" aria-checked="${c === lgPick}">${uName(c)}</button>`,
        )
        .join('')}</div>
      ${wcSettings()}
      <div class="wcBtns"><button class="btn" id="lgStart" type="button">Start the season with ${esc(clubOf(lgPick).name)}</button><button class="ibtn" id="lgBack" type="button">Back to menu</button></div>`;
    el.querySelectorAll('.wcGrid button').forEach(
      (b) =>
        (b.onclick = () => {
          lgPick = b.dataset.c;
          renderLG();
        }),
    );
    $('#lgStart').onclick = () => {
      lgNew(lgPick);
      renderLG();
    };
  } else {
    if (psSync(lg)) lgSave();
    if (lg.champion === lg.me && !lg.cel) {
      lg.cel = 1;
      lgSave();
      startTrophy('league', lg.me, clubIdx(lg.me), openLG);
      return;
    }
    const done = !!lg.champion,
      f = lgMine(),
      tab = lgTable(),
      pos = tab.findIndex((r) => r.c === lg.me) + 1;
    let next = '';
    if (done)
      next = `<div class="wcNext champ"><div class="kick">League champions</div><div class="wcBig">${uName(lg.champion)}</div>
      <p class="sub">${lg.champion === lg.me ? `You won the league with ${tab[0].pts} points!` : `You finished ${lgOrd(pos)} with ${tab[pos - 1].pts} points.`}</p>${psAwards(lg)}</div>`;
    else if (f)
      next = `<div class="wcNext"><div class="kick">Matchday ${lg.md} of ${lg.mds} · next match</div><div class="wcBig">${uName(f.a)} <span class="vs">vs</span> ${uName(f.b)}</div>
      <p class="sub">You're ${lgOrd(pos)} in the table. ${f.a === lg.me ? 'Home game.' : 'Away game.'}</p>
      <div class="wcBtns"><button class="btn" id="lgPlay" type="button">Play match</button><button class="ibtn" id="lgSimMine" type="button">Simulate my match</button></div></div>`;
    else
      next = `<div class="wcNext"><div class="kick">Matchday ${lg.md} of ${lg.mds}</div><p class="sub">${esc(clubOf(lg.me).name)} rest this matchday.</p>
      <div class="wcBtns"><button class="btn" id="lgSimMD" type="button">Simulate matchday ${lg.md}</button></div></div>`;
    const formCell = (r) =>
      r.form
        .slice(-5)
        .map((x) => `<i class="lgF ${x}">${x}</i>`)
        .join('');
    const table =
      `<div class="uclTab"><table class="wct"><caption>League table</caption><thead><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th><th class="fmH">Form</th></tr></thead><tbody>` +
      tab
        .map(
          (r, i) =>
            `<tr class="${r.c === lg.me ? 'me ' : ''}${i === 0 ? 'q' : ''}"><td>${i + 1}</td><td>${uName(r.c)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td><b>${r.pts}</b></td><td class="fmC">${formCell(r)}</td></tr>`,
        )
        .join('') +
      '</tbody></table></div>';
    const scorers = '';
    const shown = done ? lg.mds : Math.max(1, lg.md - 1),
      last = lgFix(shown).filter((x) => x.res);
    const myL = lg.fixtures.filter((x) => x.a === lg.me || x.b === lg.me).sort((x, y) => x.md - y.md);
    const mList = (L) =>
      L.map(
        (x) =>
          `<li class="${x.a === lg.me || x.b === lg.me ? 'me' : ''}"><span>${uName(x.a)}</span><b>${x.res ? `${x.res.a} – ${x.res.b}` : `<em>MD ${x.md}</em> v`}</b><span>${uName(x.b)}</span></li>`,
      ).join('');
    el.innerHTML = `<div class="kick">League · ${uName(lg.me)}</div><h2 class="wcH">${done ? 'Season complete' : `Matchday ${lg.md} of ${lg.mds}`}</h2>${next}
      <div class="wcCols"><div>${table}${scorers}</div>
      <div>${last.length ? `<h3>Matchday ${shown} results</h3><ul class="wcFix">${mList(last)}</ul>` : ''}<h3>Your season</h3><ul class="wcFix">${mList(myL)}</ul></div></div>
      ${psBoard(lg)}
      ${done ? '' : wcSettings()}
      <div class="wcBtns">${done ? '' : '<button class="ibtn" id="lgSimAll" type="button">Simulate the rest of the season</button>'}<button class="ibtn" id="lgBack" type="button">Back to menu</button><button class="ibtn" id="lgQuit" type="button">${done ? 'New season' : 'Abandon season'}</button></div>`;
    if ($('#lgPlay')) $('#lgPlay').onclick = lgPlay;
    if ($('#lgSimMine'))
      $('#lgSimMine').onclick = () => {
        lgNextMD();
        renderLG();
      };
    if ($('#lgSimMD'))
      $('#lgSimMD').onclick = () => {
        lgNextMD();
        renderLG();
      };
    if ($('#lgSimAll'))
      $('#lgSimAll').onclick = () => {
        const q = $('#lgSimAll');
        if (!q.dataset.sure) {
          q.dataset.sure = '1';
          q.textContent = 'Tap again to simulate every match left';
          return;
        }
        while (!lg.champion) lgNextMD();
        renderLG();
      };
    $('#lgQuit').onclick = () => {
      const q = $('#lgQuit');
      if (done || q.dataset.sure) {
        lg = null;
        lgSave();
        renderLG();
      } else {
        q.dataset.sure = '1';
        q.textContent = 'Tap again to abandon';
      }
    };
  }
  $('#lgBack').onclick = () => {
    show('#lgOv', false);
    toHome('');
  };
  el.querySelectorAll('.wcSet .seg').forEach((seg) =>
    seg.querySelectorAll('button').forEach(
      (b) =>
        (b.onclick = () => {
          const k = seg.dataset.k;
          state[k] = k === 'matchLen' ? +b.dataset.v : b.dataset.v;
          document
            .querySelectorAll(`#${k === 'diff' ? 'diffSeg' : 'lenSeg'} button`)
            .forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.v === b.dataset.v)));
          renderLG();
        }),
    ),
  );
}
function openLG() {
  toMenu();
  show('#menu', false);
  show('#lgOv', true);
  // the page was closed on the full-time screen: that match is already saved, so move on instead of offering it again
  const f = lg && !lg.champion && lgMine();
  if (f && f.res) lgNextMD();
  renderLG();
  $('#lgOv').scrollTop = 0;
}
function lgPlay() {
  const f = lgMine();
  if (!f) return;
  const opp = f.a === lg.me ? f.b : f.a;
  setWcSavedPick([pickIdx[0], pickIdx[1]]);
  pickIdx[0] = clubIdx(lg.me);
  pickIdx[1] = clubIdx(opp);
  setMatchup(false);
  lgPlaying = { f, sc: [] };
  show('#lgOv', false);
  setWcSavedLen(wcSavedLen || state.matchLen);
  state.matchLen = 60;
  startMatch(false);
  updateBoard();
  banner(`Matchday ${f.md}`, `${clubOf(lg.me).name} vs ${clubOf(opp).name}`, 'l', 2.4);
}
function lgRecord() {
  const f = lgPlaying.f,
    s = state.score,
    meA = f.a === lg.me;
  f.res = meA ? { a: s[0], b: s[1] } : { a: s[1], b: s[0] };
  psRecordPlayed(lg, f);
  lgPlaying.done = true;
  lgSave();
  $('#endLine').textContent = `Matchday ${f.md} of ${lg.mds}. The rest of the matchday is played when you go back.`;
  $('#againBtn').textContent = 'Back to the league';
  $('#menuBtn').textContent = 'Main menu';
}
function lgFinish(toMain) {
  const p = lgPlaying;
  lgPlaying = null;
  if (p && p.done && lg && !lg.champion) lgNextMD();
  wcRestorePick();
  if (toMain) toHome('');
  else openLG();
}
function lgCancel() {
  lgPlaying = null;
  wcRestorePick();
}

export { LG_W, LG_W_TEC, lg, lgCancel, lgFinish, lgOrd, lgPlaying, lgRecord, lgTable, openLG };
