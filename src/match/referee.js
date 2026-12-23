import * as THREE from 'three';
import {
  FL,
  FW,
  KM,
  SPOT,
  all,
  ball,
  clamp,
  lerpAngle,
  makePlayer,
  scene,
  state,
  stdM,
  teams,
  wearHead,
  whenReal,
} from '../game.js';

/* ---------- Referee ---------- */
const SKIN = 0xc48d6b,
  TALL = 1.88 / 1.81; // his height against the 3D model's
// a small picture for his shirt: a pocket with a yellow edge, and on his left one the badge
function pocketTex(badge) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1d2027';
  g.fillRect(6, 6, 116, 116);
  g.strokeStyle = '#3a3f4a';
  g.lineWidth = 2;
  g.strokeRect(9, 9, 110, 110);
  g.fillStyle = '#d8f34a';
  g.fillRect(6, 6, 116, 7);
  if (badge) {
    g.beginPath();
    g.arc(64, 70, 37, 0, 7);
    g.fillStyle = '#f4f4f0';
    g.fill();
    g.beginPath();
    g.arc(64, 70, 31, 0, 7);
    g.fillStyle = '#1f4fa8';
    g.fill();
    g.fillStyle = '#f4f4f0';
    g.font = 'bold 27px Helvetica, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('REF', 64, 72);
  }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}
// Built like a player, then taken off both teams and dressed in black with fluorescent trim. He follows play from the far side and shows cards.
const ref = (() => {
  const p = makePlayer(0, { role: 'MID', a: 0, z: 0, num: 0 });
  teams[0].players.pop();
  all.pop();
  Object.assign(p, { isRef: true, team: -1, role: 'REF', T: { dir: 1, players: [] }, speed: 7.2 });
  const shirt = stdM(0x15171c, 0.72),
    trimY = stdM(0xd8f34a, 0.6),
    dark = stdM(0x101114, 0.8);
  shirt.side = dark.side = THREE.DoubleSide;
  const swap = new Map([
    [KM[0].chest, shirt],
    [KM[0].sleeve, shirt],
    [KM[0].trim, trimY],
    [KM[0].short, dark],
    [KM[0].sock, dark],
    [KM[0].sole, stdM(0x101114, 0.8)], // not `dark`: soles are stiff, and a material shared with the bending shorts and socks stops those from moving
  ]);
  p.mesh.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material === p.numM) o.visible = false;
    else if (swap.has(o.material)) o.material = swap.get(o.material);
  });
  for (const l of p.parts.legs) l.an.children[0].material.color.setHex(0x15171c); // black boots
  // shirt pockets and a watch
  for (const x of [-1, 1]) {
    const o = new THREE.Mesh(
      new THREE.PlaneGeometry(0.066, 0.072),
      new THREE.MeshStandardMaterial({ map: pocketTex(x > 0), roughness: 0.75 }),
    );
    o.position.set(x * 0.078, 0.315, 0.156);
    o.rotation.y = x * 0.2;
    p.parts.torso.add(o);
  }
  const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.02, 18), stdM(0x0c0d10, 0.4));
  watch.position.set(0, -0.225, 0.004);
  p.parts.arms[0].el.add(watch);
  p.mesh.scale.setScalar(TALL);
  // his face, sculpted from photos of a famous referee like the top players' faces (data/star-sculpts.js)
  whenReal(() => {
    p.lk.skinM.color.setHex(SKIN).convertSRGBToLinear();
    p.lk.skinM.userData.lin = true;
    const V = { named: 'referee', tone: 2, skin: SKIN, hair: 0x6b5140, hairKey: 'k', st: '0', beard: 0, blue: true };
    wearHead(p.lk, V, 'Collina');
  });
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(0.075, 0.105),
    new THREE.MeshBasicMaterial({ color: 0xffd400, side: THREE.DoubleSide }),
  );
  card.position.set(0, -0.34, 0.03);
  card.visible = false;
  card.material.userData.lin = true;
  p.parts.arms[1].el.add(card);
  p.card = card;
  p.pos.set(0, 0, -9);
  return p;
})();
function refShowCard(col) {
  ref.card.material.color.setHex(col === 'r' ? 0xe5322d : 0xffd400).convertSRGBToLinear();
  ref.cardT = 2.4;
}
function refStep(dt) {
  const m = state.mode;
  ref.mesh.visible = m !== 'replay' && m !== 'trophy';
  let tx, tz;
  if (m === 'so') {
    tx = SPOT - 3;
    tz = -6;
  } else if (m === 'menu') {
    tx = 0;
    tz = -9;
  } else {
    tx = clamp(ball.pos.x * 0.85, -FL + 8, FL - 8);
    tz = clamp(ball.pos.z - 10, -FW + 1.5, FW - 6);
  }
  const dx = tx - ref.pos.x,
    dz = tz - ref.pos.z,
    d = Math.hypot(dx, dz),
    sp = d > 1.2 ? Math.min(ref.speed, d * 1.6) : 0,
    k = 1 - Math.exp(-5 * dt);
  ref.vel.x += ((d > 0 ? (dx / d) * sp : 0) - ref.vel.x) * k;
  ref.vel.z += ((d > 0 ? (dz / d) * sp : 0) - ref.vel.z) * k;
  ref.pos.x += ref.vel.x * dt;
  ref.pos.z += ref.vel.z * dt;
  const s = Math.hypot(ref.vel.x, ref.vel.z),
    want = s > 1.5 ? Math.atan2(ref.vel.z, ref.vel.x) : Math.atan2(ball.pos.z - ref.pos.z, ball.pos.x - ref.pos.x);
  ref.facing = lerpAngle(ref.facing, want, 1 - Math.exp(-6 * dt));
  ref.cardT = (ref.cardT || 0) - dt;
  ref.card.visible = ref.cardT > 0;
}

const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.55, 0.78, 32),
  new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
);
ring.rotation.x = -Math.PI / 2;
scene.add(ring);
const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 10), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
cone.rotation.x = Math.PI;
scene.add(cone);
// 10 yards (the centre-circle radius on this pitch): opponents keep this far from a dead ball; a faint ring shows it
const R10 = 7.5;
const yardRing = new THREE.Mesh(
  new THREE.RingGeometry(R10 - 0.09, R10 + 0.09, 72),
  new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);
yardRing.rotation.x = -Math.PI / 2;
yardRing.visible = false;
scene.add(yardRing);

export { R10, cone, ref, refShowCard, refStep, ring, yardRing };
