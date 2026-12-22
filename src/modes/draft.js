import {
  $,
  BENCH_POS,
  CLUBS,
  FORMATIONS,
  NATIONS,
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
  toHome,
  toMenu,
} from '../game.js';

/* ---------- Draft: spend draft tokens to pull a random player card (OVR 118–129) ---------- */
// chance of each OVR in percent; 118 takes whatever is left (about 68.9%)
const DR_RATES = [
  [129, 0.000001],
  [128, 0.00001],
  [127, 0.0001],
  [126, 0.001],
  [125, 0.01],
  [124, 0.1],
  [123, 1],
  [122, 2],
  [121, 4],
  [120, 8],
  [119, 16],
];
const DR_PAGES = [
  {
    id: 'world',
    name: "The World's Game",
    tag: 'HOT',
    sub: 'Players from every national team',
    pool: () => NATIONS.map((c) => c.abbr),
  },
  {
    id: 'ucl',
    name: 'Champions League Best XI',
    tag: 'NEW',
    sub: 'Players from the 36 Champions League clubs',
    pool: () => UCL_CODES,
  },
  { id: 'att', name: 'Attackers', tag: 'NEW', sub: 'Strikers and wingers from every club and nation', role: 'FWD' },
  { id: 'mid', name: 'Midfield Maestros', tag: 'NEW', sub: 'Midfielders from every club and nation', role: 'MID' },
  { id: 'def', name: 'The Wall', tag: 'NEW', sub: 'Defenders and keepers from every club and nation', role: 'DEF' },
];
let sellMsg = '';
let drPage = 0,
  drOdds = false,
  drView = 'draft';
