import * as THREE from 'three';
import { BDO, CLUBS, K, W } from '../game.js';

const clubIdx = (code) => CLUBS.findIndex((c) => c.abbr === code),
  clubOf = (code) =>
    (code === BDO.abbr ? BDO : CLUBS[clubIdx(code)]) || { name: code, rating: 75, home: { body: W, shorts: W } };
const teams = [
  { dir: 1, players: [] },
  { dir: -1, players: [] },
];
const hexCss = (h) => '#' + h.toString(16).padStart(6, '0');
const cdist = (a, b) => Math.hypot((a >> 16) - (b >> 16), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
const kitCols = (k) => [k.body, k.stripe, k.sleeve].filter((c) => c !== undefined);
function clashScore(a, b) {
  let m = 1e9;
  for (const x of kitCols(a)) for (const y of kitCols(b)) m = Math.min(m, cdist(x, y));
  return 0.6 * cdist(a.body, b.body) + 0.4 * m;
}
const GK_COLS = [0xd8f34a, 0x9b6cff, 0x33d1ff, 0x3a3f4b, 0xff9f1c, 0x2ecc71, 0xe0e0e0];
function pickGK(kits, avoid) {
  let best = GK_COLS[0],
    bs = -1;
  for (const c of GK_COLS) {
    if (c === avoid) continue;
    let m = 1e9;
    for (const k of kits) for (const x of [...kitCols(k), k.shorts]) m = Math.min(m, cdist(c, x));
    if (m > bs) {
      bs = m;
      best = c;
    }
  }
  return best;
}
// shared kit materials per side (outfield + keeper)
const stdM = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
const kitCanvas = [0, 1].map(() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  return c;
});
const kitTex = kitCanvas.map((c) => {
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
});
const KM = [0, 1].map((i) => ({
  chest: new THREE.MeshStandardMaterial({ color: 0xffffff, map: kitTex[i], roughness: 0.72 }),
  sleeve: stdM(W, 0.72),
  trim: stdM(K, 0.7),
  short: stdM(W, 0.8),
  sock: stdM(W, 0.85),
  sole: stdM(K, 0.6),
}));
const GKM = [0, 1].map(() => {
  const k = stdM(0xd8f34a, 0.72);
  return {
    chest: k,
    sleeve: k,
    trim: stdM(0x22252e, 0.7),
    short: stdM(0x22252e, 0.8),
    sock: stdM(0xd8f34a, 0.85),
    sole: stdM(0x22252e, 0.6),
  };
});
function drawKit(ti, k) {
  const c = kitCanvas[ti],
    g = c.getContext('2d');
  g.fillStyle = hexCss(k.body);
  g.fillRect(0, 0, c.width, c.height);
  if (k.stripe !== undefined) {
    const n = 10,
      w = c.width / n;
    g.fillStyle = hexCss(k.stripe);
    for (let i = 1; i < n; i += 2) g.fillRect(i * w, 0, w, c.height);
  }
  kitTex[ti].needsUpdate = true;
}

export { GKM, KM, cdist, clashScore, clubIdx, clubOf, drawKit, hexCss, pickGK, stdM, teams };
