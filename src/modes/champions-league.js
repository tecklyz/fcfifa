import {
  $,
  AK,
  banner,
  clubIdx,
  clubOf,
  esc,
  hexCss,
  lgOrd,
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
  updateBoard,
  wcRestorePick,
  wcSavedLen,
  wcSettings,
  winOf,
} from '../game.js';

/* ---------- Champions League mode ---------- */
// League phase: 36 clubs, 8 matches each (two opponents from each of the four pots). Top 8 go straight to the round of 16,
// 9th–24th play a knockout play-off, 25th–36th are out. Then round of 16, quarter-finals, semi-finals and final (all one match; a draw goes to penalties).
const UCL_KEY = AK('fcfifa-ucl');
const UCL_CODES = [
  'RMA',
  'BAR',
  'ATM',
  'MCI',
  'MUN',
  'LIV',
  'ARS',
  'CHE',
  'TOT',
  'NEW',
  'BAY',
  'BVB',
  'LEV',
  'RBL',
  'SGE',
  'PSG',
  'OLM',
  'ASM',
  'LYO',
  'LIL',
  'INT',
  'MIL',
  'JUV',
  'NAP',
  'ROM',
  'ATA',
  'LAZ',
  'BEN',
  'FCP',
  'SCP',
  'AJA',
  'PSV',
  'FEY',
  'GAL',
  'FEN',
  'CEL',
];
let ucl = null;
try {
  const sv = JSON.parse(localStorage.getItem(UCL_KEY) || 'null');
  if (sv && sv.v === 2 && Array.isArray(sv.fixtures)) ucl = sv;
} catch (e) {}
let uclPick = 'RMA',
  uclPlaying = null;
