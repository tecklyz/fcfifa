import {
  BDO,
  BDO_PLAYERS,
  bdoOf,
  bdoTag,
  shirtOf,
  $,
  BASE_MAX,
  BENCH_POS,
  CLUBS,
  FORMATIONS,
  ELITE_WIN,
  NATIONS,
  OVR_STAR,
  RP_VAL,
  SHARDS_PER_DRAFT,
  UCL_CODES,
  cardFace,
  cardOvr,
  chip2,
  clubOf,
  drSave,
  draftInv,
  drawShirt,
  esc,
  fillFaces,
  fmtShards,
  sellBtn,
  sellReset,
  sellWire,
  fullOvr,
  nmOf,
  posOf,
  roleOfNum,
  sfx,
  sha256,
  shopHTML,
  shopWire,
  show,
  slotNum,
  tierOf,
  cardKey,
  upg,
  upgSave,
  toHome,
  toMenu,
} from '../game.js';

/* ---------- Draft: spend draft tokens to pull a random player card (OVR 113–124) ---------- */
// Pool A is 121–124, Pool B 118–120, and everyone else is 113–117
const DR_MIN = 113,
  POOL_A = 121,
  POOL_B = 118;
// chance of each OVR in percent; the lowest takes whatever is left (15.4%)
const DR_RATES = [
  [124, 0.1],
  [123, 1],
  [122, 2],
  [121, 4],
  [120, 5],
  [119, 8],
  [118, 11],
  [117, 12],
  [116, 13],
  [115, 14],
  [114, 14.5],
];
// watch: the three "Ones to watch", always the same: a 124 (the only one in that draft), a 123 and a 122.
// Club, shirt number, and position if it's another one here. The others who are 124 in their team are 123 in the draft
const DR_PAGES = [
  {
    id: 'world',
    watch: [['BRA', 9], ['BRA', 11], ['NED', 14]],
    name: "The World's Game",
    tag: 'HOT',
    pool: () => NATIONS.map((c) => c.abbr),
  },
  {
    id: 'ucl',
    watch: [['RMA', 7], ['JUV', 1], ['PSG', 16]],
    name: 'Champions League Best XI',
    tag: 'NEW',
    pool: () => UCL_CODES,
  },
  { id: 'att', watch: [['BAR', 10], ['ENG', 10, 'CAM'], ['MUN', 10, 'ST']], name: 'Attackers', tag: 'NEW', role: 'FWD' },
  { id: 'mid', watch: [['ARS', 10, 'CAM'], ['ARG', 8], ['ENG', 7, 'RM']], name: 'Midfield Maestros', tag: 'NEW', role: 'MID' },
  { id: 'def', watch: [['BAY', 1], ['BRA', 3], ['ARG', 1]], name: 'The Wall', tag: 'NEW', role: 'DEF' },
  // one draft costs 10 tokens, everyone in it is 124 with the same chance, and its cards are nowhere else
  {
    id: 'bdo',
    name: "Ballon d'Or",
    tag: '124',
    cost: 10,
    only: true,
    watch: ['Ronaldo', 'Kaká', 'Zidane'],
  },
];
const drCost = (pg) => DR_PAGES[pg].cost || 1;
let sellMsg = '';
let drPage = 0,
  drOdds = false,
  drView = 'draft';
