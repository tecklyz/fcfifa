import * as THREE from 'three';
import { BDO_FACES, FACE_LIST, FACE_VERSION, SCULPTS, HAIRDOS, SHAPE_KEYS, SHAPE_LIST, STAR_LOOKS, clamp, lerp } from '../game.js';

/* ---------- Real heads: one human head model, reshaped, coloured and given hair for every player ----------
   Model, skins and hair are from MakeHuman (CC0). The files in public/players are cut down for the game. Until they have
   loaded, or if they can't load, players keep the simple built-in head. */
const DIR = import.meta.env.BASE_URL + 'players/',
  VER = '?v=' + FACE_VERSION; // so browsers never mix files from two versions
let HD = null; // the loaded head data, once it is ready
const IMG = {},
  TEX = {},
  onReal = [];
const whenReal = (fn) => (HD ? fn() : onReal.push(fn));

const loadImg = (f) =>
  new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => ok((IMG[f] = im));
    im.onerror = () => no(new Error('missing ' + f));
    im.src = DIR + f + VER;
  });
async function loadHeads() {
  const [man, buf] = await Promise.all([
    fetch(DIR + 'head.json' + VER).then((r) => (r.ok ? r.json() : Promise.reject(new Error('head.json')))),
    fetch(DIR + 'head.bin' + VER).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('head.bin')))),
    ...['skin-a.jpg', 'skin-b.jpg', 'skin-c.jpg'].map(loadImg),
    ...['scalp'].map((m) => loadImg(`m-${m}.webp`)),
    ...['brownlight', 'blue'].map((e) => loadImg(`eye-${e}.jpg`)),
  ]);
  const f32 = (a) => new Float32Array(buf, a[0], a[1]),
    u16 = (a) => new Uint16Array(buf, a[0], a[1]);
  const H = { n: man.n, pos: f32(man.pos), morphs: {}, pieces: {} };
  for (const m of man.morphs) H.morphs[m.k] = { s: m.s, i: u16(m.i), d: new Int16Array(buf, m.d[0], m.d[1]) };
  const uv = (a) => Float32Array.from(u16(a), (v) => v / 65535);
  H.head = { v: u16(man.head.v), uv: uv(man.head.uv), i: u16(man.head.i) };
  for (const [k, p] of Object.entries(man.pieces))
    H.pieces[k] = { r: u16(p.r), w: f32(p.w), o: f32(p.o), uv: uv(p.uv), i: u16(p.i) };
  for (const l of SHAPE_LIST.trim().split('\n')) {
    const i = l.lastIndexOf(':'),
      W = (SHAPES[l.slice(0, i)] = {});
    for (let k = i + 1; k < l.length; k += 3) W[SHAPE_KEYS[parseInt(l.slice(k, k + 2), 36)]] = +l[k + 2] / 10;
  }
  HD = H;
  for (const f of onReal.splice(0)) f();
}

/* face shapes */
const FACES = {},
  SHAPES = {}; // measured from photos
