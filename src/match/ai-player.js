import {
  D,
  FL,
  FW,
  MENT_PUSH,
  accel,
  aiGK,
  aiOwner,
  inHands,
  lerpAngle,
  saveStep,
  all,
  ball,
  chaseBall,
  clamp,
  ctrls,
  dxz,
  human,
  ment,
  mentWeight,
  offLineA,
  offsideOn,
  ranks,
  slideTackle,
  state,
  steer,
  lerp,
  smooth,
  slotZ,
} from '../game.js';

function aiPlayer(p, dt) {
  const T = p.T,
    dir = T.dir,
    sp = p.speed * (p.team === 1 ? D.spd : 0.97);
  if (p.slide > 0 || p.off || p.celeb) return;
  // teammates run over to join the scorer
  if (state.goalTimer > 0) {
    const h = all.find((q) => q.celeb);
    if (h && p.team === h.team && p.role !== 'GK') {
      if (dxz(p.pos, h.pos) > 2.2) steer(p, h.pos.x, h.pos.z, p.speed * 0.95, dt);
      else accel(p, 0, 0, dt);
      return;
    }
  }
  if (p.role === 'GK') {
    p.square = false;
    if (p.save) {
      saveStep(p, dt);
      return;
    }
    p.gkP = null;
    // with the ball in his hands he turns up the pitch
    if (ball.owner === p && inHands(p)) p.facing = lerpAngle(p.facing, dir > 0 ? 0 : Math.PI, 1 - Math.exp(-5 * dt));
  }
  if (p.stun > 0) {
    accel(p, 0, 0, dt);
    return;
  }
  if (ball.owner === p) {
    aiOwner(p, sp, dt);
    return;
  }
  if (p.role === 'GK') {
    aiGK(p, sp, dt);
    return;
  }
  const own = ball.owner,
    ours = own && own.team === p.team,
    theirs = own && own.team !== p.team;
  if (p.expect > 0 && !own) {
    chaseBall(p, sp, dt);
    return;
  }
  if (!own && state.goalTimer <= 0) {
    if (
      ranks[p.team][0] === p ||
      (human[p.team] && ranks[p.team][0] === ctrls[p.team] && ranks[p.team][1] === p && dxz(p.pos, ball.pos) < 8)
    ) {
      chaseBall(p, sp, dt);
      return;
    }
  }
  if (theirs && state.freeze <= 0) {
    const Mp = ment[p.team];
    // ultra defensive sits off until the ball crosses halfway; attacking sends a second man to press
    if (ranks[p.team][0] === p && !(Mp === 0 && ball.pos.x * dir > 2)) {
      // AI slide tackle: lunge at where the ball carrier is heading
      const sd = dxz(p.pos, own.pos),
        rate = p.team === 1 && !human[1] ? { easy: 0.35, normal: 0.55, hard: 0.8 }[state.diff] || 0.55 : 0.3;
      if (sd > 1.4 && sd < 3.6 && Math.random() < dt * rate) {
        const tx = own.pos.x + own.vel.x * 0.22 - p.pos.x,
          tz = own.pos.z + own.vel.z * 0.22 - p.pos.z;
        if (slideTackle(p, { x: tx, z: tz })) return;
      }
      steer(p, own.pos.x - dir * 0.8, own.pos.z, sp, dt);
      return;
    }
    if (ranks[p.team][1] === p && Mp >= 3 && ball.pos.x * dir > -25) {
      steer(p, own.pos.x - dir * 1.4, own.pos.z + (p.pos.z > own.pos.z ? 1.6 : -1.6), sp * 0.95, dt);
      return;
    }
    if (ranks[p.team][1] === p) {
      const gx = -dir * FL,
        vx = gx - ball.pos.x,
        vz = -ball.pos.z,
        m = Math.hypot(vx, vz) || 1;
      steer(p, ball.pos.x + (vx / m) * 7, ball.pos.z + (vz / m) * 7, sp * 0.9, dt);
      return;
    }
  }
  const s = shapeSpot(p, ours);
  steer(p, s.x, s.z, sp * (ours && p.role === 'FWD' ? 1 : 0.8), dt);
}
// where he belongs when he has nothing else to do
function shapeSpot(p, ours) {
  const dir = p.T.dir;
  // keep the shape: defenders shift less with the ball than midfielders and forwards
  const ba = ball.pos.x * dir,
    sh = { DEF: [0.42, 0.4], MID: [0.55, 0.5], FWD: [0.6, 0.55] }[p.role] || [0.55, 0.5];
  let a, z;
  const M = ment[p.team],
    mp = MENT_PUSH[M] * mentWeight(p.team, p.role, p.f.z);
  if (ours) {
    a = p.f.a + 10 + ba * sh[0] + (p.role === 'FWD' ? 8 : 0) + mp * 1.1;
    z = slotZ(p.f, dir) * (1.15 + (M >= 3 ? 0.12 : 0)) + ball.pos.z * 0.25;
    // the back line steps up behind the attack, the centre backs as far as the halfway line
    if (p.role === 'DEF') a = Math.max(a, lerp(a, -1.5 + Math.min(0, mp), smooth(-15, 18, ba)));
    if (offsideOn && !state.pensOnly) {
      // forwards wait on the last man's shoulder and now and then set off too early
      const early = p.role === 'FWD' ? Math.max(0, Math.sin(state.time * 1.2 + p.phase * 2.3) - 0.3) * 3.6 : 0;
      const line = Math.max(offLineA(p.team), ba, 0) - 0.7;
      if (p.role === 'FWD') a = Math.max(a, Math.min(line, ba + 26 + Math.min(0, mp)));
      a = a > line - 1 ? line + early : a;
    }
  } else {
    a = p.f.a + ba * sh[1] - 3 + mp * 0.8;
    // the back line stays a little behind the ball: high while it's far away, dropping off as it comes closer
    // and the others stay in front of it: midfield just ahead, forwards ready for the counter-attack
    const back = clamp(ba - 14, -41, -5) + Math.min(0, mp);
    a = Math.max(a, back + ({ MID: 8, FWD: 20 }[p.role] || 0));
    z = slotZ(p.f, dir) * (0.8 - (M <= 1 ? 0.1 : 0)) + ball.pos.z * 0.35;
  }
  z += Math.sin(state.time * 0.6 + p.phase) * 1.6;
  return { x: clamp(a, -FL + 6, FL - 5) * dir, z: clamp(z, -FW + 3, FW - 3) };
}

export { aiPlayer, shapeSpot };