const drPoolCache = {};
function posNat(a, n) {
  const b = bdoOf(a, n);
  if (b) return b.pos;
  if (n === 1) return 'GK';
  if (n >= 12) return BENCH_POS[n] || 'CM';
  const T = { abbr: a },
    F = FORMATIONS[1];
  const f = F.slots.find((f) => slotNum(T, F, f) === n);
  return f ? posOf(f) : 'CM';
}
function drPool(pg) {
  const P = DR_PAGES[pg];
  if (drPoolCache[P.id]) return drPoolCache[P.id];
  if (P.only) return (drPoolCache[P.id] = BDO_PLAYERS.map(({ n, pos }) => ({ a: BDO.abbr, n, o: fullOvr(BDO.abbr, n), pos })));
  const codes = [...new Set(P.pool ? P.pool() : CLUBS.map((c) => c.abbr))].filter((a) => a && a !== 'TEC'),
    L = [];
  for (const a of codes)
    for (let n = 1; n <= 16; n++) {
      const w = P.watch.findIndex((q) => q[0] === a && q[1] === n),
        o = w >= 0 ? BASE_MAX - w : Math.min(BASE_MAX - 1, fullOvr(a, n));
      if (o < DR_MIN) continue;
      const r = roleOfNum(a, n);
      if (P.role && w < 0 && !(r === P.role || (P.role === 'DEF' && r === 'GK'))) continue;
      L.push({ a, n, o, pos: P.watch[w]?.[2] || posNat(a, n) });
    }
  return (drPoolCache[P.id] = L);
}
function drPull(pg) {
  const L = drPool(pg),
    by = {};
  if (DR_PAGES[pg].only) return L[Math.floor(Math.random() * L.length)];
  for (const x of L) (by[x.o] = by[x.o] || []).push(x);
  let r = Math.random() * 100,
    want = DR_MIN;
  for (const [o, pc] of DR_RATES) {
    if (r < pc) {
      want = o;
      break;
    }
    r -= pc;
  }
  let o = want;
  while (o >= DR_MIN && !by[o]) o--;
  if (!by[o]) {
    o = want;
    while (o <= BASE_MAX && !by[o]) o++;
  }
  const T = by[o] || L;
  return T[Math.floor(Math.random() * T.length)];
}
// every draft gives a new card at his starting OVR, even when you already have him. Returns where it is in your cards (i)
function drAdd(x) {
  const L = draftInv.cards,
    mine = (c) => c.a === x.a && c.n === x.n,
    dup = L.some((c) => mine(c) && !c.gone),
    old = L.findIndex((c) => mine(c) && c.gone), // the place of a copy that was sold or used up
    i = old >= 0 ? old : L.length;
  if (old >= 0 && L[old].k) {
    delete upg[cardKey(L[old])];
    upgSave();
  }
  draftInv.copies = (draftInv.copies || 0) + 1;
  L[i] = { a: x.a, n: x.n, pos: x.pos, cnt: 1, k: draftInv.copies };
  if (x.o && x.o !== fullOvr(x.a, x.n)) L[i].o = x.o;
  return { ...x, dup, i };
}
const ELITE_STAR = '<i class="elS">★</i>';
// red points for winning a World Cup, Champions League or League. Apart from a secret code, nothing else gives them
function drElite() {
  draftInv.erp = (draftInv.erp || 0) + ELITE_WIN;
  drSave();
}
function drTokens(n, why) {
  draftInv.tokens = Math.max(0, (draftInv.tokens || 0) + n);
  drSave();
  return n;
}
// card art for the draft: the player's club shirt with his number
const shirtArt = {};
function drShirt(a, n) {
  const k = a + '#' + n;
  if (shirtArt[k]) return shirtArt[k];
  const cv = document.createElement('canvas');
  cv.width = 240;
  cv.height = 220;
  const C = clubOf(a),
    kit = n === 1 ? { body: C.gk || 0x2a2f38, shorts: C.gk || 0x2a2f38, num: a === BDO.abbr ? '#e8b93f' : '#14161c' } : C.home;
  try {
    drawShirt(cv, kit, String(shirtOf(a, n)));
  } catch (e) {}
  return (shirtArt[k] = cv.toDataURL());
}
// a card shows his starting OVR; o is for a card of yours that you may have ranked up
function dCardHTML(x, cls = '', o = x.o || fullOvr(x.a, x.n)) {
  const
    nm = nmOf(x.a, x.n),
    C = clubOf(x.a),
    face = cardFace(x.a, x.n);
  if (!face) fillFaces();
  return `<div class="pc dc t-${tierOf(o)}${x.a === BDO.abbr ? ' bdo' : ''} ${cls}"><span class="ovr">${o}</span><span class="pos">${x.pos || posNat(x.a, x.n)}</span>${chip2(x.a)}
    ${face ? `<span class="ph"><img alt="" data-ready="${x.a}#${x.n}" src="${face}"></span>` : `<span class="ph shirt"><img alt="" data-face="${x.a}#${x.n}" src="${drShirt(x.a, x.n)}"></span>`}<span class="nm${x.a === BDO.abbr && nm.length > 9 ? ' long' : ''}">${esc(nm || 'Number ' + x.n)}</span><span class="no">${esc(bdoTag(x.a, x.n) || C.short || C.name)}</span></div>`;
}
function openDraft() {
  toMenu();
  show('#menu', false);
  show('#draftOv', true);
  drView = 'draft';
  renderDraft();
  $('#draftOv').scrollTop = 0;
}
function renderDraft() {
  const el = $('#draftBody'),
    P = DR_PAGES[drPage],
    L = drPool(drPage),
    tk = draftInv.tokens || 0;
  const cost = drCost(drPage);
  const watch = P.watch.map((w) => L.find((x) => (P.only ? nmOf(x.a, x.n) === w : x.a === w[0] && x.n === w[1])));
  $('#draftOv').classList.toggle('bdo', !!P.only && drView === 'draft');
  const side = DR_PAGES.map(
    (q, i) =>
      `<button type="button" class="drTab${q.only ? ' bdo' : ''}${i === drPage && drView === 'draft' ? ' on' : ''}" data-i="${i}"><b>${esc(q.name)}</b><em>${q.tag}</em></button>`,
  ).join('');
  const odds = P.only
    ? `<p class="sub" style="font-size:13px">Everyone here is 124 and has the same chance: 1 in ${L.length}. You can get the same player more than once: each copy is a new card.</p>`
    : `<table class="drOdds"><thead><tr><th>OVR</th><th>Chance</th></tr></thead><tbody>${DR_RATES.map(([o, pc]) => `<tr><td>${o}${o === BASE_MAX ? ' · ' + esc(nmOf(...P.watch[0])) : ''}</td><td>${pc >= 1 ? pc + '%' : pc.toFixed(6).replace(/0+$/, '') + '%'}</td></tr>`).join('')}<tr><td>${DR_MIN}</td><td>${(100 - DR_RATES.reduce((s2, r) => s2 + r[1], 0)).toFixed(6).replace(/0+$/, '')}%</td></tr></tbody></table>
    <p class="sub" style="font-size:12px">If nobody in this draft has that OVR, you get the next OVR down. Pool A (121–124) is guaranteed within ${PITY_A} drafts and Pool B or higher (118–124) within ${PITY_B}; each count starts again when you get that pool. You can get the same player more than once: each copy is a new card.</p>`;
  let main;
  if (drView === 'cards') {
    const C = draftInv.cards
      .map((c, i) => ({ ...c, i }))
      .filter((c) => !c.gone)
      .sort((x, y) => cardOvr(100 + y.i) - cardOvr(100 + x.i));
    main = `<div class="drTop"><h2 class="drH">My draft cards</h2><span class="sub">${C.length} player${C.length === 1 ? '' : 's'} · put them in your lineup from My Club, or sell them for 30% of their price</span></div>
      ${sellMsg ? `<p class="sub" style="color:#ffd84a">${esc(sellMsg)}</p>` : ''}
      <div class="drGrid">${C.length ? C.map((c) => `<div class="drCell">${dCardHTML(c, '', cardOvr(100 + c.i))}${c.cnt > 1 ? `<em class="dup">×${c.cnt}</em>` : ''}${sellBtn(c.i)}</div>`).join('') : '<p class="sub">No cards yet. Go draft some!</p>'}</div>`;
  } else if (drView === 'shop') main = shopHTML();
  else
    main = `<div class="drTop"><h2 class="drH">Ones to watch</h2><span class="sub">${L.length} players in this draft</span><button type="button" class="drInfo" id="drOddsBtn" aria-label="Odds">i</button></div>
    ${drOdds ? odds : ''}
    <div class="drWatch">${watch.map((x) => `<div class="drW">${dCardHTML(x, 'big')}</div>`).join('')}</div>
    <div class="drPity">${(() => {
      if (P.only) return `<span class="pA"><b>124 guaranteed</b> every draft, same chance for everyone</span>`;
      const pt = pityOf(drPage);
      return `<span class="pA"><b>Pool A</b> 121–124 · guaranteed in ${PITY_A - pt.a} draft${PITY_A - pt.a === 1 ? '' : 's'}</span><span class="pB"><b>Pool B</b> 118–120 or higher · guaranteed in ${PITY_B - pt.b} draft${PITY_B - pt.b === 1 ? '' : 's'}</span>`;
    })()}</div>
    <div class="drBtns"><button type="button" class="drBuy" id="dr1"${tk < cost ? ' disabled' : ''}><b>1 Draft</b><span>🎟 ${cost}</span></button><button type="button" class="drBuy" id="dr10"${tk < 10 * cost ? ' disabled' : ''}><b>10 Drafts</b><span>🎟 ${10 * cost}</span></button></div>`;
  el.innerHTML = `<div class="drHead"><button type="button" class="drBack" id="drBack" aria-label="Back">‹</button><h1>Draft</h1><div class="drTok" title="Star Shards">💠 <b>${fmtShards(draftInv.shards)}</b></div><div class="drTok" title="Rank-up points">⭐ <b>${draftInv.rp || 0}</b></div><div class="drTok elite" title="Elite rank-up points">${ELITE_STAR} <b>${draftInv.erp || 0}</b></div><div class="drTok" title="Draft tokens">🎟 <b>${tk}</b></div></div>
    <div class="drCols"><nav class="drSide">${side}<button type="button" class="drTab shop${drView === 'shop' ? ' on' : ''}" id="drShop"><b>Star Shard shop</b><em>💠</em></button><button type="button" class="drTab my${drView === 'cards' ? ' on' : ''}" id="drMine"><b>My cards</b><em>${draftInv.cards.filter((c) => !c.gone).length}</em></button></nav><div class="drMain">${main}</div></div>
    <div class="drCode"><b>Secret code</b><input id="drCodeIn" maxlength="32" placeholder="Type a code" autocomplete="off" spellcheck="false"><button type="button" class="ibtn" id="drCodeGo">Redeem</button><span id="drCodeMsg" aria-live="polite"></span></div>
    <p class="sub drEarn">Earn tokens by playing: 5 for a win, 3 for a draw, 2 for a loss, 25 for winning a League, World Cup or Champions League. Each of those wins also gives ${ELITE_WIN} ${ELITE_STAR} elite rank-up points, the only way to take a player from 129 to 130. Every token you spend also gives ${SHARDS_PER_DRAFT} 💠 Star Shards. Cards you convert give ⭐ rank-up points. Spare draft players are used up to train your players in My Club.</p>`;
  el.querySelectorAll('.drTab[data-i]').forEach(
    (b) =>
      (b.onclick = () => {
        drPage = +b.dataset.i;
        drView = 'draft';
        renderDraft();
      }),
  );
  $('#drShop').onclick = () => {
    drView = 'shop';
    renderDraft();
  };
  if (drView === 'shop') shopWire();
  $('#drMine').onclick = () => {
    drView = 'cards';
    sellMsg = '';
    sellReset();
    renderDraft();
  };
  sellWire(el, renderDraft, (v, nm) => {
    sellMsg = `Sold ${nm} for 💠 ${fmtShards(v)}.`;
    renderDraft();
  });
  $('#drBack').onclick = () => {
    show('#draftOv', false);
    toHome('');
  };
  if ($('#drOddsBtn'))
    $('#drOddsBtn').onclick = () => {
      drOdds = !drOdds;
      renderDraft();
    };
  if ($('#dr1')) $('#dr1').onclick = () => drDo(1);
  if ($('#dr10')) $('#dr10').onclick = () => drDo(10);
  $('#drCodeIn').addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') drCode();
  });
  $('#drCodeGo').onclick = drCode;
}
// guarantees: Pool A (121–124) by the 50th draft, Pool B or higher (118–124) by the 20th; each counter restarts when you get that pool
const PITY_A = 50,
  PITY_B = 20;
