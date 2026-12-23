import * as THREE from 'three';
import {
  $,
  all,
  ballBlob,
  ballMesh,
  banner,
  ELITE_WIN,
  clubOf,
  drElite,
  drTokens,
  heightOf,
  pickIdx,
  rand,
  ref,
  scene,
  setHud,
  setMatchup,
  sfx,
  show,
  state,
  teams,
  toMenu,
} from '../game.js';

/* ---------- Trophy celebration: your team on the pitch, the captain lifts the cup, confetti and fireworks ---------- */
let troph = null;
function trophyMesh(kind) {
  const g = new THREE.Group(),
    gold = kind === 'wc';
  const metal = new THREE.MeshStandardMaterial({
    color: gold ? 0xe7b52c : 0xdfe3ea,
    metalness: 1,
    roughness: gold ? 0.24 : 0.18,
    emissive: gold ? 0x3a2600 : 0x1a1c22,
    emissiveIntensity: 0.6,
  });
  const base = new THREE.MeshStandardMaterial({ color: gold ? 0x1d4d33 : 0x15171c, roughness: 0.35, metalness: 0.2 });
  const add = (geo, mat, y, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.rotation.x = rx;
    m.castShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 28), base, 0.05);
  add(new THREE.CylinderGeometry(0.1, 0.13, 0.05, 28), metal, 0.125);
  add(new THREE.CylinderGeometry(0.03, 0.055, 0.2, 20), metal, 0.25);
  add(new THREE.SphereGeometry(0.055, 20, 14), metal, 0.36);
  const prof = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    prof.push(new THREE.Vector2(0.03 + 0.15 * Math.sin(u * 1.5) * (1 - 0.15 * u) + 0.02 * u * u, u * 0.3));
  }
  const cup = add(new THREE.LatheGeometry(prof, 32), metal, 0.38);
  cup.material = metal.clone();
  cup.material.side = THREE.DoubleSide;
  if (kind === 'ucl') {
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 10, 28, Math.PI * 1.35), metal);
      h.position.set(sx * 0.17, 0.55, 0);
      h.rotation.set(0, sx > 0 ? 0 : Math.PI, -Math.PI * 0.42);
      g.add(h);
    }
  }
  if (kind === 'league') {
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 10, 24, Math.PI * 1.2), metal);
      h.position.set(sx * 0.17, 0.55, 0);
      h.rotation.set(0, sx > 0 ? 0 : Math.PI, -Math.PI * 0.6);
      g.add(h);
    }
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 28), metal, 0.7);
    add(new THREE.SphereGeometry(0.04, 14, 10), metal, 0.74);
  }
  if (gold) {
    add(new THREE.SphereGeometry(0.085, 24, 16), metal, 0.76);
  }
  return g;
}
function startTrophy(kind, code, idx, reopen) {
  try {
    drTokens(25);
    drElite();
  } catch (e) {}
  toMenu();
  for (const id of ['#menu', '#wcOv', '#uclOv', '#lgOv', '#endOv']) show(id, false);
  const saved = [pickIdx[0], pickIdx[1]];
  pickIdx[0] = idx;
  if (pickIdx[1] === idx) pickIdx[1] = idx === 0 ? 1 : 0;
  setMatchup(false);
  const T = teams[0],
    cap =
      T.players.find((p) => p.armband && p.armband.visible) || T.players.find((p) => p.role === 'FWD') || T.players[0];
  const rest = T.players.filter((p) => p !== cap);
  for (const p of all) {
    p.vel.set(0, 0, 0);
    p.celeb = null;
    p.dive = null;
    p.trick = null;
    p.trickT = 0;
    p.fallT = 0;
    p.hi5 = 0;
    p.stun = 0;
    p.kickAnim = 0;
    p.slide = 0;
    if (p.team === 1) p.mesh.visible = false;
  }
  ref.mesh.visible = false;
  ballMesh.visible = false;
  ballBlob.visible = false;
  cap.pos.set(0, 0, 0);
  cap.facing = Math.PI / 2;
  cap.lift = 0;
  rest.forEach((p, i) => {
    const n = rest.length,
      a = Math.PI * (0.12 + (0.76 * i) / (n - 1)),
      r = 2.4 + (i % 2) * 1.1;
    p.pos.set(-Math.cos(a) * r, 0, -Math.sin(a) * r * 0.75 + 0.2);
    p.facing = Math.PI / 2 + -Math.cos(a) * -0.25;
    p.cheer = 0;
    p.cheerPh = Math.random() * 6;
  });
  const cup = trophyMesh(kind);
  scene.add(cup);
  // confetti in the club's colours plus gold and white
  const N = 900,
    pos = new Float32Array(N * 3),
    col = new Float32Array(N * 3),
    vel = [],
    k = clubOf(code).home || {},
    cols = [k.body, k.stripe ?? k.sleeve ?? k.shorts, 0xffd34d, 0xffffff].map((c) => new THREE.Color(c ?? 0xffffff));
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rand(-9, 9);
    pos[i * 3 + 1] = rand(2, 16);
    pos[i * 3 + 2] = rand(-8, 6);
    const c = cols[i % cols.length];
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    vel.push([rand(-0.3, 0.3), rand(0.9, 1.8), rand(-0.3, 0.3), Math.random() * 6]);
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  cg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const conf = new THREE.Points(
    cg,
    new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, opacity: 0 }),
  );
  scene.add(conf);
  const name = kind === 'wc' ? 'World champions' : kind === 'ucl' ? 'Champions of Europe' : 'League champions';
  troph = { kind, code, t: 0, cap, rest, cup, conf, vel, fw: [], fwT: 1.4, saved, reopen, name, banner: false };
  state.mode = 'trophy';
  setHud(false);
  document.body.classList.add('trophyOn');
  const tg = $('#replayTag'),
    tn = [...tg.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
  if (tn) tn.textContent = 'Champions';
  tg.querySelector('span').textContent = 'Tap or press any key to continue';
  show('#replayTag', true);
  try {
    sfx.roar();
  } catch (e) {}
}
function fireworkBurst() {
  const N = 110,
    pos = new Float32Array(N * 3),
    v = [],
    c = new THREE.Color().setHSL(Math.random(), 0.9, 0.62),
    x = rand(-24, 24),
    y = rand(9, 15),
    z = rand(-30, -16);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    const th = Math.random() * 6.283,
      ph = Math.acos(rand(-1, 1)),
      sp = rand(7, 11);
    v.push([Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp]);
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(
    gg,
    new THREE.PointsMaterial({
      color: c,
      size: 0.55,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(m);
  troph.fw.push({ m, v, t: 0 });
  try {
    sfx.kick(0.5);
  } catch (e) {}
}
function trophyStep(dt) {
  const R = troph;
  if (!R) {
    state.mode = 'menu';
    return;
  }
  R.t += dt;
  const t = R.t;
  const lift = t < 1.1 ? 0 : t < 2 ? (t - 1.1) / 0.9 : 1;
  R.cap.lift = lift * lift * (3 - 2 * lift);
  R.cap.liftT = t;
  for (const p of R.rest) {
    p.cheer = Math.min(1, t * 1.5);
    p.cheerT = t;
  }
  if (!R.banner && t > 1.8) {
    R.banner = true;
    banner('Champions!', `${clubOf(R.code).name} · ${R.name} · +${ELITE_WIN} elite rank-up points`, 'l', 4.5);
    try {
      sfx.chant();
    } catch (e) {}
  }
  if (t > 1.6) {
    R.fwT -= dt;
    if (R.fwT <= 0) {
      R.fwT = rand(0.35, 0.8);
      fireworkBurst();
    }
  }
  const pa = R.conf.geometry.attributes.position,
    A = pa.array;
  R.conf.material.opacity = Math.min(1, Math.max(0, (t - 1.7) * 1.5));
  if (t > 1.7)
    for (let i = 0; i < R.vel.length; i++) {
      const v = R.vel[i];
      v[3] += dt * 3;
      A[i * 3] += (v[0] + Math.sin(v[3]) * 0.5) * dt;
      A[i * 3 + 1] -= v[1] * dt;
      A[i * 3 + 2] += (v[2] + Math.cos(v[3] * 0.8) * 0.4) * dt;
      if (A[i * 3 + 1] < 0.02) {
        A[i * 3 + 1] = rand(10, 16);
        A[i * 3] = rand(-9, 9);
        A[i * 3 + 2] = rand(-8, 6);
      }
    }
  pa.needsUpdate = true;
  for (const f of R.fw) {
    f.t += dt;
    const a = f.m.geometry.attributes.position.array;
    for (let i = 0; i < f.v.length; i++) {
      const v = f.v[i];
      v[1] -= 6 * dt;
      v[0] *= 1 - 1.6 * dt;
      v[1] *= 1 - 1.6 * dt;
      v[2] *= 1 - 1.6 * dt;
      a[i * 3] += v[0] * dt;
      a[i * 3 + 1] += v[1] * dt;
      a[i * 3 + 2] += v[2] * dt;
    }
    f.m.geometry.attributes.position.needsUpdate = true;
    f.m.material.opacity = Math.max(0, 1 - f.t / 1.7);
  }
  R.fw = R.fw.filter((f) => {
    if (f.t > 1.7) {
      scene.remove(f.m);
      f.m.geometry.dispose();
      f.m.material.dispose();
      return false;
    }
    return true;
  });
  if (t > 18) endTrophy();
}
function trophyPlace() {
  const R = troph;
  if (!R) return;
  const c = R.cap,
    h = heightOf(c),
    up = R.cap.lift || 0,
    bob = up >= 1 ? Math.sin((R.cap.liftT - 2) * 5) * 0.07 : 0;
  R.cup.position.set(
    c.pos.x + Math.cos(c.facing) * 0.26 * (1 - up),
    (0.92 + 1.36 * up) * h + bob,
    c.pos.z + Math.sin(c.facing) * 0.22 * (1 - up),
  );
  R.cup.rotation.y = R.t * 0.4;
}
function endTrophy() {
  const R = troph;
  if (!R) return;
  troph = null;
  scene.remove(R.cup);
  scene.remove(R.conf);
  R.conf.geometry.dispose();
  for (const f of R.fw) {
    scene.remove(f.m);
  }
  for (const p of all) {
    p.cheer = 0;
    p.lift = 0;
  }
  ref.mesh.visible = true;
  ballMesh.visible = true;
  ballBlob.visible = true;
  {
    const tn = [...$('#replayTag').childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (tn) tn.textContent = 'Replay';
  }
  show('#replayTag', false);
  document.body.classList.remove('trophyOn');
  $('#banner').classList.remove('on');
  state.bannerT = 0;
  pickIdx[0] = R.saved[0];
  pickIdx[1] = R.saved[1];
  setMatchup(false);
  state.mode = 'menu';
  R.reopen();
}

export { endTrophy, startTrophy, troph, trophyPlace, trophyStep };
