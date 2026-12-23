import * as THREE from 'three';
import {
  BDO,
  BDO_PLAYERS,
  DEFAULT_NAMES,
  EXTRA_LOOKS,
  HAIR,
  HAIR_X,
  LOOK_ALIAS,
  LOOK_LIST,
  STAR_LOOKS,
  STYLE_LIST,
  all,
  cardOf,
  cdist,
  faceTexture,
  hairCols,
  hairTexture,
  headShape,
  idA,
  idN,
  irisTex,
  nmOf,
  realReady,
  skinTones,
  teams,
  warp,
  wearHead,
  whenReal,
} from '../game.js';

/* A player with a known name looks like that player: skin, hair, beard, height and extras come from data/player-looks.js.
   It follows the name shown in the game, so typing "Messi" for any shirt number gives that player Messi's look. */
const L_SKIN = [0, 0xdba58a, 0xcf9877, 0xc08863, 0xab7657, 0x946650, 0x7f5945, 0x674737],
  L_HAIR = {
    k: 0x1d1815,
    d: 0x35241a,
    b: 0x553a26,
    l: 0x84663f,
    y: 0xb8965f,
    w: 0xd8c8a2,
    r: 0x8c4f2b,
    g: 0x9a9a98,
    e: 0x1f9a4a,
  },
  L_BEARD = { 1: 0.3, 2: 0.65, 3: 1 },
  L_CM = 181; // the height of the 3D model at its normal size
const plainName = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const slotLooks = {}, // 'RMA#7' → look
  nameLooks = {}, // 'c ronaldo' → look
  lastLooks = {}; // 'ronaldo' → look, for full names typed in the names editor
function readLook(code) {
  const m = /^([1-7])([a-z])([a-z0])([0-3MG]) (\d{3})([BGHK]*)$/.exec(code);
  if (!m) return null;
  const [, sk, hc, st, bd, ht, ex] = m;
  return {
    named: code,
    tone: +sk,
    hairKey: hc,
    skin: L_SKIN[sk],
    hair: L_HAIR[hc],
    st,
    beard: L_BEARD[bd] || 0,
    mou: bd === 'M',
    goat: bd === 'G',
    blue: sk < 3 && 'lywr'.includes(hc),
    cm: +ht,
    height: +ht / L_CM,
    band: ex.includes('B'),
    goggles: ex.includes('G'),
    guard: ex.includes('H'),
    mask: ex.includes('K'),
  };
}
{
  const rows = LOOK_LIST.trim()
    .split('\n')
    .map((l) => l.split(': '))
    .map(([a, l]) => [a, l.split(', ')]);
  const plays = Object.fromEntries(
    STYLE_LIST.trim()
      .split('\n')
      .map((l) => l.split(': ')),
  );
  for (const [a, codes] of rows)
    codes.forEach((c, i) => {
      if (c[0] === '=') return;
      const L = readLook(c),
        k = plainName(DEFAULT_NAMES[a][i + 1] || '');
      L.id = DEFAULT_NAMES[a][i + 1];
      if (STAR_LOOKS[L.id]?.skin) L.skin = STAR_LOOKS[L.id].skin;
      if (STAR_LOOKS[L.id] && STAR_LOOKS[L.id].hair) L.hair = STAR_LOOKS[L.id].hair;
      L.play = plays[a][i];
      L.asia = a === 'JPN' || a === 'KOR';
      slotLooks[a + '#' + (i + 1)] = L;
      if (!nameLooks[k]) nameLooks[k] = L;
      const w = k.split(' ').pop();
      if (w.length > 4 && !lastLooks[w]) lastLooks[w] = L;
    });
  for (const [a, codes] of rows)
    codes.forEach((c, i) => {
      if (c[0] === '=')
        slotLooks[a + '#' + (i + 1)] = nameLooks[plainName(c.slice(1) || DEFAULT_NAMES[a][i + 1] || '')];
    });
  for (const nm in EXTRA_LOOKS) {
    const [code, play] = EXTRA_LOOKS[nm],
      L = Object.assign(readLook(code), { id: nm, play, asia: false });
    if (STAR_LOOKS[nm]?.skin) L.skin = STAR_LOOKS[nm].skin;
    if (STAR_LOOKS[nm] && STAR_LOOKS[nm].hair) L.hair = STAR_LOOKS[nm].hair;
    nameLooks[plainName(nm)] = L;
  }
  for (const { n, name, look, play } of BDO_PLAYERS) {
    const k = plainName(name);
    if (look) {
      const L = Object.assign(readLook(look), { id: name, play, asia: false });
      if (STAR_LOOKS[name]?.skin) L.skin = STAR_LOOKS[name].skin;
      nameLooks[k] = nameLooks[k] || L;
    }
    slotLooks[BDO.abbr + '#' + n] = nameLooks[k];
  }
}
function namedLook(a, n) {
  let nm = '';
  try {
    nm = nmOf(a, n);
  } catch (e) {} // the names aren't loaded yet while the game starts
  if (!nm) return null;
  if (nm === (DEFAULT_NAMES[a] || {})[n]) return slotLooks[a + '#' + n] || null;
  const k = plainName(nm),
    al = Object.hasOwn(LOOK_ALIAS, k) ? plainName(LOOK_ALIAS[k]) : k;
  return nameLooks[al] || (k.includes(' ') && lastLooks[k.split(' ').pop()]) || null;
}
// hairstyle letter → hair shape, plus what hangs at the back
const L_STYLE = () => ({
  0: BALD,
  z: HAIR[6],
  u: HAIR[2],
  s: HAIR[1],
  f: HAIR[0],
  q: HAIR[3],
  c: HAIR[4],
  a: HAIR_X.afro,
  n: HAIR[5],
  p: HAIR[5],
  m: HAIR_X.long,
  t: HAIR_X.dreads,
  w: HAIR_X.rows,
  h: HAIR_X.hawk,
  v: HAIR_X.recede,
  o: HAIR_X.horse,
  i: HAIR_X.patch,
});
// headband, goggles and head guard: strips of the head shape, a little bigger. Made the first time a player needs one
const headStrip = (y0, y1, s, ph0 = 0, ph = Math.PI * 2) =>
  warp(new THREE.SphereGeometry(1, 40, 8, ph0, ph, Math.acos(y1), Math.acos(y0) - Math.acos(y1)), (x, y, z) =>
    headShape(x, y, z).map((v) => v * s),
  );