const pityOf = (pg) => {
  const id = DR_PAGES[pg].id;
  draftInv.pity = draftInv.pity || {};
  return (draftInv.pity[id] = draftInv.pity[id] || { a: 0, b: 0 });
};
function drPullPool(pg, lo, hi) {
  const L = drPool(pg),
    by = {};
  for (const x of L) if (x.o >= lo && x.o <= hi) (by[x.o] = by[x.o] || []).push(x);
  const W = DR_RATES.filter(([o]) => o >= lo && o <= hi && by[o]);
  if (!W.length) return drPull(pg);
  let tot = W.reduce((s2, w) => s2 + w[1], 0),
    r = Math.random() * tot,
    o = W[W.length - 1][0];
  for (const [oo, pc] of W) {
    if (r < pc) {
      o = oo;
      break;
    }
    r -= pc;
  }
  const T = by[o];
  return T[Math.floor(Math.random() * T.length)];
}
// secret codes (they work every time, not just once). Only scrambled versions are stored in the game.
const DR_CODES = {
  '065b83b812c037888ffd05b467743b8a73385c442ac71af59b90248b80df73e5': 'p130',
  '549d6d6656ec2aa7df597a7e9d36aaa434b7ceef863cedd504c3be4ab7f207fc': 'p129',
  '3beb508481b094ac744c9fc00486e86f4865b2834592ee76c3b2781add49f528': 'cur',
  'eb5300f6037625007ce69a1291e87c1ac9d269e632e84b836daa2b468d561e1e': 'bdo',
};
function drCode() {
  const inp = $('#drCodeIn'),
    msg = $('#drCodeMsg'),
    code = (inp.value || '').trim().toLowerCase();
  if (!code) return;
  const k = DR_CODES[sha256('fccode|' + code)];
  if (!k) {
    msg.textContent = "That code doesn't work.";
    msg.className = 'bad';
    return;
  }
  inp.value = '';
  if (k === 'cur') {
    draftInv.tokens = (draftInv.tokens || 0) + 100;
    draftInv.rp = (draftInv.rp || 0) + 1000;
    draftInv.shards = (draftInv.shards || 0) + 100000;
    draftInv.erp = (draftInv.erp || 0) + 500;
    drSave();
    renderDraft();
    const m = $('#drCodeMsg');
    m.textContent = 'Code worked: +100,000 💠 Star Shards, +100 🎟 draft tokens, +1,000 ⭐ rank-up points and +500 red elite rank-up points.';
    m.className = 'ok';
    return;
  }
  if (k === 'p129' || k === 'p130' || k === 'bdo') {
    // p130: the Tecklyz team and Germany's keeper. p129: the stars of the other teams. bdo: the Ballon d'Or draft, newest first
    const L = [];
    if (k === 'p130') {
      for (let n = 1; n <= 16; n++) L.push(['TEC', n]);
      L.push(['GER', 1]);
    } else if (k === 'bdo') L.push(...BDO_PLAYERS.map((p) => [BDO.abbr, p.n]).reverse());
    else L.push(...Object.entries(OVR_STAR), ['BAY', 1]);
    L.forEach(([a, n], i) => (L[i] = { a, n, o: fullOvr(a, n), pos: posNat(a, n) }));
    if (k !== 'bdo') L.sort((x, y) => (x.pos === 'GK') - (y.pos === 'GK') || (x.a < y.a ? -1 : 1));
    const ov = $('#drRevealOv');
    ov.className = 'ov drRev pick';
    show('#drRevealOv', true);
    ov.innerHTML = `<h2 class="drH">Choose your player</h2><div class="revGrid">${L.map((x, i) => `<button type="button" class="pickC" data-i="${i}">${dCardHTML(x)}</button>`).join('')}</div><button type="button" class="ibtn revCancel">Cancel</button>`;
    ov.querySelectorAll('.pickC').forEach(
      (b) =>
        (b.onclick = () => {
          const r = drAdd(L[+b.dataset.i]);
          r.g = 'code';
          draftInv.cards[r.i].free = true; // free players can't be sold
          drSave();
          drReveal([r]);
        }),
    );
    ov.querySelector('.revCancel').onclick = () => show('#drRevealOv', false);
  }
}
function drDo(n) {
  const pay = n * drCost(drPage),
    only = DR_PAGES[drPage].only;
  if ((draftInv.tokens || 0) < pay) return;
  draftInv.tokens -= pay;
  draftInv.shards = (draftInv.shards || 0) + pay * SHARDS_PER_DRAFT;
  const got = [],
    pt = only ? { a: 0, b: 0 } : pityOf(drPage); // no guarantees needed when everyone is 124
  for (let i = 0; i < n; i++) {
    pt.a++;
    pt.b++;
    let x,
      g = '';
    if (only) x = drPull(drPage);
    else if (pt.a >= PITY_A) {
      x = drPullPool(drPage, POOL_A, BASE_MAX);
      g = 'A';
    } else if (pt.b >= PITY_B) {
      x = drPullPool(drPage, POOL_B, BASE_MAX);
      g = 'B';
    } else x = drPull(drPage);
    if (x.o >= POOL_A) {
      pt.a = 0;
      pt.b = 0;
    } else if (x.o >= POOL_B) pt.b = 0;
    const r = drAdd(x);
    r.g = g;
    got.push(r);
  }
  drSave();
  drReveal(got);
}
// the reveal: a beam of light in the colour of the best card, then the cards flip over one by one
function drReveal(got) {
  const ov = $('#drRevealOv'),
    best = got.reduce((b, x) => (x.o > b.o ? x : b), got[0]),
    bo = best.o,
    dups = got.filter((x) => x.dup),
    dupRp = dups.reduce((s2, x) => s2 + (RP_VAL[x.o] || 20), 0),
    walk = bo >= 124;
  ov.className = 'ov drRev t-' + tierOf(bo) + (got.length > 1 ? ' ten' : '') + (best.a === BDO.abbr ? ' bdo' : '');
  show('#drRevealOv', true);
  ov.innerHTML = `<div class="beam"></div>${walk ? `<div class="walk"><div class="wkChip">${chip2(best.a)}</div><div class="wkPos">${best.pos}</div><div class="wkTxt">${esc(clubOf(best.a).name)}</div></div>` : ''}
    <div class="revGrid">${got.map((x, i) => `<div class="revCell" style="--d:${(walk ? 2.6 : 0.9) + i * (got.length > 1 ? 0.22 : 0)}s"><div class="flip"><div class="back"></div><div class="front">${dCardHTML(x, got.length > 1 ? '' : 'big')}</div></div>${x.dup ? `<em class="dupTag">Another copy</em>` : '<em class="newTag">New</em>'}${x.g === 'shop' ? '<em class="gTag">Star Shard shop</em>' : x.g === 'code' ? '<em class="gTag">Secret code</em>' : x.g ? `<em class="gTag">Pool ${x.g} guarantee</em>` : ''}</div>`).join('')}</div>
    ${dups.length ? `<button type="button" class="ibtn revDup">Turn ${dups.length === 1 ? 'the extra copy' : dups.length + ' extra copies'} into ⭐ ${dupRp}</button>` : ''}
    <button type="button" class="btn revGo">Continue</button>`;
  try {
    sfx.init();
    if (walk) {
      sfx.roar();
    }
  } catch (e) {}
  if (dups.length)
    ov.querySelector('.revDup').onclick = (e) => {
      for (const x of dups) draftInv.cards[x.i].gone = true;
      draftInv.rp = (draftInv.rp || 0) + dupRp;
      drSave();
      e.target.disabled = true;
      e.target.textContent = `+${dupRp} ⭐ rank-up points`;
    };
  ov.querySelector('.revGo').onclick = () => {
    show('#drRevealOv', false);
    renderDraft();
  };
}

export { DR_PAGES, ELITE_STAR, drElite, dCardHTML, drAdd, drPool, drReveal, drTokens, openDraft, renderDraft };
