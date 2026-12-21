import {
  $,
  CLIPS,
  all,
  clamp,
  esc,
  hexCss,
  idA,
  idN,
  matchMinute,
  nmOf,
  pname,
  shirtN,
  state,
  teams,
  watchGoal,
} from '../game.js';

/* ---------- Match events and Player of the Match ---------- */
function statsReset() {
  for (const p of all) p.st = { g: 0, a: 0, sh: 0, tk: 0, sv: 0, sk: 0, fo: 0, y: 0, r: 0 };
  state.events = [];
  CLIPS.length = 0;
  state.retired = [];
  state.passFrom = null;
  state.assistFor = null;
  state.summary = null;
}
const evMin = () => {
  try {
    return matchMinute();
  } catch (e) {
    return 0;
  }
};
function evPush(e) {
  if (!state.events) state.events = [];
  e.m = evMin();
  state.events.push(e);
  return state.events.length - 1;
}
const evWho = (p) => ({ n: shirtN(p.num), nm: pname(p) });
// a pass from a teammate that the scorer then finishes counts as an assist
function passNote(p) {
  const f = state.passFrom;
  state.assistFor =
    f && f !== p && f.team === p.team && state.time - (state.passT || 0) < 6
      ? { by: f, to: p, t: state.time }
      : f && f.team !== p.team
        ? null
        : state.assistFor;
  if (f && f.team !== p.team) state.passFrom = null; // intercepted
}
function svInc(i) {
  const q = all[i];
  if (q && q.st) q.st.sv++;
}
function potmPick() {
  const [a, b] = state.score,
    pe = state.pens,
    won = pe ? (pe[0] > pe[1] ? 0 : 1) : a > b ? 0 : a < b ? 1 : -1,
    conc = [b, a];
  const C = [];
  for (const p of all) C.push({ t: p.team, abbr: idA(p), n: idN(p), nm: pname(p), role: p.role, st: p.st || {} });
  for (const r of state.retired || []) C.push(r);
  let best = null;
  for (const c of C) {
    const s = c.st;
    let r =
      6 +
      (s.g || 0) * 1.3 +
      (s.a || 0) * 0.8 +
      (s.sh || 0) * 0.15 +
      (s.tk || 0) * 0.18 +
      (s.sv || 0) * 0.45 +
      (s.sk || 0) * 0.06 -
      (s.fo || 0) * 0.12 -
      (s.y || 0) * 0.5 -
      (s.r || 0) * 2;
    r += won === c.t ? 0.5 : won < 0 ? 0.15 : 0;
    if (conc[c.t] === 0) r += c.role === 'GK' ? 0.9 : c.role === 'DEF' ? 0.4 : 0;
    r += Math.random() * 0.25;
    c.rating = Math.round(clamp(r, 4.5, 10) * 10) / 10;
    if (!best || c.rating > best.rating) best = c;
  }
  const s = best.st,
    bits = [];
  const pl = (n, w) => (n > 0 ? `${n} ${w}${n > 1 ? (w.endsWith('s') ? 'es' : 's') : ''}` : null);
  for (const x of [
    pl(s.g, 'goal'),
    pl(s.a, 'assist'),
    best.role === 'GK' ? pl(s.sv, 'save') : null,
    pl(s.sh, 'shot'),
    pl(s.tk, 'tackle'),
    pl(s.sk, 'skill move'),
  ])
    if (x) bits.push(x);
  if (best.role === 'GK' && conc[best.t] === 0) bits.unshift('Clean sheet');
  best.line = bits.slice(0, 4).join(' · ') || 'A solid all-round game';
  return best;
}
function buildSummary() {
  if (state.pensOnly) return null;
  const pm = potmPick();
  return {
    pm: { t: pm.t, abbr: pm.abbr, n: pm.n, nm: pm.nm, role: pm.role, rating: pm.rating, line: pm.line },
    ev: (state.events || []).slice(0, 40),
  };
}
$('#endEvents').addEventListener('click', (e) => {
  const b = e.target.closest('.watch');
  if (b) watchGoal(+b.dataset.gi);
});
function renderSummary(S) {
  const box = $('#potm'),
    ul = $('#endEvents');
  if (!S) {
    box.hidden = true;
    ul.hidden = true;
    return;
  }
  const pm = S.pm,
    T = teams[pm.t] || teams[0],
    k = T.kitDef || { body: 0x333333, num: '#fff' },
    rl = { GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' }[pm.role] || '';
  const nm = nmOf(pm.abbr, pm.n) || pm.nm || '';
  box.innerHTML = `<div class="kick">Player of the Match</div><div class="pm"><i class="shirt" style="background:${hexCss(k.body)};color:${k.num || '#fff'}">${pm.n}</i><div><b>${nm ? esc(nm) : `Number ${pm.n}`}</b><span>${esc(T.full || T.name)} · ${rl}</span></div><em>${pm.rating.toFixed(1)}</em></div><p>${esc(pm.line)}</p>`;
  box.hidden = false;
  const who = (e, n, nm) => {
    const ab = teams[e.t] && teams[e.t].abbr,
      x = nm || nmOf(ab, n) || '';
    return `#${n}${x ? ' ' + esc(x) : ''}`;
  };
  let gi = -1;
  const rows = (S.ev || [])
    .map((e) => {
      const side = e.t === 0 ? 'h' : 'a',
        mn = `${e.m}'`;
      let ic = '',
        tx = '',
        wb = '';
      if (e.ty === 'g' || e.ty === 'og') {
        gi++;
        if (CLIPS[gi]) wb = `<button class="watch" type="button" data-gi="${gi}">▶ Watch</button>`;
      }
      if (e.ty === 'g') {
        ic = '⚽';
        tx = `${who(e, e.n, e.nm)}${e.kind === 'pen' ? ' <small>(pen)</small>' : e.kind === 'fk' ? ' <small>(free kick)</small>' : e.kind === 'header' ? ' <small>(header)</small>' : ''}${e.as ? `<br><small>assist ${who(e, e.as.n, e.as.nm)}</small>` : ''}`;
      } else if (e.ty === 'og') {
        ic = '⚽';
        tx = `Own goal <small>(${esc((teams[1 - e.t] || {}).name || '')})</small>`;
      } else if (e.ty === 'y') {
        ic = '<i class="yc"></i>';
        tx = who(e, e.n, e.nm) + (e.hand ? ' <small>(handball)</small>' : e.dive ? ' <small>(dive)</small>' : '');
      } else if (e.ty === '2y') {
        ic = '<i class="yc y2"></i>';
        tx = `${who(e, e.n, e.nm)} <small>(second yellow)</small>`;
      } else if (e.ty === 'r') {
        ic = '<i class="rc"></i>';
        tx = who(e, e.n, e.nm);
      } else if (e.ty === 'sub') {
        ic = '⇅';
        tx = `${who(e, e.on, e.onNm)} on<br><small>${who(e, e.off, e.offNm)} off</small>`;
      } else return '';
      return `<li class="${side}${e.dis ? ' dis' : ''}"><span class="mn">${mn}</span><span class="ic">${ic}</span><span class="tx">${tx}${e.dis ? `<span class="why">VAR: ${esc(e.dis)}</span>` : ''}${wb}</span></li>`;
    })
    .join('');
  ul.innerHTML =
    rows ||
    '<li class="h"><span class="mn"></span><span class="ic"></span><span class="tx"><small>No goals or cards</small></span></li>';
  ul.hidden = false;
}

export { buildSummary, evPush, evWho, passNote, renderSummary, statsReset, svInc };
