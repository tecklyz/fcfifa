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

export { SHARDS_PER_DRAFT, SHARD_PRICE, fmtShards, shardPrice, shopHTML, shopWire };
