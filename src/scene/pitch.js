import * as THREE from 'three';
import { FL, FW, GH, GW, canvasTex, scene } from '../game.js';

// Pitch
const PW = FL * 2 + 14,
  PH = FW * 2 + 12,
  S = 14;
const pitchTex = canvasTex(PW * S, PH * S, (g, w, h) => {
  g.fillStyle = '#2c7433';
  g.fillRect(0, 0, w, h);
  const n = 14,
    sw = (2 * FL) / n;
  for (let i = 0; i < n; i += 2) {
    g.fillStyle = '#348540';
    g.fillRect((-FL + i * sw + PW / 2) * S, 0, sw * S, h);
  }
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(0,30,0,.06)' : 'rgba(255,255,200,.03)';
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  const P = (x, z) => [(x + PW / 2) * S, (z + PH / 2) * S];
  g.strokeStyle = 'rgba(255,255,255,.9)';
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.lineWidth = 0.16 * S;
  const rect = (x0, z0, x1, z1) => {
    const a = P(Math.min(x0, x1), Math.min(z0, z1)),
      b = P(Math.max(x0, x1), Math.max(z0, z1));
    g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  };
  const arc = (x, z, r, a0, a1) => {
    const c = P(x, z);
    g.beginPath();
    g.arc(c[0], c[1], r * S, a0, a1);
    g.stroke();
  };
  const dot = (x, z) => {
    const c = P(x, z);
    g.beginPath();
    g.arc(c[0], c[1], 0.25 * S, 0, 7);
    g.fill();
  };
  rect(-FL, -FW, FL, FW);
  g.beginPath();
  g.moveTo(...P(0, -FW));
  g.lineTo(...P(0, FW));
  g.stroke();
  arc(0, 0, 7, 0, 7);
  dot(0, 0);
  for (const s of [-1, 1]) {
    rect(s * FL, -15, s * (FL - 13), 15);
    rect(s * FL, -7, s * (FL - 5), 7);
    dot(s * (FL - 9), 0);
    const h0 = Math.acos(4 / 7);
    if (s > 0) arc(FL - 9, 0, 7, Math.PI - h0, Math.PI + h0);
    else arc(-FL + 9, 0, 7, -h0, h0);
    for (const t of [-1, 1]) {
      const a1 = Math.atan2(0, -s),
        a2 = Math.atan2(-t, 0);
      let d = a2 - a1;
      d = ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
      const c = P(s * FL, t * FW);
      g.beginPath();
      g.arc(c[0], c[1], S, a1, a1 + d, d < 0);
      g.stroke();
    }
  }
});
const pitch = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshLambertMaterial({ map: pitchTex }));
pitch.rotation.x = -Math.PI / 2;
pitch.receiveShadow = true;
scene.add(pitch);
const apron = new THREE.Mesh(
  new THREE.PlaneGeometry(PW + 40, PH + 40),
  new THREE.MeshLambertMaterial({ color: 0x1d4a22 }),
);
apron.rotation.x = -Math.PI / 2;
apron.position.y = -0.02;
scene.add(apron);

// Goals
const white = new THREE.MeshLambertMaterial({ color: 0xffffff });
const netMat = new THREE.MeshBasicMaterial({ color: 0xe8eef5, wireframe: true, transparent: true, opacity: 0.45 });
for (const s of [-1, 1]) {
  const gp = new THREE.Group();
  for (const z of [-GW, GW]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, GH, 10), white);
    post.position.set(s * FL, GH / 2, z);
    post.castShadow = true;
    gp.add(post);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, GW * 2 + 0.2, 10), white);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(s * FL, GH, 0);
  bar.castShadow = true;
  gp.add(bar);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(GW * 2, GH, 24, 7), netMat);
  back.rotation.y = Math.PI / 2;
  back.position.set(s * (FL + 2), GH / 2, 0);
  gp.add(back);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(2, GW * 2, 5, 24), netMat);
  top.rotation.x = Math.PI / 2;
  top.position.set(s * (FL + 1), GH, 0);
  gp.add(top);
  for (const z of [-GW, GW]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(2, GH, 5, 7), netMat);
    side.position.set(s * (FL + 1), GH / 2, z);
    gp.add(side);
  }
  scene.add(gp);
}

export { pitch };
