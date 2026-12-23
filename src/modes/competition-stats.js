import { shirtOf, LG_W, LG_W_TEC, all, chip2, clubOf, esc, idA, idN, nmOf, ovrFor, state, teams } from '../game.js';

/* ---------- Competition stats: Golden Boot (goals), assists, Golden Glove (clean sheets) ----------
   Your matches count what really happened; simulated matches hand goals and assists to likely players
   (forwards most, better OVR more), and a keeper gets a clean sheet when his team concedes nothing. */
const AS_W = { 10: 5, 8: 4, 7: 4, 11: 4, 6: 2.5, 9: 2, 2: 1.5, 3: 1.5, 4: 0.5, 5: 0.5 };
const AS_W_TEC = { 6: 5, 10: 5, 9: 4, 8: 4, 7: 3, 4: 2, 11: 1.5, 3: 1, 2: 1, 5: 0.5 };
const psInc = (o, k, n = 1) => {
  o[k] = (o[k] || 0) + n;
};
function psPick(c, W, ex) {
  let tot = 0;
  const E = [];
  for (const k in W) {
    const n = +k;
    if (n === ex) continue;
    const w = W[k] * Math.max(0.1, 1 + (ovrFor(c, n) - 110) / 8); // starter clubs are rated below 110
    E.push([n, w]);
    tot += w;
  }
  let r = Math.random() * tot;
  for (const [n, w] of E) {
    r -= w;
    if (r <= 0) return n;
  }
  return E[0][0];
}
function psOf(C) {
  if (!C.ps) {
    C.ps = { g: {}, a: {}, cs: {} };
    if (C.goals && Object.keys(C.goals).length) {
      for (const k in C.goals) C.ps.g[k] = C.goals[k];
      for (const f of C.fixtures || []) if (f.res) f.ps = 1;
    }
  }
  return C.ps;
}
function psSimSide(C, c, gf, ga) {
  const P = psOf(C),
    W = c === 'TEC' ? LG_W_TEC : LG_W,
    A = c === 'TEC' ? AS_W_TEC : AS_W;
  for (let i = 0; i < gf; i++) {
    const sc = psPick(c, W);
    psInc(P.g, c + '#' + sc);
    if (Math.random() < 0.72) psInc(P.a, c + '#' + psPick(c, A, sc));
  }
  if (ga === 0) psInc(P.cs, c + '#1');
}
function psSync(C) {
  if (!C || !C.fixtures) return;
  psOf(C);
  let ch = false;
  for (const f of C.fixtures)
    if (f.res && !f.ps) {
      f.ps = 1;
      ch = true;
      psSimSide(C, f.a, f.res.a, f.res.b);
      psSimSide(C, f.b, f.res.b, f.res.a);
    }
  return ch;
}
function psRecordPlayed(C, f) {
  const P = psOf(C);
  f.ps = 1;
  const add = (abbr, n, st) => {
    if (!st || !abbr) return;
    const k = abbr + '#' + n;
    if (st.g) psInc(P.g, k, st.g);
    if (st.a) psInc(P.a, k, st.a);
  };
  for (const p of all) add(idA(p), idN(p), p.st);
  for (const r of state.retired || []) add(r.abbr, r.n, r.st);
  const gkK = (ti) => {
    const g = teams[ti].players.find((q) => q.role === 'GK');
    return g ? idA(g) + '#' + idN(g) : teams[ti].abbr + '#1';
  };
  const sc = state.score;
  if (sc[1] === 0) psInc(P.cs, gkK(0));
  if (sc[0] === 0) psInc(P.cs, gkK(1));
}
const psTop = (o, n) =>
  Object.entries(o || {})
    .sort(
      (x, y) =>
        y[1] - x[1] ||
        ovrFor(...y[0].split('#').map((v, i) => (i ? +v : v))) - ovrFor(...x[0].split('#').map((v, i) => (i ? +v : v))),
    )
    .slice(0, n);
const psNm = (key) => {
  const [c, n] = key.split('#'),
    nm = nmOf(c, +n);
  return { c, n, nm, club: clubOf(c).short || clubOf(c).name };
};
const psName = (key) => {
  const q = psNm(key);
  return `${chip2(q.c)}<span>${q.nm ? esc(q.nm) + ' ' : ''}<small>#${shirtOf(q.c, +q.n)} ${esc(q.club)}</small></span>`;
};
const psTxt = (key) => {
  const q = psNm(key);
  return q.nm ? `${q.nm} (${q.club})` : `#${shirtOf(q.c, +q.n)} ${q.club}`;
};
function psBoard(C) {
  const P = psOf(C);
  const col = (title, o, n, unit) => {
    const L = psTop(o, n);
    return `<div class="psCol"><h3>${title}</h3>${L.length ? `<ol class="lgSc">${L.map(([k, v]) => `<li>${psName(k)}<b>${v}</b></li>`).join('')}</ol>` : '<p class="sub">None yet.</p>'}</div>`;
  };
  return `<div class="psBoard"><div class="kick">Stats leaders</div><div class="psCols">${col('🥇 Golden Boot · goals', P.g, 10)}${col('🅰️ Assists', P.a, 5)}${col('🧤 Golden Glove · clean sheets', P.cs, 5)}</div></div>`;
}
function psAwards(C) {
  const P = psOf(C),
    g = psTop(P.g, 1)[0],
    a = psTop(P.a, 1)[0],
    c = psTop(P.cs, 1)[0];
  const it = (t, x, u) =>
    x
      ? `<div class="award"><small>${t}</small><b>${esc(psTxt(x[0]))}</b><em>${x[1]} ${u}${x[1] === 1 ? '' : 's'}</em></div>`
      : '';
  return `<div class="awards">${it('Golden Boot', g, 'goal')}${it('Most assists', a, 'assist')}${it('Golden Glove', c, 'clean sheet')}</div>`;
}

export { psAwards, psBoard, psRecordPlayed, psSync };
