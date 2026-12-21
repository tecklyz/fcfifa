import * as THREE from 'three';
import { clamp } from '../game.js';

const all = [];
const skinTones = [0xeec3a0, 0xe6b896, 0xd29f7a, 0xb07a55, 0x8a5a3c, 0x6a4128, 0x4a2c1a];
const hairCols = [0x1a120c, 0x2b1b10, 0x0c0b0a, 0x5a3a1f, 0x8b6a3e, 0xc8a368, 0x3a2618];
const eyeCols = ['#3b2a1c', '#4a3423', '#2a1c12', '#3e5a6e', '#4f6b3a', '#5a4630'];
const pick = (a) => a[(Math.random() * a.length) | 0];
const lerp = (a, b, t) => a + (b - a) * t;
const V2 = (x, y) => new THREE.Vector2(x, y);
const gb = (d, s) => Math.exp((-d * d) / (2 * s * s));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function warp(geo, mod) {
  const a = geo.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const v = mod(a.getX(i), a.getY(i), a.getZ(i));
    a.setXYZ(i, v[0], v[1], v[2]);
  }
  geo.computeVertexNormals();
  return geo;
}
function lathe(pts, segs, mod) {
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => V2(r, y)),
    segs,
  );
  g.rotateY(Math.PI);
  return mod ? warp(g, mod) : (g.computeVertexNormals(), g);
}

export { all, eyeCols, gb, hairCols, lathe, lerp, pick, skinTones, smooth, warp };
