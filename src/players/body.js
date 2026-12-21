import * as THREE from 'three';
import { GKM, KM, canvasTex, gb, headShape, lathe, smooth, warp } from '../game.js';

const irisCache = {};
function irisTex(col) {
  return (
    irisCache[col] ||
    (irisCache[col] = canvasTex(128, 64, (g) => {
      g.fillStyle = '#ece6dc';
      g.fillRect(0, 0, 128, 64);
      const gr = g.createRadialGradient(32, 32, 1, 32, 32, 9.5);
      gr.addColorStop(0, '#030303');
      gr.addColorStop(0.36, '#050404');
      gr.addColorStop(0.42, col);
      gr.addColorStop(0.9, col);
      gr.addColorStop(1, '#140e09');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(32, 32, 9.5, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.beginPath();
      g.arc(28.5, 28.5, 2.4, 0, 7);
      g.fill();
    }))
  );
}

const GEO = {
  shirt: lathe(
    [
      [0, -0.1],
      [0.162, -0.1],
      [0.165, -0.04],
      [0.155, 0.06],
      [0.152, 0.16],
      [0.172, 0.28],
      [0.19, 0.37],
      [0.2, 0.44],
      [0.198, 0.49],
      [0.18, 0.53],
      [0.13, 0.565],
      [0.08, 0.585],
      [0, 0.59],
    ],
    30,
    (x, y, z) => {
      if (z > 0) z += 0.028 * gb(y - 0.37, 0.055) * gb(Math.abs(x) - 0.095, 0.06);
      else z -= 0.018 * gb(y - 0.41, 0.07) * gb(Math.abs(x) - 0.1, 0.06);
      const sq = smooth(0.44, 0.56, y) * smooth(0.06, 0.16, Math.abs(x));
      return [x * 1.13, y - sq * 0.02, z * 0.6];
    },
  ),
  pelvis: lathe(
    [
      [0, -0.17],
      [0.16, -0.17],
      [0.178, -0.11],
      [0.182, -0.03],
      [0.172, 0.05],
      [0.162, 0.1],
      [0, 0.11],
    ],
    24,
    (x, y, z) => [x, y, z * 0.72],
  ),
  shortLeg: lathe(
    [
      [0.106, -0.25],
      [0.104, -0.2],
      [0.098, -0.1],
      [0.094, -0.02],
      [0.09, 0.03],
    ],
    18,
  ),
  thigh: lathe(
    [
      [0, -0.465],
      [0.056, -0.455],
      [0.06, -0.42],
      [0.068, -0.36],
      [0.078, -0.28],
      [0.087, -0.19],
      [0.091, -0.1],
      [0.09, -0.02],
      [0.084, 0.02],
      [0, 0.03],
    ],
    18,
    (x, y, z) => [x * 0.94, y, z > 0 ? z * (1 + 0.14 * gb(y + 0.24, 0.08)) : z * 0.96],
  ),
  kneecap: new THREE.SphereGeometry(0.036, 12, 8),
  shin: lathe(
    [
      [0, -0.45],
      [0.038, -0.44],
      [0.04, -0.4],
      [0.046, -0.3],
      [0.054, -0.2],
      [0.058, -0.12],
      [0.056, -0.05],
      [0.054, 0],
      [0, 0.02],
    ],
    16,
    (x, y, z) => [x, y, z < 0 ? z * (1 + 0.5 * gb(y + 0.13, 0.07)) : z * 0.86],
  ),
  sock: lathe(
    [
      [0, -0.455],
      [0.044, -0.445],
      [0.047, -0.4],
      [0.053, -0.3],
      [0.061, -0.2],
      [0.065, -0.13],
      [0.066, -0.11],
      [0, -0.105],
    ],
    16,
    (x, y, z) => [x, y, z < 0 ? z * (1 + 0.42 * gb(y + 0.13, 0.07)) : z * (0.9 + 0.18 * gb(y + 0.25, 0.07))],
  ),
  sockHem: new THREE.TorusGeometry(0.064, 0.006, 6, 20),
  upperArm: lathe(
    [
      [0, -0.31],
      [0.04, -0.3],
      [0.044, -0.27],
      [0.05, -0.2],
      [0.055, -0.13],
      [0.058, -0.07],
      [0.06, -0.02],
      [0.056, 0.03],
      [0, 0.05],
    ],
    14,
    (x, y, z) => [x * 0.9, y, z > 0 ? z * (1 + 0.3 * gb(y + 0.15, 0.05)) : z * (1 + 0.18 * gb(y + 0.1, 0.06))],
  ),
  sleeve: lathe(
    [
      [0.06, -0.16],
      [0.061, -0.12],
      [0.063, -0.05],
      [0.062, 0.01],
      [0.05, 0.045],
      [0, 0.06],
    ],
    18,
    (x, y, z) => [x * 0.95, y, z],
  ),
  trap: new THREE.SphereGeometry(1, 16, 10),
  delt: new THREE.SphereGeometry(0.064, 16, 12),
  elbow: new THREE.SphereGeometry(0.043, 10, 8),
  forearm: lathe(
    [
      [0, -0.27],
      [0.03, -0.26],
      [0.032, -0.23],
      [0.038, -0.17],
      [0.046, -0.09],
      [0.05, -0.04],
      [0.046, 0],
      [0, 0.02],
    ],
    14,
    (x, y, z) => [x * 0.95, y, z * 0.85],
  ),
  blob: new THREE.SphereGeometry(1, 12, 10),
  thumb: new THREE.CylinderGeometry(0.0085, 0.0072, 0.042, 8),
  neck: lathe(
    [
      [0, -0.05],
      [0.07, -0.05],
      [0.064, 0.02],
      [0.058, 0.08],
      [0.058, 0.13],
      [0, 0.14],
    ],
    16,
    (x, y, z) => [x, y, z * 0.95 + y * 0.12],
  ),
  collar: new THREE.TorusGeometry(0.07, 0.013, 8, 22),
  head: warp(new THREE.SphereGeometry(1, 64, 48), headShape),
  eye: new THREE.SphereGeometry(0.0125, 20, 14),
  lid: new THREE.SphereGeometry(0.0137, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.44),
  ear: warp(new THREE.SphereGeometry(1, 14, 10), (x, y, z) => [x * 0.011, y * 0.03, z * 0.02 * (1 + 0.25 * y)]),
  bun: new THREE.SphereGeometry(0.048, 14, 10),
  shoe: warp(new THREE.SphereGeometry(1, 22, 14), (x, y, z) => {
    const f = Math.max(0, z);
    return [
      x * 0.05 * (1 - 0.25 * f * f) * (z < 0 ? 0.92 : 1),
      (y > 0 ? y * 0.042 * (1 - 0.5 * f) : y * 0.022) - 0.042,
      z * 0.135 + 0.05,
    ];
  }),
  sole: warp(new THREE.SphereGeometry(1, 18, 8), (x, y, z) => [
    x * 0.053 * (1 - 0.2 * Math.max(0, z) ** 2),
    y * 0.008 - 0.064,
    z * 0.14 + 0.05,
  ]),
  number: new THREE.PlaneGeometry(0.2, 0.2),
  armband: new THREE.CylinderGeometry(0.069, 0.069, 0.05, 18, 1, true),
  pony: warp(new THREE.SphereGeometry(1, 12, 10), (x, y, z) => [
    x * 0.03 * (1 - 0.35 * Math.max(0, -y)),
    y * 0.1 - 0.075,
    z * 0.032,
  ]),
};
for (const set of [...KM, ...GKM]) {
  set.short.side = THREE.DoubleSide;
  set.sleeve.side = THREE.DoubleSide;
}
const numTexCache = {};
function numberTex(n, col, stroke) {
  const k = n + col + (stroke || '');
  return (
    numTexCache[k] ||
    (numTexCache[k] = canvasTex(128, 128, (g) => {
      g.font = '800 116px "Saira Condensed", "Arial Narrow", Impact, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (stroke) {
        g.lineWidth = 10;
        g.lineJoin = 'round';
        g.strokeStyle = stroke;
        g.strokeText(String(n), 64, 70);
      }
      g.fillStyle = col;
      g.fillText(String(n), 64, 70);
    }))
  );
}

export { GEO, irisTex, numTexCache, numberTex };
