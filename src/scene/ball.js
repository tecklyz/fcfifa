import * as THREE from 'three';
import { BR, clamp, renderer, scene } from '../game.js';

/* ---------- Ball ---------- */
// Stitched 32-panel ball: 12 pentagons and 20 hexagons, with recessed seams
const ballMaps = (() => {
  const lerp = (x, y, t) => x + (y - x) * t,
    smooth = (e0, e1, x) => {
      const t = clamp((x - e0) / (e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };
  const t = (1 + Math.sqrt(5)) / 2,
    V = [
      [-1, t, 0],
      [1, t, 0],
      [-1, -t, 0],
      [1, -t, 0],
      [0, -1, t],
      [0, 1, t],
      [0, -1, -t],
      [0, 1, -t],
      [t, 0, -1],
      [t, 0, 1],
      [-t, 0, -1],
      [-t, 0, 1],
    ].map((v) => {
      const l = Math.hypot(...v);
      return v.map((c) => c / l);
    });
  const F = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ].map((f) => {
    const c = [0, 1, 2].map((k) => f.reduce((s, i) => s + V[i][k], 0));
    const l = Math.hypot(...c);
    return c.map((x) => x / l);
  });
  const C = [...V.map((v) => [v, 1.08, 1]), ...F.map((v) => [v, 1, 0])];
  const W = 1024,
    H = 512,
    col = document.createElement('canvas'),
    bmp = document.createElement('canvas');
  col.width = bmp.width = W;
  col.height = bmp.height = H;
  const gc = col.getContext('2d'),
    gb2 = bmp.getContext('2d'),
    ci = gc.createImageData(W, H),
    bi = gb2.createImageData(W, H),
    cd = ci.data,
    bd = bi.data;
  for (let j = 0; j < H; j++) {
    const th = ((j + 0.5) / H) * Math.PI,
      y = Math.cos(th),
      sn = Math.sin(th);
    for (let i = 0; i < W; i++) {
      const ph = ((i + 0.5) / W) * Math.PI * 2,
        x = -Math.cos(ph) * sn,
        z = Math.sin(ph) * sn;
      let d1 = 9,
        d2 = 9,
        pent = 0;
      for (const [c, w, isP] of C) {
        const d = Math.acos(clamp(x * c[0] + y * c[1] + z * c[2], -1, 1)) * w;
        if (d < d1) {
          d2 = d1;
          d1 = d;
          pent = isP;
        } else if (d < d2) d2 = d;
      }
      const edge = d2 - d1,
        seam = 1 - smooth(0.008, 0.036, edge),
        k = (j * W + i) * 4,
        n = (Math.random() - 0.5) * 10;
      let r, g, b;
      if (pent) {
        r = g = b = 14;
      } else {
        r = g = b = 252;
      }
      r = lerp(r, 90, seam * 0.85) + n;
      g = lerp(g, 92, seam * 0.85) + n;
      b = lerp(b, 96, seam * 0.85) + n;
      cd[k] = r;
      cd[k + 1] = g;
      cd[k + 2] = b;
      cd[k + 3] = 255;
      const h = 255 * (1 - seam * 0.9) * (0.82 + 0.18 * smooth(0.03, 0.12, edge));
      bd[k] = bd[k + 1] = bd[k + 2] = h;
      bd[k + 3] = 255;
    }
  }
  gc.putImageData(ci, 0, 0);
  gb2.putImageData(bi, 0, 0);
  const map = new THREE.CanvasTexture(col);
  map.encoding = THREE.sRGBEncoding;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const bump = new THREE.CanvasTexture(bmp);
  return { map, bump };
})();
const ballMesh = new THREE.Mesh(
  new THREE.SphereGeometry(BR, 48, 32),
  new THREE.MeshPhysicalMaterial({
    map: ballMaps.map,
    bumpMap: ballMaps.bump,
    bumpScale: 0.45,
    // a little light of its own keeps the white panels white in the shade
    emissive: 0xffffff,
    emissiveMap: ballMaps.map,
    emissiveIntensity: 0.16,
    roughness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.35,
  }),
);
ballMesh.castShadow = true;
scene.add(ballMesh);
const ballBlob = new THREE.Mesh(
  new THREE.CircleGeometry(BR * 1.45, 24),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }),
);
ballBlob.rotation.x = -Math.PI / 2;
scene.add(ballBlob);
const ball = { pos: new THREE.Vector3(0, BR, 0), vel: new THREE.Vector3(), owner: null };

export { ball, ballBlob, ballMesh };
