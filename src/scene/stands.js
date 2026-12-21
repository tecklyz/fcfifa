import * as THREE from 'three';
import { FL, FW, canvasTex, rand, scene } from '../game.js';

// Stands, crowd, boards, lights
const crowdTex = canvasTex(512, 96, (g, w, h) => {
  g.fillStyle = '#141a28';
  g.fillRect(0, 0, w, h);
  const cols = ['#e9eef2', '#2a3654', '#ffe066', '#c94a1c', '#3d6fb6', '#55607a', '#9b2335', '#7fb0d9'];
  for (let y = 4; y < h; y += 8)
    for (let x = 2; x < w; x += 6) {
      if (Math.random() < 0.18) continue;
      g.fillStyle = cols[(Math.random() * cols.length) | 0];
      g.fillRect(x + rand(-1, 1), y + rand(-1, 1), 4, 5);
    }
});
crowdTex.wrapS = crowdTex.wrapT = THREE.RepeatWrapping;
const standMat = new THREE.MeshLambertMaterial({ map: crowdTex });
const longTex = crowdTex.clone();
longTex.needsUpdate = true;
longTex.repeat.set(10, 1);
const endTex = crowdTex.clone();
endTex.needsUpdate = true;
endTex.repeat.set(7, 1);
const longMat = new THREE.MeshLambertMaterial({ map: longTex }),
  endMat = new THREE.MeshLambertMaterial({ map: endTex });
for (let i = 0; i < 7; i++) {
  const y = 1 + i * 1.4,
    off = i * 1.8;
  for (const s of [-1, 1]) {
    const L = new THREE.Mesh(new THREE.BoxGeometry(FL * 2 + 30, 1.4, 1.8), longMat);
    L.position.set(0, y, s * (FW + 9 + off));
    scene.add(L);
    const E = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, FW * 2 + 18), endMat);
    E.position.set(s * (FL + 11 + off), y, 0);
    scene.add(E);
  }
}
const boardTex = canvasTex(1024, 64, (g, w, h) => {
  g.fillStyle = '#0b1222';
  g.fillRect(0, 0, w, h);
  g.font = '700 40px "Saira Condensed", Arial Narrow, sans-serif';
  g.textBaseline = 'middle';
  const items = [
    ['FC FIFA', '#ffe066'],
    ['NIGHT LEAGUE', '#eef3ea'],
    ['ELEVEN-A-SIDE', '#7fb0d9'],
    ['UNDER THE LIGHTS', '#ff8a5c'],
  ];
  let x = 20;
  for (const [t, c] of items) {
    g.fillStyle = c;
    g.fillText(t, x, h / 2 + 2);
    x += g.measureText(t).width + 60;
  }
});
boardTex.wrapS = THREE.RepeatWrapping;
boardTex.repeat.set(5, 1);
const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });
for (const s of [-1, 1]) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(FL * 2 + 10, 0.9, 0.15), boardMat);
  b.position.set(0, 0.45, s * (FW + 4));
  scene.add(b);
}
const glowTex = canvasTex(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,250,220,1)');
  r.addColorStop(0.25, 'rgba(255,240,180,.5)');
  r.addColorStop(1, 'rgba(255,240,180,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, w, h);
});
const FLOOD = [];
for (const sx of [-1, 1])
  for (const sz of [-1, 1]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.7, 34, 8),
      new THREE.MeshLambertMaterial({ color: 0x3a4256 }),
    );
    pole.position.set(sx * (FL + 20), 17, sz * (FW + 20));
    scene.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 1), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
    head.position.set(sx * (FL + 20), 35, sz * (FW + 20));
    head.lookAt(0, 0, 0);
    scene.add(head);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    glow.scale.set(26, 26, 1);
    glow.position.copy(head.position);
    scene.add(glow);
    FLOOD.push({ pole, head, glow });
  }

export { FLOOD, endMat, glowTex, longMat };
