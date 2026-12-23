import * as THREE from 'three';
import {
  $,
  BR,
  FL,
  FW,
  GOAL_T,
  REPLAY_RATE,
  SPOT,
  all,
  animatePlayer,
  ball,
  ballBlob,
  ballMesh,
  camLook,
  camMode,
  camPos,
  camera,
  clamp,
  cone,
  ctrl,
  fkRender,
  guest,
  keysHudTick,
  lerp,
  matchMinute,
  nearestTo,
  recFrame,
  ref,
  refStep,
  renderer,
  replayApply,
  ring,
  scene,
  setCamMode,
  soRender,
  spRender,
  stadiumTick,
  net,
  state,
  subcPose,
  teams,
  troph,
  trophyPlace,
  yardRing,
} from '../game.js';

function render(dt) {
  const celeb = state.goalTimer > 0 && state.mode !== 'menu',
    scorer = 1 - state.kickoffNext,
    T0 = state.time;
  if (state.mode === 'replay') replayApply(dt);
  else recFrame(dt);
  const adt = state.mode === 'replay' ? dt * REPLAY_RATE : dt;
  for (const p of all) animatePlayer(p, adt, celeb, scorer, T0);
  refStep(dt);
  animatePlayer(ref, dt, celeb, scorer, T0);
  if (state.subC) {
    if (state.subC.guest) subcPose(state.subC, dt, false);
    animatePlayer(state.subC.g, dt, false, scorer, T0);
  }
  if (ref.cardT > 0) {
    const a = ref.parts.arms[1];
    a.sh.rotation.set(-2.95, 0, 0.12);
    a.el.rotation.x = -0.08;
  }
  ballMesh.position.copy(ball.pos);
  {
    const hgt = Math.max(0, ball.pos.y - BR);
    ballBlob.position.set(ball.pos.x, 0.025, ball.pos.z);
    ballBlob.scale.setScalar(1 + hgt * 0.25);
    ballBlob.material.opacity = 0.55 / (1 + hgt * 0.8);
  }
  ring.position.set(ctrl.pos.x, 0.04, ctrl.pos.z);
  cone.position.set(ctrl.pos.x, 2.55 + Math.sin(state.time * 5) * 0.08, ctrl.pos.z);
  {
    const sp = state.sp,
      fk = state.fk,
      show =
        (state.mode === 'sp' && sp && sp.kind !== 'Throw-in') ||
        (state.mode === 'fk' && fk && !fk.pen) ||
        (state.mode === 'play' && !!state.koLock);
    yardRing.visible = show;
    if (show) yardRing.position.set(ball.pos.x, 0.035, ball.pos.z);
  }
  const vis = state.mode !== 'menu' && state.mode !== 'trophy';
  ring.visible = cone.visible =
    vis &&
    state.mode !== 'so' &&
    !(state.mode === 'fk' && (!state.fk || state.fk.pen || state.fk.tm === net.me)) &&
    state.mode !== 'replay' &&
    !(state.mode === 'sp' && (!state.sp || state.sp.tm === net.me)) &&
    !(state.goalTimer > 0);

  const a = innerWidth / innerHeight;
  setCamMode(a < 0.95 ? 'end' : 'side');
  const f = ball.pos,
    k = 1 - Math.exp(-3 * dt),
    fl = guest() ? -1 : 1;
  const heroCam =
    (state.goalTimer > 0 && state.goalTimer < (state.goalT0 || GOAL_T) - 0.3 && state.mode === 'play') ||
    ['so', 'fk', 'sp', 'replay'].includes(state.mode);
  if (heroCam) {
  } else if (camMode === 'side') {
    const cx = clamp(f.x, -FL + 11, FL - 11);
    camPos.lerp(new THREE.Vector3(cx, 19, f.z * 0.55 + 29 * fl), k);
    camLook.lerp(new THREE.Vector3(cx, 0, f.z * 0.55 + 0.5 * fl), k);
    camera.fov = a < 1.4 ? 50 : 40;
  } else {
    const cz = clamp(f.z, -FW + 8, FW - 8);
    camPos.lerp(new THREE.Vector3(f.x - 21 * fl, 19, cz * 0.75), k);
    camLook.lerp(new THREE.Vector3(f.x + 8 * fl, 0, cz * 0.75), k);
    camera.fov = 60;
  }
  if (state.mode === 'so') {
    const nar = camMode === 'end',
      kk = Math.min(1, dt * 4);
    camPos.lerp(new THREE.Vector3(SPOT - (nar ? 9.5 : 7.2), nar ? 2.9 : 2.4, 0), kk);
    camLook.lerp(new THREE.Vector3(FL, 1.05, 0), kk);
    camera.fov = nar ? 62 : 46;
    soRender();
  }
  if (state.mode === 'fk' && state.fk && state.fk.O) {
    const fk = state.fk,
      nar = camMode === 'end',
      kk = Math.min(1, dt * 4),
      back = (fk.pen ? 7.2 : 8.5) + (nar ? 2.3 : 0);
    camPos.lerp(
      fk.O.clone()
        .addScaledVector(fk.A, -back)
        .setY(nar ? 2.9 : 2.6),
      kk,
    );
    camLook.lerp(fk.O.clone().addScaledVector(fk.A, fk.Lg).setY(1.05), kk);
    camera.fov = nar ? 62 : 46;
    fkRender();
  }
  if (state.mode === 'sp' && state.sp && state.sp.O && state.sp.L) {
    const sp = state.sp,
      nar = camMode === 'end',
      kk = Math.min(1, dt * 3.5),
      L = sp.L,
      O = sp.O,
      cor = sp.kind === 'Corner',
      back = (cor ? 5 : 9) + (nar ? 2 : 0),
      ah = cor ? 24 : 15;
    camPos.lerp(new THREE.Vector3(O.x - L.x * back, (cor ? 6.5 : 7.5) + (nar ? 1.5 : 0), O.z - L.z * back), kk);
    camLook.lerp(new THREE.Vector3(O.x + L.x * ah, 0, O.z + L.z * ah), kk);
    camera.fov = nar ? 62 : cor ? 44 : 55;
    spRender();
  }
  if (state.mode === 'replay' && state.replay) {
    const r = state.replay,
      sgn = Math.sign(ball.pos.x) || 1,
      fl2 = guest() ? -1 : 1;
    const tp = new THREE.Vector3(clamp(ball.pos.x - sgn * 11, -FL - 4, FL + 4), 4, ball.pos.z * 0.5 + 11 * fl2),
      lk = new THREE.Vector3(ball.pos.x, 0.8, ball.pos.z);
    if (r.snap) {
      r.snap = false;
      camPos.copy(tp);
      camLook.copy(lk);
    } else {
      const kk = 1 - Math.exp(-2.5 * dt);
      camPos.lerp(tp, kk);
      camLook.lerp(lk, kk);
    }
    camera.fov = 40;
  }
  if (state.goalTimer > 0 && state.goalTimer < (state.goalT0 || GOAL_T) - 0.3 && state.mode === 'play') {
    const sc = 1 - state.kickoffNext,
      lk = state.lastKicker,
      hero = all.find((q) => q.celeb && !q.off) || (lk && lk.team === sc ? lk : nearestTo(sc, ball.pos, true));
    if (hero) {
      const side = camMode === 'side' ? 1 : -1,
        ang = hero.facing + side * 0.5;
      const tp = new THREE.Vector3(hero.pos.x + Math.cos(ang) * 4.2, 1.75, hero.pos.z + Math.sin(ang) * 4.2);
      const kk = 1 - Math.exp(-5 * dt);
      camPos.lerp(tp, kk);
      camLook.lerp(new THREE.Vector3(hero.pos.x, hero.celeb ? 1 : 1.35, hero.pos.z), kk);
      camera.fov = 40;
    }
  }
  if (state.subC) {
    const S = state.subC,
      tp = new THREE.Vector3(S.x + 4.4, 1.7, FW - 1.2),
      lk = new THREE.Vector3(S.x, 1.45, FW);
    if (!S.cp) {
      S.cp = tp.clone();
      S.cl = lk.clone();
    } else {
      const kk = 1 - Math.exp(-3 * dt);
      S.cp.lerp(tp, kk);
      S.cl.lerp(lk, kk);
    }
    camPos.copy(S.cp);
    camLook.copy(S.cl);
    camera.fov = 44;
  }
  if (state.mode === 'menu') {
    const t = state.time * 0.08;
    camPos.set(Math.sin(t) * 55, 26, Math.cos(t) * 55);
    camLook.set(0, 0, 0);
  }
  if (state.mode === 'trophy' && troph) {
    trophyPlace();
    const t = troph.t,
      a = -0.35 + Math.sin(t * 0.22) * 0.55,
      r = lerp(5.2, 8.6, clamp(t / 6, 0, 1)),
      y = lerp(1.9, 3.1, clamp(t / 6, 0, 1));
    camPos.set(Math.sin(a) * r, y, Math.cos(a) * r + 0.5);
    camLook.set(0, lerp(2.1, 1.6, clamp(t / 6, 0, 1)), -0.6);
    camera.fov = 48;
    ring.visible = cone.visible = false;
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.updateProjectionMatrix();
  stadiumTick(dt);
  renderer.render(scene, camera);
  drawRadar();
  keysHudTick();
  const min = state.mode === 'so' ? 90 : matchMinute();
  $('#clock').textContent = state.mode === 'so' ? 'PENS' : min + "'";
}
const rc = $('#radar').getContext('2d');
function drawRadar() {
  const w = 300,
    h = 194,
    sx = w / (FL * 2 + 4),
    sz = h / (FW * 2 + 4),
    fl = guest() ? -1 : 1,
    X = (x) => (fl * x + FL + 2) * sx,
    Z = (z) => (fl * z + FW + 2) * sz;
  rc.clearRect(0, 0, w, h);
  rc.strokeStyle = 'rgba(238,243,234,.35)';
  rc.lineWidth = 2;
  rc.strokeRect(X(-FL), Z(-FW), FL * 2 * sx, FW * 2 * sz);
  rc.beginPath();
  rc.moveTo(X(0), Z(-FW));
  rc.lineTo(X(0), Z(FW));
  rc.stroke();
  rc.strokeRect(X(-FL), Z(-15), 13 * sx, 30 * sz);
  rc.strokeRect(X(FL - 13), Z(-15), 13 * sx, 30 * sz);
  for (const p of all) {
    if (p.off) continue;
    rc.fillStyle = teams[p.team].css;
    rc.beginPath();
    rc.arc(X(p.pos.x), Z(p.pos.z), p === ctrl ? 6 : 3.8, 0, 7);
    rc.fill();
    if (p === ctrl) {
      rc.strokeStyle = '#ffe066';
      rc.lineWidth = 2.5;
      rc.stroke();
    }
  }
  rc.fillStyle = '#ffe066';
  rc.beginPath();
  rc.arc(X(ball.pos.x), Z(ball.pos.z), 3.5, 0, 7);
  rc.fill();
}

export { render };
