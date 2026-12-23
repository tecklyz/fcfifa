import {
  FL,
  FW,
  GW,
  R10,
  accel,
  all,
  ball,
  clamp,
  ctrls,
  dxz,
  human,
  lerpAngle,
  offLineA,
  offsideOn,
  rand,
  separate,
  shapeSpot,
  state,
  steer,
  teamInput,
  teamSprint,
  teams,
} from '../game.js';

/* ---------- Everybody keeps moving while a set piece is taken ----------
   Attackers make runs, defenders stick with their man, the rest take up their shape, and the side that isn't taking it can
   move its own player. m: { kind, tm, tk (taker), O (ball spot), fixed (players who stand still), keeper (in goal at a shot) } */
const RUN = { 'Throw-in': 4.5, Corner: 2.4, 'Goal kick': 5, 'Free kick': 4.5, Direct: 2.6, Penalty: 1.8 };
const CLEAR = { 'Throw-in': 2.5, Direct: 8 }; // how far opponents stay from the ball

function movePlan(m) {
  const { kind, tm, O } = m,
    T = teams[tm],
    dir = T.dir,
    gx = dir * FL,
    free = (p) => !p.off && p.role !== 'GK' && p !== m.tk && !m.fixed.has(p),
    att = T.players.filter(free),
    def = teams[1 - tm].players.filter(free),
    plan = (m.plan = new Map());
  let runners;
  if (kind === 'Corner') runners = att.filter((p) => Math.abs(p.pos.x - gx) < 17 && Math.abs(p.pos.z) < 14);
  else if (kind === 'Throw-in') runners = att.slice().sort((a, b) => dxz(a.pos, O) - dxz(b.pos, O)).slice(0, 4);
  else if (kind === 'Penalty') runners = [];
  else runners = att.slice().sort((a, b) => b.f.a - a.f.a).slice(0, 4);
  runners.forEach((p, i) => {
    const q = { do: 'run', x: p.pos.x, z: p.pos.z };
    // at a shot on goal they get between the wall and the far post
    if (kind === 'Direct') Object.assign(q, { x: gx - dir * (9 + (i % 2) * 3), z: -Math.sign(O.z || 1) * (1 + i * 2.6) });
    if (kind === 'Free kick' || kind === 'Goal kick') {
      const s = shapeSpot(p, true);
      q.x = kind === 'Goal kick' ? p.pos.x + dir * (p.role === 'FWD' ? 13 : 6) : s.x;
      q.z = s.z;
    }
    plan.set(p, q);
  });
  const left = new Set(def);
  for (const r of runners) {
    let best = null,
      bd = 30;
    for (const d of left) {
      const x = Math.hypot(d.pos.x - plan.get(r).x, d.pos.z - plan.get(r).z);
      if (x < bd) {
        bd = x;
        best = d;
      }
    }
    if (!best) continue;
    left.delete(best);
    plan.set(best, { do: 'mark', who: r });
  }
  for (const p of [...att, ...def]) {
    if (plan.has(p)) continue;
    // two defenders stay on the posts at a corner; at a penalty everyone waits outside the box
    const stay = kind === 'Penalty' || (kind === 'Corner' && p.team !== tm && Math.abs(p.pos.x - gx) < 3);
    plan.set(p, { do: stay ? 'stay' : 'shape', x: p.pos.x, z: p.pos.z });
  }
  for (const q of plan.values()) Object.assign(q, { ox: 0, oz: 0, t: rand(0, 0.7) });
}
// The teammate the ball is meant for runs on to it. pts: the ball's path, left: seconds until it gets there,
// star: a great header of the ball, who goes for it whenever he can get there in time
const SPRINT = 9.2;
function moveTarget(m, pts, left, star) {
  const E = pts[pts.length - 1],
    a = pts[pts.length - 2],
    n = Math.hypot(E.x - a.x, E.z - a.z) || 1,
    high = E.y > 1.05;
  // for a header he meets it with his forehead, facing the ball
  m.E = high ? { x: E.x + ((E.x - a.x) / n) * 0.31, z: E.z + ((E.z - a.z) / n) * 0.31 } : { x: E.x, z: E.z };
  m.high = high;
  m.left = left;
  let best = null,
    bd = 14;
  for (const p of teams[m.tm].players) {
    if (p.off || p.role === 'GK' || p === m.tk) continue;
    const d = dxz(p.pos, m.E);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (star && star !== m.tk && !star.off && star.stun <= 0 && dxz(star.pos, m.E) < Math.min(11, (left - 0.35) * SPRINT)) best = star;
  m.recv = best;
}
// times his run so that he gets to the ball together with it, and jumps
function attackBall(p, m, dt) {
  const dx = m.E.x - p.pos.x,
    dz = m.E.z - p.pos.z,
    d = Math.hypot(dx, dz),
    v = d < 0.05 ? 0 : clamp(d / Math.max(m.left - 0.12, 0.08), 0, SPRINT);
  accel(p, (dx / (d || 1)) * v, (dz / (d || 1)) * v, dt);
  if (m.left < 0.22 && d < 1.6 && !(p.header > 0)) p.header = 0.45;
}
function moveKeeper(p, m, dt) {
  const gx = -p.T.dir * FL,
    dx = ball.pos.x - gx,
    dz = ball.pos.z,
    d = Math.hypot(dx, dz) || 1,
    near = p.team !== m.tm,
    out = near ? clamp(d * 0.12, 0.6, 5) : clamp(d * 0.2, 2, 13);
  let x = gx + (dx / d) * out,
    z = clamp((dz / d) * out, -GW + 1, GW - 1);
  if (m.kind === 'Corner' && near) {
    x = gx + p.T.dir * 0.8;
    z = Math.sign(dz) * 0.5;
  }
  steer(p, x, z + Math.sin(state.time * 1.9 + p.phase) * 0.7, 3.2, dt);
}
function moveOne(p, m, q, dt, live, struck) {
  const dir = p.T.dir,
    att = p.team === m.tm,
    sp = p.speed;
  if (human[p.team] && ctrls[p.team] === p && !att && m.kind !== 'Penalty') {
    const iw = teamInput(p.team),
      v = Math.hypot(iw.x, iw.z) > 0.1 ? sp * (teamSprint(p.team) ? 1.32 : 1) : 0;
    accel(p, iw.x * v, iw.z * v, dt);
    return;
  }
  // he waits for the right moment, then sprints
  if (live && m.high && p === m.recv && m.left < dxz(p.pos, m.E) / 7 + 0.4) {
    attackBall(p, m, dt);
    return;
  }
  if (live && m.E && ((p === m.recv && !m.high) || (q.do === 'mark' && q.who === m.recv && struck))) {
    steer(p, m.E.x + (p === m.recv ? 0 : dir * -0.9), m.E.z, sp * (p === m.recv ? 1.15 : 1.05), dt);
    if (m.high && m.left < 0.2 && dxz(p.pos, m.E) < 1.5 && !(p.header > 0)) p.header = 0.45; // his marker jumps with him
    return;
  }
  // after a shot they follow in for the rebound
  if (struck && (m.kind === 'Direct' || m.kind === 'Penalty') && Math.abs(p.pos.x - m.O.x) < 25) {
    const gx = teams[m.tm].dir * FL;
    steer(p, gx - teams[m.tm].dir * (att ? 7 : 5), p.pos.z * 0.6, sp * 0.85, dt);
    return;
  }
  q.t -= dt;
  if (q.t <= 0) {
    // a new little run: sometimes a sharp one, sometimes a few steps back
    const r = RUN[m.kind] * (q.do === 'run' ? rand(0.4, 1) : q.do === 'stay' ? 0.8 : 0.5),
      a = rand(0, Math.PI * 2);
    q.ox = Math.cos(a) * r;
    q.oz = Math.sin(a) * r;
    q.v = q.do === 'run' ? rand(0.6, 1) : rand(0.4, 0.6);
    q.t = q.do === 'run' ? rand(0.7, 1.7) : rand(1.2, 2.6);
  }
  let x, z;
  if (q.do === 'mark') {
    // goal side of his man, a step behind him
    const w = q.who;
    x = w.pos.x - dir * 1 - w.vel.x * 0.1;
    z = w.pos.z + (w.pos.z > 0 ? -0.5 : 0.5) - w.vel.z * 0.1;
    steer(p, x, z, sp * 0.95, dt);
    return;
  }
  if (q.do === 'shape') {
    const s = shapeSpot(p, att);
    x = s.x;
    z = s.z;
  } else {
    x = q.x;
    z = q.z;
  }
  x += q.ox;
  z += q.oz;
  if (att && offsideOn && (m.kind === 'Free kick' || m.kind === 'Direct'))
    x = dir * Math.min(x * dir, Math.max(offLineA(p.team), ball.pos.x * dir, 0) - 0.6);
  steer(p, clamp(x, -FL + 1.5, FL - 1.5), clamp(z, -FW + 1.5, FW - 1.5), sp * (q.v || 0.6), dt);
}
// live: the taker has started his run-up; struck: the ball has been played
function restartMove(m, dt, live, struck) {
  if (live && m.left !== undefined) m.left -= dt;
  if (!m.plan) movePlan(m);
  const still = [m.tk, ...m.fixed].map((p) => [p, p.pos.x, p.pos.z]);
  for (const p of all) {
    if (p.off || p === m.tk || m.fixed.has(p)) continue;
    if (p.stun > 0) accel(p, 0, 0, dt);
    else if (p.role === 'GK') moveKeeper(p, m, dt);
    else {
      // a substitute or a changed side has no job yet
      if (!m.plan.has(p)) m.plan.set(p, { do: 'shape', ox: 0, oz: 0, t: 0 });
      moveOne(p, m, m.plan.get(p), dt, live, struck);
    }
    p.pos.addScaledVector(p.vel, dt);
  }
  separate();
  for (const [p, x, z] of still) {
    p.pos.x = x;
    p.pos.z = z;
  }
  const gx = teams[m.tm].dir * FL,
    gd = teams[m.tm].dir;
  for (const p of all) {
    if (p.off || p === m.tk || m.fixed.has(p)) continue;
    const r = CLEAR[m.kind] || R10 + 0.2,
      dx = p.pos.x - m.O.x,
      dz = p.pos.z - m.O.z,
      d = Math.hypot(dx, dz) || 0.01;
    if (!struck && p.role !== 'GK' && m.kind === 'Penalty') {
      // out of the box by the nearest side
      const inX = 15.2 - (gx - p.pos.x) * gd,
        inZ = 16.8 - Math.abs(p.pos.z);
      if (inX > 0 && inZ > 0) {
        if (inX < inZ) p.pos.x -= gd * inX;
        else p.pos.z += Math.sign(p.pos.z || 1) * inZ;
      }
    } else if (!struck && p.role !== 'GK' && d < (p.team === m.tm ? 1.6 : r)) {
      const k = (p.team === m.tm ? 1.6 : r) / d;
      p.pos.x = m.O.x + dx * k;
      p.pos.z = m.O.z + dz * k;
    }
    p.pos.x = clamp(p.pos.x, -FL - 1, FL + 1);
    p.pos.z = clamp(p.pos.z, -FW + 0.3, FW - 0.3);
    const v = Math.hypot(p.vel.x, p.vel.z),
      run = v > 1.8 && p.role !== 'GK';
    p.square = p.role === 'GK';
    p.facing = lerpAngle(
      p.facing,
      run ? Math.atan2(p.vel.z, p.vel.x) : Math.atan2(ball.pos.z - p.pos.z, ball.pos.x - p.pos.x),
      1 - Math.exp(-8 * dt),
    );
  }
  // the keeper shuffles on his line until the shot
  if (m.keeper && !struck) {
    const g = m.keeper,
      z = m.kz + Math.sin(state.time * 2.3) * (m.kind === 'Penalty' ? 0.45 : 0.3);
    g.vel.set(0, 0, clamp((z - g.pos.z) / Math.max(dt, 1e-3), -1.2, 1.2));
    g.pos.z += g.vel.z * dt;
    g.square = true;
  } else if (m.keeper) m.keeper.vel.set(0, 0, 0);
}

export { moveTarget, restartMove };
