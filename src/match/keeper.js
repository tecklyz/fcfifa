import {
  BR,
  D,
  FL,
  G,
  GH,
  GW,
  accel,
  all,
  ball,
  banner,
  clamp,
  commEv,
  dxz,
  foul,
  gkInBox,
  lerp,
  lerpAngle,
  ovrQ,
  rand,
  sfx,
  smooth,
  state,
  steer,
  styOf,
  svInc,
  take,
  teams,
  trK,
} from '../game.js';

/* ---------- Goalkeeper brain and saves in open play ----------
   He reads the flight of the ball, needs a moment to react, shuffles across and then dives, jumps or drops on it. A save only
   happens when his hands or body really reach the ball, so what you see is what counts.
   p.save: the save he is making. p.gkP: his pose for the animation, [tilt (+ is his local x side), feet height, kneel, arms to the ball] */
const HIP = 0.93, // heights on a standing player
  SHOULDER = 1.45,
  ARM = 0.64,
  LIE = 1.45; // tilt when he lies on his side
// his sideways direction (local x) when he faces f
const sideOf = (f) => ({ x: Math.sin(f), z: -Math.cos(f) });
const skillOf = (p) =>
  clamp(ovrQ(p) + 0.35 * trK(p) + (styOf(p).save || 0) * 4 + (p.team === 1 ? D.save * 2.6 : 0), -0.4, 1.35);

