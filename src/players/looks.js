import * as THREE from 'three';
import { HAIR, all, cardOf, cdist, faceTexture, hairCols, hairTexture, idA, idN, skinTones, teams } from '../game.js';

const CAPM = new THREE.MeshStandardMaterial({ color: 0xffd400, roughness: 0.6, side: THREE.DoubleSide });
// Numbers 7, 10 and 11 on every team wear short black hair and are clean-shaven; everyone else keeps their own look
// Set looks: 'star' = short black hair, clean-shaven, light skin; 'pony' = blonde hair tied back in a ponytail, light skin
const LOOKS = {
  star: { hairCol: 0x0c0b0a, style: 1, beard: 0, skin: 0xeec3a0 },
  pony: { hairCol: 0xc28f35, style: 5, beard: 0, skin: 0xeec3a0, pony: true },
};
// a fully shaved head: no hair shell and no hair painted on the scalp
const BALD = { base: 1, top: 0, lineF: 3, side: 3, back: 3, dens: 1e-4 };
// Per-team looks. Objects describe a custom look: style (bald/buzz/bun/short), hair colour, skin, beard, ponytail length.
const TAN = 0xc08a5c,
  LIGHT = 0xeec3a0;
const TEC_LOOK = {
  7: ['POR', 7],
  10: ['ARG', 10],
  9: ['MCI', 9],
  6: ['BRA', 10],
  5: ['FRA', 10],
  4: ['MCI', 4],
  8: ['SWE', 10],
};
function numLook(a, n) {
  const r = (k) => {
      let h = 2166136261;
      for (const ch of a + '#' + n + '#' + k) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
      h ^= h >>> 15;
      h = Math.imul(h, 2246822507);
      h ^= h >>> 13;
      return (h >>> 0) / 4294967296;
    },
    ST = ['short', 'buzz', 'full', 'short', 'buzz', 'full', 'short'];
  return {
    style: ST[Math.floor(r(1) * ST.length)],
    hair: hairCols[Math.floor(r(2) * hairCols.length)],
    skin: skinTones[Math.floor(r(3) * skinTones.length)],
    noBeard: true,
  };
}
function lookFor(T, p) {
  {
    const c = cardOf(p.num);
    if (c) return lookFor({ abbr: c.a, players: [] }, { num: c.n, role: p.role });
  }
  const k = lookFor0(T, p);
  if (k === 'orig' || k == null) return numLook(T.abbr, p.num);
  if (typeof k === 'object' && !k.style && !k.from && !k.bun) return { ...numLook(T.abbr, p.num), ...k };
  return k;
}
function lookFor0(T, p) {
  // Bayern's and Germany's keeper: orange-blonde mullet, light skin, clean-shaven
  if ((T.abbr === 'BAY' || T.abbr === 'GER') && p.num === 1)
    return { style: 'short', skin: LIGHT, hair: 0xe0883a, noBeard: true, mullet: true };
  const a = T.abbr,
    n = p.num;
  let k = 'orig';
  if (a === 'TEC') {
    if (p.role === 'GK') return { style: 'short', skin: LIGHT, hair: 0x0c0b0a, beard: 0.2 };
    const src = TEC_LOOK[n];
    return src ? lookFor({ abbr: src[0], players: T.players }, { num: src[1], role: p.role }) : 'orig';
  }
  if (p.role !== 'GK') {
    if (a === 'MCI' && n === 4) k = 'pony';
    else if (a === 'MCI' && n === 9)
      k = {
        from: T.players.find((q) => q.num === 4),
        bun: true,
        shortPony: true,
        noBeard: true,
        hair: 0xc28f35,
        skin: LIGHT,
      };
    else if (a === 'BRA' && n === 9) k = 'bald';
    else if (a === 'BRA' && n === 10) k = { style: 'bun', longPony: true };
    else if (a === 'FRA' && n === 10) k = { style: 'bald', skin: LIGHT };
    else if ((a === 'RMA' && n === 10) || (a === 'PSG' && n === 7))
      k = { style: 'short', hair: 0x0c0b0a, noBeard: true, skin: 0x5a3a28 };
    else if (a === 'FRA' && n === 9) k = { style: 'buzz', hair: 0x0c0b0a, skin: 0x8a5a3c };
    else if (a === 'SWE' && n === 10) k = { style: 'bun', smallBun: true, skin: LIGHT, hair: 0x0c0b0a };
    else if (a === 'NOR' && n === 9) k = { style: 'full', halfPony: true, skin: LIGHT, hair: 0xc28f35 };
    else if ([7, 10, 11].includes(n)) k = 'star';
  }
  if (a === 'BRA') {
    // everyone on Brazil has a tan skin tone and black hair
    if (k === 'star') k = { style: 'short', hair: 0x0c0b0a, noBeard: true, skin: TAN };
    else if (k === 'bald') k = { style: 'bald', skin: TAN };
    else if (typeof k === 'object') k = { ...k, skin: TAN, hair: 0x0c0b0a };
    else k = { skin: TAN, hair: 0x0c0b0a };
  }
  return k;
}
// Taller players (team: shirt numbers), 10% taller than the rest
const TALL = { SWE: [10], POR: [7], MUN: [7], RMA: [7], NAS: [7], JUV: [7], MCI: [9], NOR: [9], TEC: [7, 9, 8] };
const heightOf = (p) => (p && p.T && p.role !== 'GK' && (TALL[idA(p)] || []).includes(idN(p)) ? 1.1 : 1);
function setLook(p, kind) {
  const L = p.lk;
  if (!L) return;
  if (p.mesh) p.mesh.scale.setScalar(heightOf(p));
  if (kind === true) kind = 'star';
  else if (!kind || (typeof kind === 'object' && kind.from !== undefined && !(kind.from && kind.from.lk)))
    kind = 'orig';
  let V = null,
    key = kind;
  if (typeof kind === 'object') {
    const S = (kind.from && kind.from.lk) || L,
      ST = { bald: BALD, buzz: HAIR[2], bun: HAIR[5], short: HAIR[1], full: HAIR[0] };
    V = {
      hairCol: kind.hair ?? S.orig.hairCol,
      st: kind.style ? ST[kind.style] : kind.bun ? HAIR[5] : S.orig.style,
      beard: kind.noBeard ? 0 : (kind.beard ?? S.orig.beard),
      skin: kind.skin ?? S.skin,
      pony: !!(kind.shortPony || kind.longPony || kind.halfPony || kind.mullet),
      mullet: !!kind.mullet,
      short: !!kind.shortPony,
      long: !!kind.longPony,
      half: !!kind.halfPony,
      bigBun: !!kind.bigBun,
      smallBun: !!kind.smallBun,
    };
    key =
      'o:' +
      [
        kind.from ? all.indexOf(kind.from) : -1,
        kind.style || '',
        kind.bun ? 1 : 0,
        kind.shortPony ? 1 : 0,
        kind.longPony ? 1 : 0,
        kind.halfPony ? 1 : 0,
        kind.bigBun ? 1 : 0,
        kind.smallBun ? 1 : 0,
        kind.mullet ? 1 : 0,
        kind.noBeard ? 1 : 0,
        kind.hair ?? '',
        kind.skin ?? '',
      ].join(',');
  } else if (kind === 'bald') V = { hairCol: L.orig.hairCol, st: BALD, beard: L.orig.beard, skin: L.skin };
  else if (LOOKS[kind]) {
    const D = LOOKS[kind];
    V = { hairCol: D.hairCol, st: HAIR[D.style], beard: D.beard, skin: D.skin, pony: D.pony };
  }
  if (L.key === key) return;
  L.key = key;
  const hc = V ? V.hairCol : L.orig.hairCol,
    st = V ? V.st : L.orig.style,
    bd = V ? V.beard : L.orig.beard,
    sk = V ? V.skin : L.skin;
  L.skinM.color.setHex(sk).convertSRGBToLinear();
  L.skinM.userData.lin = true;
  if (L.faceM.map) L.faceM.map.dispose();
  L.faceM.map = faceTexture(sk, hc, bd, st);
  L.faceM.needsUpdate = true;
  const hm = L.hairMesh.material;
  L.hairMesh.geometry = st.geo;
  if (st.dens) L.hairMesh.visible = false;
  else {
    if (hm.map) hm.map.dispose();
    hm.map = hairTexture(st, hc);
    hm.color.setHex(0xffffff);
    hm.needsUpdate = true;
    L.hairMesh.visible = true;
  }
  L.bunMesh.visible = !!st.bun && !(V && V.pony);
  L.bunMesh.scale.setScalar(V && V.bigBun ? 1.65 : V && V.smallBun ? 0.68 : 1);
  if (L.ponyMesh) {
    L.ponyMesh.visible = !!(V && V.pony);
    L.ponyMesh.userData.mullet = !!(V && V.mullet);
    if (V && V.mullet) L.ponyMesh.scale.set(2.9, 1.18, 0.95);
    else
      L.ponyMesh.scale.set(
        V && V.half ? 0.85 : 1,
        V && V.short ? 0.55 : V && V.long ? 1.9 : V && V.half ? 0.4 : 1,
        V && V.half ? 0.85 : 1,
      );
  }
  L.hairSolid.color.setHex(hc).convertSRGBToLinear();
  L.hairSolid.userData.lin = true;
}
// Captains: #7 for Man United, Real Madrid, Al Nassr and Juventus; #10 for Inter Miami, Barcelona and Santos; the keeper everywhere else
const CAPT = { MUN: 7, RMA: 7, NAS: 7, JUV: 7, MIA: 10, BAR: 10, SAN: 10, MCI: 9, TEC: 7 };
function updateCaptains() {
  for (const T of teams) {
    if (T.abbr) for (const p of T.players) setLook(p, lookFor(T, p));
    const n = CAPT[T.abbr];
    const cap = (n && T.players.find((p) => p.num === n)) || T.players[0];
    for (const p of T.players)
      if (p.armband) {
        const on = p === cap;
        p.armband.visible = on;
        if (on && T.kitDef) {
          const sl = p.role === 'GK' ? T.gk : (T.kitDef.sleeve ?? T.kitDef.body);
          let best = 0xffd400,
            bd = -1;
          for (const c of [0xffd400, 0xffffff, 0x1a1a1a]) {
            const d = cdist(c, sl);
            if (d > bd) {
              bd = d;
              best = c;
            }
          }
          p.armband.material.color.setHex(best).convertSRGBToLinear();
          p.armband.material.userData.lin = true;
        }
      }
  }
}

export { CAPM, CAPT, heightOf, lookFor, setLook, updateCaptains };
