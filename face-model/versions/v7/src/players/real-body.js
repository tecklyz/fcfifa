import * as THREE from 'three';
import { FACE_VERSION } from '../game.js';

/* ---------- Real bodies: a human body in shirt, shorts and socks that bends at the joints ----------
   Made from the MakeHuman body (CC0). The simple body's joints move it, so every animation works the same.
   Until the file has loaded, or if it can't load, players keep the simple body. */
const DIR = import.meta.env.BASE_URL + 'players/',
  VER = '?v=' + FACE_VERSION; // so browsers never mix files from two versions
let BD = null; // shapes and joint places, once loaded
const waiting = [];

async function loadBody() {
  const [man, buf] = await Promise.all([
    fetch(DIR + 'body.json' + VER).then((r) => (r.ok ? r.json() : Promise.reject(new Error('body.json')))),
    fetch(DIR + 'body.bin' + VER).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('body.bin')))),
  ]);
  const geo = {};
  for (const [k, p] of Object.entries(man.parts)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, ...p.p), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, ...p.j), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, ...p.w), 4, true));
    if (p.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, ...p.uv), 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, ...p.i), 1));
    g.computeVertexNormals();
    if (k === 'socks') {
      // a little wider, so the legs never show through the cloth
      const P = g.attributes.position,
        N = g.attributes.normal;
      for (let i = 0; i < P.count; i++)
        P.setXYZ(i, P.getX(i) + N.getX(i) * 0.004, P.getY(i), P.getZ(i) + N.getZ(i) * 0.004);
    }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2); // roomy enough for dives and high kicks
    geo[k] = g;
  }
  BD = {
    geo,
    inv: man.pivots.map((v) => new THREE.Matrix4().makeTranslation(-v[0], -v[1], -v[2])),
    shoulder: man.shoulder,
  };
  for (const f of waiting.splice(0)) f();
}

const skinned = (m) => {
  if (!m.skinning) {
    m.skinning = true;
    m.needsUpdate = true;
  }
  return m;
};
/* p: player. simple: the simple body's meshes to hide. mats(): the materials he wears right now. gk: long sleeves and gloves */
function wearBody(p, simple, mats, gk) {
  if (!BD) {
    waiting.push(() => wearBody(p, simple, mats, gk));
    return;
  }
  const { hips, torso, head, arms, legs } = p.parts,
    M = mats();
  for (const a of arms) a.sh.position.x = a.s * BD.shoulder;
  for (const l of legs) l.hp.position.x = l.s * 0.095;
  const bones = [
    hips,
    torso,
    head,
    ...arms.map((a) => a.sh),
    ...arms.map((a) => a.el),
    ...legs.map((l) => l.hp),
    ...legs.map((l) => l.kn),
    ...legs.map((l) => l.an),
  ];
  const sk = new THREE.Skeleton(bones, BD.inv);
  const add = (part, m, shadow = true) => {
    const o = new THREE.SkinnedMesh(BD.geo[part], skinned(m));
    o.castShadow = shadow;
    p.mesh.add(o);
    o.bind(sk, new THREE.Matrix4());
    return o;
  };
  add('chest', M.chest);
  add('collar', M.trim, false);
  add(gk ? 'sleeveL' : 'sleeve', M.sleeve);
  add(gk ? 'glove' : 'arms', gk ? M.glove : M.skin);
  add('neck', M.skin, false);
  add('shorts', M.short);
  add('legs', M.skin);
  add('socks', M.sock);
  add('num', M.num, false).visible = M.numOn;
  for (const o of simple) o.visible = false;
  p.realBody = sk;
}
// free what belongs to one player only (stand-ins for card pictures and substitutions)
const dropBody = (p) => {
  if (p.realBody && p.realBody.boneTexture) p.realBody.boneTexture.dispose();
};
loadBody().catch((e) => console.warn('Real bodies could not load, using the simple ones.', e));

export { dropBody, wearBody };
