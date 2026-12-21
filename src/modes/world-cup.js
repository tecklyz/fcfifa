import {
  $,
  AK,
  CLUBS,
  CLUB_N,
  NATIONS,
  W,
  banner,
  hexCss,
  pickIdx,
  psAwards,
  psBoard,
  psRecordPlayed,
  psSync,
  setMatchup,
  show,
  startMatch,
  startTrophy,
  state,
  toHome,
  toMenu,
} from '../game.js';

/* ---------- World Cup mode ---------- */
// 48 nations, 12 groups of 4. Top two in each group plus the 8 best third-placed teams reach the round of 32.
// You play your own nation's matches; every other match is simulated from the teams' ratings. Progress is saved in this browser.
const WC_KEY = AK('fcfifa-wc');
let wc = null;
try {
  const sv = JSON.parse(localStorage.getItem(WC_KEY) || 'null');
  if (sv && sv.v === 1 && Array.isArray(sv.fixtures)) wc = sv;
} catch (e) {}
let wcPick = 'ESP',
  wcPlaying = null,
  wcSavedPick = null,
  wcSavedLen = null;
const natIdx = (code) => CLUBS.findIndex((c, i) => i >= CLUB_N && c.abbr === code);
const nat = (code) => CLUBS[natIdx(code)] || { name: code, rating: 70, home: { body: W, shorts: W } };
const STAGES = ['G1', 'G2', 'G3', 'R32', 'R16', 'QF', 'SF', 'F', 'done'];
const STAGE_NAME = {
  G1: 'Group stage · Matchday 1',
  G2: 'Group stage · Matchday 2',
  G3: 'Group stage · Matchday 3',
  R32: 'Round of 32',
  R16: 'Round of 16',
  QF: 'Quarter-finals',
  SF: 'Semi-finals',
  F: 'Final and third-place play-off',
  done: 'Tournament complete',
};
const RND_NAME = {
  R32: 'Round of 32',
  R16: 'Round of 16',
  QF: 'Quarter-final',
  SF: 'Semi-final',
  third: 'Third-place play-off',
  final: 'Final',
};
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function wcSave() {
  try {
    if (wc) localStorage.setItem(WC_KEY, JSON.stringify(wc));
    else localStorage.setItem(WC_KEY, 'null'); // saved as empty so the change also reaches other devices
  } catch (e) {}
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function wcNew(me) {
  // seeded draw: four pots of twelve by strength, one team from each pot in every group
  const codes = NATIONS.map((c) => c.abbr).sort((a, b) => nat(b).rating - nat(a).rating);
  const pots = [0, 1, 2, 3].map((k) => shuffle(codes.slice(k * 12, k * 12 + 12)));
  const groups = [...'ABCDEFGHIJKL'].map((name, g) => ({ name, teams: pots.map((p) => p[g]) }));
  const MD = [
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 2],
        [1, 3],
      ],
      [
        [0, 3],
        [1, 2],
      ],
    ],
    fixtures = [];
  groups.forEach((G, g) =>
    MD.forEach((ms, md) =>
      ms.forEach(([x, y]) => fixtures.push({ st: 'G' + (md + 1), grp: g, a: G.teams[x], b: G.teams[y], res: null })),
    ),
  );
  wc = { v: 1, me, groups, fixtures, stage: 'G1', champion: null, third: null };
  wcSave();
}
const stageFix = (st) => wc.fixtures.filter((f) => f.st === st);
const myFix = () => wc && stageFix(wc.stage).find((f) => !f.res && (f.a === wc.me || f.b === wc.me));
const winOf = (f) => {
  const r = f.res;
  return r.a > r.b ? f.a : r.b > r.a ? f.b : r.pa > r.pb ? f.a : f.b;
};
const loseOf = (f) => (winOf(f) === f.a ? f.b : f.a);
function simScore(a, b, ko) {
  const d = (nat(a).rating - nat(b).rating) / 10,
    pois = (l) => {
      const L = Math.exp(-l);
      let k = 0,
        p = 1;
      do {
        k++;
        p *= Math.random();
      } while (p > L);
      return k - 1;
    };
  const r = { a: pois(Math.max(0.2, 1.25 * Math.exp(d * 0.6))), b: pois(Math.max(0.2, 1.25 * Math.exp(-d * 0.6))) };
  if (ko && r.a === r.b) {
    r.et = true;
    r.a += pois(0.3 * Math.exp(d * 0.3));
    r.b += pois(0.3 * Math.exp(-d * 0.3));
  }
  if (ko && r.a === r.b) {
    const aWins = Math.random() < 0.5 + d * 0.06,
      w = 3 + ((Math.random() * 3) | 0),
      l = Math.max(0, w - 1 - ((Math.random() * 2) | 0));
    r.pa = aWins ? w : l;
    r.pb = aWins ? l : w;
  }
  return r;
}
function table(g) {
  const T = {};
  for (const c of wc.groups[g].teams) T[c] = { c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  for (const f of wc.fixtures)
    if (f.grp === g && f.res) {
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
      } else if (r.a < r.b) {
        B.w++;
        A.l++;
        B.pts += 3;
      } else {
        A.d++;
        B.d++;
        A.pts++;
        B.pts++;
      }
    }
  return Object.values(T).sort(
    (x, y) => y.pts - x.pts || y.gf - y.ga - (x.gf - x.ga) || y.gf - x.gf || nat(y.c).rating - nat(x.c).rating,
  );
}
const rankRows = (a) => a.sort((x, y) => y.pts - x.pts || y.gf - y.ga - (x.gf - x.ga) || y.gf - x.gf);
function buildR32() {
  const tabs = wc.groups.map((_, g) => table(g));
  const win = tabs.map((t, g) => ({ ...t[0], g })),
    run = rankRows(tabs.map((t, g) => ({ ...t[1], g }))),
    thr = rankRows(tabs.map((t, g) => ({ ...t[2], g }))).slice(0, 8);
  wc.thirdsIn = thr.map((t) => t.c);
  // group winners and the best four runners-up are seeded against the other qualifiers, never from their own group
  const seeds = shuffle([...win, ...run.slice(0, 4)]),
    rest = shuffle([...run.slice(4), ...thr]);
  // drawing one by one can leave only a team from the same group at the end: then draw again
  let pairs;
  do {
    const left = shuffle(rest.slice());
    pairs = seeds.map((s) => {
      const k = left.findIndex((o) => o.g !== s.g);
      return [s, left.splice(Math.max(0, k), 1)[0]];
    });
  } while (pairs.some(([s, o]) => s.g === o.g));
  pairs.forEach(([s, o], i) => wc.fixtures.push({ st: 'R32', i, a: s.c, b: o.c, res: null }));
}
function buildNext(from, to) {
  const prev = stageFix(from).sort((x, y) => x.i - y.i);
  for (let i = 0; i + 1 < prev.length; i += 2)
    wc.fixtures.push({ st: to, i: i / 2, a: winOf(prev[i]), b: winOf(prev[i + 1]), res: null });
}
function wcAdvance() {
  const ko = wc.stage[0] !== 'G';
  for (const f of stageFix(wc.stage)) if (!f.res) f.res = simScore(f.a, f.b, ko);
  const next = STAGES[STAGES.indexOf(wc.stage) + 1];
  if (next === 'R32') buildR32();
  else if (next === 'R16') buildNext('R32', 'R16');
  else if (next === 'QF') buildNext('R16', 'QF');
  else if (next === 'SF') buildNext('QF', 'SF');
  else if (next === 'F') {
    const sf = stageFix('SF').sort((x, y) => x.i - y.i);
    wc.fixtures.push(
      { st: 'F', kind: 'third', i: 0, a: loseOf(sf[0]), b: loseOf(sf[1]), res: null },
      { st: 'F', kind: 'final', i: 1, a: winOf(sf[0]), b: winOf(sf[1]), res: null },
    );
  } else if (next === 'done') {
    wc.champion = winOf(wc.fixtures.find((f) => f.kind === 'final'));
    wc.third = winOf(wc.fixtures.find((f) => f.kind === 'third'));
  }
  wc.stage = next;
  wcSave();
}
function roundOf(f) {
  return f.st[0] === 'G' ? `Group ${wc.groups[f.grp].name}` : f.kind ? RND_NAME[f.kind] : RND_NAME[f.st];
}
function scoreTxt(f) {
  const r = f.res;
  if (!r) return 'v';
  return (
    `${r.a} – ${r.b}` +
    (r.et ? ' <small>aet</small>' : '') +
    (r.pa != null ? ` <small>(${r.pa}–${r.pb} pens)</small>` : '')
  );
}
function wcStatus() {
  // where your nation finished, once they're out
  if (!wc) return '';
  if (wc.champion === wc.me) return `${nat(wc.me).name} are world champions!`;
  const mine = wc.fixtures.filter((f) => f.st[0] !== 'G' && f.res && (f.a === wc.me || f.b === wc.me));
  const third = wc.fixtures.find((f) => f.kind === 'third' && f.res && (f.a === wc.me || f.b === wc.me));
  if (third) return winOf(third) === wc.me ? 'You finished third.' : 'You finished fourth.';
  const lost = mine.find((f) => winOf(f) !== wc.me && f.kind !== 'third');
  if (lost)
    return lost.kind === 'final'
      ? 'You lost the final. Runners-up!'
      : `Knocked out in the ${roundOf(lost).toLowerCase()}.`;
  if (STAGES.indexOf(wc.stage) >= 3 && !wc.fixtures.some((f) => f.st === 'R32' && (f.a === wc.me || f.b === wc.me)))
    return 'Knocked out in the group stage.';
  return '';
}
const chip = (c) => {
  const k = nat(c).home;
  return `<i class="wcChip" style="background:linear-gradient(135deg,${hexCss(k.body)} 50%,${hexCss(k.stripe ?? k.shorts)} 50%)"></i>`;
};
const tname = (c) => `${chip(c)}${esc(nat(c).name)}`;
function groupTable(g) {
  const t = table(g),
    thirds = wc.thirdsIn || [];
  return (
    `<table class="wct"><caption>Group ${wc.groups[g].name}</caption><thead><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>` +
    t
      .map(
        (r, i) =>
          `<tr class="${r.c === wc.me ? 'me ' : ''}${i < 2 ? 'q' : i === 2 && thirds.includes(r.c) ? 'q3' : ''}"><td>${tname(r.c)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`,
      )
      .join('') +
    '</tbody></table>'
  );
}
function fixList(list) {
  return list
    .map(
      (f) =>
        `<li class="${f.a === wc.me || f.b === wc.me ? 'me' : ''}"><span>${tname(f.a)}</span><b>${scoreTxt(f)}</b><span>${tname(f.b)}</span></li>`,
    )
    .join('');
}
function renderWC() {
  const el = $('#wcBody');
  if (!wc) {
    el.innerHTML = `<div class="kick">World Cup</div><h2 class="wcH">Pick your nation</h2>
      <p class="sub">48 nations, 12 groups of four. The top two in every group and the eight best third-placed teams go through to the round of 32, then it's knockout all the way to the final. You play your nation's matches; the rest are simulated.</p>
      <div class="wcGrid" role="radiogroup" aria-label="Nation">${NATIONS.map((n) => `<button type="button" role="radio" data-c="${n.abbr}" aria-checked="${n.abbr === wcPick}">${chip(n.abbr)}${esc(n.name)}</button>`).join('')}</div>
      ${wcSettings()}
      <div class="wcBtns"><button class="btn" id="wcStart" type="button">Start World Cup with ${esc(nat(wcPick).name)}</button><button class="ibtn" id="wcBack" type="button">Back to menu</button></div>`;
    el.querySelectorAll('.wcGrid button').forEach(
      (b) =>
        (b.onclick = () => {
          wcPick = b.dataset.c;
          renderWC();
        }),
    );
    $('#wcStart').onclick = () => {
      wcNew(wcPick);
      renderWC();
    };
  } else {
    if (psSync(wc)) wcSave();
    if (wc.champion === wc.me && !wc.cel) {
      wc.cel = 1;
      wcSave();
      startTrophy('wc', wc.me, natIdx(wc.me), openWC);
      return;
    }
    const f = myFix(),
      g = wc.groups.findIndex((G) => G.teams.includes(wc.me)),
      st = wcStatus(),
      done = wc.stage === 'done';
    let next = '';
    if (done)
      next = `<div class="wcNext champ"><div class="kick">Champions</div><div class="wcBig">${tname(wc.champion)}</div><p class="sub">${esc(st)} Third place: ${esc(nat(wc.third).name)}.</p>${psAwards(wc)}</div>`;
    else if (f)
      next = `<div class="wcNext"><div class="kick">${esc(roundOf(f))} · next match</div><div class="wcBig">${tname(f.a)} <span class="vs">vs</span> ${tname(f.b)}</div>
      ${wc.stage[0] === 'G' ? '<p class="sub">Group match: a draw stays a draw.</p>' : '<p class="sub">Knockout: level at full time goes to penalties.</p>'}
      <div class="wcBtns"><button class="btn" id="wcPlay" type="button">Play match</button><button class="ibtn" id="wcSimMine" type="button">Simulate my match</button></div></div>`;
    else
      next = `<div class="wcNext"><div class="kick">${esc(STAGE_NAME[wc.stage])}</div><p class="sub">${esc(st || 'Waiting for the other matches.')}</p><div class="wcBtns"><button class="btn" id="wcSim" type="button">Simulate ${esc(STAGE_NAME[wc.stage].toLowerCase())}</button><button class="ibtn" id="wcSimAll" type="button">Simulate to the end</button></div></div>`;
    const ko = ['R32', 'R16', 'QF', 'SF', 'F']
      .filter((s) => stageFix(s).length)
      .map(
        (s) =>
          `<h3>${s === 'F' ? 'Final weekend' : esc(RND_NAME[s])}</h3><ul class="wcFix">${fixList(stageFix(s).sort((x, y) => x.i - y.i))}</ul>`,
      )
      .join('');
    const recent =
      wc.stage[0] === 'G' || wc.stage === 'R32'
        ? ['G1', 'G2', 'G3']
            .filter((s) => stageFix(s).some((x) => x.res))
            .map(
              (s) =>
                `<h3>${esc(STAGE_NAME[s].replace('Group stage · ', ''))}</h3><ul class="wcFix">${fixList(stageFix(s).filter((x) => x.grp === g))}</ul>`,
            )
            .join('')
        : '';
    el.innerHTML = `<div class="kick">World Cup · ${tname(wc.me)}</div><h2 class="wcH">${esc(STAGE_NAME[wc.stage])}</h2>
      ${st && !done && !f ? '' : ''}${next}
      <div class="wcCols"><div>${groupTable(g)}${recent}</div><div>${ko || '<p class="sub">The knockout bracket appears here after the group stage.</p>'}</div></div>
      ${psBoard(wc)}
      <details class="wcAll"><summary>All groups</summary><div class="wcGroups">${wc.groups.map((_, i) => groupTable(i)).join('')}</div></details>
      ${wcSettings()}
      <div class="wcBtns"><button class="ibtn" id="wcBack" type="button">Back to menu</button><button class="ibtn" id="wcQuit" type="button">${done ? 'New World Cup' : 'Abandon World Cup'}</button></div>`;
    if ($('#wcPlay')) $('#wcPlay').onclick = wcPlay;
    if ($('#wcSimMine'))
      $('#wcSimMine').onclick = () => {
        const m = myFix();
        if (m) {
          m.res = simScore(m.a, m.b, wc.stage[0] !== 'G');
          wcAdvance();
          renderWC();
        }
      };
    if ($('#wcSim'))
      $('#wcSim').onclick = () => {
        wcAdvance();
        renderWC();
      };
    if ($('#wcSimAll'))
      $('#wcSimAll').onclick = () => {
        while (wc.stage !== 'done' && !myFix()) wcAdvance();
        renderWC();
      };
    $('#wcQuit').onclick = () => {
      if (done || confirmQuit()) {
        wc = null;
        wcSave();
        renderWC();
      }
    };
  }
  $('#wcBack').onclick = () => {
    show('#wcOv', false);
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
          renderWC();
        }),
    ),
  );
}
function confirmQuit() {
  const q = $('#wcQuit');
  if (q.dataset.sure) return true;
  q.dataset.sure = '1';
  q.textContent = 'Tap again to abandon';
  return false;
}
function wcSettings() {
  const seg = (k, opts) =>
    `<div class="seg" data-k="${k}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${String(state[k]) === String(v)}">${t}</button>`).join('')}</div>`;
  return `<div class="wcSet"><div class="row"><span class="lbl">Difficulty</span>${seg('diff', [
    ['easy', 'Sunday league'],
    ['normal', 'Semi-pro'],
    ['hard', 'Champions'],
  ])}</div>
    <p class="sub" style="margin:0">Tournament matches last 1 minute, with extra time when a knockout is level. <span>Your formation, mentality and stadium come from the normal match setup.</span></p></div>`;
}
function openWC() {
  toMenu();
  show('#menu', false);
  show('#wcOv', true);
  renderWC();
  $('#wcOv').scrollTop = 0;
}
function wcPlay() {
  const f = myFix();
  if (!f) return;
  const opp = f.a === wc.me ? f.b : f.a;
  wcSavedPick = [pickIdx[0], pickIdx[1]];
  pickIdx[0] = natIdx(wc.me);
  pickIdx[1] = natIdx(opp);
  setMatchup(false);
  wcPlaying = { f, ko: wc.stage[0] !== 'G' };
  show('#wcOv', false);
  wcSavedLen = wcSavedLen || state.matchLen;
  state.matchLen = 60;
  startMatch(false);
  banner(roundOf(f), `${nat(wc.me).name} vs ${nat(opp).name}`, 'l', 2);
}
function wcRestorePick() {
  if (wcSavedLen) {
    state.matchLen = wcSavedLen;
    wcSavedLen = null;
  }
  try {
    $('#aggTag').hidden = true;
  } catch (e) {}
  if (wcSavedPick) {
    pickIdx[0] = wcSavedPick[0];
    pickIdx[1] = wcSavedPick[1];
    wcSavedPick = null;
    setMatchup(false);
  }
}
// called from endMatch: store your result in the tournament
function wcRecord() {
  const f = wcPlaying.f,
    s = state.score,
    pe = state.pens,
    meA = f.a === wc.me;
  f.res = meA ? { a: s[0], b: s[1] } : { a: s[1], b: s[0] };
  if (pe) {
    f.res.pa = meA ? pe[0] : pe[1];
    f.res.pb = meA ? pe[1] : pe[0];
  }
  if (state.et) f.res.et = true;
  psRecordPlayed(wc, f);
  wcPlaying.done = true;
  wcSave();
  $('#againBtn').textContent = 'Back to World Cup';
  $('#menuBtn').textContent = 'Main menu';
}
function wcFinish(toMain) {
  const p = wcPlaying;
  wcPlaying = null;
  if (p && p.done && wc && wc.stage !== 'done') wcAdvance();
  wcRestorePick();
  if (toMain) toHome('');
  else openWC();
}
function wcCancel() {
  wcPlaying = null;
  wcRestorePick();
}

// setters: other modules can read these variables but only this module can assign them
export function setWcSavedPick(v) {
  return (wcSavedPick = v);
}
export function setWcSavedLen(v) {
  return (wcSavedLen = v);
}

export {
  esc,
  openWC,
  shuffle,
  wc,
  wcCancel,
  wcFinish,
  wcPlaying,
  wcRecord,
  wcRestorePick,
  wcSavedLen,
  wcSavedPick,
  wcSettings,
  winOf,
};
