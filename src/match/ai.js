import {
  D,
  FL,
  FW,
  GW,
  SK,
  ball,
  bestPass,
  clamp,
  cornersDue,
  doPass,
  dxz,
  gkAct,
  gkRelease,
  human,
  inHands,
  kick,
  koPass,
  nearestOpp,
  rand,
  shootAt,
  stamMul,
  state,
  steer,
  stepover,
  teams,
} from '../game.js';

function accel(p, vx, vz, dt) {
  const sm = stamMul(p);
  vx *= sm;
  vz *= sm;
  const k = 1 - Math.exp(-8 * dt);
  p.vel.x += (vx - p.vel.x) * k;
  p.vel.z += (vz - p.vel.z) * k;
}
function chaseBall(p, sp, dt) {
  const d = dxz(p.pos, ball.pos),
    t = Math.min(0.7, d / Math.max(sp, 1));
  steer(p, ball.pos.x + ball.vel.x * t, ball.pos.z + ball.vel.z * t, sp, dt);
}

function aiOwner(p, sp, dt) {
  const dir = p.T.dir;
  p.hold += dt;
  if (p.stepAnim > (SK[p.skK] || SK.stepover).at) {
    const f = p.skK === 'ballroll' ? 2.2 : 0.25;
    accel(p, Math.cos(p.facing) * f, Math.sin(f ? p.facing : 0) * f, dt);
    return;
  }
  if (state.koLock && state.koLock.tk === p) {
    accel(p, 0, 0, dt);
    if (state.freeze <= 0 && p.hold > 1.8) koPass(p.team);
    return;
  }
  if (state.freeze > 0 || state.goalTimer > 0) {
    accel(p, 0, 0, dt);
    return;
  }
  if (inHands(p)) {
    accel(p, 0, 0, dt);
    if (human[p.team]) {
      if (p.hold > 6) gkAct(p.team, 'kick');
      return;
    }
    if (p.hold > 1.6) {
      const r = bestPass(p, true);
      if (r && dxz(r.p.pos, p.pos) < 24) doPass(p, r.p);
      else {
        const q = r ? r.p : null;
        gkRelease(p, p.team, q ? q.pos.x : p.pos.x + dir * 40, q ? q.pos.z : rand(-12, 12), 'kick');
      }
    }
    return;
  }
  const gx = dir * FL,
    dg = Math.hypot(gx - p.pos.x, p.pos.z),
    opp = nearestOpp(p),
    press = opp ? dxz(opp.pos, p.pos) : 99;
  // under pressure deep in his own box: put it out for a corner when the game is short of them
  {
    const own = -dir * FL;
    if (
      Math.abs(own - p.pos.x) < 17 &&
      Math.abs(p.pos.z) < 20 &&
      press < 4.5 &&
      cornersDue() > 1 &&
      Math.random() < dt * 2.5
    ) {
      const tz = (Math.sign(p.pos.z) || 1) * rand(9, FW - 4),
        tx = own - dir * 6,
        dx = tx - p.pos.x,
        dz = tz - p.pos.z,
        d = Math.hypot(dx, dz) || 1,
        sp2 = 22;
      kick(p, (dx / d) * sp2, rand(3, 7), (dz / d) * sp2, 0.8);
      return;
    }
  }
  if (press < 2.4 && Math.random() < dt * 1.2 && stepover(p)) return;
  p.think -= dt;
  if (p.think <= 0) {
    p.think = 0.22 + Math.random() * 0.22;
    if (dg < 24 && Math.abs(p.pos.z) < 18 && Math.random() < (dg < 14 ? 0.8 : 0.35)) {
      const acc = p.team === 1 ? D.acc : 0.7,
        gk = teams[1 - p.team].players[0];
      const aimZ = (gk.pos.z > 0 ? -1 : 1) * GW * rand(0.5, 0.85);
      shootAt(
        p,
        aimZ,
        clamp(0.55 + dg / 45, 0.6, 0.92),
        (Math.random() - 0.5) * (1 - acc) * 6 + (Math.random() - 0.5) * dg * 0.03,
        (Math.random() - 0.4) * (1 - acc) * 2,
      );
      return;
    }
    if (press < 3.2 && Math.random() < 0.55) {
      const r = bestPass(p);
      if (r) {
        doPass(p, r.p);
        return;
      }
    }
    if (p.hold > 2 && Math.random() < 0.3) {
      const r = bestPass(p);
      if (r && r.s > 0.6) {
        doPass(p, r.p);
        return;
      }
    }
  }
  let tz = p.pos.z * 0.7;
  if (opp && press < 7 && (opp.pos.x - p.pos.x) * dir > -1) {
    const oz = opp.pos.z - p.pos.z;
    tz = p.pos.z - Math.sign(oz || Math.random() - 0.5) * 9;
  }
  steer(p, gx, clamp(tz, -FW + 3, FW - 3), sp * 0.86, dt);
}

export { accel, aiOwner, chaseBall };
