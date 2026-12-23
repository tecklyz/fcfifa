import {
  $,
  FL,
  FW,
  G,
  GW,
  ball,
  bestPass,
  clamp,
  ctrls,
  doPass,
  dxz,
  foul,
  gkAct,
  gkHolding,
  human,
  inHands,
  kick,
  net,
  ovrQ,
  sendEv,
  setCtrl,
  shootAt,
  state,
  steal,
  styOf,
  teams,
  trK,
} from '../game.js';

/* ---------- Human actions ---------- */
const keys = {};
const joy = { x: 0, y: 0 };
let touchSprint = false;
let camMode = 'side';
function inputWorld() {
  let sx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
  let sy = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + joy.y;
  const m = Math.hypot(sx, sy);
  if (m > 1) {
    sx /= m;
    sy /= m;
  }
  // the other side's set piece: the camera is behind the ball, so up is away from the camera
  const V = state.mode === 'sp' && state.sp?.tm !== net.me ? state.sp?.L : state.mode === 'fk' && state.fk?.tm !== net.me ? state.fk?.A : null;
  if (V) return { x: V.x * sy - V.z * sx, z: V.z * sy + V.x * sx };
  const fl = net.on && !net.host ? -1 : 1;
  return camMode === 'side' ? { x: sx * fl, z: -sy * fl } : { x: sy * fl, z: sx * fl };
}
const localSprint = () => !!(keys.ShiftLeft || keys.ShiftRight || touchSprint);
const teamInput = (ti) => (ti === net.me ? inputWorld() : net.remoteIn);
const teamSprint = (ti) => (ti === net.me ? localSprint() : !!net.remoteIn.sp);
const guest = () => net.on && !net.host;
function playing() {
  return state.mode === 'play';
}
function nearBall(p, r = 2.2) {
  return dxz(p.pos, ball.pos) < r && ball.pos.y < 1.6;
}
function actionPass(ti = net.me) {
  if (!playing()) return;
  if (guest() && ti === net.me) {
    sendEv('p');
    return;
  }
  if (gkAct(ti, 'throw')) return;
  if (koMine(ti)) {
    koPass(ti);
    return;
  }
  const c = ctrls[ti];
  if (ball.owner === c || (!ball.owner && nearBall(c) && c.kickCD <= 0)) {
    const iw = teamInput(ti);
    let ax = iw.x,
      az = iw.z;
    if (Math.hypot(ax, az) < 0.2) {
      ax = Math.cos(c.facing);
      az = Math.sin(c.facing);
    }
    const m = Math.hypot(ax, az);
    ax /= m;
    az /= m;
    let best = null,
      bs = -1e9;
    for (const q of teams[ti].players) {
      if (q === c || q.off) continue;
      const dx = q.pos.x - c.pos.x,
        dz = q.pos.z - c.pos.z,
        d = Math.hypot(dx, dz) || 1;
      const k = (dx * ax + dz * az) / d;
      if (k < 0.35) continue;
      const sc = k * 1.6 - d / 55 - (q.role === 'GK' ? 0.6 : 0);
      if (sc > bs) {
        bs = sc;
        best = q;
      }
    }
    if (!best) best = bestPass(c, true)?.p;
    if (best) doPass(c, best);
    else kick(c, ax * 16, 0.6, az * 16, 0.3);
  } else if (ball.owner && ball.owner.team !== ti) tryTackle(c);
}
// Lob pass: chipped over defenders to a teammate further away in the direction you aim
function actionLob(ti = net.me) {
  if (!playing()) return;
  if (guest() && ti === net.me) {
    sendEv('e');
    return;
  }
  if (gkAct(ti, 'kick')) return;
  if (koMine(ti)) return;
  const c = ctrls[ti];
  if (!(ball.owner === c || (!ball.owner && nearBall(c) && c.kickCD <= 0))) return;
  const iw = teamInput(ti);
  let ax = iw.x,
    az = iw.z;
  if (Math.hypot(ax, az) < 0.2) {
    ax = Math.cos(c.facing);
    az = Math.sin(c.facing);
  }
  const m = Math.hypot(ax, az);
  ax /= m;
  az /= m;
  let best = null,
    bs = -1e9;
  for (const q of teams[ti].players) {
    if (q === c || q.off || q.role === 'GK') continue;
    const dx = q.pos.x - c.pos.x,
      dz = q.pos.z - c.pos.z,
      d = Math.hypot(dx, dz) || 1;
    const k = (dx * ax + dz * az) / d;
    if (k < 0.35 || d < 6) continue;
    const sc = k * 1.6 - Math.abs(d - 22) / 40;
    if (sc > bs) {
      bs = sc;
      best = q;
    }
  }
  let tx, tz;
  if (best) {
    const lead = best.pos.clone().addScaledVector(best.vel, 0.9);
    tx = lead.x + ax * 1.5;
    tz = lead.z + az * 1.5;
  } else {
    tx = c.pos.x + ax * 20;
    tz = c.pos.z + az * 20;
  }
  tx = clamp(tx, -FL + 1, FL - 1);
  tz = clamp(tz, -FW + 1, FW - 1);
  const dx = tx - ball.pos.x,
    dz = tz - ball.pos.z,
    d = Math.max(2, Math.hypot(dx, dz)),
    tt = clamp(0.6 + d * 0.03, 0.75, 1.7),
    hs = d / tt;
  kick(c, (dx / d) * hs, (G * tt) / 2, (dz / d) * hs, 0.45);
  if (best) {
    best.expect = 2.4;
    if (human[best.team]) setCtrl(best);
  }
}
// Kick-off rule: the taker can't run, shoot or dribble; his first touch has to be a pass back to a teammate
function koPass(ti) {
  const ko = state.koLock,
    c = ko && ko.tk;
  if (!c || ball.owner !== c) {
    state.koLock = null;
    return;
  }
  const dir = teams[ti].dir,
    iw = human[ti] ? teamInput(ti) : { x: 0, z: 0 };
  let ax = iw.x,
    az = iw.z;
  if (ax * dir > -0.2 || Math.hypot(ax, az) < 0.2) {
    ax = -dir;
    az = 0;
  }
  const m = Math.hypot(ax, az);
  ax /= m;
  az /= m;
  let best = null,
    bs = -1e9;
  for (const q of teams[ti].players) {
    if (q === c || q.off || q.role === 'GK') continue;
    const dx = q.pos.x - c.pos.x,
      dz = q.pos.z - c.pos.z;
    if (dx * dir > -1) continue;
    const d = Math.hypot(dx, dz) || 1,
      k = (dx * ax + dz * az) / d,
      sc = k * 1.2 - Math.abs(d - 9) / 20;
    if (sc > bs) {
      bs = sc;
      best = q;
    }
  }
  state.koLock = null;
  if (best) doPass(c, best);
  else kick(c, -dir * 12, 0.4, 0, 0.3);
}
const koMine = (ti) => state.koLock && state.koLock.tm === ti;
function tryTackle(p) {
  if (state.koLock) return;
  if (p.tackleCD > 0) return;
  p.tackleCD = 0.7;
  p.kickAnim = 0.3;
  const o = ball.owner;
  if (!o || o.team === p.team || inHands(o)) return;
  const near = dxz(p.pos, o.pos) < 2.1,
    win = clamp(
      0.5 +
        0.3 * ovrQ(p) -
        0.15 * ovrQ(o) +
        0.08 +
        0.14 * trK(p) -
        0.12 * trK(o) +
        (styOf(p).tkl || 0) -
        (styOf(o).keep || 0),
      0.2,
      0.92,
    );
  if (near && Math.random() < win) steal(p);
  else if (near && Math.random() < 0.3) foul(p, o, 'tackle');
  else p.stun = 0.35;
}
function startCharge() {
  if (!playing()) return;
  if (gkHolding(net.me)) {
    if (guest()) sendEv('e');
    else gkAct(net.me, 'kick');
    return;
  }
  if (koMine(net.me)) return;
  const c = ctrls[net.me];
  if (ball.owner === c || (!ball.owner && nearBall(c, 2.4))) {
    state.charge = 0;
    $('#power').hidden = false;
  } else if (ball.owner && ball.owner.team !== net.me) {
    if (guest()) sendEv('t');
    else tryTackle(c);
  }
}
function releaseCharge() {
  if (state.charge < 0) return;
  const power = Math.min(state.charge, 1);
  state.charge = -1;
  $('#power').hidden = true;
  if (!playing()) return;
  const iw = inputWorld();
  if (guest()) {
    sendEv('k', Math.round(power * 100) / 100, Math.round(iw.z * 100) / 100);
    return;
  }
  doShoot(net.me, power, iw.z);
}
function doShoot(ti, power, iz) {
  if (koMine(ti)) return;
  const c = ctrls[ti];
  if (ball.owner === c || (!ball.owner && nearBall(c, 2.4) && c.kickCD <= 0)) {
    const aimZ = Math.abs(iz) > 0.25 ? Math.sign(iz) * GW * 0.72 : -Math.sign(c.pos.z || 1) * GW * 0.45;
    const d = Math.hypot(c.T.dir * FL - c.pos.x, c.pos.z);
    shootAt(
      c,
      aimZ,
      Math.max(0.15, power),
      (Math.random() - 0.5) * (1.1 + d * 0.07),
      power > 0.88 ? (power - 0.88) * 16 : 0,
    );
  }
}
// Stepover: the leg circles the ball on one side, defenders lean that way, then he bursts off the other side

// setters: other modules can read these variables but only this module can assign them
export function setTouchSprint(v) {
  return (touchSprint = v);
}
export function setCamMode(v) {
  return (camMode = v);
}

export {
  actionLob,
  actionPass,
  camMode,
  doShoot,
  guest,
  inputWorld,
  joy,
  keys,
  koMine,
  koPass,
  localSprint,
  playing,
  releaseCharge,
  startCharge,
  teamInput,
  teamSprint,
  touchSprint,
  tryTackle,
};
