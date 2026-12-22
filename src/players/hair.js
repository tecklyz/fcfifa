import * as THREE from 'three';
import { clamp, gb, headShape, lerp, smooth, warp } from '../game.js';

const HAIR = [
  { base: 1.03, top: 0.03, lineF: 0.4, side: 0.02, back: -0.5 },
  { base: 1.026, top: 0.05, front: 0.04, lineF: 0.42, side: 0.02, back: -0.45, fade: true },
  { base: 1.012, top: 0, lineF: 0.38, side: 0, back: -0.5, dens: 0.45 },
  { base: 1.03, top: 0.1, front: 0.13, lineF: 0.42, side: 0.05, back: -0.45, fade: true },
  { base: 1.1, top: 0.2, lineF: 0.36, side: -0.06, back: -0.62, curly: true },
  { base: 1.03, top: 0.02, lineF: 0.4, side: -0.05, back: -0.6, bun: true },
  { base: 1.008, top: 0, lineF: 0.36, side: 0, back: -0.5, dens: 0.16 },
];
// styles only used by the players' own looks (see data/player-looks.js)
const HAIR_X = {
  afro: { base: 1.2, top: 0.26, lineF: 0.36, side: -0.1, back: -0.55, curly: true },
  long: { base: 1.07, top: 0.03, lineF: 0.42, side: -0.42, back: -0.8, ears: true },
  dreads: { base: 1.07, top: 0.04, lineF: 0.42, side: -0.3, back: -0.75, ears: true, strand: true },
  rows: { base: 1.01, top: 0, lineF: 0.38, side: 0, back: -0.5, dens: 0.97, rows: true },
  hawk: { base: 1.03, top: 0.2, lineF: 0.4, side: 0, back: -0.5, hawk: true, thin: 0.35 },
  recede: { base: 1.02, top: 0.02, lineF: 0.68, side: 0.02, back: -0.5 },
  horse: { base: 1.01, top: 0, lineF: 0.9, side: 0, back: -0.5, dens: 0.6, horse: true },
  patch: { base: 1.03, top: 0.05, lineF: 0.4, side: 0, back: -0.5, patch: true, thin: 0.14 },
};
[...HAIR, ...Object.values(HAIR_X)].forEach(
  (h) =>
    (h.geo = warp(new THREE.SphereGeometry(1, 48, 32), (x, y, z) => {
      const p = headShape(x, y, z),
        l = Math.hypot(x, y, z),
        xx = x / l,
        yy = y / l,
        zz = z / l;
      const hl =
          zz >= 0
            ? lerp(h.side, h.lineF + 0.1 * Math.abs(xx), smooth(0.3, 0.85, zz))
            : lerp(h.side, h.back, smooth(0, 0.6, -zz)),
        ramp = 0.15 + 0.85 * smooth(hl, hl + 0.22, yy);
      const s =
        1.004 + (h.base - 1 + h.top * Math.max(0, yy) + (h.front || 0) * Math.max(0, yy) * Math.max(0, zz)) * ramp;
      // curls: a bumpy surface instead of a smooth one
      const s2 = h.curly ? s * (1 + 0.045 * ramp * Math.sin(xx * 19) * Math.sin(yy * 17) * Math.sin(zz * 18 + 1)) : s;
      return [p[0] * s2, p[1] * s2, p[2] * s2];
    })),
);
function hairRule(st, x, y, z) {
  let hl =
    z >= 0
      ? lerp(st.side, st.lineF + 0.1 * Math.abs(x), smooth(0.3, 0.85, z))
      : lerp(st.side, st.back, smooth(0, 0.6, -z));
  hl += (Math.random() - 0.5) * 0.035;
  if (y <= hl || (!st.ears && gb(Math.hypot(Math.abs(x) - 1, y + 0.02, z + 0.05), 0.2) > 0.5)) return 0;
  if (st.rows) return Math.sin(x * 46) > -0.35 ? 1 : 0;
  if (st.hawk) return Math.abs(x) < 0.24 ? 2 : 1;
  if (st.patch) return z > 0.5 && Math.abs(x) < 0.4 && y < 0.8 ? 2 : 1;
  if (st.horse && y > 0.45 && z > -0.6) return 0;
  if (st.dens) return 1;
  if (st.fade && (Math.abs(x) > 0.5 || z < -0.25) && y < 0.34) return 1;
  return 2;
}
function hairTexture(st, col) {
  const W = 256,
    H = 128,
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d'),
    img = g.createImageData(W, H),
    d = img.data;
  const b = new THREE.Color(col),
    r0 = b.r * 255,
    g0 = b.g * 255,
    b0 = b.b * 255,
    cn = [...Array(W)].map(() => Math.random());
  for (let j = 0; j < H; j++) {
    const th = ((j + 0.5) / H) * Math.PI,
      y = Math.cos(th),
      sn = Math.sin(th);
    for (let i = 0; i < W; i++) {
      const ph = ((i + 0.5) / W) * Math.PI * 2,
        x = -Math.cos(ph) * sn,
        z = Math.sin(ph) * sn;
      const on = hairRule(st, x, y, z) === 2,
        edge = on ? smooth(0, 0.12, y - 0.3) : 0;
      const k = (j * W + i) * 4;
      if (on) {
        const v =
          (st.strand
            ? (i % 9 < 3 ? 0.3 : 0.95) + 0.15 * Math.random()
            : st.curly
              ? 0.6 + 0.6 * Math.random()
              : 0.68 + 0.4 * cn[i] + (Math.random() - 0.5) * 0.2) *
          (0.82 + 0.25 * edge);
        d[k] = clamp(r0 * v, 0, 255);
        d[k + 1] = clamp(g0 * v, 0, 255);
        d[k + 2] = clamp(b0 * v, 0, 255);
        d[k + 3] = 255;
      } else d[k + 3] = 0;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

export { HAIR, HAIR_X, hairRule, hairTexture };
