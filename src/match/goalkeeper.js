import {
  BR,
  FL,
  FW,
  G,
  GW,
  ball,
  banner,
  chaseBall,
  clamp,
  dxz,
  foul,
  guest,
  human,
  inHands,
  kick,
  nearestTo,
  net,
  playing,
  rand,
  sendEv,
  setCtrl,
  sfx,
  state,
  steer,
  take,
  teamInput,
  teams,
  trK,
} from '../game.js';

/* ---------- Goalkeeper: hold, throw, dropkick, rush ---------- */
const gkHolding = (ti) => {
  const o = ball.owner;
  return inHands(o) && o.team === ti && human[ti] ? o : null;
};
function gkAimTarget(gk, ti, far) {
  const iw = teamInput(ti);
  let ax = iw.x,
    az = iw.z;
  if (Math.hypot(ax, az) < 0.2) {
    ax = gk.T.dir;
    az = 0;
  }
  const m = Math.hypot(ax, az);
  ax /= m;
  az /= m;
  const ideal = far ? 34 : 14;
  let best = null,
    bs = -1e9;
  for (const q of teams[ti].players) {
    if (q === gk || q.off) continue;
    const dx = q.pos.x - gk.pos.x,
      dz = q.pos.z - gk.pos.z,
      d = Math.hypot(dx, dz) || 1,
      k = (dx * ax + dz * az) / d;
    if (k < 0.3 || d < 5) continue;
    const sc = k * 1.4 - Math.abs(d - ideal) / 30;
    if (sc > bs) {
      bs = sc;
      best = q;
    }
  }
  return best;
}
// Throw rolls it along the ground; dropkick drops it from the hands and volleys it high to land on the target
function gkRelease(gk, ti, tx, tz, kind) {
  tx = clamp(tx, -FL + 1, FL - 1);
  tz = clamp(tz, -FW + 1, FW - 1);
  let recv = null,
    rd = 1e9;
  for (const q of teams[ti].players) {
    if (q === gk || q.off || q.role === 'GK') continue;
    const d = Math.hypot(q.pos.x - tx, q.pos.z - tz);
    if (d < rd) {
      rd = d;
      recv = q;
    }
  }
  {
    const e = (1 - trK(gk)) * Math.min(6, Math.hypot(tx - gk.pos.x, tz - gk.pos.z) * 0.09);
    tx = clamp(tx + rand(-e, e), -FL + 1, FL - 1);
    tz = clamp(tz + rand(-e, e), -FW + 1, FW - 1);
  }
  gk.facing = Math.atan2(tz - gk.pos.z, tx - gk.pos.x);
  ball.pos.set(gk.pos.x + Math.cos(gk.facing) * 0.5, kind === 'kick' ? 0.5 : BR, gk.pos.z + Math.sin(gk.facing) * 0.5);
  const dx = tx - ball.pos.x,
    dz = tz - ball.pos.z,
    d = Math.max(2, Math.hypot(dx, dz));
  if (kind === 'kick') {
    const tt = clamp(0.7 + d * 0.025, 0.9, 2.2),
      hs = d / tt;
    kick(gk, (dx / d) * hs, (BR - ball.pos.y + (G * tt * tt) / 2) / tt, (dz / d) * hs, 0.7);
  } else {
    const sp = clamp(5 + d * 0.85, 9, 24);
    kick(gk, (dx / d) * sp, 0.6, (dz / d) * sp, 0.25);
  }
  gk.kickCD = 0.8;
  ball.gkTried = true;
  if (recv) {
    recv.expect = 2.6;
    if (human[recv.team]) setCtrl(recv);
  }
}
function gkAct(ti, kind, tx, tz) {
  const gk = gkHolding(ti);
  if (!gk || state.freeze > 0 || state.goalTimer > 0) return false;
  if (tx === undefined) {
    const q = gkAimTarget(gk, ti, kind === 'kick');
    if (q) {
      const lead = q.pos.clone().addScaledVector(q.vel, kind === 'kick' ? 1 : 0.4);
      tx = lead.x;
      tz = lead.z;
    } else {
      tx = gk.pos.x + gk.T.dir * (kind === 'kick' ? 40 : 15);
      tz = gk.pos.z;
    }
  }
  if (!kind) kind = Math.hypot(tx - gk.pos.x, tz - gk.pos.z) > 24 ? 'kick' : 'throw';
  gkRelease(gk, ti, tx, tz, kind);
  return true;
}
// R: your keeper charges out at the ball carrier to win it
function gkRush(ti = net.me) {
  if (!playing()) return;
  if (guest() && ti === net.me) {
    sendEv('r');
    return;
  }
  const gk = teams[ti].players[0];
  if (!gk || gk.off || ball.owner === gk || gk.rush > 0) return;
  const o = ball.owner;
  if (o && o.team === ti) {
    if (ti === net.me) banner('', 'Keeper rush is for defending', '', 1);
    return;
  }
  gk.rush = 4;
  gk.rushAtt = 0;
  gk.stun = 0;
  banner('', 'Keeper rush!', 'l', 0.9);
}
function aiGK(p, sp, dt) {
  if (p.rush > 0) {
    const o = ball.owner,
      ownGx = -p.T.dir * FL;
    if ((o && o.team === p.team) || Math.abs(ball.pos.x - ownGx) > 58) {
      p.rush = 0;
      aiGKBase(p, sp, dt);
      return;
    }
    steer(p, ball.pos.x, ball.pos.z, sp * (1.45 + 0.35 * trK(p)), dt);
    p.rushAtt = (p.rushAtt || 0) - dt;
    if (o && o.team !== p.team && p.rushAtt <= 0 && dxz(p.pos, o.pos) < 1.3) {
      p.rushAtt = 0.8;
      const r = Math.random();
      if (r < 0.6 + 0.25 * trK(p)) {
        p.rush = 0;
        o.stun = 0.6;
        o.kickCD = 0.6;
        take(p);
        sfx.kick(0.3);
        banner('', 'Keeper claims it', '', 1);
      } else if (r < 0.72) {
        p.rush = 0;
        foul(p, o, 'tackle');
      } else p.stun = 0.35;
    }
    return;
  }
  aiGKBase(p, sp, dt);
}
function aiGKBase(p, sp, dt) {
  const dir = p.T.dir,
    gx = -dir * FL;
  let tx = gx + dir * 1.2,
    tz = clamp(ball.pos.z * 0.3, -GW + 0.6, GW - 0.6);
  if (!ball.owner && ball.vel.x * -dir > 6) {
    const t = Math.abs(gx - ball.pos.x) / Math.abs(ball.vel.x);
    if (t < 1.6) {
      steer(p, gx + dir * 0.8, clamp(ball.pos.z + ball.vel.z * t, -GW - 0.4, GW + 0.4), sp * 1.65, dt);
      return;
    }
  }
  const db = Math.hypot(ball.pos.x - gx, ball.pos.z);
  if (!ball.owner && db < 15 && nearestTo(p.team, ball.pos, false) === p) {
    chaseBall(p, sp * 1.1, dt);
    return;
  }
  if (ball.owner && ball.owner.team !== p.team && db < 16) {
    const vx = ball.pos.x - gx,
      vz = ball.pos.z,
      m = Math.hypot(vx, vz) || 1;
    tx = gx + (vx / m) * 3;
    tz = (vz / m) * 3;
  }
  steer(p, tx, tz, sp, dt);
}

export { aiGK, gkAct, gkHolding, gkRelease, gkRush };
