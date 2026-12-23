import { AK, net, shirtOf } from '../game.js';

/* My Club lineups: a swap map from the default shirt number of a slot (1–11, bench 12–16) to the player who fills it.
   Everything about a player (OVR, look, name, skill move, tricks) belongs to his number, so it all moves with him. Not used online. */
const LU_KEY = AK('fcfifa-lineup');
let lineups = {};
try {
  const v = JSON.parse(localStorage.getItem(LU_KEY) || '{}');
  if (v && typeof v === 'object') lineups = v;
} catch (e) {}
const luSave = () => {
  try {
    localStorage.setItem(LU_KEY, JSON.stringify(lineups));
  } catch (e) {}
};
// only your own club (My Club) uses a saved lineup; every other team plays its normal squad
const luMap = (abbr) => {
  let on = false,
    mine = null;
  try {
    on = !!net.on;
    mine = draftInv.myClub;
  } catch (e) {}
  return (!on && abbr && abbr === mine && lineups[abbr]) || null;
};
const luNum = (abbr, d) => {
  const L = luMap(abbr),
    v = L && L[d];
  return Number.isInteger(v) ? v : d;
};
/* Draft cards: players pulled in the Draft. In a lineup a card is number 100+its index; everything about it
   (OVR, look, name, skill move, tricks, headers, height, celebration, shirt number) comes from the real player behind it. */
const DR_KEY = AK('fcfifa-draft');
let draftInv = { v: 1, tokens: 30, cards: [] };
try {
  const v = JSON.parse(localStorage.getItem(DR_KEY) || 'null');
  if (v && v.v === 1 && Array.isArray(v.cards)) draftInv = v;
} catch (e) {}
const drSave = () => {
  try {
    localStorage.setItem(DR_KEY, JSON.stringify(draftInv));
  } catch (e) {}
};
// Rank up (rk, 0–5): +1 OVR each, up to 129. The elite rank (el) is the only way to 130. Training (tr) doesn't change OVR.
// Kept per player (club + number).
const UPG_KEY = AK('fcfifa-upg');
let upg = {};
try {
  const v = JSON.parse(localStorage.getItem(UPG_KEY) || '{}');
  if (v && typeof v === 'object') upg = v;
} catch (e) {}
const upgSave = () => {
  try {
    localStorage.setItem(UPG_KEY, JSON.stringify(upg));
  } catch (e) {}
};
// Online, both clubs use their standard ratings: the host simulates the match, so its own save must not change either team
const saveRatings = () => {
  try {
    return !net.on;
  } catch (e) {
    return true;
  }
};
// Every copy of a drafted player has its own ranks and training: c.k tells the copies apart (cards from older saves have none)
const cardKey = (c) => c.a + '#' + c.n + (c.k ? '#' + c.k : ''),
  upgKey = (abbr, num) => {
    const c = cardOf(num);
    return c ? cardKey(c) : abbr + '#' + num;
  },
  upgOf = (abbr, num) => upg[upgKey(abbr, num)] || { tr: 0, rk: 0 };
const RANK_COST = [140, 280, 420, 560, 700];
// the red elite rank-up points: earned by winning a World Cup, Champions League or League (or with a secret code)
const ELITE_COST = 100,
  ELITE_WIN = 100;
// a rating with the player's ranks added
const rankedOvr = (base, u) => {
  const o = Math.min(129, base + ((u && u.rk) || 0));
  return o === 129 && u && u.el ? 130 : o;
};
// Head to Head vs AI: the opponent club's players are rated around a level set by your division
let h2hOpp = null;
function h2hOppOvr(abbr, num) {
  if (!h2hOpp || abbr !== h2hOpp.abbr || num < 1 || num > 16) return 0;
  let h = 2166136261;
  for (const ch of 'h2h#' + h2hOpp.seed + '#' + num) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return Math.max(80, Math.min(130, h2hOpp.base + ((h >>> 0) % 7) - 3 - (num >= 12 ? 2 : 0)));
}
// Training: level 0–30, separate from OVR. Each level costs spare draft cards: 1, then the Fibonacci sequence (1, 1, 2, 3, 5, 8, …).
const TRAIN_MAX = 30,
  TRAIN_FIB = (() => {
    const f = [1, 1];
    while (f.length < TRAIN_MAX) f.push(f[f.length - 1] + f[f.length - 2]);
    return f;
  })();
const trLvl = (p) => {
  if (!p || !p.T || !saveRatings()) return 0;
  const u = upg[upgKey(p.T.abbr, p.num)];
  return u ? Math.min(TRAIN_MAX, u.tr || 0) : 0;
};
const trK = (p) => trLvl(p) / TRAIN_MAX;
const RP_VAL = {
  113: 5,
  114: 7,
  115: 10,
  116: 13,
  117: 16,
  118: 20,
  119: 25,
  120: 30,
  121: 40,
  122: 55,
  123: 75,
  124: 110,
};
const cardOf = (num) => (num >= 100 ? draftInv.cards[num - 100] || null : null);
const srcA = (abbr, num) => {
    const c = cardOf(num);
    return c ? c.a : abbr;
  },
  srcN = (num) => {
    const c = cardOf(num);
    return c ? c.n : num;
  };
const idA = (p) => srcA(p.T.abbr, p.num),
  idN = (p) => srcN(p.num),
  shirtN = (num) => {
    const c = cardOf(num);
    return c ? shirtOf(c.a, c.n) : num;
  };

// setters: other modules can read these variables but only this module can assign them
export function setH2hOpp(v) {
  return (h2hOpp = v);
}

export {
  ELITE_COST,
  ELITE_WIN,
  RANK_COST,
  RP_VAL,
  TRAIN_FIB,
  TRAIN_MAX,
  cardOf,
  drSave,
  draftInv,
  h2hOpp,
  h2hOppOvr,
  idA,
  idN,
  lineups,
  luMap,
  luNum,
  luSave,
  rankedOvr,
  saveRatings,
  shirtN,
  srcA,
  srcN,
  trK,
  upg,
  cardKey,
  upgKey,
  upgOf,
  upgSave,
};
