import {
  BR,
  FL,
  G,
  all,
  ball,
  clamp,
  commEv,
  dxz,
  gkInBox,
  human,
  offLineA,
  offsideHit,
  offsideOn,
  offsideSnap,
  ovrQ,
  passNote,
  rand,
  setCtrl,
  sfx,
  state,
  styOf,
  teams,
  trK,
} from '../game.js';

/* ---------- Ball actions ---------- */
function take(p) {
  if (offsideHit(p)) return;
  if (p !== state.passFrom) passNote(p);
  // the other side has won it: older offsides don't matter any more
  if (state.missOff && state.missOff.p.team !== p.team) state.missOff = null;
  if (state.passOff && state.passOff.ti !== p.team) state.passOff = state.lastOn = null;
  if (state.offs) state.offs = null;
  // keeper: no hands from a teammate's pass (back-pass) or outside his own box; he plays it with his feet
  if (p.role === 'GK') {
    const lk = state.lastKicker;
    p.feet = !!(lk && lk !== p && lk.team === p.team && state.lastTouch === p.team) || !gkInBox(p);
  }
  ball.owner = p;
  ball.vel.set(0, 0, 0);
  p.hold = 0;
  if (p.role === 'GK') {
    p.rush = 0;
  }
  p.think = 0.25 + Math.random() * 0.25;
  state.lastTouch = p.team;
  state.lastKicker = p;
  for (const q of all) q.expect = 0;
  if (human[p.team]) setCtrl(p);
}
function kick(p, vx, vy, vz, power = 0.5) {
  state.koLock = null;
  ball.owner = null;
  ball.vel.set(vx, vy, vz);
  ball.pos.y = Math.max(ball.pos.y, BR);
  ball.gkTried = false;
  passNote(p);
  state.passFrom = p;
  state.passT = state.time;
  p.kickCD = 0.32;
  p.kickAnim = 0.28;
  state.lastTouch = p.team;
  state.lastKicker = p;
  for (const q of all) q.expect = 0;
  sfx.kick(power);
  offsideSnap(p);
}
function doPass(p, t) {
  const lead = t.pos.clone().addScaledVector(t.vel, 0.45),
    pe = (1 - ovrQ(p)) * 1.3 * (styOf(p).pass || 1);
  lead.x += rand(-pe, pe);
  lead.z += rand(-pe, pe);
  const dx = lead.x - ball.pos.x,
    dz = lead.z - ball.pos.z,
    d = Math.max(0.1, Math.hypot(dx, dz));
  const sp = clamp(5 + d * 0.85, 9, 28),
    lob = d > 26;
  kick(p, (dx / d) * (lob ? sp * 0.82 : sp), lob ? Math.min(9, d * 0.28) : 0.6, (dz / d) * (lob ? sp * 0.82 : sp), 0.3);
  t.expect = 1.6;
  if (human[t.team]) setCtrl(t);
}
function shootAt(p, aimZ, power, errZ, errH) {
  const q = ovrQ(p),
    em = (1.35 - 0.7 * q) * (1 - 0.3 * trK(p)) * (styOf(p).aim || 1);
  errZ *= em;
  errH *= em;
  const gx = p.T.dir * FL,
    dx = gx - ball.pos.x,
    dz = aimZ + errZ - ball.pos.z,
    d = Math.max(1, Math.hypot(dx, dz));
  const sp = 17 + 15 * power + 2 * q + 1.5 * trK(p) + (styOf(p).pow || 0),
    tt = d / sp,
    h = Math.max(0.25, 0.25 + power * 1.5 + errH);
  const vy = (h - ball.pos.y + (G / 2) * tt * tt) / tt;
  kick(p, (dx / d) * sp, Math.min(vy, 15), (dz / d) * sp, power);
  state.shots[p.team]++;
  if (p.st) p.st.sh++;
  state.lastShotT = state.time;
  commEv('shot', { p: all.indexOf(p) });
}
function bestPass(p, long) {
  let best = null,
    bs = -1e9;
  const dir = p.T.dir,
    offA = offsideOn && !human[p.team] ? Math.max(offLineA(p.team), p.pos.x * dir, 0) + (Math.random() < 0.55 ? 3 : 0.35) : 1e9; // sometimes he doesn't see that a teammate is just off
  for (const q of p.T.players) {
    if (q === p || q.role === 'GK' || q.off || q.pos.x * dir > offA) continue;
    const dx = q.pos.x - p.pos.x,
      dz = q.pos.z - p.pos.z,
      d = Math.hypot(dx, dz);
    if (d < 5 || (!long && d > 34)) continue;
    let open = 99,
      lane = 0;
    for (const o of teams[1 - p.team].players) {
      open = Math.min(open, dxz(o.pos, q.pos));
      const t = clamp(((o.pos.x - p.pos.x) * dx + (o.pos.z - p.pos.z) * dz) / (d * d), 0, 1);
      const ld = Math.hypot(p.pos.x + dx * t - o.pos.x, p.pos.z + dz * t - o.pos.z);
      if (ld < 1.8 && t > 0.1 && t < 0.95) lane++;
    }
    const s = dx * dir * 0.06 + Math.min(open, 8) * 0.25 - d * 0.012 - lane * 1.6;
    if (s > bs) {
      bs = s;
      best = q;
    }
  }
  return best ? { p: best, s: bs } : null;
}
function steal(p) {
  const o = ball.owner;
  if (!o) return;
  {
    const gx = -p.T.dir * FL;
    if (Math.abs(o.pos.x - gx) < 13 && Math.abs(o.pos.z) < 15)
      state.lastBoxLoss = {
        tm: o.team,
        time: state.time,
        done: false,
        // through the back of him: that's a penalty if it's challenged
        foul: ((p.pos.x - o.pos.x) * Math.cos(o.facing) + (p.pos.z - o.pos.z) * Math.sin(o.facing)) / (dxz(p.pos, o.pos) || 1) < -0.35,
      };
  }
  if (p.st) p.st.tk++;
  o.kickCD = 0.6;
  o.stun = 0.45;
  take(p);
  sfx.kick(0.2);
  if (Math.random() < 0.35) commEv('tackle', { p: all.indexOf(p) });
}

export { bestPass, doPass, kick, shootAt, steal, take };