const EXTRAS = {
  band: () => [[headStrip(0.33, 0.46, 1.15), 0xf2f2f2]],
  goggles: () => [
    [headStrip(-0.06, 0.2, 1.1, Math.PI * 0.22, Math.PI * 0.56), 0x2a1206, 0.72],
    [headStrip(0.04, 0.1, 1.085), 0x111111],
  ],
  guard: () => [
    [headStrip(0.42, 0.999, 1.1), 0x14161c],
    [headStrip(-0.05, 0.43, 1.1, Math.PI * 0.86, Math.PI * 1.28), 0x14161c],
  ],
};
const extraGeo = {};
// what the real head needs to know about a look (looks made for a shirt number have fewer details)
const NUM_CUT = { bald: '0', buzz: 'u', bun: 'n', short: 's', full: 'f' };
function realLook(V, kind, p) {
  if (V && V.named) return [{ ...V, st: kind.st, hair: V.hairCol }, V.id];
  const L = p.lk,
    skin = V ? V.skin : L.skin,
    hair = V ? V.hairCol : L.orig.hairCol,
    hs = V ? V.st : L.orig.style,
    st =
      V && V.mullet
        ? 'm'
        : V && V.pony
          ? 'p'
          : (kind && NUM_CUT[kind.style]) || (hs === BALD ? '0' : 'suzqcnz'[Math.max(0, HAIR.indexOf(hs))]);
  let tone = 1;
  for (let i = 2; i < 8; i++) if (cdist(skin, L_SKIN[i]) < cdist(skin, L_SKIN[tone])) tone = i;
  const beard = V ? V.beard : L.orig.beard;
  return [
    { named: [skin, hair, st, beard].join('.'), tone, skin, hair, hairKey: 'k', st, beard },
    idA(p) + '#' + idN(p),
  ];
}
function setExtras(L, V) {
  L.extra = L.extra || {};
  for (const k of Object.keys(EXTRAS)) {
    const on = !!(V && V[k]);
    if (on && !L.extra[k])
      L.extra[k] = (extraGeo[k] = extraGeo[k] || EXTRAS[k]()).map(([geo, col, op]) => {
        const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, side: THREE.DoubleSide });
        m.color.convertSRGBToLinear();
        m.userData.lin = true;
        if (op) {
          m.transparent = true;
          m.opacity = op;
          m.roughness = 0.1;
        }
        const o = new THREE.Mesh(geo, m);
        L.head.add(o);
        return o;
      });
    if (L.extra[k]) for (const o of L.extra[k]) o.visible = on;
  }
}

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
  const own = namedLook(T.abbr, p.num);
  if (own) return own;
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
// Everyone stands at his real height
function heightOf(p) {
  if (!p || !p.T) return 1;
  const L = namedLook(idA(p), idN(p));
  return L ? L.height : 1;
}
function setLook(p, kind) {
  const L = p.lk;
  if (!L) return;
  if (p.mesh) p.mesh.scale.setScalar(heightOf(p));
  if (kind === true) kind = 'star';
  else if (!kind || (typeof kind === 'object' && kind.from !== undefined && !(kind.from && kind.from.lk)))
    kind = 'orig';
  let V = null,
    key = kind;
  if (typeof kind === 'object' && kind.named) {
    const long = kind.st === 'm' || kind.st === 't';
    V = {
      ...kind,
      hairCol: kind.hair,
      st: L_STYLE()[kind.st],
      pony: long || kind.st === 'p',
      mullet: long,
    };
    key = 'n:' + kind.named;
  } else if (typeof kind === 'object') {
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
  if (realReady()) key = 'real ' + key + (V && V.named ? V.id : p.T ? idA(p) + idN(p) : '');
  if (L.key === key) return;
  L.key = key;
  const hc = V ? V.hairCol : L.orig.hairCol,
    st = V ? V.st : L.orig.style,
    bd = V ? V.beard : L.orig.beard,
    sk = V ? V.skin : L.skin;
  L.skinM.color.setHex(sk).convertSRGBToLinear();
  L.skinM.userData.lin = true;
  if (realReady() && wearHead(L, ...realLook(V, kind, p))) {
    setExtras(L, null); // real heads bring their own headband, goggles or mask
    return;
  }
  if (L.faceM.map) L.faceM.map.dispose();
  L.faceM.map = faceTexture(sk, hc, bd, st, V || {});
  if (L.eyeM) {
    L.eyes = L.eyes || L.eyeM.map;
    L.eyeM.map = V && V.named ? irisTex(V.blue ? '#4f7da0' : '#3b2a1c') : L.eyes;
    L.eyeM.needsUpdate = true;
  }
  setExtras(L, V);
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

whenReal(updateCaptains);

export { CAPM, CAPT, heightOf, lookFor, namedLook, setLook, updateCaptains };