// the ball's path: calls f(t, x, y, z) every 1/60 s until it returns true
function flight(max, f) {
  const h = 1 / 60;
  let { x, y, z } = ball.pos,
    vx = ball.vel.x,
    vy = ball.vel.y,
    vz = ball.vel.z;
  for (let t = h; t < max; t += h) {
    vy -= G * h;
    x += vx * h;
    y += vy * h;
    z += vz * h;
    if (y < BR) {
      y = BR;
      vy = vy < -1.5 ? -vy * 0.55 : 0;
    }
    const k = Math.exp(-(y <= BR + 0.02 ? 0.85 : 0.06) * h);
    vx *= k;
    vz *= k;
    if (f(t, x, y, z)) return true;
  }
  return false;
}
// where a ball coming at goal can be met: g = how far to his side, a = how far forward, y = height, t = when, on = on target
function readShot(p) {
  const dir = p.T.dir,
    v = Math.hypot(ball.vel.x, ball.vel.z);
  if (v < 7 || ball.vel.x * dir > -2) return null;
  const nx = -ball.vel.x / v,
    nz = -ball.vel.z / v,
    f = Math.atan2(nz, nx),
    L = sideOf(f);
  let hit = null,
    on = false;
  flight(1.7, (t, x, y, z) => {
    const line = -x * dir >= FL - 0.25;
    // a lob over his head is met further back, where it has come down far enough
    if (!hit && (((x - p.pos.x) * nx + (z - p.pos.z) * nz <= 0.3 && y < 2.35) || line)) hit = { t, x, y, z };
    if (-x * dir >= FL) {
      on = Math.abs(z) < GW + 0.35 && y < GH + 0.3;
      return true;
    }
    return false;
  });
  if (!hit) return null;
  const dx = hit.x - p.pos.x,
    dz = hit.z - p.pos.z;
  return { t: hit.t, y: hit.y, g: dx * L.x + dz * L.z, a: dx * nx + dz * nz - 0.3, f, on, v };
}
/* starts a save. g, a, y: where the ball will be; T: seconds until then */
function startSave(p, f, g, a, y, T, kind = 'dive') {
  const s = g < 0 ? -1 : 1,
    d = Math.abs(g),
    low = y < 0.9;
  let th = d < 0.5 ? 0 : clamp((d - 0.35) * (low ? 1.25 : 0.85), 0.2, y > 1.8 ? 1.05 : LIE);
  if (kind === 'jump' || kind === 'scoop') th = 0;
  if (kind === 'smother') th = LIE * 0.95;
  const kn = th < 0.3 && low ? 1 : 0; // a ball straight at his feet: down on one knee
  T = Math.max(T, 0.05);
  // he can't tip over faster than a real body
  const reachT = Math.max(T, (th / 1.45) * 0.3, kn * 0.16),
    q = skillOf(p),
    lat = Math.max(-0.35, d - 0.42 - 0.52 * Math.sin(th)),
    top = 5.4 + 1.9 * q;
  let vl = clamp(lat / T, -top, top) * s,
    va = clamp(a / T, -3, 3);
  if (d < 0.35 || kn) vl = clamp((g * 0.8) / T, -2.5, 2.5);
  const L = sideOf(f);
  p.save = {
    kind,
    s,
    th: th * s,
    f,
    y: clamp(y - 0.1 - SHOULDER * Math.cos(th), 0.1 * Math.sin(th), 0.8),
    kn,
    T: reachT,
    T0: T,
    t: 0,
    vx: L.x * vl + Math.cos(f) * va,
    vz: L.z * vl + Math.sin(f) * va,
    g: d,
    hit: 0,
    held: false,
    px: p.pos.x,
    pz: p.pos.z,
  };
  p.gkP = [0, 0, 0, 0.3];
}
// his shoulders right now, from the pose
function shoulders(p) {
  const [th, y, kn] = p.gkP || [0, 0, 0],
    L = sideOf(p.facing),
    o = (SHOULDER - HIP) * Math.sin(th),
    fw = 0.12 + 0.32 * kn;
  return {
    x: p.pos.x + L.x * o + Math.cos(p.facing) * fw,
    y: y + SHOULDER * Math.cos(th) - 0.55 * kn,
    z: p.pos.z + L.z * o + Math.sin(p.facing) * fw,
  };
}
// distance from a point to his body, feet to head
function bodyGap(p, c) {
  const [th, y, kn] = p.gkP || [0, 0, 0],
    L = sideOf(p.facing),
    sn = Math.sin(th),
    cs = Math.cos(th),
    top = 1.75 - 0.5 * kn,
    ax = p.pos.x - L.x * HIP * sn,
    az = p.pos.z - L.z * HIP * sn,
    ux = L.x * sn,
    uz = L.z * sn,
    k = clamp((c.x - ax) * ux + (c.y - y) * cs + (c.z - az) * uz, 0, top);
  return Math.hypot(c.x - ax - ux * k, c.y - y - cs * k, c.z - az - uz * k);
}
// push the ball away: round the post or over the bar if it's close, otherwise out to the side
function parry(p, c, tip) {
  const dir = p.T.dir,
    w = Math.sign(c.z) || p.save?.s || 1,
    vx = Math.max(4, Math.abs(ball.vel.x) * 0.4),
    tl = Math.max(0.02, (FL - Math.abs(c.x)) / vx),
    vz = rand(8, 11);
  ball.pos.set(c.x, Math.max(BR, c.y), c.z);
  const behind = Math.random() < (tip ? 0.3 : 0.06); // most saves stay in play, a few go for a corner
  if (behind && c.y > 1.7 && c.y + 8.5 * tl - (G / 2) * tl * tl > GH + 0.4) ball.vel.set(-dir * vx, 8.5, w * 2);
  else if (behind && Math.abs(c.z) + vz * tl > GW + 0.5) ball.vel.set(-dir * vx, rand(1, 2.5), w * vz);
  else ball.vel.set(dir * rand(3, 7), rand(2, 4), w * rand(6, 11));
  ball.owner = null;
  ball.gkTried = true;
  p.kickCD = 0.35;
  state.lastTouch = p.team;
  sfx.kick(0.5);
  sfx.ooh();
}
function countSave(p, v, hold) {
  if (v < 9 || state.lastKicker?.team === p.team) return;
  svInc(all.indexOf(p));
  commEv('save', { p: all.indexOf(p), t: p.team, ...(hold ? { hold: 1 } : {}) });
}
// the ball reaches him: caught, pushed away or past him
function contact(p, c, v) {
  const S = p.save,
    h = shoulders(p),
    gap = Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z) - ARM,
    q = skillOf(p),
    body = bodyGap(p, c) < 0.42;
  if ((ball.sure && state.time < ball.sure) || (gap > 0.36 + 0.14 * q && !body)) {
    S.hit = -1;
    return;
  }
  S.hit = 1;
  const clean = clamp(1.02 - Math.max(0, v - 15) * 0.034 - S.g * 0.13 + (q - 0.5) * 0.25, 0.04, 0.98);
  if (gap < 0.2 && gkInBox(p) && Math.random() < clean) {
    const kicker = state.lastKicker;
    ball.pos.set(c.x, Math.max(BR, c.y), c.z);
    S.from = ball.pos.clone();
    if (v > 9 && kicker?.team !== p.team) sfx.ooh();
    countSave(p, v, true);
    take(p);
    if (ball.owner !== p) return; // offside was given
    S.held = !p.feet;
    S.tc = S.t;
    return;
  }
  countSave(p, v, false);
  parry(p, c, gap > 0.15);
}
// a sprawl at an attacker's feet
function smotherEnd(p) {
  const S = p.save,
    o = ball.owner,
    h = shoulders(p);
  S.hit = -1;
  if (Math.hypot(ball.pos.x - h.x, ball.pos.y - h.y, ball.pos.z - h.z) - ARM > 0.55) return;
  if (o && o.team !== p.team) {
    const r = Math.random();
    if (r > 0.52 + 0.3 * skillOf(p) + (S.rush ? 0.1 : 0)) {
      if (Math.random() < 0.12) foul(p, o, 'tackle');
      return;
    }
    o.stun = 0.6;
    o.kickCD = 0.6;
  } else if (o) return;
  S.hit = 1;
  S.from = ball.pos.clone();
  take(p);
  if (ball.owner !== p) return;
  S.held = !p.feet;
  S.tc = S.t;
  sfx.kick(0.3);
  banner('', 'Keeper claims it', '', 1);
}
// a rebound that stops beside him while he's on the ground: he reaches out and pulls it in
function grabLoose(p) {
  const S = p.save;
  if (ball.owner || S.held || p.kickCD > 0 || state.goalTimer > 0 || !gkInBox(p) || ball.scripted) return;
  if ((ball.sure && state.time < ball.sure) || ball.vel.length() > 9 || state.lastKicker?.team === p.team) return;
  const h = shoulders(p);
  if (Math.abs(ball.pos.x) > FL || Math.hypot(ball.pos.x - h.x, ball.pos.y - h.y, ball.pos.z - h.z) - ARM > 0.45) return;
  const from = ball.pos.clone();
  take(p);
  if (ball.owner !== p || p.feet) return;
  Object.assign(S, { hit: 1, held: true, from, tc: S.t });
}
function saveStep(p, dt) {
  const S = p.save;
  if (Math.hypot(p.pos.x - S.px, p.pos.z - S.pz) > 1.5) {
    // he was put somewhere else (kick-off, set piece)
    p.save = p.gkP = null;
    return;
  }
  S.t += dt;
  p.square = true;
  p.facing = lerpAngle(p.facing, S.f, 1 - Math.exp(-16 * dt));
  const k = clamp(S.t / S.T, 0, 1),
    e = k * (1.6 - 0.6 * k),
    flat = Math.abs(S.th) > 0.5,
    fall = S.y > 0.15 ? 0.16 + Math.sqrt(S.y / 9) * 0.8 : 0.12,
    tf = S.t - S.T,
    lie = flat ? (S.held ? 0.5 : S.hit > 0 && !ball.owner ? 0.12 : 0.3) : S.kn ? 0.25 : 0,
    loose = !ball.owner && state.goalTimer <= 0 && dxz(p.pos, ball.pos) < 14, // he scrambles up when there's a rebound
    up = flat ? (S.quick ? 0.45 : 0.75) : S.kn ? 0.4 : 0.12;
  if (tf <= fall + lie) S.quick = loose; // decided before he starts to get up
  let th, y, kn, ar;
  if (tf <= 0) {
    th = S.th * e;
    y = S.y * e;
    kn = S.kn * e;
    ar = Math.min(1, S.t / 0.09);
    p.vel.x = S.vx;
    p.vel.z = S.vz;
  } else {
    const d = clamp(tf / fall, 0, 1),
      r = clamp((tf - fall - lie) / up, 0, 1),
      down = flat ? S.s * lerp(Math.abs(S.th), LIE, d) : S.th * (1 - d);
    th = down * (1 - smooth(0, 0.62, r));
    y = lerp(S.y, flat ? 0.12 : 0, d * d) * (1 - smooth(0, 0.5, r));
    kn = flat ? Math.sin(Math.PI * smooth(0.1, 1, r)) : S.kn * (1 - smooth(0, 1, r));
    ar = S.held ? 1 : 1 - d;
    const sl = Math.exp(-(flat ? 5 : 9) * dt);
    p.vel.x *= sl;
    p.vel.z *= sl;
    if (tf > fall + lie + up) {
      p.save = p.gkP = null;
      return;
    }
  }
  p.gkP = [th, y, kn, ar];
  S.px = p.pos.x + p.vel.x * dt;
  S.pz = p.pos.z + p.vel.z * dt;
  if (S.hit && tf > 0) grabLoose(p);
  if (S.hit || state.goalTimer > 0) return;
  if (S.kind === 'smother') {
    // a shot while he's coming out: he can still block it with his body
    if (!ball.owner && S.t > 0.06) {
      const h = shoulders(p),
        near = Math.hypot(ball.pos.x - h.x, ball.pos.y - h.y, ball.pos.z - h.z) - ARM;
      if (near < 0.2 || bodyGap(p, ball.pos) < 0.5) {
        contact(p, ball.pos.clone(), ball.vel.length());
        return;
      }
    }
    if (S.t >= S.T && ball.owner) smotherEnd(p);
    else if (S.t > S.T + 0.35) S.hit = -1;
    return;
  }
  // has the ball reached him in this frame?
  if (ball.owner) {
    S.hit = -1;
    return;
  }
  const nx = Math.cos(S.f),
    nz = Math.sin(S.f),
    vn = -(ball.vel.x * nx + ball.vel.z * nz),
    da = (ball.pos.x - p.pos.x) * nx + (ball.pos.z - p.pos.z) * nz - 0.3,
    v = ball.vel.length();
  if (da <= Math.max(0, vn) * dt) {
    const tau = vn > 1 ? clamp(da / vn, -0.03, dt) : 0;
    contact(
      p,
      {
        x: ball.pos.x + ball.vel.x * tau,
        y: Math.max(BR, ball.pos.y + ball.vel.y * tau),
        z: ball.pos.z + ball.vel.z * tau,
      },
      v,
    );
  }
}
// where the ball is while he has it in his hands: from the catch to his chest, then along with him as he gets up
function gkHoldBall(p) {
  const S = p.save,
    [th, y, kn] = p.gkP || [0, 0, 0],
    L = sideOf(p.facing),
    o = (1.2 - HIP) * Math.sin(th),
    x = p.pos.x + L.x * o + Math.cos(p.facing) * 0.31,
    by = Math.max(BR + 0.04, y + 1.2 * Math.cos(th) - 0.42 * kn),
    z = p.pos.z + L.z * o + Math.sin(p.facing) * 0.31;
  if (!S || !S.from) {
    ball.pos.set(x, by, z);
    return;
  }
  const w = smooth(0, 0.3, S.t - S.tc);
  ball.pos.set(lerp(S.from.x, x, w), lerp(S.from.y, by, w), lerp(S.from.z, z, w));
}
// a slow ball he walks onto is scooped up from the grass
function gkScoop(p) {
  if (p.save || p.feet) return;
  const from = ball.pos.clone();
  startSave(p, p.facing, 0, 0, from.y, 0.12, 'scoop');
  Object.assign(p.save, { hit: 1, held: true, from, tc: 0, vx: p.vel.x * 0.4, vz: p.vel.z * 0.4 });
}
// moves to a place: small steps facing the ball when it's near, a run when it's far
function gkMove(p, x, z, sp, dt, run) {
  const d = Math.hypot(x - p.pos.x, z - p.pos.z),
    far = run || d > 4;
  steer(p, x, z, far ? sp : Math.min(sp, 3.4 + d * 0.9), dt);
  p.square = !far;
  if (!far) {
    const f = Math.atan2(ball.pos.z - p.pos.z, ball.pos.x - p.pos.x);
    p.facing = lerpAngle(p.facing, f, 1 - Math.exp(-9 * dt));
  }
}
// can he get to a loose ball before anybody else? Finds the first place where he can
function gkClaim(p, sp) {
  const dir = p.T.dir;
  let mine = null,
    first = null;
  const others = all.filter((q) => q !== p && !q.off && q.stun <= 0.2);
  let i = 0;
  flight(2.2, (t, x, y, z) => {
    if (i++ % 4) return false;
    if (Math.abs(x) > FL) return true;
    const out = x * dir + FL, // distance from his own goal line
      box = out < 12.5 && Math.abs(z) < 14.5;
    if (y < (box ? 2.55 : 0.9) && out < 24 && Math.hypot(x - p.pos.x, z - p.pos.z) / (sp * 1.2) + 0.12 < t) mine = { t, x, y, z };
    if (y < 1.9)
      for (const q of others)
        if (Math.max(0, Math.hypot(x - q.pos.x, z - q.pos.z) - 0.9) / (q.speed * 0.95) < t) {
          first = q;
          break;
        }
    return !!(mine || first);
  });
  return mine && (!first || (first.team !== p.team && mine.y > 1.6)) ? mine : null;
}
// is an attacker alone in front of him?
function clearRun(p, o) {
  const gx = -p.T.dir * FL,
    m = Math.hypot(o.pos.x - gx, o.pos.z) || 1;
  return !p.T.players.some((q) => {
    if (q === p || q.off || q.stun > 0) return false;
    const k = ((q.pos.x - gx) * (o.pos.x - gx) + q.pos.z * o.pos.z) / (m * m);
    return k > 0.05 && k < 1 && Math.hypot(gx + (o.pos.x - gx) * k - q.pos.x, o.pos.z * k - q.pos.z) < 3.5;
  });
}
function smother(p, rush) {
  const o = ball.owner,
    T = 0.24,
    x = ball.pos.x + (o ? o.vel.x : ball.vel.x) * T * 0.8,
    z = ball.pos.z + (o ? o.vel.z : ball.vel.z) * T * 0.8,
    f = Math.atan2(z - p.pos.z, x - p.pos.x),
    s = Math.random() < 0.5 ? -1 : 1,
    d = Math.hypot(x - p.pos.x, z - p.pos.z);
  // he spreads himself across the path, so his hands end in front of the attacker's feet
  startSave(p, f, s * 0.9, d - 0.45, 0.25, T, 'smother');
  p.save.rush = !!rush;
  const L = sideOf(f),
    va = clamp((d - 0.35) / T, 0, 7.5),
    vl = -s * 1.6;
  p.save.vx = Math.cos(f) * va + L.x * vl;
  p.save.vz = Math.sin(f) * va + L.z * vl;
}
function gkThink(p, sp, dt) {
  const dir = p.T.dir,
    gx = -dir * FL,
    q = skillOf(p),
    o = ball.owner;
  p.gkP = null;
  if (state.goalTimer > 0) {
    accel(p, 0, 0, dt);
    return;
  }
  if (!o) {
    // a new flight (kick, header, deflection): he needs a moment to see it
    const l = p.seen;
    if (!l || Math.hypot(ball.vel.x - l.x, ball.vel.z - l.z) > 4)
      p.react = state.time + clamp(0.21 - 0.11 * q, 0.07, 0.3) + rand(-0.02, 0.03);
    p.seen = { x: ball.vel.x, z: ball.vel.z };
    const R = readShot(p);
    if (R && (R.on || (Math.abs(R.g) < 1 && R.y < 2.3)) && R.t < 1.6) {
      if (state.time < p.react) {
        accel(p, p.vel.x * 0.6, p.vel.z * 0.6, dt);
        return;
      }
      const d = Math.abs(R.g),
        need = d < 0.5 ? (R.y < 0.9 ? 0.2 : 0.14) : clamp(0.16 + (d - 0.5) / (6 + 1.6 * q), 0.18, 0.5);
      if (R.t <= need + dt) {
        // a shot that is certain to go in beats him by a little; hard shots are read a little wrong
        const sure = ball.sure && state.time < ball.sure,
          er = (1.1 - 0.6 * clamp(q, 0, 1.2)) * clamp((R.v - 14) / 16, 0, 1) * 0.45,
          g = sure ? R.g - Math.sign(R.g || 1) * 0.8 : R.g + rand(-er, er);
        startSave(p, R.f, g, R.a, R.y, R.t);
        return;
      }
      const L = sideOf(R.f),
        tl = Math.max(0.12, R.t - 0.1),
        v = clamp(R.g / tl, -5 - 1.2 * q, 5 + 1.2 * q),
        b = R.a < -0.4 ? clamp(R.a / tl, -5.5, 0) : 0; // back towards his line
      accel(p, L.x * v + Math.cos(R.f) * b, L.z * v + Math.sin(R.f) * b, dt);
      p.square = true;
      p.facing = lerpAngle(p.facing, R.f, 1 - Math.exp(-12 * dt));
      return;
    }
    p.claimT = (p.claimT || 0) - dt;
    if (p.claimT <= 0) {
      p.claimT = 0.08;
      p.claim = gkClaim(p, sp);
      if (p.claim) p.claim.at = state.time + p.claim.t;
    }
    const C = p.claim;
    if (C && state.time < C.at + 0.3) {
      const left = C.at - state.time;
      if (C.y > 1.3 && left < 0.3 && Math.hypot(C.x - p.pos.x, C.z - p.pos.z) < 1.6) {
        // up for the cross
        const f = Math.atan2(ball.pos.z - p.pos.z, ball.pos.x - p.pos.x),
          L = sideOf(f),
          dx = C.x - p.pos.x,
          dz = C.z - p.pos.z;
        startSave(p, f, dx * L.x + dz * L.z, dx * Math.cos(f) + dz * Math.sin(f) - 0.3, C.y, Math.max(0.1, left), 'jump');
        p.claim = null;
        return;
      }
      gkMove(p, C.x, C.z, sp * 1.2, dt, Math.hypot(C.x - p.pos.x, C.z - p.pos.z) > 1.5);
      return;
    }
  } else {
    p.seen = p.claim = null;
    p.claimT = 0;
  }
  // stand on the line from the ball to the middle of the goal, further out as the angle needs it
  const vx = ball.pos.x - gx,
    vz = ball.pos.z,
    m = Math.hypot(vx, vz) || 1,
    theirs = o && o.team !== p.team;
  let out = clamp(m * 0.24, 1.2, 5.5);
  if (theirs && m < 21 && Math.abs(vz) < 15 && clearRun(p, o)) {
    out = clamp(m * 0.5, 1.6, 8);
    const d = dxz(p.pos, ball.pos);
    if (d < 2.5 && gkInBox(p) && Math.random() < dt * (4 + 4 * q)) {
      smother(p);
      return;
    }
  }
  gkMove(
    p,
    gx + dir * Math.max(0.8, (vx * dir * out) / m),
    clamp((vz / m) * out, -GW + 0.7, GW - 0.7),
    theirs && m < 24 ? sp * 0.95 : sp * 0.8,
    dt,
  );
}
// after a penalty or free kick his dive carries on in open play: he lands, gets up or grabs the rebound
function gkLand(p) {
  const d = p.dive;
  p.dive = null;
  if (!d || !d.s) return;
  const s = d.s,
    k = clamp(d.t / 0.3, 0.2, 1),
    th = 1.3 * k,
    L = sideOf(p.facing);
  // that dive turns about his feet, this one about his hips
  p.pos.x += L.x * s * HIP * Math.sin(th);
  p.pos.z += L.z * s * HIP * Math.sin(th);
  p.vel.set(0, 0, 0);
  const y = Math.max(0.12, 0.32 * Math.sin(Math.min(1, d.t / 0.45) * Math.PI * 0.9));
  p.save = { kind: 'dive', s, th: th * s, f: p.facing, y, kn: 0, T: 0.05, T0: 0.05, t: 0.05, vx: 0, vz: 0, g: 2, hit: 1, held: false, px: p.pos.x, pz: p.pos.z };
  p.gkP = [th * s, y, 0, 1];
}
// he held on to it in that dive
function gkLandHold(p) {
  const S = p.save;
  if (S && ball.owner === p && !p.feet) Object.assign(S, { held: true, from: ball.pos.clone(), tc: S.t });
}
// no save carries over into set pieces, half-time and so on
function gkReset() {
  for (const T of teams) {
    const p = T.players[0];
    if (p) p.save = p.gkP = p.claim = p.seen = null;
  }
}

export { gkHoldBall, gkLand, gkLandHold, gkReset, gkScoop, gkThink, saveStep, sideOf, smother };