const U_STAGES = ['L', 'PO', 'R16', 'QF', 'SF', 'F', 'done'];
const U_NAME = {
  L: 'League phase',
  PO: 'Knockout play-offs',
  R16: 'Round of 16',
  QF: 'Quarter-finals',
  SF: 'Semi-finals',
  F: 'Final',
  done: 'Tournament complete',
};
function uclSave() {
  try {
    if (ucl) localStorage.setItem(UCL_KEY, JSON.stringify(ucl));
    else localStorage.setItem(UCL_KEY, 'null'); // saved as empty so the change also reaches other devices
  } catch (e) {}
}
const simRes = (ra, rb, ko) => {
  const d = (ra - rb) / 10,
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
  const r = { a: pois(Math.max(0.2, 1.3 * Math.exp(d * 0.6))), b: pois(Math.max(0.2, 1.3 * Math.exp(-d * 0.6))) };
  if (ko && r.a === r.b) {
    r.et = true;
    r.a += pois(0.3 * Math.exp(d * 0.3));
    r.b += pois(0.3 * Math.exp(-d * 0.3));
  }
  if (ko && r.a === r.b) Object.assign(r, penSim(d));
  return r;
};
const poisG = (l) => {
  const L = Math.exp(-l);
  let k = 0,
    p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L);
  return k - 1;
};
const penSim = (d) => {
  const aWins = Math.random() < 0.5 + d * 0.06,
    w = 3 + ((Math.random() * 3) | 0),
    l = Math.max(0, w - 1 - ((Math.random() * 2) | 0));
  return { pa: aWins ? w : l, pb: aWins ? l : w };
};
// Two-legged knockouts: the higher-ranked club is at home in the second leg; no away goals, level on aggregate = extra time then penalties
const TWO = new Set(['PO', 'R16', 'QF', 'SF']);
const legOf = (st, i, leg) => ucl.fixtures.find((f) => f.st === st && f.i === i && f.leg === leg);
const aggOf = (l2) => {
  const l1 = legOf(l2.st, l2.i, 1);
  return [(l2.res ? l2.res.a : 0) + l1.res.b, (l2.res ? l2.res.b : 0) + l1.res.a];
};
function tieWin(st, i) {
  if (!TWO.has(st)) return winOf(ucl.fixtures.find((f) => f.st === st && f.i === i));
  const l2 = legOf(st, i, 2),
    [x, y] = aggOf(l2);
  return x > y ? l2.a : y > x ? l2.b : l2.res.pa > l2.res.pb ? l2.a : l2.b;
}
function pushTie(st, i, home2, away2) {
  ucl.fixtures.push({ st, i, leg: 1, a: away2, b: home2, res: null }, { st, i, leg: 2, a: home2, b: away2, res: null });
}
function simFix(f) {
  if (f.leg !== 2) return uSim(f.a, f.b, f.st === 'F');
  const l1 = legOf(f.st, f.i, 1),
    d = (clubOf(f.a).rating - clubOf(f.b).rating) / 10,
    r = uSim(f.a, f.b, false);
  if (r.a + l1.res.b === r.b + l1.res.a) {
    r.et = true;
    r.a += poisG(0.3 * Math.exp(d * 0.3));
    r.b += poisG(0.3 * Math.exp(-d * 0.3));
    if (r.a + l1.res.b === r.b + l1.res.a) Object.assign(r, penSim(d));
  }
  return r;
}
const uSim = (a, b, ko) => simRes(clubOf(a).rating, clubOf(b).rating, ko);
function uclNew(me) {
  // four pots of nine by strength; each club meets two from every pot (a ring inside its own pot, two offset pairings with each other pot)
  const sorted = UCL_CODES.slice().sort((a, b) => clubOf(b).rating - clubOf(a).rating),
    pots = [0, 1, 2, 3].map((k) => shuffle(sorted.slice(k * 9, k * 9 + 9)));
  const fx = [],
    add = (a, b) => fx.push(Math.random() < 0.5 ? { st: 'L', a, b, res: null } : { st: 'L', a: b, b: a, res: null });
  for (let i = 0; i < 4; i++) {
    const P = pots[i];
    for (let k = 0; k < 9; k++) add(P[k], P[(k + 1) % 9]);
    for (let j = i + 1; j < 4; j++) {
      const Q = pots[j],
        r1 = 1 + ((Math.random() * 8) | 0);
      let r2 = 1 + ((Math.random() * 8) | 0);
      if (r2 === r1) r2 = (r1 % 8) + 1;
      for (let k = 0; k < 9; k++) {
        add(P[k], Q[(k + r1) % 9]);
        add(P[k], Q[(k + r2) % 9]);
      }
    }
  }
  const mine = shuffle(fx.filter((f) => f.a === me || f.b === me));
  mine.forEach((f, i) => (f.md = i + 1));
  ucl = { v: 2, me, pots, fixtures: fx, stage: 'L', champion: null };
  uclSave();
}
const uFix = (st) => ucl.fixtures.filter((f) => f.st === st);
const uMine = () => {
  if (!ucl) return null;
  const L = uFix(ucl.stage).filter(
    (f) => !f.res && (f.a === ucl.me || f.b === ucl.me) && (!TWO.has(ucl.stage) || f.leg === ucl.leg),
  );
  return L.sort((x, y) => (x.md || 0) - (y.md || 0))[0] || null;
};
function uTable() {
  const T = {};
  for (const c of UCL_CODES) T[c] = { c, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  for (const f of uFix('L'))
    if (f.res) {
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
    (x, y) => y.pts - x.pts || y.gf - y.ga - (x.gf - x.ga) || y.gf - x.gf || clubOf(y.c).rating - clubOf(x.c).rating,
  );
}
// after each of your league matches, a share of the other league games is played so the table moves along with you
function uclLeagueStep() {
  const left = uFix('L').filter((f) => !f.res && f.a !== ucl.me && f.b !== ucl.me),
    mineLeft = uFix('L').filter((f) => !f.res && (f.a === ucl.me || f.b === ucl.me)).length;
  // one "matchday": each club plays at most once, clubs that are behind on games go first
  const played = {};
  for (const f of uFix('L'))
    if (f.res) {
      played[f.a] = (played[f.a] || 0) + 1;
      played[f.b] = (played[f.b] || 0) + 1;
    }
  const myOpp = uFix('L')
    .filter((f) => f.res && (f.a === ucl.me || f.b === ucl.me))
    .sort((x, y) => x.md - y.md)
    .map((f) => (f.a === ucl.me ? f.b : f.a))
    .pop();
  const used = new Set([ucl.me, myOpp]),
    order = shuffle(left).sort(
      (x, y) => (played[x.a] || 0) + (played[x.b] || 0) - ((played[y.a] || 0) + (played[y.b] || 0)),
    );
  if (mineLeft) {
    for (const f of order)
      if (!used.has(f.a) && !used.has(f.b)) {
        used.add(f.a);
        used.add(f.b);
        f.res = uSim(f.a, f.b, false);
      }
  } else for (const f of left) f.res = uSim(f.a, f.b, false);
  if (!mineLeft && !uFix('L').some((f) => !f.res)) uclAdvance();
  else uclSave();
}
function uclAdvance() {
  const st = ucl.stage;
  if (st === 'L') {
    for (const f of uFix('L')) if (!f.res) f.res = uSim(f.a, f.b, false);
  } else for (const f of uFix(st)) if (!f.res && (!TWO.has(st) || f.leg === ucl.leg)) f.res = simFix(f);
  if (TWO.has(st) && ucl.leg === 1) {
    ucl.leg = 2;
    uclSave();
    return;
  } // first legs done: on to the second legs
  const next = U_STAGES[U_STAGES.indexOf(st) + 1];
  if (next === 'PO') {
    const t = uTable().map((r) => r.c);
    ucl.top8 = t.slice(0, 8);
    ucl.final = t;
    for (let k = 0; k < 8; k++) pushTie('PO', k, t[8 + k], t[23 - k]);
  } else if (next === 'R16') {
    for (let i = 0; i < 8; i++) pushTie('R16', i, ucl.top8[i], tieWin('PO', 7 - i));
  } else if (next === 'QF' || next === 'SF') {
    const n = uFix(st).filter((f) => f.leg === 2).length;
    for (let i = 0; i + 1 < n; i += 2) {
      const rank = (c) => ucl.final.indexOf(c); // the higher-ranked club is at home in the second leg
      pushTie(next, i / 2, ...[tieWin(st, i), tieWin(st, i + 1)].sort((x, y) => rank(x) - rank(y)));
    }
  } else if (next === 'F') ucl.fixtures.push({ st: 'F', i: 0, a: tieWin('SF', 0), b: tieWin('SF', 1), res: null });
  else if (next === 'done') ucl.champion = winOf(uFix('F')[0]);
  ucl.stage = next;
  ucl.leg = TWO.has(next) ? 1 : null;
  uclSave();
}
const uName = (c) => `${chip2(c)}${esc(clubOf(c).name)}`;
const chip2 = (c) => {
  const k = clubOf(c).home;
  return `<i class="wcChip" style="background:linear-gradient(135deg,${hexCss(k.body)} 50%,${hexCss(k.stripe ?? k.sleeve ?? k.shorts)} 50%)"></i>`;
};
const uScore = (f) => {
  const r = f.res,
    leg = f.leg ? `<em>${f.leg === 1 ? '1st' : '2nd'} leg</em>` : '';
  if (!r) return leg + 'v';
  const agg =
    f.leg === 2
      ? (() => {
          const [x, y] = aggOf(f);
          return ` <small>(agg ${x}–${y})</small>`;
        })()
      : '';
  return (
    leg +
    `${r.a} – ${r.b}` +
    (r.et ? ' <small>aet</small>' : '') +
    agg +
    (r.pa != null ? ` <small>(${r.pa}–${r.pb} pens)</small>` : '')
  );
};
const uList = (L) =>
  L.map(
    (f) =>
      `<li class="${f.a === ucl.me || f.b === ucl.me ? 'me' : ''}"><span>${uName(f.a)}</span><b>${uScore(f)}</b><span>${uName(f.b)}</span></li>`,
  ).join('');
function uStatus() {
  if (!ucl) return '';
  if (ucl.champion === ucl.me) return `${clubOf(ucl.me).name} are champions of Europe!`;
  for (const st of ['PO', 'R16', 'QF', 'SF'])
    for (const l2 of uFix(st).filter((f) => f.leg === 2 && f.res && (f.a === ucl.me || f.b === ucl.me)))
      if (tieWin(st, l2.i) !== ucl.me) return `Knocked out in the ${U_NAME[st].toLowerCase()}.`;
  const F = uFix('F')[0];
  if (F && F.res && (F.a === ucl.me || F.b === ucl.me) && winOf(F) !== ucl.me) return 'You lost the final. Runners-up!';
  if (ucl.final && ucl.final.indexOf(ucl.me) >= 24)
    return `Out in the league phase (finished ${lgOrd(ucl.final.indexOf(ucl.me) + 1)}).`;
  return '';
}
function renderUCL() {
  const el = $('#uclBody');
  if (!ucl) {
    el.innerHTML = `<div class="kick">Champions League</div><h2 class="wcH">Pick your club</h2>
      <p class="sub">36 clubs in one league table, eight matches each against two opponents from every pot. The top 8 go straight to the round of 16, 9th to 24th play a knockout play-off, and 25th to 36th go out. The play-off, round of 16, quarter-finals and semi-finals are two legs with an aggregate score; the final is one match. Level after the second leg (or the final) means extra time, then penalties.</p>
      <div class="wcGrid" role="radiogroup" aria-label="Club">${UCL_CODES.map((c) => `<button type="button" role="radio" data-c="${c}" aria-checked="${c === uclPick}">${uName(c)}</button>`).join('')}</div>
      ${wcSettings()}
      <div class="wcBtns"><button class="btn" id="uclStart" type="button">Start with ${esc(clubOf(uclPick).name)}</button><button class="ibtn" id="uclBack" type="button">Back to menu</button></div>`;
    el.querySelectorAll('.wcGrid button').forEach(
      (b) =>
        (b.onclick = () => {
          uclPick = b.dataset.c;
          renderUCL();
        }),
    );
    $('#uclStart').onclick = () => {
      uclNew(uclPick);
      renderUCL();
    };
  } else {
    if (psSync(ucl)) uclSave();
    if (ucl.champion === ucl.me && !ucl.cel) {
      ucl.cel = 1;
      uclSave();
      startTrophy('ucl', ucl.me, clubIdx(ucl.me), openUCL);
      return;
    }
    const f = uMine(),
      st = uStatus(),
      done = ucl.stage === 'done',
      tab = uTable(),
      pos = tab.findIndex((r) => r.c === ucl.me) + 1,
      played = uFix('L').filter((x) => x.res && (x.a === ucl.me || x.b === ucl.me)).length;
    const head =
      ucl.stage === 'L'
        ? `League phase · Matchday ${Math.min(8, played + 1)} of 8`
        : U_NAME[ucl.stage] + (TWO.has(ucl.stage) ? ` · ${ucl.leg === 1 ? 'first' : 'second'} legs` : '');
    let next = '';
    if (done)
      next = `<div class="wcNext champ"><div class="kick">Champions of Europe</div><div class="wcBig">${uName(ucl.champion)}</div><p class="sub">${esc(st)}</p>${psAwards(ucl)}</div>`;
    else if (f)
      next = `<div class="wcNext"><div class="kick">${f.st === 'L' ? `League phase · matchday ${f.md}` : esc(U_NAME[f.st]) + (f.leg ? ` · ${f.leg === 1 ? 'first' : 'second'} leg` : '')} · next match</div><div class="wcBig">${uName(f.a)} <span class="vs">vs</span> ${uName(f.b)}</div>
      <p class="sub">${
        f.st === 'L'
          ? `You're ${pos}${['th', 'st', 'nd', 'rd'][pos % 100 > 10 && pos % 100 < 14 ? 0 : Math.min(pos % 10, 4) % 4] || 'th'} in the table. A draw stays a draw.`
          : f.leg === 1
            ? 'First leg: a draw is fine, it all adds up over the two legs.'
            : f.leg === 2
              ? (() => {
                  const l1 = legOf(f.st, f.i, 1),
                    me = l1.a === ucl.me ? l1.res.a : l1.res.b,
                    op = l1.a === ucl.me ? l1.res.b : l1.res.a;
                  return `Second leg. First leg finished ${me}–${op} to ${me > op ? 'you' : me < op ? 'them' : 'nobody'}. Level on aggregate goes to extra time, then penalties.`;
                })()
              : 'One match. Level at full time goes to extra time, then penalties.'
      }</p>
      <div class="wcBtns"><button class="btn" id="uclPlay" type="button">Play match</button><button class="ibtn" id="uclSimMine" type="button">Simulate my match</button></div></div>`;
    else
      next = `<div class="wcNext"><div class="kick">${esc(U_NAME[ucl.stage])}</div><p class="sub">${esc(st || 'Waiting for the other matches.')}</p><div class="wcBtns"><button class="btn" id="uclSim" type="button">Simulate ${esc(U_NAME[ucl.stage].toLowerCase())}</button><button class="ibtn" id="uclSimAll" type="button">Simulate to the end</button></div></div>`;
    const zone = (i) => (i < 8 ? 'q' : i < 24 ? 'q3' : '');
    const table =
      `<div class="uclTab"><table class="wct"><caption>League table</caption><thead><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>` +
      tab
        .map(
          (r, i) =>
            `<tr class="${r.c === ucl.me ? 'me ' : ''}${zone(i)}"><td>${i + 1}</td><td>${uName(r.c)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`,
        )
        .join('') +
      '</tbody></table></div>';
    const myL = uFix('L')
      .filter((x) => x.a === ucl.me || x.b === ucl.me)
      .sort((x, y) => x.md - y.md);
    const ko = ['PO', 'R16', 'QF', 'SF', 'F']
      .filter((s) => uFix(s).length)
      .map(
        (s) =>
          `<h3>${esc(U_NAME[s])}</h3><ul class="wcFix">${uList(uFix(s).sort((x, y) => x.i - y.i || (x.leg || 0) - (y.leg || 0)))}</ul>`,
      )
      .join('');
    el.innerHTML = `<div class="kick">Champions League · ${uName(ucl.me)}</div><h2 class="wcH">${esc(head)}</h2>${next}
      <div class="wcCols"><div>${table}<p class="sub" style="font-size:12px;margin-top:6px">Green: straight to the round of 16 · Yellow: knockout play-off · Rest: out</p></div>
      <div><h3>Your league matches</h3><ul class="wcFix">${uList(myL)}</ul>${ko}</div></div>
      ${psBoard(ucl)}
      ${wcSettings()}
      <div class="wcBtns"><button class="ibtn" id="uclBack" type="button">Back to menu</button><button class="ibtn" id="uclQuit" type="button">${done ? 'New Champions League' : 'Abandon Champions League'}</button></div>`;
    if ($('#uclPlay')) $('#uclPlay').onclick = uclPlay;
    if ($('#uclSimMine'))
      $('#uclSimMine').onclick = () => {
        const m = uMine();
        if (!m) return;
        m.res = m.st === 'L' ? uSim(m.a, m.b, false) : simFix(m);
        if (m.st === 'L') uclLeagueStep();
        else uclAdvance();
        renderUCL();
      };
    if ($('#uclSim'))
      $('#uclSim').onclick = () => {
        uclAdvance();
        renderUCL();
      };
    if ($('#uclSimAll'))
      $('#uclSimAll').onclick = () => {
        while (ucl.stage !== 'done' && !uMine()) uclAdvance();
        renderUCL();
      };
    $('#uclQuit').onclick = () => {
      const q = $('#uclQuit');
      if (done || q.dataset.sure) {
        ucl = null;
        uclSave();
        renderUCL();
      } else {
        q.dataset.sure = '1';
        q.textContent = 'Tap again to abandon';
      }
    };
  }
  $('#uclBack').onclick = () => {
    show('#uclOv', false);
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
          renderUCL();
        }),
    ),
  );
}
function openUCL() {
  toMenu();
  show('#menu', false);
  show('#uclOv', true);
  renderUCL();
  $('#uclOv').scrollTop = 0;
}
function uclPlay() {
  const f = uMine();
  if (!f) return;
  const opp = f.a === ucl.me ? f.b : f.a;
  setWcSavedPick([pickIdx[0], pickIdx[1]]);
  pickIdx[0] = clubIdx(ucl.me);
  pickIdx[1] = clubIdx(opp);
  setMatchup(false);
  let agg = null;
  if (f.leg === 2) {
    const l1 = legOf(f.st, f.i, 1);
    agg = { me: l1.a === ucl.me ? l1.res.a : l1.res.b, opp: l1.a === ucl.me ? l1.res.b : l1.res.a };
  }
  uclPlaying = { f, ko: f.st === 'F' || f.leg === 2, agg };
  show('#uclOv', false);
  setWcSavedLen(wcSavedLen || state.matchLen);
  state.matchLen = 60;
  startMatch(false);
  updateBoard();
  banner(
    f.st === 'L' ? `Matchday ${f.md}` : U_NAME[f.st] + (f.leg ? ` · ${f.leg === 1 ? 'first' : 'second'} leg` : ''),
    `${clubOf(ucl.me).name} vs ${clubOf(opp).name}` + (agg ? ` · first leg ${agg.me}–${agg.opp}` : ''),
    'l',
    2.4,
  );
}
function uclRecord() {
  const f = uclPlaying.f,
    s = state.score,
    pe = state.pens,
    meA = f.a === ucl.me;
  f.res = meA ? { a: s[0], b: s[1] } : { a: s[1], b: s[0] };
  if (pe) {
    f.res.pa = meA ? pe[0] : pe[1];
    f.res.pb = meA ? pe[1] : pe[0];
  }
  if (state.et) f.res.et = true;
  psRecordPlayed(ucl, f);
  const g = uclPlaying.agg,
    opp = meA ? f.b : f.a;
  if (g) {
    const x = s[0] + g.me,
      y = s[1] + g.opp,
      through = x > y ? ucl.me : y > x ? opp : pe && pe[0] > pe[1] ? ucl.me : opp;
    $('#endLine').textContent =
      `${clubOf(through).name} go through, ${x}–${y} on aggregate` +
      (pe ? `, ${pe[0]}–${pe[1]} on penalties.` : state.et ? ' after extra time.' : '.');
  } else if (f.leg === 1) $('#endLine').textContent = `First leg finished ${s[0]}–${s[1]}. The second leg decides it.`;
  uclPlaying.done = true;
  uclSave();
  $('#againBtn').textContent = 'Back to Champions League';
  $('#menuBtn').textContent = 'Main menu';
}
function uclFinish(toMain) {
  const p = uclPlaying;
  uclPlaying = null;
  if (p && p.done && ucl && ucl.stage !== 'done') {
    if (p.f.st === 'L') uclLeagueStep();
    else uclAdvance();
  }
  wcRestorePick();
  if (toMain) toHome('');
  else openUCL();
}
function uclCancel() {
  uclPlaying = null;
  wcRestorePick();
}

export { UCL_CODES, chip2, openUCL, uName, uSim, uclCancel, uclFinish, uclPlaying, uclRecord };