const drPoolCache = {};
function posNat(a, n) {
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
  const codes = [...new Set(P.pool ? P.pool() : CLUBS.map((c) => c.abbr))].filter((a) => a && a !== 'TEC'),
    L = [];
  for (const a of codes)
    for (let n = 1; n <= 16; n++) {
      const o = fullOvr(a, n);
      if (o < 118 || o > 129) continue;
      const r = roleOfNum(a, n);
      if (P.role && !(r === P.role || (P.role === 'DEF' && r === 'GK'))) continue;
      L.push({ a, n, o, pos: posNat(a, n) });
    }
  return (drPoolCache[P.id] = L);
}
function drPull(pg) {
  const L = drPool(pg),
    by = {};
  for (const x of L) (by[x.o] = by[x.o] || []).push(x);
  let r = Math.random() * 100,
    want = 118;
  for (const [o, pc] of DR_RATES) {
    if (r < pc) {
      want = o;
      break;
    }
    r -= pc;
  }
  let o = want;
  while (o >= 118 && !by[o]) o--;
  if (!by[o]) {
    o = want;
    while (o <= 129 && !by[o]) o++;
  }
  const T = by[o] || L;
  return T[Math.floor(Math.random() * T.length)];
}
function drAdd(x) {
  const i = draftInv.cards.findIndex((c) => c.a === x.a && c.n === x.n);
  if (i >= 0 && draftInv.cards[i].gone) {
    const c = draftInv.cards[i];
    c.gone = false;
    c.cnt = 1;
    delete c.paid;
    delete c.free;
    return { ...x, dup: false };
  }
  if (i >= 0) {
    const v = RP_VAL[x.o] || 20;
    draftInv.rp = (draftInv.rp || 0) + v;
    return { ...x, dup: true, rp: v };
  }
  draftInv.cards.push({ a: x.a, n: x.n, pos: x.pos, cnt: 1 });
  return { ...x, dup: false };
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
    kit = n === 1 ? { body: C.gk || 0x2a2f38, shorts: C.gk || 0x2a2f38, num: '#14161c' } : C.home;
  try {
    drawShirt(cv, kit, String(n));
  } catch (e) {}
  return (shirtArt[k] = cv.toDataURL());
}
function dCardHTML(x, cls = '') {
  const o = cardOvr(x.a, x.n),
    nm = nmOf(x.a, x.n),
    C = clubOf(x.a),
    face = cardFace(x.a, x.n);
  if (!face) fillFaces();
  return `<div class="pc dc t-${tierOf(o)} ${cls}"><span class="ovr">${o}</span><span class="pos">${x.pos || posNat(x.a, x.n)}</span>${chip2(x.a)}
    ${face ? `<span class="ph"><img alt="" src="${face}"></span>` : `<span class="ph shirt"><img alt="" data-face="${x.a}#${x.n}" src="${drShirt(x.a, x.n)}"></span>`}<span class="nm">${esc(nm || 'Number ' + x.n)}</span><span class="no">${esc(C.short || C.name)}</span></div>`;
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
  const watch = L.slice()
    .sort((x, y) => y.o - x.o || (x.a + x.n < y.a + y.n ? -1 : 1))
    .slice(0, 3);
  const side = DR_PAGES.map(
    (q, i) =>
      `<button type="button" class="drTab${i === drPage && drView === 'draft' ? ' on' : ''}" data-i="${i}"><b>${esc(q.name)}</b><em>${q.tag}</em></button>`,
  ).join('');
  const odds = `<table class="drOdds"><thead><tr><th>OVR</th><th>Chance</th></tr></thead><tbody>${DR_RATES.map(([o, pc]) => `<tr><td>${o}</td><td>${pc >= 1 ? pc + '%' : pc.toFixed(6).replace(/0+$/, '') + '%'}</td></tr>`).join('')}<tr><td>118</td><td>${(100 - DR_RATES.reduce((s2, r) => s2 + r[1], 0)).toFixed(6).replace(/0+$/, '')}%</td></tr></tbody></table>
    <p class="sub" style="font-size:12px">If nobody in this draft has that OVR, you get the next OVR down. Pool A (124–129) is guaranteed within ${PITY_A} drafts and Pool B or higher (121–129) within ${PITY_B}; each count starts again when you get that pool. A player you already own turns into rank-up points instead.</p>`;
  let main;
  if (drView === 'cards') {
    const C = draftInv.cards
      .map((c, i) => ({ ...c, i }))
      .filter((c) => !c.gone)
      .sort((x, y) => cardOvr(y.a, y.n) - cardOvr(x.a, x.n));
    main = `<div class="drTop"><h2 class="drH">My draft cards</h2><span class="sub">${C.length} player${C.length === 1 ? '' : 's'} · put them in your lineup from My Club, or sell them for 30% of their price</span></div>
      ${sellMsg ? `<p class="sub" style="color:#ffd84a">${esc(sellMsg)}</p>` : ''}
      <div class="drGrid">${C.length ? C.map((c) => `<div class="drCell">${dCardHTML(c)}${c.cnt > 1 ? `<em class="dup">×${c.cnt}</em>` : ''}${sellBtn(c.i)}</div>`).join('') : '<p class="sub">No cards yet. Go draft some!</p>'}</div>`;
  } else if (drView === 'shop') main = shopHTML();
  else
    main = `<div class="drTop"><h2 class="drH">Ones to watch</h2><span class="sub">${esc(P.sub)} · ${L.length} players in this draft</span><button type="button" class="drInfo" id="drOddsBtn" aria-label="Odds">i</button></div>
    ${drOdds ? odds : ''}
    <div class="drWatch">${watch.map((x) => `<div class="drW">${dCardHTML(x, 'big')}</div>`).join('')}</div>
    <div class="drPity">${(() => {
      const pt = pityOf(drPage);
      return `<span class="pA"><b>Pool A</b> 124–129 · guaranteed in ${PITY_A - pt.a} draft${PITY_A - pt.a === 1 ? '' : 's'}</span><span class="pB"><b>Pool B or higher</b> 121–123 · guaranteed in ${PITY_B - pt.b} draft${PITY_B - pt.b === 1 ? '' : 's'}</span>`;
    })()}</div>
    <div class="drBtns"><button type="button" class="drBuy" id="dr1"${tk < 1 ? ' disabled' : ''}><b>1 Draft</b><span>🎟 1</span></button><button type="button" class="drBuy" id="dr10"${tk < 10 ? ' disabled' : ''}><b>10 Drafts</b><span>🎟 10</span></button></div>`;
  el.innerHTML = `<div class="drHead"><button type="button" class="drBack" id="drBack" aria-label="Back">‹</button><h1>Draft</h1><div class="drTok" title="Star Shards">💠 <b>${fmtShards(draftInv.shards)}</b></div><div class="drTok" title="Rank-up points">⭐ <b>${draftInv.rp || 0}</b></div><div class="drTok" title="Draft tokens">🎟 <b>${tk}</b></div></div>
    <div class="drCols"><nav class="drSide">${side}<button type="button" class="drTab shop${drView === 'shop' ? ' on' : ''}" id="drShop"><b>Star Shard shop</b><em>💠</em></button><button type="button" class="drTab my${drView === 'cards' ? ' on' : ''}" id="drMine"><b>My cards</b><em>${draftInv.cards.filter((c) => !c.gone).length}</em></button></nav><div class="drMain">${main}</div></div>
    <div class="drCode"><b>Secret code</b><input id="drCodeIn" maxlength="32" placeholder="Type a code" autocomplete="off" spellcheck="false"><button type="button" class="ibtn" id="drCodeGo">Redeem</button><span id="drCodeMsg" aria-live="polite"></span></div>
    <p class="sub drEarn">Earn tokens by playing: 5 for a win, 3 for a draw, 2 for a loss, 25 for winning a league, World Cup or Champions League. Every draft also gives ${SHARDS_PER_DRAFT} 💠 Star Shards. Duplicates and converted cards give ⭐ rank-up points. Spare draft players are used up to train your players in My Club.</p>`;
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
// guarantees: Pool A (124–129) by the 50th draft, Pool B or higher (121–129) by the 20th; each counter restarts when you get that pool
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
    drSave();
    renderDraft();
    const m = $('#drCodeMsg');
    m.textContent = 'Code worked: +100,000 💠 Star Shards, +100 🎟 draft tokens and +1,000 ⭐ rank-up points.';
    m.className = 'ok';
    return;
  }
  if (k === 'p129' || k === 'p130') {
    const want = k === 'p130' ? 130 : 129,
      seen = new Set(),
      L = [];
    for (const k2 of Object.keys(drPoolCache)) delete drPoolCache[k2];
    DR_PAGES.forEach((P, i) => {
      for (const x of drPool(i))
        if (x.o === 129 && want === 129 && !seen.has(x.a + '#' + x.n)) {
          seen.add(x.a + '#' + x.n);
          L.push(x);
        }
    });
    // 130s are never in the normal draft, so look through every team for them
    if (want === 130)
      for (const a of new Set([...CLUBS, ...NATIONS].map((c) => c.abbr).concat(UCL_CODES)))
        for (let n = 1; n <= 16; n++) if (fullOvr(a, n) === 130) L.push({ a, n, o: 130, pos: posNat(a, n) });
    if (!L.length) return;
    L.sort((x, y) => (x.pos === 'GK') - (y.pos === 'GK') || (x.a < y.a ? -1 : 1));
    const ov = $('#drRevealOv');
    ov.className = 'ov drRev pick';
    show('#drRevealOv', true);
    ov.innerHTML = `<h2 class="drH">Choose your ${want} player</h2><div class="revGrid">${L.map((x, i) => `<button type="button" class="pickC" data-i="${i}">${dCardHTML(x)}</button>`).join('')}</div><button type="button" class="ibtn revCancel">Cancel</button>`;
    ov.querySelectorAll('.pickC').forEach(
      (b) =>
        (b.onclick = () => {
          const r = drAdd(L[+b.dataset.i]);
          r.g = 'code';
          const c = draftInv.cards.find((q) => !q.gone && q.a === r.a && q.n === r.n);
          if (c && !r.dup) c.free = true; // free players can't be sold
          drSave();
          drReveal([r]);
        }),
    );
    ov.querySelector('.revCancel').onclick = () => show('#drRevealOv', false);
  }
}
function drDo(n) {
  if ((draftInv.tokens || 0) < n) return;
  draftInv.tokens -= n;
  draftInv.shards = (draftInv.shards || 0) + n * SHARDS_PER_DRAFT;
  const got = [],
    pt = pityOf(drPage);
  for (let i = 0; i < n; i++) {
    pt.a++;
    pt.b++;
    let x,
      g = '';
    if (pt.a >= PITY_A) {
      x = drPullPool(drPage, 124, 129);
      g = 'A';
    } else if (pt.b >= PITY_B) {
      x = drPullPool(drPage, 121, 129);
      g = 'B';
    } else x = drPull(drPage);
    if (x.o >= 124) {
      pt.a = 0;
      pt.b = 0;
    } else if (x.o >= 121) pt.b = 0;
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
    best = got.reduce((b, x) => (cardOvr(x.a, x.n) > cardOvr(b.a, b.n) ? x : b), got[0]),
    bo = cardOvr(best.a, best.n),
    walk = bo >= 124;
  ov.className = 'ov drRev t-' + tierOf(bo) + (got.length > 1 ? ' ten' : '');
  show('#drRevealOv', true);
  ov.innerHTML = `<div class="beam"></div>${walk ? `<div class="walk"><div class="wkChip">${chip2(best.a)}</div><div class="wkPos">${best.pos}</div><div class="wkTxt">${esc(clubOf(best.a).name)}</div></div>` : ''}
    <div class="revGrid">${got.map((x, i) => `<div class="revCell" style="--d:${(walk ? 2.6 : 0.9) + i * (got.length > 1 ? 0.22 : 0)}s"><div class="flip"><div class="back"></div><div class="front">${dCardHTML(x, got.length > 1 ? '' : 'big')}</div></div>${x.dup ? `<em class="dupTag">Duplicate · +${x.rp} ⭐</em>` : '<em class="newTag">New</em>'}${x.g === 'shop' ? '<em class="gTag">Star Shard shop</em>' : x.g === 'code' ? '<em class="gTag">Secret code</em>' : x.g ? `<em class="gTag">Pool ${x.g} guarantee</em>` : ''}</div>`).join('')}</div>
    <button type="button" class="btn revGo">Continue</button>`;
  try {
    sfx.init();
    if (walk) {
      sfx.roar();
    }
  } catch (e) {}
  ov.querySelector('.revGo').onclick = () => {
    show('#drRevealOv', false);
    renderDraft();
  };
}

export { DR_PAGES, dCardHTML, drAdd, drPool, drReveal, drTokens, openDraft, renderDraft };
