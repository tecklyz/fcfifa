import {
  $,
  DR_PAGES,
  clubOf,
  dCardHTML,
  drAdd,
  drPool,
  drReveal,
  drSave,
  draftInv,
  esc,
  fullOvr,
  lineups,
  nmOf,
  renderDraft,
} from '../game.js';

/* ---------- Star Shard shop: buy exactly the player you want ---------- */
// lowest and highest price for each OVR. Players rated 125–129 are never sold: they only come from drafts
const SHARD_PRICE = {
  118: [150, 600],
  119: [600, 1500],
  120: [1500, 4000],
  121: [4000, 9000],
  122: [9000, 20000],
  123: [20000, 50000],
  124: [50000, 70000],
};
// what players who are never in the shop are worth, for selling them
const RARE_VALUE = { 125: 80000, 126: 90000, 127: 100000, 128: 120000, 129: 150000, 130: 200000 };
const SELL_PART = 0.3;
const SHARDS_PER_DRAFT = 100;
const SHOP_PAGE = 24;
let shopPool = 0,
  shopOvr = 0,
  shopQ = '',
  shopShown = SHOP_PAGE,
  shopSure = '';
// every player keeps the same price inside his OVR's range
function shardPrice(x) {
  const R = SHARD_PRICE[x.o];
  if (!R) return 0;
  let h = 2166136261;
  for (const ch of 'shard#' + x.a + '#' + x.n) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  const step = x.o >= 122 ? 500 : x.o >= 120 ? 100 : 50;
  return R[0] + ((h >>> 0) % ((R[1] - R[0]) / step + 1)) * step;
}
// selling gives back 30% of what he cost (drafted players: 30% of his shop price). Ranking him up doesn't change it
function sellPrice(c) {
  if (!c || c.gone || c.free) return 0;
  const o = fullOvr(c.a, c.n);
  return Math.floor((c.paid || shardPrice({ a: c.a, n: c.n, o }) || RARE_VALUE[o] || 0) * SELL_PART);
}
const inTeam = (i) => Object.values(lineups).some((L) => Object.values(L).includes(100 + i));
// sells one copy of draft card number i. Returns the shards you get, or 0 if he can't be sold
function sellCard(i) {
  const c = draftInv.cards[i],
    v = sellPrice(c);
  if (!v || inTeam(i)) return 0;
  if ((c.cnt || 1) > 1) c.cnt--;
  else c.gone = true;
  draftInv.shards = (draftInv.shards || 0) + v;
  drSave();
  return v;
}
let sellSure = -1;
const sellBtn = (i) => {
  const v = sellPrice(draftInv.cards[i]),
    team = inTeam(i);
  return `<button type="button" class="shopBuy sell${sellSure === i ? ' sure' : ''}" data-i="${i}"${!v || team ? ' disabled' : ''}>${!v ? 'Free card' : team ? 'In your team' : sellSure === i ? `Tap to sell · 💠 ${fmtShards(v)}` : `Sell · 💠 ${fmtShards(v)}`}</button>`;
};
// the first tap asks, the second one sells. done(shards, name) runs after a sale, redraw after the first tap
function sellWire(el, redraw, done) {
  el.querySelectorAll('.sell').forEach(
    (b) =>
      (b.onclick = () => {
        const i = +b.dataset.i,
          c = draftInv.cards[i];
        if (sellSure !== i) {
          sellSure = i;
          redraw();
          return;
        }
        sellSure = -1;
        const v = sellCard(i);
        if (v) done(v, nmOf(c.a, c.n) || 'Number ' + c.n);
        else redraw();
      }),
  );
}
const sellReset = () => (sellSure = -1);
const fmtShards = (n) => (n || 0).toLocaleString('en-US');
const owned = (x) => draftInv.cards.some((c) => !c.gone && c.a === x.a && c.n === x.n);
function shopList() {
  const q = shopQ.trim().toLowerCase();
  return drPool(shopPool)
    .filter((x) => SHARD_PRICE[x.o] && (!shopOvr || x.o === shopOvr))
    .filter((x) => !q || (nmOf(x.a, x.n) + ' ' + clubOf(x.a).name).toLowerCase().includes(q))
    .sort((x, y) => y.o - x.o || shardPrice(y) - shardPrice(x));
}
function shopHTML() {
  return `<div class="drTop"><h2 class="drH">Star Shard shop</h2><span class="sub">Buy exactly the player you want</span></div>
    <div class="shopBar"><select id="shopPool" aria-label="Player pool">${DR_PAGES.map((p, i) => `<option value="${i}"${i === shopPool ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      <select id="shopOvr" aria-label="OVR"><option value="0">All OVRs</option>${Object.keys(SHARD_PRICE)
        .reverse()
        .map((o) => `<option value="${o}"${+o === shopOvr ? ' selected' : ''}>${o} OVR</option>`)
        .join('')}</select>
      <input id="shopQ" maxlength="30" placeholder="Search player or team" aria-label="Search player or team" autocomplete="off" spellcheck="false" value="${esc(shopQ)}"></div>
    <div id="shopList"></div>
    <p class="sub">You get ${SHARDS_PER_DRAFT} 💠 for every draft. Players rated 125 and up only come from drafts.</p>`;
}
function renderShopList() {
  const L = shopList(),
    have = draftInv.shards || 0;
  $('#shopList').innerHTML = `<div class="drGrid shopGrid">${
    L.slice(0, shopShown)
      .map((x) => {
        const k = x.a + '#' + x.n,
          p = shardPrice(x),
          own = owned(x);
        return `<div class="drCell">${dCardHTML(x)}<button type="button" class="shopBuy${shopSure === k ? ' sure' : ''}" data-k="${k}"${own || have < p ? ' disabled' : ''}>${own ? 'Owned' : shopSure === k ? 'Tap to confirm' : '💠 ' + fmtShards(p)}</button></div>`;
      })
      .join('') || '<p class="sub">No players found.</p>'
  }</div>${L.length > shopShown ? `<button type="button" class="ibtn shopMore" id="shopMore">Show more (${L.length - shopShown} left)</button>` : ''}`;
  $('#shopList')
    .querySelectorAll('.shopBuy')
    .forEach(
      (b) =>
        (b.onclick = () => {
          const x = L.find((q) => q.a + '#' + q.n === b.dataset.k);
          if (shopSure === b.dataset.k) shopBuy(x);
          else {
            shopSure = b.dataset.k;
            renderShopList();
          }
        }),
    );
  if ($('#shopMore'))
    $('#shopMore').onclick = () => {
      shopShown += SHOP_PAGE;
      renderShopList();
    };
}
function shopBuy(x) {
  const p = shardPrice(x);
  shopSure = '';
  if (!p || owned(x) || (draftInv.shards || 0) < p) {
    renderDraft();
    return;
  }
  draftInv.shards -= p;
  const r = drAdd(x);
  r.g = 'shop';
  const c = draftInv.cards.find((q) => !q.gone && q.a === x.a && q.n === x.n);
  if (c && !r.dup) c.paid = p;
  drSave();
  drReveal([r]);
}
function shopWire() {
  const change = (f) => (e) => {
    f(e.target.value);
    shopShown = SHOP_PAGE;
    shopSure = '';
    renderShopList();
  };
  $('#shopPool').onchange = change((v) => (shopPool = +v));
  $('#shopOvr').onchange = change((v) => (shopOvr = +v));
  $('#shopQ').oninput = change((v) => (shopQ = v));
  shopSure = '';
  renderShopList();
}

export {
  SHARDS_PER_DRAFT,
  SHARD_PRICE,
  fmtShards,
  sellBtn,
  sellCard,
  sellPrice,
  sellReset,
  sellWire,
  shardPrice,
  shopHTML,
  shopWire,
};
