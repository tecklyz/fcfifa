import * as THREE from 'three';
import { canvasTex, clamp, gb, hairRule, lerp, rand, smooth } from '../game.js';

/* Sculpted head: a unit sphere pushed into a skull, jaw, chin, cheekbones, brow, eye sockets, nose and lips. Front is +z. */
const HR = 0.112;
function headShape(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  x /= l;
  y /= l;
  z /= l;
  let X = x * 0.8,
    Y = y * 1.06,
    Z = z * 0.94;
  if (z < 0) Z *= 1 + 0.07 * -z;
  if (y < -0.05) {
    const t = Math.min(1, (-y - 0.05) / 0.95);
    X *= 1 - 0.34 * t * t;
  }
  const fz = Math.max(0, z);
  Z += 0.1 * gb(y + 0.8, 0.12) * gb(x, 0.22) * fz;
  X += Math.sign(x) * 0.05 * gb(y + 0.05, 0.12) * gb(Math.abs(x) - 0.62, 0.18) * fz;
  Z += 0.06 * gb(y - 0.2, 0.06) * gb(x, 0.4) * Math.max(0, z - 0.5);
  Z -= 0.07 * gb(y - 0.06, 0.075) * gb(Math.abs(x) - 0.33, 0.11) * fz;
  const nw = 0.055 + 0.05 * gb(y + 0.18, 0.06),
    nf = Math.pow(fz, 6);
  Z += nf * gb(x, nw) * (0.09 * gb(y + 0.01, 0.11) + 0.17 * gb(y + 0.17, 0.055));
  Z += 0.035 * gb(y + 0.42, 0.06) * gb(x, 0.2) * fz * fz;
  Z -= 0.012 * gb(y + 0.43, 0.012) * gb(x, 0.16) * fz;
  return [X * HR, Y * HR, Z * HR];
}
const toUV = (W, H, x, y, z) => {
  const l = Math.hypot(x, y, z);
  x /= l;
  y /= l;
  z /= l;
  let ph = Math.atan2(z, -x);
  if (ph < 0) ph += Math.PI * 2;
  return [(ph / (Math.PI * 2)) * W, (Math.acos(clamp(y, -1, 1)) / Math.PI) * H];
};
// x: extras for a player's own look: mou (moustache), goat (goatee), mask
function faceTexture(skin, hair, beard, st, x = {}) {
  return canvasTex(512, 256, (g, W, H) => {
    const sc = new THREE.Color(skin),
      hc = '#' + new THREE.Color(hair).getHexString();
    g.fillStyle = '#' + sc.getHexString();
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(110,55,35,.035)' : 'rgba(255,235,215,.03)';
      g.beginPath();
      g.arc(rand(0, W), rand(0, H), rand(2, 12), 0, 7);
      g.fill();
    }
    {
      const img = g.getImageData(0, 0, W, H),
        d = img.data,
        hcol = new THREE.Color(hair),
        hr = hcol.r * 255,
        hg = hcol.g * 255,
        hb = hcol.b * 255,
        dens = st.dens || st.thin || 0.75;
      for (let j = 0; j < H; j++) {
        const th = ((j + 0.5) / H) * Math.PI,
          y = Math.cos(th),
          sn = Math.sin(th);
        for (let i = 0; i < W; i++) {
          const ph = ((i + 0.5) / W) * Math.PI * 2,
            x = -Math.cos(ph) * sn,
            z = Math.sin(ph) * sn,
            r = hairRule(st, x, y, z);
          if (!r) continue;
          const a = r === 2 ? 0.9 : Math.random() < dens ? 0.45 + 0.35 * Math.random() : 0.12,
            k = (j * W + i) * 4;
          d[k] = lerp(d[k], hr, a);
          d[k + 1] = lerp(d[k + 1], hg, a);
          d[k + 2] = lerp(d[k + 2], hb, a);
        }
      }
      g.putImageData(img, 0, 0);
    }
    const blob = (x, y, z, rx, ry, col) => {
      const [u, v] = toUV(W, H, x, y, z);
      g.save();
      g.translate(u, v);
      g.scale(rx, ry);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      gr.addColorStop(0, col);
      gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, 1, 0, 7);
      g.fill();
      g.restore();
    };
    for (const s of [-1, 1]) {
      blob(s * 0.5, -0.18, 0.84, 26, 18, 'rgba(190,70,60,.12)');
      blob(s * 0.33, 0.07, 0.94, 15, 10, 'rgba(60,30,20,.26)');
      blob(s * 0.3, -0.02, 0.95, 12, 5, 'rgba(60,30,20,.12)');
    }
    blob(0, -0.3, 0.95, 12, 6, 'rgba(60,30,20,.16)');
    blob(0, 0.32, 0.95, 40, 14, 'rgba(255,240,225,.06)');
    // beard and stubble
    if (beard > 0) {
      const n = Math.floor((beard > 0.8 ? 11000 : 5200) * beard);
      g.fillStyle = hc;
      for (let i = 0; i < n; i++) {
        const y = rand(-1, -0.24),
          st = Math.sqrt(1 - y * y),
          ph = rand(0.22, 0.78) * Math.PI * (1 + 0.0) + Math.PI * 0.0,
          x = -Math.cos(ph) * st,
          z = Math.sin(ph) * st;
        // rounded gap around the mouth, and an upper edge that rises softly toward the ears
        const ax = Math.abs(x),
          must = beard > 0.6 && y > -0.385 && y < -0.3 && ax < 0.2,
          lip = (x / 0.21) ** 2 + ((y + 0.44) / 0.085) ** 2 < 1;
        if (lip && !must) continue;
        if (!must && y > lerp(-0.4, -0.2, smooth(0.22, 0.62, ax)) + rand(-0.035, 0.035)) continue;
        const [u, v] = toUV(W, H, x, y, z);
        g.globalAlpha = 0.25 + 0.45 * beard * Math.random();
        g.fillRect(u, v, 1.6, 1.6);
      }
      g.globalAlpha = 1;
    }
    if (x.mou || x.goat) {
      const [u, v] = toUV(W, H, 0, -0.335, 0.94);
      g.strokeStyle = hc;
      g.lineCap = 'round';
      g.lineWidth = 5;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.moveTo(u - 15, v + 4);
      g.quadraticCurveTo(u, v - 3, u + 15, v + 4);
      g.stroke();
      if (x.goat) {
        const [cu, cv] = toUV(W, H, 0, -0.68, 0.73);
        g.fillStyle = hc;
        g.beginPath();
        g.ellipse(cu, cv, 15, 13, 0, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    // lips
    const lc = sc.clone().lerp(new THREE.Color(0x9a4a45), 0.4).multiplyScalar(0.86),
      lcs = '#' + lc.getHexString();
    const [mu, mv] = toUV(W, H, 0, -0.43, 0.9);
    g.fillStyle = lcs;
    g.beginPath();
    g.ellipse(mu, mv - 2.5, 13, 3.2, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(mu, mv + 3, 11.5, 4, 0, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(40,15,10,.55)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(mu - 13, mv + 0.6);
    g.quadraticCurveTo(mu, mv + 1.6, mu + 13, mv + 0.6);
    g.stroke();
    // nostrils
    g.fillStyle = 'rgba(35,15,10,.6)';
    for (const s of [-1, 1]) {
      const [u, v] = toUV(W, H, s * 0.055, -0.24, 0.97);
      g.beginPath();
      g.ellipse(u, v, 2.4, 1.4, 0, 0, 7);
      g.fill();
    }
    // eyebrows
    g.strokeStyle = hc;
    g.lineCap = 'round';
    for (const s of [-1, 1]) {
      const a = toUV(W, H, s * 0.15, 0.2, 0.97),
        b = toUV(W, H, s * 0.33, 0.255, 0.91),
        c = toUV(W, H, s * 0.5, 0.2, 0.84);
      for (const [lw, al] of [
        [4.5, 0.35],
        [2.6, 0.7],
      ]) {
        g.globalAlpha = al;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.quadraticCurveTo(b[0], b[1] - 3, c[0], c[1]);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    // a protective face mask, open around the eyes
    if (x.mask) {
      g.fillStyle = '#101114';
      g.beginPath();
      const [l, top] = toUV(W, H, -0.62, 0.3, 0.72),
        [r] = toUV(W, H, 0.62, 0.3, 0.72),
        [, bot] = toUV(W, H, 0, -0.16, 0.98);
      g.rect(Math.min(l, r), top, Math.abs(r - l), bot - top);
      for (const s of [-1, 1]) {
        const [u, v] = toUV(W, H, s * 0.33, 0.07, 0.94);
        g.moveTo(u + 12, v);
        g.ellipse(u, v, 12, 8, 0, 0, Math.PI * 2, true);
      }
      g.fill('evenodd');
    }
  });
}

export { faceTexture, headShape };
