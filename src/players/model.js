import * as THREE from 'three';
import {
  CAPM,
  FORMATIONS,
  GEO,
  GKM,
  HAIR,
  KM,
  all,
  applyFormation,
  eyeCols,
  faceTexture,
  hairCols,
  hairTexture,
  headShape,
  irisTex,
  numberTex,
  pick,
  rand,
  scene,
  skinTones,
  stdM,
  teams,
  wearBody,
} from '../game.js';

function makePlayer(ti, f) {
  const T = teams[ti],
    gk = f.role === 'GK',
    M = gk ? GKM[ti] : KM[ti];
  const kitM = M.chest,
    sleeveM = M.sleeve,
    trimM = M.trim,
    shortM = M.short,
    sockM = M.sock,
    soleM = M.sole;
  const skin = pick(skinTones),
    hairCol = pick(hairCols),
    style = pick(HAIR),
    beard = 0;
  let armband = null;
  const skinM = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.52 });
  const faceM = new THREE.MeshStandardMaterial({ map: faceTexture(skin, hairCol, beard, style), roughness: 0.5 });
  const hairM = style.dens
    ? null
    : new THREE.MeshStandardMaterial({ map: hairTexture(style, hairCol), alphaTest: 0.5, roughness: 0.8 });
  const hairSolid = stdM(hairCol, 0.85),
    eyeM = new THREE.MeshStandardMaterial({ map: irisTex(pick(eyeCols)), roughness: 0.12 });
  const bootM = stdM(pick([0xf2f2ee, 0x15171c, 0x1d4fd8, 0xff4f2e, 0x2bd96b, 0xffd23f]), 0.38),
    gloveM = stdM(0xf4f4f4, 0.7),
    cuffM = stdM(0x1b1d22, 0.6);
  const mk = (geo, m, parent, x = 0, y = 0, z = 0, sx, sy, sz, shadow = true) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    if (sx !== undefined) o.scale.set(sx, sy, sz);
    o.castShadow = shadow;
    parent.add(o);
    return o;
  };
  const piv = (parent, x = 0, y = 0, z = 0) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const build = rand(0.93, 1.08),
    musc = rand(0.94, 1.1);
  const g = new THREE.Group();
  g.scale.setScalar(rand(0.95, 1.04));
  const body = [], // the simple body's meshes, hidden while the player has a real body
    part = (...a) => {
      const o = mk(...a);
      body.push(o);
      return o;
    };
  const hips = piv(g, 0, 0.97, 0);
  part(GEO.pelvis, shortM, hips, 0, 0, 0, build, 1, 1);
  const torso = piv(hips, 0, 0.07, 0);
  const chest = part(GEO.shirt, kitM, torso, 0, 0, 0, build, 1, 1);
  const numM = new THREE.MeshStandardMaterial({
    map: numberTex(f.num, '#14161c'),
    transparent: true,
    roughness: 0.8,
    depthWrite: false,
  });
  const back = part(GEO.number, numM, torso, 0, 0.3, -0.136, 1, 1, 1, false);
  back.rotation.y = Math.PI;
  part(GEO.number, numM, torso, 0.065, 0.41, 0.158, 0.34, 0.34, 0.34, false);
  part(GEO.neck, skinM, torso, 0, 0.565, 0);
  const col = part(GEO.collar, trimM, torso, 0, 0.565, 0, 1, 0.75, 1, false);
  col.rotation.x = Math.PI / 2;
  // head
  const head = piv(torso, 0, 0.7, 0.006);
  head.scale.set(rand(0.95, 1.04), rand(0.97, 1.03), 1);
  const simple = [mk(GEO.head, faceM, head)]; // hidden while the player wears a real head
  const lids = [];
  for (const s of [-1, 1]) {
    const e = headShape(s * 0.33, 0.07, 0.94);
    simple.push(mk(GEO.eye, eyeM, head, e[0], e[1], e[2] - 0.0095, 1, 1, 1, false));
    const lid = mk(GEO.lid, skinM, head, e[0], e[1] + 0.0004, e[2] - 0.0095, 1, 1, 1, false);
    lid.rotation.x = 0;
    lids.push(lid);
    simple.push(lid);
    const er = headShape(s, 0, -0.08);
    const ear = mk(GEO.ear, skinM, head, er[0] + s * 0.003, er[1] - 0.004, er[2], 1, 1, 1, false);
    ear.rotation.y = s * 0.35;
    simple.push(ear);
  }
  const hairMesh = mk(
    style.geo,
    hairM || new THREE.MeshStandardMaterial({ color: 0xffffff, alphaTest: 0.5, roughness: 0.8 }),
    head,
    0,
    0,
    0,
    1,
    1,
    1,
    false,
  );
  hairMesh.visible = !!hairM;
  const bb = headShape(0, 0.5, -0.86),
    bunMesh = mk(GEO.bun, hairSolid, head, bb[0], bb[1] * 1.08, bb[2] * 1.1, 1, 1, 1, false);
  bunMesh.visible = !!style.bun;
  const pq = headShape(0, 0.12, -1),
    ponyMesh = mk(GEO.pony, hairSolid, head, pq[0], pq[1], pq[2] - 0.012, 1, 1, 1, false);
  ponyMesh.rotation.x = 0.35;
  ponyMesh.visible = false;
  simple.push(hairMesh, bunMesh, ponyMesh);
  const look = {
    head,
    simple,
    skin,
    skinM,
    faceM,
    hairMesh,
    bunMesh,
    ponyMesh,
    hairSolid,
    eyeM,
    orig: { hairCol, style, beard },
    key: 'orig',
  };
  // arms
  let slv, shr, sck;
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = piv(torso, s * 0.226 * build, 0.47, 0);
    if (s < 0) {
      armband = mk(GEO.armband, CAPM.clone(), sh, 0, -0.12, 0, musc, 1, musc, false);
      armband.visible = false;
    }
    part(GEO.delt, sleeveM, sh, 0, -0.01, 0, 0.95 * musc, 0.9, 0.92 * musc);
    slv = part(GEO.sleeve, sleeveM, sh, 0, 0, 0, musc, 1, musc);
    part(GEO.upperArm, gk ? sleeveM : skinM, sh, 0, 0, 0, musc, 1, musc);
    const el = piv(sh, 0, -0.29, 0);
    part(GEO.elbow, gk ? sleeveM : skinM, el, 0, 0, 0, musc, 1, musc, false);
    part(GEO.forearm, gk ? sleeveM : skinM, el, 0, 0, 0, musc, 1, musc);
    const hand = piv(el, 0, -0.265, 0);
    if (gk) {
      part(GEO.blob, gloveM, hand, 0, -0.05, 0.006, 0.033, 0.072, 0.052);
      part(GEO.blob, cuffM, hand, 0, -0.008, 0.004, 0.031, 0.02, 0.033, false);
    } else {
      part(GEO.blob, skinM, hand, 0, -0.03, 0.004, 0.016, 0.04, 0.033, false);
      part(GEO.blob, skinM, hand, 0, -0.07, 0.009, 0.014, 0.033, 0.03, false);
      const th = part(GEO.thumb, skinM, hand, -s * 0.003, -0.036, 0.032, 1, 1, 1, false);
      th.rotation.x = 0.5;
    }
    const fing = gk ? null : mk(GEO.thumb, skinM, hand, 0, -0.105, 0.012, 1, 1.3, 1, false);
    if (fing) fing.visible = false;
    arms.push({ sh, el, s, fing });
  }
  // legs
  const legs = [];
  for (const s of [-1, 1]) {
    const hp = piv(hips, s * 0.095 * build, -0.02, 0);
    shr = part(GEO.shortLeg, shortM, hp, 0, 0, 0, build, 1, 1);
    part(GEO.thigh, skinM, hp, 0, 0, 0, musc, 1, musc);
    part(GEO.kneecap, skinM, hp, 0, -0.44, 0.04, 1, 1.15, 0.7, false);
    const kn = piv(hp, 0, -0.44, 0);
    part(GEO.shin, skinM, kn, 0, 0, 0, musc, 1, musc);
    sck = part(GEO.sock, sockM, kn, 0, 0, 0, musc, 1, musc);
    const hem = part(GEO.sockHem, sockM, kn, 0, -0.11, 0, musc, musc, 1, false);
    hem.rotation.x = Math.PI / 2;
    const an = piv(kn, 0, -0.43, 0);
    mk(GEO.shoe, bootM, an);
    mk(GEO.sole, soleM, an, 0, 0, 0, 1, 1, 1, false);
    legs.push({ hp, kn, an, s });
  }
  scene.add(g);
  const p = {
    team: ti,
    T,
    role: f.role,
    num: f.num,
    f,
    mesh: g,
    numM,
    lk: look,
    armband,
    parts: { hips, torso, head, arms, legs, lids },
    amp: 0,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    facing: T.dir > 0 ? 0 : Math.PI,
    kickCD: 0,
    stun: 0,
    think: 0,
    expect: 0,
    tackleCD: 0,
    hold: 0,
    phase: Math.random() * 6,
    kickAnim: 0,
    speed: (gk ? 6.8 : 7.4) + rand(-0.2, 0.3),
  };
  // the materials are read from the simple meshes, because the referee and card pictures change them
  const mats = () => ({
    chest: chest.material,
    sleeve: slv.material,
    trim: col.material,
    short: shr.material,
    sock: sck.material,
    skin: skinM,
    glove: gloveM,
    num: numM,
    numOn: back.visible,
  });
  wearBody(p, body, mats, gk);
  T.players.push(p);
  all.push(p);
  return p;
}
teams.forEach((T, ti) => FORMATIONS[0].slots.forEach((f) => makePlayer(ti, f)));
applyFormation(0);
applyFormation(1);

export { makePlayer };
