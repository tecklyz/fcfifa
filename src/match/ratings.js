import {
  BDO,
  accel,
  cardKey,
  cardOf,
  clamp,
  clubOf,
  draftInv,
  formIdx,
  h2hOppOvr,
  luMap,
  natPos,
  posOf,
  rankedOvr,
  roleOfNum,
  saveRatings,
  upg,
} from '../game.js';

/* ---------- AI ---------- */
function steer(p, tx, tz, spd, dt) {
  const dx = tx - p.pos.x,
    dz = tz - p.pos.z,
    d = Math.hypot(dx, dz);
  let vx = 0,
    vz = 0;
  if (d > 0.25) {
    const s = spd * Math.min(1, d / 2.5);
    vx = (dx / d) * s;
    vz = (dz / d) * s;
  }
  accel(p, vx, vz, dt);
}
/* ---------- OVR: every player starts with a rating from 110 to 124; ranking up takes him to 129, the elite rank to 130 ---------- */
// Tecklyz and the star 7s, 10s and 9s are 124. Real Madrid 119–124; everyone else 110–124 depending on the club.
const BASE_MAX = 124;
const OVR_STAR = { MUN: 7, RMA: 7, NAS: 7, JUV: 7, POR: 7, BAR: 10, MIA: 10, ARG: 10, MCI: 9, NOR: 9 };
const ovrCache = new Map();
// a card keeps the player's full rating, even when he's from your own starter club (whose own squad is rated 92–100)
// what a card is rated before ranking up: c.o when the draft gave him another rating than he has in his team
const cardBase = (c) => c.o || fullOvr(c.a, c.n);
function cardOvr(num) {
  const c = cardOf(num);
  return rankedOvr(cardBase(c), saveRatings() && upg[cardKey(c)]);
}
function ovrFor(abbr, num) {
  const c = cardOf(num);
  if (c) return cardOvr(num);
  {
    const o = h2hOppOvr(abbr, num);
    if (o) return o;
  }
  const b = ovrBase(abbr, num),
    u = saveRatings() && upg[abbr + '#' + num];
  return rankedOvr(b, u);
}
// your starter club's own players (My Club) are rated 92–100: draft better ones to improve the team
function starterOvr(a, n) {
  let h = 2166136261;
  for (const ch of 'st#' + a + '#' + n) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return 92 + ((h >>> 0) % 9);
}
function ovrBase(abbr, num) {
  {
    const c = cardOf(num);
    if (c) return cardBase(c);
  }
  {
    let mine = null;
    try {
      mine = draftInv.myClub;
    } catch (e) {}
    if (mine && saveRatings() && abbr === mine && num >= 1 && num <= 16) return starterOvr(abbr, num);
  }
  return fullOvr(abbr, num);
}
function fullOvr(abbr, num) {
  const key = abbr + '#' + num,
    c0 = ovrCache.get(key);
  if (c0) return c0;
  let v;
  const role = roleOfNum(abbr, num);
  if (abbr === 'TEC' || abbr === BDO.abbr || OVR_STAR[abbr] === num || ((abbr === 'BAY' || abbr === 'GER') && num === 1)) v = BASE_MAX;
  else {
    let h = 11;
    for (const ch of key) h = (h * 131 + ch.charCodeAt(0)) >>> 0;
    const noise = (h % 9) - 4;
    const r = (clubOf(abbr) || {}).rating || 75,
      lo = abbr === 'RMA' ? 119 : 110,
      hi = BASE_MAX;
    const centre = abbr === 'RMA' ? 124 : clamp(110 + (r - 62) * (15 / 30), 112, 125);
    v = Math.round(
      clamp(centre + noise + (role === 'FWD' ? 1 : role === 'DEF' ? -1 : 0) - (num >= 12 ? 2 : 0), lo, hi),
    );
  }
  ovrCache.set(key, v);
  return v;
}
// a player out of his position (e.g. a striker at centre-back) plays at 80% of his OVR.
// Close positions don't count: CDM/CM/CAM, any full-back/wing-back, any winger/wide midfielder.
const POS_GRP = {
  GK: 'GK',
  CB: 'CB',
  LB: 'FB',
  RB: 'FB',
  LWB: 'FB',
  RWB: 'FB',
  CDM: 'MID',
  CM: 'MID',
  CAM: 'MID',
  LM: 'WIDE',
  RM: 'WIDE',
  LW: 'WIDE',
  RW: 'WIDE',
  ST: 'ST',
};
// A player with the full OVR (130) can play every position in his part of the team: attack, midfield or defence.
const MAX_OVR = 130;
const POS_LINE = {
  ATT: ['ST', 'LW', 'RW'],
  MID: ['CDM', 'CM', 'CAM', 'LM', 'RM'],
  DEF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
};
const LINE_NAME = { ATT: 'attacking', MID: 'midfield', DEF: 'defending' };
const lineOf = (pos) => Object.keys(POS_LINE).find((k) => POS_LINE[k].includes(pos));
const posClose = (a, b, ovr = 0) =>
  !a || !b || (POS_GRP[a] || a) === (POS_GRP[b] || b) || (ovr >= MAX_OVR && !!lineOf(a) && lineOf(a) === lineOf(b));
// 'attacking', 'midfield' or 'defending' for a full-OVR player, otherwise ''
const allRound = (pos, ovr) => (ovr >= MAX_OVR && LINE_NAME[lineOf(pos)]) || '';
function oopP(p) {
  try {
    if (!p || !p.f || !p.T || !luMap(p.T.abbr)) return false;
    return !posClose(natPos(p.T.abbr, p.num, formIdx[p.team]), posOf(p.f), ovrFor(p.T.abbr, p.num));
  } catch (e) {
    return false;
  }
}
const ovrP = (p) => {
  if (!p || !p.T || !p.T.abbr) return 120;
  const o = ovrFor(p.T.abbr, p.num);
  return oopP(p) ? Math.round(o * 0.8) : o;
};
const ovrQ = (p) => {
  const o = ovrP(p);
  return o >= 110 ? clamp((o - 110) / 20, 0, 1) : Math.max(-0.5, (o - 110) / 40);
}; // 0 at 110, 1 at 130; below 110 (starter players) a bit worse

export { BASE_MAX, OVR_STAR, allRound, cardBase, cardOvr, fullOvr, ovrBase, ovrFor, ovrP, ovrQ, posClose, starterOvr, steer };