for (const l of (FACE_LIST.trim() + BDO_FACES.trimEnd()).split('\n')) {
  const [nm, s] = l.split(': ');
  FACES[nm] = Object.fromEntries(s.split(' ').map((t) => [t.replace(/\.\d+$/, ''), +t.match(/\.\d+$/)[0]]));
}
const rnd = (s) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };
};
const VARY = [
  ['oval', 'square'],
  ['round', 'rect'],
  ['thin', 'fat'],
  ['long', 'short'],
  ['jaw+', 'jaw-'],
  ['chinW+', 'chinW-'],
  ['chinP+', 'chinP-'],
  ['chinH+', 'chinH-'],
  ['noseW+', 'noseW-'],
  ['noseL+', 'noseL-'],
  ['noseD+', 'noseD-'],
  ['tipUp', 'tipDown'],
  ['mouthW+', 'mouthW-'],
  ['lips+', 'lips-'],
  ['eye+', 'eye-'],
  ['eyeIn', 'eyeOut'],
  ['browF', 'browU'],
  ['cheek+', 'cheekV-'],
  ['ear+', 'earOut'],
];
function faceOf(id, V) {
  if (SCULPTS[id]) {
    // sculpted from many photos: nothing is added except the back of the head, which photos don't show, and his expression
    const W = { ...SCULPTS[id].w, neckW: 0.3 };
    for (const [k, v] of Object.entries({
      'temple+': 0.35,
      cornerUp: 0.4,
      smile: 0.12,
      'loLip-': 0.25,
      'lips-': 0.12,
      ...STAR_LOOKS[id]?.face,
    }))
      W[k] = (W[k] || 0) + v;
    if (V.asia) W.shapeC = 1;
    else W.shapeB = [0, 0, 0, 0.05, 0.4, 0.75, 0.9, 1][V.tone] || 0;
    return W;
  }
  const W = {},
    r = rnd('face#' + id),
    own = FACES[id],
    hand = STAR_LOOKS[id] && !STAR_LOOKS[id].auto; // shaped completely by hand
  // small natural differences for everyone, less for players with a set face
  for (const [a, b] of VARY) {
    const v = (r() * 2 - 1) * (hand || SHAPES[id] ? 0 : own ? 0.12 : 0.32);
    W[v > 0 ? a : b] = Math.abs(v);
  }
  const got = !hand && SHAPES[id];
  if (own) for (const k in own) W[k] = (W[k] || 0) + own[k] * (got && !STAR_LOOKS[id] ? 0.4 : 1);
  if (got) for (const k in got) W[k] = (W[k] || 0) + got[k];
  if (!hand) {
    W['temple+'] = (W['temple+'] || 0) + 0.45;
    W['headW+'] = (W['headW+'] || 0) + 0.3;
    W.cornerUp = (W.cornerUp || 0) + 0.45; // the plain head looks a bit sad
    W['loLip-'] = (W['loLip-'] || 0) + 0.2;
  }
  if (V.asia) W.shapeC = 1;
  else W.shapeB = [0, 0, 0, 0.05, 0.4, 0.75, 0.9, 1][V.tone] || 0;
  W.neckW = (W.neckW || 0) + 0.3;
  return W;
}
// move the skin around a few places on the face, smoothly, the same on both sides
function sculpt(P, id) {
  const C = SCULPTS[id].p.split(' ').map((t) => t.split(',').map((v) => v / 1e4)),
    f = 1 / (2 * 0.02 * 0.02);
  for (let o = 0; o < P.length; o += 3) {
    const [x, y, z] = [HD.pos[o], HD.pos[o + 1], HD.pos[o + 2]];
    for (const [cx, cy, cz, dx, dy, dz] of C) {
      const q = (y - cy) ** 2 + (z - cz) ** 2,
        a = Math.exp(-(q + (x - cx) ** 2) * f),
        b = Math.exp(-(q + (x + cx) ** 2) * f);
      P[o] += (a - b) * dx;
      P[o + 1] += (a + b) * dy;
      P[o + 2] += (a + b) * dz;
    }
  }
}
function shapeVerts(W, id) {
  const P = HD.pos.slice();
  for (const k in W) {
    const m = HD.morphs[k];
    if (!m) continue;
    const f = m.s * W[k];
    for (let j = 0; j < m.i.length; j++) {
      const o = m.i[j] * 3;
      P[o] += m.d[j * 3] * f;
      P[o + 1] += m.d[j * 3 + 1] * f;
      P[o + 2] += m.d[j * 3 + 2] * f;
    }
  }
  if (SCULPTS[id]) sculpt(P, id);
  return P;
}
// average the normals of points that share a place, so texture seams don't show
function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position,
    n = g.attributes.normal,
    M = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`;
    if (M.has(k)) M.get(k).push(i);
    else M.set(k, [i]);
  }
  for (const L of M.values())
    if (L.length > 1) {
      const v = [0, 0, 0];
      for (const i of L) {
        v[0] += n.getX(i);
        v[1] += n.getY(i);
        v[2] += n.getZ(i);
      }
      const l = Math.hypot(...v) || 1;
      for (const i of L) n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l);
    }
}
const mkGeo = (pos, uv, idx) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
};
function headGeo(P) {
  const { v, uv, i } = HD.head,
    pos = new Float32Array(v.length * 3);
  for (let k = 0; k < v.length; k++) pos.set(P.subarray(v[k] * 3, v[k] * 3 + 3), k * 3);
  for (let k = 0; k < pos.length; k += 3) {
    // the end of the neck goes inside the body's neck
    const t = ramp(-0.055, -0.1, pos[k + 1]) * ramp(0.05, 0.02, pos[k + 2]);
    pos[k] *= 1 - 0.25 * t;
    pos[k + 2] = lerp(pos[k + 2], Math.max(pos[k + 2], -0.042), t);
  }
  const g = mkGeo(pos, uv, i);
  smoothNormals(g);
  return g;
}
// the eyes and teeth follow the shaped head
function pieceGeo(P, name) {
  const q = HD.pieces[name],
    n = q.r.length / 3,
    pos = new Float32Array(n * 3);
  for (let k = 0; k < n; k++)
    for (let c = 0; c < 3; c++) {
      let s = q.o[k * 3 + c];
      for (let j = 0; j < 3; j++) s += q.w[k * 3 + j] * P[q.r[k * 3 + j] * 3 + c];
      pos[k * 3 + c] = s;
    }
  const g = mkGeo(pos, q.uv, q.i);
  g.computeVertexNormals();
  return g;
}
/* dreadlocks and cornrows: tubes that start on the scalp */
function surface(P) {
  const D = [];
  for (const v of new Set(HD.head.v)) {
    const x = P[v * 3],
      y = P[v * 3 + 1] - 0.02,
      z = P[v * 3 + 2] - 0.01,
      l = Math.hypot(x, y, z);
    D.push([x / l, y / l, z / l, l]);
  }
  return (x, y, z) => {
    const l = Math.hypot(x, y, z) || 1;
    let a = 0,
      b = 0;
    for (const d of D) {
      const c = (d[0] * x + d[1] * y + d[2] * z) / l;
      if (c > 0.96) {
        const w = Math.exp((c - 1) * 700);
        a += w * d[3];
        b += w;
      }
    }
    const r = b ? a / b : 0.1;
    return [(x / l) * r, 0.02 + (y / l) * r, 0.01 + (z / l) * r];
  };
}
function tubes(paths, r0, r1, seg = 5) {
  const pos = [],
    uv = [],
    idx = [];
  for (const L of paths) {
    const base = pos.length / 3;
    L.forEach((p, i) => {
      const q = L[Math.min(L.length - 1, i + 1)],
        o = L[Math.max(0, i - 1)],
        t = new THREE.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(),
        a = new THREE.Vector3(-t.z, 0.01, t.x).normalize(),
        b = t.clone().cross(a).normalize(),
        end = i === 0 || i === L.length - 1 ? 0.35 : 1,
        r = lerp(r0, r1, i / (L.length - 1)) * end * (i % 2 ? 1.12 : 0.9);
      for (let k = 0; k <= seg; k++) {
        const u = (k / seg) * Math.PI * 2,
          c = Math.cos(u) * r,
          s = Math.sin(u) * r;
        pos.push(p[0] + a.x * c + b.x * s, p[1] + a.y * c + b.y * s, p[2] + a.z * c + b.z * s);
        uv.push(k / seg, i / L.length);
        if (i && k)
          idx.push(
            base + i * (seg + 1) + k,
            base + i * (seg + 1) + k - 1,
            base + (i - 1) * (seg + 1) + k,
            base + i * (seg + 1) + k - 1,
            base + (i - 1) * (seg + 1) + k - 1,
            base + (i - 1) * (seg + 1) + k,
          );
      }
    });
  }
  const g = mkGeo(new Float32Array(pos), new Float32Array(uv), new Uint16Array(idx));
  g.computeVertexNormals();
  return g;
}
function dreadGeo(P) {
  const S = surface(P),
    r = rnd('dreads'),
    paths = [];
  for (let a = 0; a < 8; a++)
    for (let b = 0, n = 7 + a * 2; b < n; b++) {
      const el = 1.45 - a * 0.19, // from the crown down
        az = ((b + (a % 2) / 2) / n) * Math.PI * 2 + r() * 0.15,
        d = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
      if (d[2] > 0.3 && d[1] < 0.62) continue; // keep the face free
      const s = S(...d),
        side = Math.abs(az - Math.PI) < 1.9,
        out = Math.hypot(d[0], d[2]) || 1,
        L = [s];
      let [x, y, z] = s;
      // hair at the front is combed to the side and back
      const front = d[2] > 0,
        ox = front ? Math.sign(d[0] || 1) * 1.1 : d[0] / out,
        oz = front ? -0.9 : d[2] / out;
      x += d[0] * 0.014;
      y += d[1] * 0.014;
      z += d[2] * 0.014;
      L.push([x, y, z]);
      const len = (side ? 0.15 : 0.09) + r() * 0.03 + d[1] * 0.05;
      for (let k = 0; k < 6; k++) {
        const down = clamp((k + 1) / 3 - Math.max(0, d[1]) * 0.5, 0.12, 1);
        x += ox * (len / 6) * (1 - down) * 1.1;
        z += (oz - 0.1) * (len / 6) * (1.05 - down) * 1.1;
        y -= (len / 6) * down;
        // stay outside the head
        const q = S(x, y - 0.02, z - 0.01),
          rr = Math.hypot(x, y - 0.02, z - 0.01),
          qr = Math.hypot(q[0], q[1] - 0.02, q[2] - 0.01) + 0.008;
        if (rr < qr && y > -0.1) {
          x *= qr / rr;
          z = 0.01 + (z - 0.01) * (qr / rr);
        }
        L.push([x, y, z]);
      }
      paths.push(L);
    }
  return tubes(paths, 0.0085, 0.006);
}
function rowGeo(P) {
  const S = surface(P),
    paths = [];
  for (let i = -5; i <= 5; i++) {
    const L = [];
    for (let k = 0; k <= 22; k++) {
      const u = lerp(0.98 + Math.abs(i) * 0.05, 3.5, k / 22),
        x = Math.sin(i * 0.2) * (k > 17 ? lerp(1, 0.6, (k - 17) / 5) : 1),
        c = Math.sqrt(1 - x * x),
        s = S(x, Math.sin(u) * c, Math.cos(u) * c);
      L.push(s);
    }
    paths.push(L);
  }
  return tubes(paths, 0.0052, 0.0042);
}
function bunGeo(P, r) {
  const g = new THREE.SphereGeometry(r, 16, 12),
    S = surface(P)(0, 0.62, -0.78);
  g.scale(1, 0.9, 0.9);
  g.translate(S[0], S[1] + r * 0.45, S[2] - r * 0.55);
  return g;
}
// a strip around the head between two heights, at a distance from the skin. a0..a1: from which angle to which (0 = nose)
function strip(P, y0, y1, gap, a0 = -Math.PI, a1 = Math.PI, tilt = 0) {
  const S = surface(P),
    pos = [],
    uv = [],
    idx = [],
    N = 48,
    M = 5;
  for (let i = 0; i <= N; i++) {
    const a = lerp(a0, a1, i / N);
    for (let k = 0; k <= M; k++) {
      const y = lerp(y0, y1, k / M) + tilt * (1 - Math.cos(a));
      let el = 0,
        s;
      for (let n = 0; n < 7; n++) {
        s = S(Math.cos(el) * Math.sin(a), Math.sin(el), Math.cos(el) * Math.cos(a));
        el = clamp(el + (y - s[1]) / 0.11, -1.2, 1.5);
      }
      const g = gap - (k === 0 || k === M ? 0.002 : 0);
      pos.push(s[0] + Math.sin(a) * g, y, s[2] + Math.cos(a) * g);
      uv.push(i / N, k / M);
      if (i && k) {
        const q = i * (M + 1) + k;
        idx.push(q, q - M - 1, q - 1, q - 1, q - M - 1, q - M - 2);
      }
    }
  }
  const g = mkGeo(new Float32Array(pos), new Float32Array(uv), new Uint16Array(idx));
  g.computeVertexNormals();
  return g;
}
// the head itself, a little bigger, only where f(x, y, z) is above 0 (f is roughly in metres; mask, head guard)
function shell(P, gap, f) {
  const g = headGeo(P),
    p = g.attributes.position,
    n = g.attributes.normal,
    col = new Float32Array(p.count * 4).fill(1),
    B = HD.head.v;
  for (let i = 0; i < p.count; i++) {
    col[i * 4 + 3] = clamp(0.5 + f(HD.pos[B[i] * 3], HD.pos[B[i] * 3 + 1], HD.pos[B[i] * 3 + 2]) * 60, 0, 1);
    p.setXYZ(i, p.getX(i) + n.getX(i) * gap, p.getY(i) + n.getY(i) * gap, p.getZ(i) + n.getZ(i) * gap);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return g;
}
/* curly hair, afros and mohawks: many thin layers over the scalp, each with fewer curls than the one below */
const LINE = [
  [-0.12, -0.066],
  [-0.05, -0.062],
  [-0.03, -0.03],
  [-0.012, 0.028],
  [0, 0.03],
  [0.022, -0.004],
  [0.03, 0.03],
  [0.045, 0.058],
  [0.062, 0.074],
  [0.075, 0.08],
  [0.13, 0.08],
];
const hairline = (z) => {
  for (let i = 1; i < LINE.length; i++)
    if (z < LINE[i][0])
      return lerp(LINE[i - 1][1], LINE[i][1], clamp((z - LINE[i - 1][0]) / (LINE[i][0] - LINE[i - 1][0]), 0, 1));
  return 0.08;
};
// a lower, straighter hairline with square corners, for stars with their own haircut. f = its height at the front
const starLine =
  (f, corner = 0.005) =>
  (x, z) => {
    if (z < 0.022) return hairline(z);
    // straight up from the ear, then square across the forehead
    const front =
      f -
      0.006 * clamp((Math.abs(x) - 0.03) / 0.02, 0, 1) +
      (corner > 0.009 ? corner : 0) * clamp((Math.abs(x) - 0.028) / 0.016, 0, 1);
    if (z < 0.036) return lerp(-0.006, 0.02, (z - 0.022) / 0.014);
    if (z < 0.05) return lerp(0.02, front - 0.004, (z - 0.036) / 0.014);
    return front;
  };
const ramp = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// short straight hair seen from above: many small dots
function dotTex() {
  if (TEX.dots) return TEX.dots;
  const c = document.createElement('canvas'),
    N = (c.width = c.height = 256),
    g = c.getContext('2d'),
    r = rnd('dots'),
    im = g.createImageData(N, N),
    H = new Float32Array(N * N);
  for (let k = 0; k < 2600; k++) {
    const x = Math.floor(r() * N),
      y = Math.floor(r() * N),
      h = 0.3 + r() * 0.7;
    for (let dx = -3; dx <= 3; dx++)
      for (let dy = -3; dy <= 3; dy++) {
        const o = ((y + dy + N) % N) * N + ((x + dx + N) % N);
        H[o] = Math.max(H[o], h * (1 - Math.hypot(dx, dy) * 0.27));
      }
  }
  for (let i = 0; i < N * N; i++) {
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 70 + 130 * H[i];
    im.data[i * 4 + 3] = 255 * clamp(H[i], 0, 1);
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return (TEX.dots = t);
}
function curlTex() {
  if (TEX.curl) return TEX.curl;
  const c = document.createElement('canvas'),
    N = (c.width = c.height = 256),
    g = c.getContext('2d'),
    r = rnd('curls');
  const im = g.createImageData(N, N),
    H = new Float32Array(N * N);
  for (let k = 0; k < 900; k++) {
    const x = r() * N,
      y = r() * N,
      R0 = 3 + r() * 3.5,
      h = 0.35 + r() * 0.65,
      gap = r() * 6.28;
    for (let a = 0; a < 6.28; a += 0.12) {
      if (Math.abs(a - gap) < 0.7) continue;
      for (let dx = -2; dx <= 2; dx++)
        for (let dy = -2; dy <= 2; dy++) {
          const px = Math.round(x + Math.cos(a) * R0) + dx,
            py = Math.round(y + Math.sin(a) * R0) + dy,
            o = ((py + N) % N) * N + ((px + N) % N);
          H[o] = Math.max(H[o], h * (1 - Math.hypot(dx, dy) * 0.24));
        }
    }
  }
  for (let i = 0; i < N * N; i++) {
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 90 + 120 * H[i];
    im.data[i * 4 + 3] = 255 * clamp(H[i], 0, 1);
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return (TEX.curl = t);
}
function fluff(
  P,
  { h, layers = 9, rep = 3.2, strip: half = 0, round = 0, line = null, fade = null, lean = null, front = 0 },
) {
  const base = headGeo(P),
    p = base.attributes.position,
    n = base.attributes.normal,
    B = HD.head.v,
    F = new Float32Array(p.count),
    used = [];
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(HD.pos[B[i] * 3]),
      y = HD.pos[B[i] * 3 + 1],
      z = HD.pos[B[i] * 3 + 2];
    F[i] = x > 0.0765 && z > -0.035 && z < 0.028 && y < 0.035 ? -1 : y - (line ? line(x, z) : hairline(z));
    if (fade) F[i] = Math.min(F[i], (y - fade[0]) * 0.6);
    if (half) F[i] = Math.min(F[i], half - x, y - 0.0);
  }
  for (let t = 0; t < base.index.count; t += 3) {
    const v = [0, 1, 2].map((j) => base.index.getX(t + j));
    if (v.some((i) => F[i] > -0.004) && v.every((i) => F[i] > -0.5)) used.push(...v);
  }
  const map = new Map(),
    ids = [];
  for (const i of used) if (!map.has(i)) (map.set(i, ids.length), ids.push(i));
  const N = ids.length,
    pos = new Float32Array(N * layers * 3),
    nor = new Float32Array(N * layers * 3),
    uv = new Float32Array(N * layers * 2),
    col = new Float32Array(N * layers * 4),
    idx = [];
  for (let l = 0; l < layers; l++) {
    const t = l / (layers - 1);
    ids.forEach((i, k) => {
      const o = l * N + k,
        x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        f = F[i],
        full = half ? ramp(-0.002, 0.008, f) : ramp(-0.006, 0.03, f),
        wob = 1 + 0.12 * Math.sin(x * 90 + y * 70) * Math.sin(z * 80 + y * 50),
        up = half ? 1 : 1 + 0.35 * ramp(0.02, 0.1, y),
        d = 0.001 + h * t * (0.18 + 0.82 * full) * wob * up;
      let nx = n.getX(i),
        ny = n.getY(i),
        nz = n.getZ(i);
      if (round) {
        // big afros grow away from the middle of the head
        const q = Math.hypot(x, y - 0.03, z - 0.01) || 1;
        nx = lerp(nx, x / q, round);
        ny = lerp(ny, (y - 0.03) / q, round);
        nz = lerp(nz, (z - 0.01) / q, round);
      }
      const k2 = lean ? d * t * full : 0, // combed: the tips move sideways
        up2 = front ? (1 + front * ramp(0.03, 0.075, z)) * (1 - 0.6 * ramp(0.03, 0.062, Math.abs(x))) : 1; // longer at the front
      pos.set(
        [
          x + nx * d * up2 + (lean ? lean[0] * k2 : 0),
          y + ny * d * up2 + (lean ? lean[1] * k2 : 0),
          z + nz * d * up2 + (lean ? lean[2] * k2 : 0),
        ],
        o * 3,
      );
      nor.set([nx, ny, nz], o * 3);
      const q = Math.hypot(x, y - 0.02, z - 0.01) || 1,
        th = Math.acos(clamp((y - 0.02) / q, -1, 1)),
        az = Math.atan2(x, z - 0.01);
      // each layer is shifted a little, so the hair curls instead of standing up straight
      uv.set(
        [
          th * Math.sin(az) * rep * 0.5 + Math.sin(t * 7) * 0.014,
          th * Math.cos(az) * rep * 0.5 + Math.cos(t * 7) * 0.014,
        ],
        o * 2,
      );
      const sh = 0.35 + 0.9 * t,
        dens = lerp(3.2, 0.62, Math.pow(t, 0.8)) * ramp(-0.004, 0.006, f);
      col.set([sh, sh, sh, dens], o * 4);
    });
    for (const i of used) idx.push(l * N + map.get(i));
  }
  base.dispose();
  const g = mkGeo(pos, uv, pos.length / 3 < 65536 ? new Uint16Array(idx) : new Uint32Array(idx));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return g;
}
// long loose curls that hang from the back of the head
function curlTail(P, { n = 240, wide = 1.35, top = 0.4, len: long = 0.13, wave = 1, r: rad = 0.0011 } = {}) {
  const S = surface(P),
    r = rnd('tail'),
    paths = [];
  for (let k = 0; k < n; k++) {
    const side = k % 2 ? 1 : -1,
      az = Math.PI + side * r() * wide,
      el = top - r() * 0.75 * Math.min(1, wide),
      s = S(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)),
      len = long + r() * 0.07,
      w = (0.003 + r() * 0.0045) * wave,
      ph = r() * 6.28,
      out = 0.012 + r() * 0.02,
      turn = 16 + r() * 9,
      N = wave > 0.5 ? 28 : 12,
      L = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        a = ph + t * turn,
        o = out * Math.sin(Math.min(1, t * 2.2) * 1.57);
      L.push([
        s[0] + Math.sin(az) * o + Math.cos(a) * w * Math.min(1, t * 4),
        Math.max(s[1] - t * len, -0.155),
        s[2] +
          Math.cos(az) * o * 0.8 +
          Math.sin(a) * w * Math.min(1, t * 4) -
          Math.max(0, -s[1] + t * len - 0.06) * 0.3,
      ]);
    }
    paths.push(L);
  }
  return tubes(paths, rad, rad * 0.55, 3);
}
// tight curls all over the top of the head
function coilGeo(P, { n = 330, len = 0.02, low = 0.058, r: wide = 0.0042 }) {
  const S = surface(P),
    r = rnd('coils'),
    paths = [];
  for (let k = 0; k < n * 3 && paths.length < n; k++) {
    const up = r(),
      a = r() * Math.PI * 2,
      f = Math.sqrt(1 - up * up),
      d = [Math.sin(a) * f, up, Math.cos(a) * f],
      s = S(...d),
      line = s[2] > 0.02 ? low + 0.012 : low - 0.02;
    if (s[1] < line) continue;
    const u = new THREE.Vector3(-d[2], 0.01, d[0]).normalize(),
      v = new THREE.Vector3(...d).cross(u),
      turn = r() * 6,
      long = len * (0.75 + r() * 0.5) * (0.45 + 0.55 * ramp(line, line + 0.03, s[1])),
      L = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        q = turn + t * 9,
        c = Math.cos(q) * wide,
        e = Math.sin(q) * wide;
      L.push([0, 1, 2].map((m) => s[m] + d[m] * long * t + u.getComponent(m) * c + v.getComponent(m) * e));
    }
    paths.push(L);
  }
  return tubes(paths, 0.0021, 0.0013, 3);
}
// hair combed straight back from the hairline
function backGeo(P, f) {
  const S = surface(P),
    r = rnd('back'),
    paths = [];
  for (let k = 0; k < 520; k++) {
    const side = (r() * 2 - 1) * 1.28,
      from = lerp(1.25, -0.9, r() ** 1.6),
      lift = 0.004 + r() * 0.006,
      L = [];
    for (let i = 0; i <= 11 && L.length < 9; i++) {
      const a = from - i * 0.2,
        q = side + Math.sin(i * 0.7 + k) * 0.02,
        d = [Math.sin(q), Math.cos(q) * Math.cos(a), Math.cos(q) * Math.sin(a)],
        s = S(...d);
      if (s[1] < f(Math.abs(s[0]), s[2]) + 0.001) {
        if (L.length) break;
        continue;
      }
      const o = lift * Math.min(1, 0.3 + L.length * 0.35);
      L.push([s[0] + d[0] * o, s[1] + d[1] * o, s[2] + d[2] * o]);
    }
    if (L.length > 2) paths.push(L);
  }
  return tubes(paths, 0.0021, 0.0012, 3);
}
/* combed hair made of thin flat locks. len: length on top, short: length at the sides, lift: how much it stands up,
   comb: [to the side, up, forwards], mess: how untidy, low: where it starts at the sides, bend: how much the tips fall over */
function lockGeo(P, f, o) {
  const {
      n = 900,
      len = 0.035,
      short = 0.012,
      lift = 0.6,
      comb = [0.6, 0, 0.3],
      mess = 0.25,
      low = 0.035,
      wide = 0.0022,
    } = o,
    { bend = 0.5, front = 0, part = null } = o,
    S = surface(P),
    r = rnd('locks'),
    pos = [],
    nor = [],
    uv = [],
    idx = [],
    v = (a) => new THREE.Vector3(...a);
  for (let k = 0, made = 0; k < n * 4 && made < n; k++) {
    const up = r() * 1.05 - 0.05,
      a = r() * Math.PI * 2,
      q = Math.sqrt(Math.max(0, 1 - up * up)),
      d = v([Math.sin(a) * q, up, Math.cos(a) * q]),
      s = v(S(d.x, d.y, d.z)),
      edge = Math.max(low, f(Math.abs(s.x), s.z) + 0.001);
    if (s.y < edge) continue;
    made++;
    const near = ramp(0.03, 0.045, s.z) * ramp(0.062, 0.05, Math.abs(s.x)), // the front row is as long as the top
      high = Math.max(ramp(edge, edge + 0.035, s.y), near * 0.85),
      long = lerp(short, len, high) * (0.75 + r() * 0.5) * (1 + front * ramp(0.02, 0.08, s.z)),
      cs = part === null ? comb[0] : comb[0] * (s.x < part ? -0.7 : 1),
      c = v([cs + (r() * 2 - 1) * mess, comb[1] + (r() * 2 - 1) * mess, comb[2] + (r() * 2 - 1) * mess]);
    c.lerp(v([0, -0.8, -0.55 + (r() - 0.5) * mess]), 1 - ramp(0.25, 0.8, high)); // the sides lie down and back
    const nape = ramp(-0.02, -0.065, s.z) * ramp(0.1, 0.06, s.y); // the back of the head: straight down
    c.lerp(v([0, -1, 0]), nape);
    c.addScaledVector(d, -c.dot(d)); // along the scalp
    const flat = 1 - 0.75 * ramp(0.04, 0.068, Math.abs(s.x)); // no hair sticking out sideways
    const dir = d
        .clone()
        .multiplyScalar(lift * lerp(0.25, 1, high) * flat * (1 - 0.8 * nape))
        .add(c)
        .normalize(),
      p = s.clone().addScaledVector(d, -0.001),
      N = 4,
      base = pos.length / 3,
      w = wide * (0.7 + r() * 0.6),
      shade = 0.65 + r() * 0.5;
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        out = v([p.x, p.y - 0.02, p.z - 0.01]).normalize(),
        side = dir.clone().cross(out).normalize(),
        ww = w * (t < 0.5 ? 1 : lerp(1, 0.15, (t - 0.5) * 2)),
        nn = out.clone().addScaledVector(dir, 0.25).normalize();
      for (const e of [-1, 1]) {
        pos.push(p.x + side.x * ww * e, p.y + side.y * ww * e, p.z + side.z * ww * e);
        nor.push(nn.x + side.x * 0.45 * e, nn.y + side.y * 0.45 * e, nn.z + side.z * 0.45 * e);
        const g = shade * lerp(0.55, 1.15, t);
        uv.push(g, g, g);
      }
      if (i) {
        const b = base + i * 2;
        idx.push(b - 2, b - 1, b, b, b - 1, b + 1);
      }
      p.addScaledVector(dir, long / N);
      dir.addScaledVector(out, (-bend * (2 - flat + nape)) / N).normalize();
      // stay outside the head
      const h = v(S(p.x, p.y - 0.02, p.z - 0.01)),
        have = Math.hypot(p.x, p.y - 0.02, p.z - 0.01),
        need = Math.hypot(h.x, h.y - 0.02, h.z - 0.01) + 0.0025;
      if (have < need)
        p.set((p.x * need) / have, 0.02 + ((p.y - 0.02) * need) / have, 0.01 + ((p.z - 0.01) * need) / have);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return g;
}
// short beard hairs that stand off the skin, growing down and forwards. o: { n, len }
function beardGeo(P, b, { n = 1500, len = 0.007, wide = 0.0009 }) {
  const { v, i: I } = HD.head,
    r = rnd('beard'),
    T = [],
    pos = [],
    nor = [],
    col = [],
    idx = [];
  let area = 0;
  const at = (A, k) => new THREE.Vector3(A[k * 3], A[k * 3 + 1], A[k * 3 + 2]);
  for (let t = 0; t < I.length; t += 3) {
    const k = [v[I[t]], v[I[t + 1]], v[I[t + 2]]],
      m = [0, 1, 2].map((c) => (HD.pos[k[0] * 3 + c] + HD.pos[k[1] * 3 + c] + HD.pos[k[2] * 3 + c]) / 3);
    if (beardAt(b, Math.abs(m[0]), m[1], m[2], 0.5) < 0.25) continue;
    const [a, q, c] = k.map((e) => at(P, e)),
      nn = q.clone().sub(a).cross(c.clone().sub(a)),
      s = nn.length();
    if (s < 1e-9) continue;
    area += s;
    T.push({ a, q, c, n: nn.divideScalar(s), k, sum: area });
  }
  for (let k = 0, j = 0; k < n && T.length; k++) {
    const want = ((k + r()) / n) * area;
    while (j < T.length - 1 && T[j].sum < want) j++;
    const t = T[j];
    let u = r(),
      w = r();
    if (u + w > 1) [u, w] = [1 - u, 1 - w];
    const mix = (a, q, c) =>
        a
          .clone()
          .multiplyScalar(1 - u - w)
          .addScaledVector(q, u)
          .addScaledVector(c, w),
      o = mix(...t.k.map((e) => at(HD.pos, e))),
      thick = beardAt(b, Math.abs(o.x), o.y, o.z, r());
    // on the cheeks the painted beard is enough; hairs stand out along the jaw, chin and lip
    if (thick < 0.2 + r() * 0.35 || (Math.abs(o.x) > 0.034 && r() > ramp(-0.035, -0.075, o.y))) continue;
    const p = mix(t.a, t.q, t.c),
      chin = ramp(-0.06, -0.09, o.y) * ramp(0.05, 0.02, Math.abs(o.x)),
      long = len * (0.45 + 0.75 * chin) * (0.7 + r() * 0.6) * thick,
      dir = t.n
        .clone()
        .multiplyScalar(0.45)
        .add(new THREE.Vector3(o.x * 3 + (r() - 0.5) * 0.5, -1, 0.15 + (r() - 0.5) * 0.4))
        .normalize(),
      side = dir.clone().cross(t.n).normalize(),
      base = pos.length / 3,
      sh = 0.8 + r() * 0.5;
    for (const [f, g] of [
      [0, 1],
      [0.6, 0.8],
      [1, 0.15],
    ])
      for (const e of [-1, 1]) {
        const z = f * long;
        pos.push(
          p.x + dir.x * z + side.x * wide * g * e,
          p.y + dir.y * z + side.y * wide * g * e,
          p.z + dir.z * z + side.z * wide * g * e,
        );
        nor.push(t.n.x + side.x * 0.4 * e, t.n.y + side.y * 0.4 * e, t.n.z + side.z * 0.4 * e);
        col.push(sh, sh, sh);
      }
    idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3, base + 2, base + 3, base + 4);
    idx.push(base + 4, base + 3, base + 5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return g;
}
// longer hair combed over from a parting on one side, down to the top of the ears
function sweepGeo(P, n = 560) {
  const S = surface(P),
    r = rnd('sweep'),
    paths = [];
  for (let k = 0; k < n; k++) {
    const right = k % 4 !== 0,
      psi = lerp(-1.75, 1.2, r()), // from the back of the head to the forehead
      part = -0.5 + r() * 0.06,
      end = right ? 1.62 : -1.55,
      lift = 0.005 + r() * 0.009,
      L = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        f = lerp(part, end, t),
        a = psi - 0.32 * t * Math.max(0, psi) + Math.sin(t * 5 + k) * 0.035,
        d = [Math.sin(f), Math.cos(f) * Math.cos(a), Math.cos(f) * Math.sin(a)],
        s = S(...d);
      if (s[1] < (s[2] > 0.035 ? 0.056 : s[2] > -0.03 ? 0.022 : -0.045) + r() * 0.006) break;
      const o = lift * (0.45 + 0.55 * Math.sin(Math.min(1, t * 1.6 + 0.15) * 2.4)),
        q = Math.hypot(...d);
      L.push([s[0] + (d[0] / q) * o, s[1] + (d[1] / q) * o, s[2] + (d[2] / q) * o]);
    }
    if (L.length > 2) paths.push(L);
  }
  return tubes(paths, n < 500 ? 0.0027 : 0.002, 0.001, 3);
}
/* haircuts that are painted on or made of tubes; the others are in AUTO below */
const CUTS = {
  0: { scalp: 0 },
  t: { tube: dreadGeo },
  w: { tube: rowGeo },
  h: { fluff: { h: 0.032, layers: 12, strip: 0.022, rep: 5 } },
  o: { scalp: 0, sides: true },
  i: { scalp: 0.25, patch: true },
};

// where on the head each pixel of the skin picture is, to paint a star's own hairline, eyebrows and lips
const lipsOf = (tone) => (tone < 5 ? [0.88, 0.87, 0.85] : [0.94, 0.84, 0.83]);
const SLICK = { dots: true, h: 0.0035, layers: 5, rep: 2.4, lean: [0, 0, -1.6] };
// haircut by style letter: fade = [where the short sides end, where the hair is at full length], side = how dark the sides are
const AUTO = {
  z: { side: 0.5, top: 0.6, fade: [0, 0.06], cut: {} },
  u: { side: 0.55, fade: [0.01, 0.06], cut: { fluff: { dots: true, h: 0.0022, layers: 4, rep: 3 } } },
  s: {
    side: 0.6,
    fade: [0.03, 0.065],
    cut: { fluff: { dots: true, h: 0.0085, layers: 8, rep: 2.4, lean: [0.5, 0.1, -0.5], front: 0.35 } },
  },
  q: {
    side: 0.5,
    fade: [0.035, 0.07],
    cut: { fluff: { dots: true, h: 0.012, layers: 9, rep: 2.4, lean: [0.1, 0.3, -0.7], front: 0.8 } },
  },
  f: {
    side: 1,
    line: 0.064,
    fade: [-0.09, -0.06],
    cut: { sweep: 340, fluff: { dots: true, h: 0.006, layers: 5, rep: 1.7, lean: [0.6, 0, -0.2] } },
  },
  c: {
    side: 0.75,
    fade: [0, 0.045],
    cut: { fluff: { h: 0.009, layers: 7, rep: 2.6 }, coils: { n: 230, len: 0.017, low: 0.056, r: 0.0036 } },
  },
  a: { side: 1, fade: [-0.09, -0.08], cut: { fluff: { h: 0.036, layers: 13, round: 0.6, rep: 2.6 } } },
  m: {
    side: 1,
    fade: [-0.09, -0.08],
    cut: { fluff: SLICK, sweep: 'back', tail: { n: 220, wave: 0.25, r: 0.0022, wide: 1.5 } },
  },
  p: {
    side: 1,
    fade: [-0.09, -0.08],
    cut: { fluff: SLICK, sweep: 'back', tail: { n: 90, wave: 0.3, r: 0.002, wide: 0.22, top: 0.3 } },
  },
  n: { side: 1, fade: [-0.09, -0.08], cut: { fluff: SLICK, sweep: 'back', bun: 0.028 } },
  v: {
    side: 0.6,
    line: 0.09,
    corner: 0.02,
    fade: [0.02, 0.06],
    cut: { fluff: { dots: true, h: 0.006, layers: 6, rep: 2.6, lean: [0.2, 0, -0.5] } },
  },
  t: { side: 0.95, fade: [-0.09, -0.08], cut: CUTS.t },
  w: { side: 0.6, fade: [-0.09, -0.08], cut: CUTS.w },
  h: { side: 0.4, fade: [0, 0.03], cut: CUTS.h },
  0: { bare: true, cut: {} },
  o: { bare: true, cut: CUTS.o },
  i: { bare: true, cut: CUTS.i },
};
// everything about a player's hair, eyebrows and lips. Eyebrows and hairlines differ a little from player to player
const AUTOS = {};
function detailOf(V, id) {
  const star = STAR_LOOKS[id];
  if (star && !star.auto) return { shave: 0.6, ...star };
  const key = id + '|' + V.named;
  if (AUTOS[key]) return AUTOS[key];
  const A = AUTO[V.st],
    r = rnd('hair' + id),
    d = () => r() * 2 - 1,
    fair = 'yewl'.includes(V.hairKey) || V.hairKey === 'r',
    up = d() * 0.0008;
  // the most famous players have combed hair made of locks, and beards with real hairs
  const top = SCULPTS[id],
    how = (star && star.do) || (top && !(star && star.cut) && { s: 'crop', f: 'side', q: 'quiff', v: 'thin' }[V.st]),
    cut = how
      ? { ...HAIRDOS[how], cut: { ...HAIRDOS[how].cut, locks: { ...HAIRDOS[how].cut.locks, ...star?.locks } } }
      : {},
    hairs = top && (star?.beard ?? V.beard) > 0.8 ? { hairs: { n: 1500, len: 0.007, wide: 0.0011 } } : {};
  return (AUTOS[key] = {
    line: 0.068 + d() * 0.0035,
    corner: 0.004 + r() * 0.005,
    ...A,
    brow: {
      at: [
        [0.0135 + d() * 0.0012, 0.0195 + up + d() * 0.0008],
        [0.041 + d() * 0.002, 0.0235 + up + d() * 0.0013],
        [0.0565, 0.0185 + up + d() * 0.001],
      ],
      w: 0.004 + d() * 0.0006,
      a: fair ? 0.7 : 0.88,
    },
    lips: lipsOf(V.tone),
    ...cut,
    ...hairs,
    shave: V.beard ? 0 : (V.asia ? 0.25 : V.tone < 5 ? 0.75 : 0.4) * (0.5 + r() * 0.5),
    ...star,
  });
}
let PM = null;
function posMap(w, h) {
  if (PM) return PM;
  const { v, uv, i: I } = HD.head,
    A = new Float32Array(w * h * 3).fill(9);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]],
      [ax, ay, bx, by, cx, cy] = [a, b, c].flatMap((q) => [uv[q * 2] * w, (1 - uv[q * 2 + 1]) * h]),
      den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-9) continue;
    const y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)) + 1),
      x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)) + 1);
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1); y <= y1; y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1); x <= x1; x++) {
        const l = ((by - cy) * (x + 0.5 - cx) + (cx - bx) * (y + 0.5 - cy)) / den,
          m = ((cy - ay) * (x + 0.5 - cx) + (ax - cx) * (y + 0.5 - cy)) / den,
          n = 1 - l - m;
        if (l < -0.1 || m < -0.1 || n < -0.1) continue;
        for (let k = 0; k < 3; k++)
          A[(y * w + x) * 3 + k] = l * HD.pos[v[a] * 3 + k] + m * HD.pos[v[b] * 3 + k] + n * HD.pos[v[c] * 3 + k];
      }
  }
  return (PM = A);
}
// soft shading that makes the skin look less like plastic: eye sockets, sides of the nose, under the lip, shaved-beard shadow
function paintSkin(d, o, x, y, z, nz, D) {
  let dark = 0;
  const spot = (cx, cy, rx, ry, a) => {
    const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (q < 1) dark += a * (1 - q) ** 2;
  };
  if (z > 0.03) {
    spot(0.021, 0.012, 0.013, 0.013, 0.2); // inner corner of the eye
    spot(0.033, -0.006, 0.02, 0.008, 0.13); // under the eye
    spot(0.0165, -0.03, 0.007, 0.01, 0.16); // beside the nostril
    spot(0.029, -0.047, 0.008, 0.02, 0.1); // fold from the nose to the mouth
    spot(0, -0.0785, 0.018, 0.006, 0.18); // under the lower lip
    spot(0, -0.0475, 0.0045, 0.008, 0.08);
  }
  dark += 0.12 * ramp(0.05, 0.078, x) * ramp(-0.03, 0.02, z); // temples and the sides of the cheeks
  const shave =
    D.shave * ramp(-0.028, -0.05, y + Math.max(0, x - 0.03) * -0.5) * ramp(-0.02, 0.02, z) * ramp(-0.125, -0.1, y);
  const m = 1 - dark - (nz - 0.5) * 0.035;
  d[o] *= m * (1 - shave * 0.2);
  d[o + 1] *= m * (1 - dark * 0.12) * (1 - shave * 0.14);
  d[o + 2] *= m * (1 - dark * 0.12) * (1 - shave * 0.09);
  // a little more red on the nose, cheeks and ears
  const red =
    z > 0.03
      ? Math.exp(-(((x - 0.043) / 0.018) ** 2) - ((y + 0.025) / 0.016) ** 2) +
        Math.exp(-((x / 0.012) ** 2) - ((y + 0.022) / 0.014) ** 2)
      : x > 0.08
        ? 0.8
        : 0;
  d[o + 1] *= 1 - red * 0.045;
  d[o + 2] *= 1 - red * 0.045;
}
// how thick the beard is at a place on the face, 0 to 1. b: full beard, chin (goatee) and lip (moustache)
function beardAt(b, x, y, z, nz) {
  const j = (nz - 0.5) * 0.008,
    mouth = (x / 0.0275) ** 2 + ((y + 0.0632) / 0.0112) ** 2,
    off = ramp(0.95, 1.3, mouth + j * 20), // not on the lips
    low = 1 - ramp(-0.098, -0.118, y + j) * 0.95,
    cheek = lerp(-0.06, -0.018, ramp(0.026, 0.07, x)),
    side = ramp(0.006, -0.008, y + j - cheek) * ramp(0.028, 0.036, x + j * 0.5),
    burn = ramp(0.062, 0.069, x) * ramp(0.02, 0, y) * ramp(-0.002, 0.008, z),
    chin = ramp(0.04, 0.032, x) * ramp(-0.068, -0.078, y + j * 0.6),
    lip =
      ramp(0.034, 0.027, x) *
      ramp(-0.0405, -0.0455, y + j * 0.4) *
      ramp(-0.07, -0.06, y) *
      lerp(0.75, 1, ramp(0.002, 0.007, x)),
    link = ramp(0.024, 0.029, x) * ramp(0.04, 0.034, x) * ramp(-0.052, -0.058, y);
  const face = z > -0.012 ? 1 : ramp(-0.03, -0.012, z);
  return (
    Math.max(
      b.full * Math.max(side * 0.95, burn * 0.8, chin, lip * 0.9, link * 0.9),
      b.chin * Math.max(ramp(0.03, 0.022, x) * ramp(-0.07, -0.078, y), link * 0.8),
      Math.max(b.lip, b.chin * 0.9) * lip,
    ) *
    off *
    low *
    face
  );
}
function paintStar(g, w, h, D, hair, browC, beard) {
  const A = posMap(w, h),
    im = g.getImageData(0, 0, w, h),
    d = im.data,
    r = rnd('star'),
    hairy = beard.full || beard.chin || beard.lip,
    line = starLine(D.line, D.corner),
    B = D.brow;
  const mix = (o, c, a) => {
    for (let k = 0; k < 3; k++) d[o + k] = lerp(d[o + k], c[k], a);
  };
  for (let i = 0; i < w * h; i++) {
    const x = Math.abs(A[i * 3]),
      y = A[i * 3 + 1],
      z = A[i * 3 + 2],
      o = i * 4,
      nz = r();
    if (y > 5) continue;
    paintSkin(d, o, x, y, z, nz, D);
    if (hairy && z > -0.03 && y < 0.02 && x < 0.0765) {
      const a = beardAt(beard, x, y, z, nz);
      if (a > 0.01) {
        // short hairs that grow downwards, a bit uneven
        const hairs = 0.8 + 0.2 * Math.sin(x * 4200 + Math.sin(y * 900) * 2.5) * Math.sin(y * 1700 + x * 1300);
        mix(o, beard.c, clamp(a * hairs * (0.62 + 0.5 * r()), 0, 0.96));
      }
    }
    const ear = x > 0.0765 && z > -0.035 && z < 0.028 && y > -0.045 && y < 0.035;
    if (!ear && !D.bare) {
      // hair shaved close at the sides, getting thicker towards the top
      const a = ramp(-0.003, 0.004, y - line(x, z) + (nz - 0.5) * 0.007);
      if (a > 0)
        mix(
          o,
          hair,
          a *
            (D.tuft && !(z > 0.03 + x * 0.3)
              ? 0.16
              : lerp(D.side, D.top || 1, ramp(D.fade[0] - 0.045, D.fade[0] + 0.004, y))) *
            (0.8 + 0.2 * nz),
        );
    }
    if (z > 0.03 && y > 0.005 && y < 0.06) {
      // eyebrows: from the nose outwards, [x, y] of the inner end, the bend and the outer end
      const [a, b, c] = B.at;
      if (x > a[0] - 0.003 && x < c[0]) {
        const out = x > b[0],
          t = out ? (x - b[0]) / (c[0] - b[0]) : (x - a[0]) / (b[0] - a[0]),
          my = out ? lerp(b[1], c[1], t * t * 0.6 + t * 0.4) : lerp(a[1], b[1], t),
          th = B.w * (out ? lerp(1, 0.3, t) : lerp(0.95, 1, clamp(t, 0, 1))),
          k = 1 - ramp(0.55, 1.15, Math.abs(y - my) / th),
          hairs = 0.72 + 0.28 * Math.sin((x * 1.2 + (y - my) * (out ? -0.6 : 1.4)) * 5200 + nz * 2);
        mix(o, browC, k * ramp(a[0] - 0.003, a[0] + 0.004, x) * hairs * B.a);
      }
    }
    if (z > 0.035 && y > 0 && y < 0.03) {
      // the upper eyelid is darker at its edge
      const e = Math.hypot((x - 0.032) / 1.55, y - 0.008);
      mix(o, browC, 0.5 * (1 - ramp(0.0072, 0.0092, e)) * ramp(0.007, 0.011, y));
    }
    if (z > 0.05) {
      const q = (x / 0.0275) ** 2 + ((y + 0.0632) / 0.0115) ** 2;
      if (q < 1.3) {
        const a = 1 - ramp(0.75, 1.2, q);
        for (let k = 0; k < 3; k++) d[o + k] *= lerp(1, D.lips[k], a);
      }
    }
  }
  g.putImageData(im, 0, 0);
}
/* skin with beard, stubble and scalp hair painted on */
const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
function skinTex(V, hair, D) {
  const im = IMG[V.asia ? 'skin-c.jpg' : V.tone >= 5 ? 'skin-b.jpg' : 'skin-a.jpg'],
    c = document.createElement('canvas'),
    t = document.createElement('canvas');
  c.width = t.width = im.width;
  c.height = t.height = im.height;
  const g = c.getContext('2d'),
    q = t.getContext('2d');
  g.drawImage(im, 0, 0);
  // the skin picture is coloured by the material, so paint hair in the colour that gives the right result after that
  const s = lin(V.skin),
    h = lin(hair),
    col = new THREE.Color(
      clamp((h.r / s.r) * 0.5, 0, 1),
      clamp((h.g / s.g) * 0.5, 0, 1),
      clamp((h.b / s.b) * 0.5, 0, 1),
    ).convertLinearToSRGB(),
    css = '#' + col.getHexString();
  const paint = (mask, alpha, cut) => {
    if (!(alpha > 0)) return;
    q.globalCompositeOperation = 'source-over';
    q.clearRect(0, 0, t.width, t.height);
    q.drawImage(IMG[`m-${mask}.webp`], 0, 0, t.width, t.height);
    if (cut) cut(q);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = css;
    q.fillRect(0, 0, t.width, t.height);
    g.globalAlpha = alpha;
    g.drawImage(t, 0, 0);
    g.globalAlpha = 1;
  };
  const C = (D.bare && CUTS[V.st]) || { scalp: 0 };
  paint('scalp', C.scalp);
  if (C.patch)
    for (let i = 0; i < 2; i++)
      paint('scalp', 1, (q2) => {
        q2.globalCompositeOperation = 'destination-in';
        q2.beginPath();
        q2.ellipse(t.width * 0.3, t.height * 0.5, t.width * 0.075, t.height * 0.06, 0, 0, Math.PI * 2);
        q2.fill();
      });
  if (C.sides)
    paint('scalp', 0.75, (q2) => {
      // bald on top: rub out the crown, which is at the left edge of the picture
      q2.globalCompositeOperation = 'destination-out';
      const W = t.width,
        H = t.height;
      for (const [x, y] of [
        [0.02, 0.32],
        [0.02, 0.68],
        [0.3, 0.5],
      ]) {
        const gr = q2.createRadialGradient(x * W, y * H, 0, x * W, y * H, W * 0.42);
        gr.addColorStop(0, '#000');
        gr.addColorStop(0.75, '#000');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        q2.fillStyle = gr;
        q2.fillRect(0, 0, W, H);
      }
    });
  const rgb = (hex) => {
    const u = lin(hex),
      q2 = new THREE.Color(...['r', 'g', 'b'].map((k) => clamp((u[k] / s[k]) * 0.5, 0, 1))).convertLinearToSRGB();
    return [q2.r * 255, q2.g * 255, q2.b * 255];
  };
  const fairBrow = { w: 0x6b5128, y: 0x8a6a35, e: 0x14100d }[V.hairKey];
  paintStar(
    g,
    c.width,
    c.height,
    D,
    rgb(hair),
    rgb(D.browC || (V.tone < 4 && fairBrow) || (V.hairKey === 'w' ? 0x1d1815 : hair)),
    {
      full: D.beard ?? (V.beard > 0.8 ? 0.95 : V.beard > 0.5 ? 0.7 : V.beard > 0 ? 0.38 : 0),
      chin: (D.goat ?? V.goat) ? 0.88 : 0,
      lip: V.mou ? 0.9 : 0,
      c: rgb(D.beardC || (V.hairKey === 'w' && V.tone > 3 ? 0x1d1815 : hair)),
    },
  );
  const tx = new THREE.CanvasTexture(c);
  tx.encoding = THREE.sRGBEncoding;
  tx.anisotropy = 4;
  return tx;
}
const tex = (f) => {
  if (!TEX[f]) {
    TEX[f] = new THREE.Texture(IMG[f]);
    TEX[f].encoding = THREE.sRGBEncoding;
    TEX[f].anisotropy = 4;
    TEX[f].needsUpdate = true;
  }
  return TEX[f];
};
const mat = (o) => {
  const m = new THREE.MeshStandardMaterial(o);
  m.userData.lin = true;
  return m;
};
const EYE_MAT = {};
const eyeMat = (k) =>
  (EYE_MAT[k] =
    EYE_MAT[k] ||
    (k === 'dark'
      ? mat({ map: tex('eye-brownlight.jpg'), color: 0x9a8478, roughness: 0.18 })
      : mat({ map: tex(`eye-${k}.jpg`), color: k === 'blue' ? 0xc0a68c : 0xc4b8ac, roughness: 0.18 })));
// cut-out materials must write full alpha, or the card pictures get see-through hair
const solidAlpha = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <dithering_fragment>',
    '#include <dithering_fragment>\n  gl_FragColor.a = 1.0;',
  );
};
const hairMat = (hex) => mat({ color: lin(hex).multiplyScalar(0.85), roughness: 0.85 });
// thin flat hairs: hardly any shine, or dark hair looks grey
const strandMat = (hex, k) => {
  const c = lin(hex),
    grey = (c.r + c.g + c.b) / 3;
  c.lerp(new THREE.Color(grey, grey, grey), 0.22);
  k *= lerp(1, 0.62, ramp(0.02, 0.14, grey)); // fair hair is bright enough already
  const m = new THREE.MeshPhongMaterial({
    color: c.multiplyScalar(k),
    specular: 0x15110e,
    shininess: 14,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  m.userData.lin = true;
  return m;
};
// parts of the head shell that fade in and out with vertex alpha
const shellMat = (o) => {
  const m = mat({ vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, ...o });
  if (!o.transparent) m.onBeforeCompile = solidAlpha;
  return m;
};

// heads are shared by everyone with the same look, and freed when nobody wears them any more
const POOL = new Map();
function makeHead(V, id) {
  const W = faceOf(id, V),
    P = shapeVerts(W, id),
    D = detailOf(V, id),
    C = D.cut,
    out = [],
    add = (g, m) => out.push([g, m]);
  const s = lin(V.skin);
  const skin = skinTex(V, V.hair, D);
  add(
    headGeo(P),
    mat({
      map: skin,
      bumpMap: skin, // pores and hairs catch the light
      bumpScale: 0.0012,
      color: new THREE.Color(s.r * 2, s.g * 2, s.b * 2),
      roughness: 0.62,
    }),
  );
  add(
    pieceGeo(P, 'eyes'),
    eyeMat(
      (STAR_LOOKS[id]?.blue ?? V.blue)
        ? 'blue'
        : V.tone < 4 && !STAR_LOOKS[id] && rnd('eye' + id)() < 0.3
          ? 'brownlight'
          : 'dark',
    ),
  );
  if (W.part || W.open) add(pieceGeo(P, 'teeth'), mat({ color: lin(0xf3eee4), roughness: 0.25 }));
  if (C.fluff && !V.guard)
    add(
      fluff(P, { ...C.fluff, line: starLine(D.line, D.corner), fade: D.fade }),
      shellMat({ map: C.fluff.dots ? dotTex() : curlTex(), color: lin(V.hair).multiplyScalar(2.2), roughness: 0.8 }),
    );
  const cloth = (color, o = {}) => mat({ color: lin(color), roughness: 0.7, side: THREE.DoubleSide, ...o }),
    puff = C.sweep && C.sweep !== 'back' ? 0.017 : C.fluff ? C.fluff.h * 0.5 + 0.004 : C.tube ? 0.017 : 0.004; // room for the hair
  if (D.band) add(strip(P, ...D.band.at, puff, -Math.PI, Math.PI, D.band.tilt), cloth(D.band.color));
  else if (V.band) add(strip(P, 0.072, 0.086, puff, -Math.PI, Math.PI, -0.03), cloth(0xf2f2f2));
  if (C.tail) add(curlTail(P, C.tail === true ? {} : C.tail), hairMat(V.hair));
  if (V.mask)
    add(
      shell(P, 0.003, (x, y, z) =>
        Math.min(
          y + 0.02 + Math.abs(x) * 0.1,
          0.04 - y,
          z - 0.035,
          (Math.hypot((Math.abs(x) - 0.032) / 1.7, y - 0.008) - 0.0105) * 1.4,
        ),
      ),
      shellMat({ color: lin(0x050506), roughness: 0.35 }),
    );
  if (V.goggles) {
    add(
      strip(P, -0.012, 0.027, 0.011, -1.15, 1.15),
      cloth(0x5a2408, { transparent: true, opacity: 0.6, roughness: 0.08 }),
    );
    for (const [a, b] of [
      [0.026, 0.031],
      [-0.016, -0.011],
    ])
      add(strip(P, a, b, 0.012, -1.15, 1.15), cloth(0x0c0c0e, { roughness: 0.3 }));
    add(strip(P, 0.002, 0.014, puff, 1.1, Math.PI * 2 - 1.1), cloth(0x111111));
  }
  if (V.guard)
    add(
      shell(P, 0.011, (x, y, z) => Math.max(y - 0.058, Math.min(0.02 - z, y - 0.035), Math.min(-0.045 - z, y + 0.045))),
      shellMat({ color: lin(0x14161c), roughness: 0.85 }),
    );
  if (C.tube) add(C.tube(P), hairMat(V.hair));
  if (C.coils) add(coilGeo(P, C.coils), hairMat(V.hair));
  if (C.sweep)
    add(
      C.sweep === 'back' ? backGeo(P, starLine(D.line, D.corner)) : sweepGeo(P, C.sweep === true ? 560 : C.sweep),
      hairMat(V.hair),
    );
  if (D.hairs)
    add(beardGeo(P, { full: 1, chin: 0, lip: 0, ...D.hairs.on }, D.hairs), strandMat(D.beardC || V.hair, 1.3));
  if (C.locks) add(lockGeo(P, starLine(D.line, D.corner), C.locks), strandMat(V.hair, 1.7));
  if (C.bun) add(bunGeo(P, C.bun), hairMat(V.hair));
  return out;
}
function release(L) {
  if (!L.real) return;
  const { key, grp } = L.real;
  if (grp.parent) grp.parent.remove(grp);
  const e = POOL.get(key);
  if (e && --e.n <= 0) {
    POOL.delete(key);
    for (const [g, m] of e.parts) {
      g.dispose();
      if (Object.values(EYE_MAT).includes(m)) continue;
      if (m.map && !Object.values(TEX).includes(m.map)) m.map.dispose();
      m.dispose();
    }
  }
  L.real = null;
}
// put a real head on a player (L is his look). V: tone, skin, hair, hairKey, st, beard, mou, goat, blue, asia. Returns false if not possible yet
function wearHead(L, V, id) {
  const ok = !!(HD && V && AUTO[V.st]);
  if (!ok) {
    release(L);
    for (const o of L.simple) o.visible = true;
    return false;
  }
  const key = [id, V.named].join('|');
  if (!L.real || L.real.key !== key) {
    let e = POOL.get(key);
    if (!e) POOL.set(key, (e = { n: 0, parts: makeHead(V, id) }));
    e.n++;
    release(L);
    const grp = new THREE.Group();
    e.parts.forEach(([g, m], i) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = i === 0;
      grp.add(o);
    });
    L.head.add(grp);
    L.real = { key, grp };
  }
  for (const o of L.simple) o.visible = false;
  return true;
}
loadHeads().catch((e) => console.warn('Real heads could not load, using the simple ones.', e));

const realReady = () => !!HD;

export { realReady, release, wearHead, whenReal };
