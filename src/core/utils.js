import { ACC, sha256 } from '../game.js';

const AK = (k) => (ACC ? k + '@' + ACC : k);
const pwHash = (u, pw) => sha256('fcfifa|' + u + '|' + pw);
const FL = 50,
  FW = 32,
  GW = 5,
  GH = 2.7,
  BR = 0.17, // 34 cm across: bigger than a real ball (22 cm), so it can be seen from the match camera
  G = 20;
const DIFF = {
  easy: { spd: 0.86, tackle: 0.7, acc: 0.5, save: -0.12 },
  normal: { spd: 0.96, tackle: 1.3, acc: 0.72, save: 0 },
  hard: { spd: 1.05, tackle: 2.1, acc: 0.9, save: 0.1 },
};
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const lerpAngle = (a, b, t) => {
  let d = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  return a + d * t;
};
const dxz = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export { $, AK, BR, DIFF, FL, FW, G, GH, GW, clamp, dxz, lerpAngle, pwHash, rand };
