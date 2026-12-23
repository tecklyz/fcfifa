import * as THREE from 'three';
import {
  isStar,
  $,
  BR,
  FL,
  FW,
  GH,
  GW,
  R10,
  all,
  ball,
  banner,
  camera,
  canDrag,
  chalExpire,
  clamp,
  clearTricks,
  commEv,
  dxz,
  guest,
  human,
  inputWorld,
  lerp,
  nearestTo,
  net,
  netSend,
  offsideHit,
  offsideSnap,
  pathLen,
  pick,
  placeFormation,
  r2,
  rand,
  setCtrl,
  sfx,
  show,
  spinBall,
  state,
  teams,
  moveTarget,
  restartMove,
  smooth,
} from '../game.js';

/* ---------- Set pieces: throw-ins, corners, goal kicks, long free kicks ---------- */
// The camera zooms in behind the ball; the taker taps a teammate or draws the pass. Crosses into the box can be headed.
let spKey = '';
const SP_KINDS = ['Throw-in', 'Corner', 'Goal kick', 'Free kick'];
function faceTo(p, x, z) {
  p.facing = Math.atan2(z - p.pos.z, x - p.pos.x);
}
function startSP(tm, x, z, kind) {
  state.offs = state.missOff = state.passOff = state.lastOn = null;
  clearTricks();
  const T = teams[tm],
    Dt = teams[1 - tm],
    dir = T.dir,
    gx = dir * FL;
  state.mode = 'sp';
  state.assistFor = null;
  state.passFrom = null;
  state.charge = -1;
  $('#power').hidden = true;
  for (const p of all) {
    p.vel.set(0, 0, 0);
    p.dive = null; // a keeper still down from the last shot gets up for this
    p.slide = 0;
    p.kickAnim = 0;
    p.stepAnim = 0;
    p.touchAnim = 0;
    p.celeb = null;
    p.rush = 0;
    p.header = 0;
    p.thr = 0;
  }
  ball.owner = null;
  ball.vel.set(0, 0, 0);
  const sp = { kind, tm, ph: 'setup', t: 0, n: (state.spN = (state.spN || 0) + 1), shot: null, pending: false };
  if (kind === 'Goal kick') placeFormation();
  const O = new THREE.Vector3(x, BR, z);
  let L;
  if (kind === 'Corner') L = new THREE.Vector3(gx - dir * 9 - x, 0, -z);
  else if (kind === 'Goal kick') L = new THREE.Vector3(-x, 0, 0);
  else if (kind === 'Throw-in') L = new THREE.Vector3(dir * 0.6, 0, -Math.sign(z || 1));
  else L = new THREE.Vector3(gx - x, 0, -z * 0.5);
  L.normalize();
  sp.L = L;
  let taker = kind === 'Goal kick' ? T.players[0] : nearestTo(tm, { x, z }, true);
  if (kind === 'Corner' && isHeaderman(taker)) {
    const alt = T.players
      .filter((p) => p !== taker && !p.off && p.role !== 'GK')
      .sort((a, b) => dxz(a.pos, { x, z }) - dxz(b.pos, { x, z }))[0];
    if (alt) taker = alt;
  } // he's needed in the box
  sp.tk = all.indexOf(taker);
  taker.stun = 0;
  if (kind === 'Throw-in') {
    const sg = Math.sign(z || 1);
    O.set(x, THROW_Y, sg * (FW + 0.3));
    taker.pos.set(O.x - L.x * THROW_X, 0, O.z - L.z * THROW_X);
  } else taker.pos.set(O.x - L.x * 1.6, 0, O.z - L.z * 1.6);
  taker.facing = Math.atan2(L.z, L.x);
  sp.O = O;
  ball.pos.copy(O);
  if (kind === 'Throw-in') throwHold(sp, 0);
  if (kind === 'Corner') {
    cornerSetup(tm, taker, O);
    commEv('corner', { t: tm });
    state.corners = state.corners || [0, 0];
    state.corners[tm]++;
  } else if (kind === 'Throw-in') throwSetup(tm, taker, O);
  for (const p of Dt.players) {
    if (p.off || p.role === 'GK') continue;
    const r = kind === 'Throw-in' ? 2.5 : R10 + 0.2,
      d = dxz(p.pos, O);
    if (d < r) {
      if (d > 0.01) {
        p.pos.x = O.x + ((p.pos.x - O.x) * r) / d;
        p.pos.z = O.z + ((p.pos.z - O.z) * r) / d;
      } else p.pos.x += r;
    }
    p.pos.x = clamp(p.pos.x, -FL - 2, FL + 2);
    p.pos.z = clamp(p.pos.z, -FW + 0.5, FW - 0.5);
  }
  if (human[tm]) setCtrl(taker);
  sp.mv = { kind, tm, tk: taker, O, fixed: new Set() };
  state.sp = sp;
  spShowUI(true);
  banner('', `${kind} · ${T.name}`, '', 1.2);
  sfx.whistle(1);
  if (net.on && net.host) netSend(true);
}
// These players score every header they win from a corner (team: shirt number)
const HEADERMEN = {
  POR: 7,
  MUN: 7,
  RMA: 7,
  NAS: 7,
  JUV: 7,
  BAR: 10,
  MIA: 10,
  ARG: 10,
  MCI: 9,
  NOR: 9,
  SWE: 10,
  TEC: 7,
};
const isHeaderman = (p) => !!p && !p.off && p.role !== 'GK' && isStar(p, HEADERMEN);
const headermanOf = (T) => T.players.find(isHeaderman) || null;
function cornerSetup(tm, taker, O) {
  const T = teams[tm],
    Dt = teams[1 - tm],
    dir = T.dir,
    gx = dir * FL,
    hm = headermanOf(T);
  const spots = [
    [7.5, 0],
    [6, -2.5],
    [8, 2.5],
    [7, 5.5],
    [13, -5.5],
  ];
  let atk = T.players.filter((p) => p !== taker && !p.off && p.role !== 'GK' && p !== hm).sort((a, b) => b.f.a - a.f.a);
  atk = (hm && hm !== taker ? [hm].concat(atk) : atk).slice(0, 5);
  atk.forEach((p, i) => {
    const [a, zz] = spots[i];
    p.pos.set(gx - dir * (a + rand(-0.5, 0.5)), 0, zz + rand(-0.6, 0.6));
    faceTo(p, O.x, O.z);
  });
  const defs = Dt.players.filter((p) => !p.off && p.role !== 'GK').sort((a, b) => a.f.a - b.f.a);
  defs.slice(0, atk.length).forEach((p, i) => {
    const a = atk[i];
    p.pos.set(a.pos.x + dir * 0.9, 0, a.pos.z + rand(-0.5, 0.5));
    faceTo(p, O.x, O.z);
  });
  defs.slice(atk.length, atk.length + 2).forEach((p, i) => {
    p.pos.set(gx - dir * 1.5, 0, i ? 3.5 : -3.5);
    faceTo(p, O.x, O.z);
  });
  const gk = Dt.players[0];
  gk.pos.set(gx - dir * 0.6, 0, 0);
  faceTo(gk, O.x, O.z);
}
function throwSetup(tm, taker, O) {
  const dir = teams[tm].dir,
    sg = Math.sign(O.z || 1),
    offs = [
      [7, -6],
      [10, 4],
      [16, -1],
    ];
  teams[tm].players
    .filter((p) => p !== taker && !p.off && p.role !== 'GK')
    .sort((a, b) => dxz(a.pos, O) - dxz(b.pos, O))
    .slice(0, 3)
    .forEach((p, i) => {
      const [a, b] = offs[i];
      p.pos.set(clamp(O.x + dir * b, -FL + 2, FL - 2), 0, sg * FW - sg * a);
      faceTo(p, O.x, O.z);
    });
}
// Build the ball's flight from a ground line: thrown from head height, driven low for short passes, lofted for long ones, and arriving at head height for crosses into the box
function spBuildPath(sp, g, vHint) {
  const thr = sp.kind === 'Throw-in',
    O0 = new THREE.Vector3(sp.O.x, 0, sp.O.z);
  g = g.map((q) => new THREE.Vector3(q.x, 0, q.z));
  g[0] = O0;
  let cum = [0];
  for (let i = 1; i < g.length; i++) cum.push(cum[i - 1] + g[i].distanceTo(g[i - 1]));
  let d = cum[cum.length - 1] || 1;
  if (thr && d > 22) {
    const s = 22 / d;
    g = g.map((q) => O0.clone().lerp(q, s));
    cum = cum.map((c) => c * s);
    d = 22;
  }
  const gxA = teams[sp.tm].dir * FL,
    end = g[g.length - 1];
  const header = !thr && Math.abs(end.x - gxA) < 18 && Math.abs(end.z) < 20 && (sp.kind === 'Corner' || d > 14);
  const y0 = thr ? THROW_Y : BR,
    y1 = header ? 1.9 : BR,
    h = thr ? 0.5 + d * 0.03 : header ? clamp(d * 0.1, 1.8, 4.5) : d > 18 ? clamp(d * 0.11, 1.5, 6) : 0.1 + d * 0.015;
  const pts = [];
  let j = 1;
  for (let k = 0; k < 24; k++) {
    const u = k / 23,
      at = u * d;
    while (j < g.length - 1 && cum[j] < at) j++;
    const a = g[j - 1],
      b = g[Math.min(j, g.length - 1)],
      seg = cum[j] - cum[j - 1],
      f = seg > 0 ? clamp((at - cum[j - 1]) / seg, 0, 1) : 1;
    const P = a.clone().lerp(b, f);
    P.y = Math.max(BR, lerp(y0, y1, u) + h * Math.sin(u * Math.PI));
    pts.push(P);
  }
  const v =
    vHint || (thr ? clamp(7 + d * 0.35, 9, 15) : header ? clamp(14 + d * 0.2, 16, 24) : clamp(9 + d * 0.5, 12, 26));
  return { pts, v };
}
const spPathTo = (sp, tx, tz, v) =>
  spBuildPath(sp, [sp.O, new THREE.Vector3(clamp(tx, -FL - 1, FL + 1), 0, clamp(tz, -FW + 0.5, FW - 0.5))], v);
function spPickMate(sp, which) {
  const iw = sp.tm === net.me ? inputWorld() : { x: 0, z: 0 };
  let ax = iw.x,
    az = iw.z;
  if (Math.hypot(ax, az) < 0.2) {
    ax = sp.L.x;
    az = sp.L.z;
  }
  const m = Math.hypot(ax, az);
  ax /= m;
  az /= m;
  const ideal = which === 'far' ? 28 : sp.kind === 'Throw-in' ? 9 : 12;
  let best = null,
    bs = -1e9;
  for (const q of teams[sp.tm].players) {
    if (q.off || q.role === 'GK' || all.indexOf(q) === sp.tk) continue;
    const dx = q.pos.x - sp.O.x,
      dz = q.pos.z - sp.O.z,
      d = Math.hypot(dx, dz) || 1,
      k = (dx * ax + dz * az) / d;
    if (k < 0.2) continue;
    const sc = k * 1.2 - Math.abs(d - ideal) / 25;
    if (sc > bs) {
      bs = sc;
      best = q;
    }
  }
  return best;
}
function autoSP(sp, which) {
  const q = spPickMate(sp, which);
  if (q) return spPathTo(sp, q.pos.x, q.pos.z);
  return spPathTo(sp, sp.O.x + sp.L.x * 15, sp.O.z + sp.L.z * 15);
}
function aiSP(sp) {
  if (sp.kind === 'Corner') {
    const hm = headermanOf(teams[sp.tm]);
    const gx = teams[sp.tm].dir * FL;
    // into the space in front of him, so that he can attack it at full speed
    if (hm && all.indexOf(hm) !== sp.tk) {
      const side = Math.random() < 0.7 ? Math.sign(sp.O.z) : -Math.sign(sp.O.z),
        depth = clamp(Math.abs(gx - hm.pos.x) - rand(0.5, 3), 5, 12);
      return spPathTo(sp, gx - teams[sp.tm].dir * depth, clamp(hm.pos.z + side * rand(3, 5.5), -8, 8), rand(19, 23));
    }
    const
      box = teams[sp.tm].players.filter(
        (p) => !p.off && p.role !== 'GK' && Math.abs(p.pos.x - gx) < 16 && Math.abs(p.pos.z) < 14,
      );
    if (box.length) {
      const q = pick(box);
      return spPathTo(sp, q.pos.x + rand(-0.8, 0.8), q.pos.z + rand(-0.8, 0.8), rand(18, 24));
    }
  }
  return autoSP(sp, Math.random() < 0.5 ? 'near' : 'far');
}
function spSubmit(shot) {
  const sp = state.sp;
  if (guest()) {
    net.shotN = (net.shotN || 0) + 1;
    net.shot = { n: net.shotN, p: shot.pts.flatMap((q) => [r2(q.x), r2(q.y), r2(q.z)]), v: r2(shot.v) };
    sp.pending = true;
    spKey = '';
    netSend(true);
  } else sp.shot = shot;
}
function spKeyAct(which) {
  if (!canDrag()) return;
  spSubmit(autoSP(state.sp, which));
}
// Tap a teammate (or a spot), or drag a line along the ground for the ball to follow
function spStroke(st) {
  const sp = state.sp,
    gp = (q) => {
      const v = new THREE.Vector3((q.x / innerWidth) * 2 - 1, -(q.y / innerHeight) * 2 + 1, 0.5)
        .unproject(camera)
        .sub(camera.position)
        .normalize();
      if (v.y >= -1e-3) return null;
      return camera.position.clone().addScaledVector(v, -camera.position.y / v.y);
    };
  let len = 0;
  for (let i = 1; i < st.length; i++) len += Math.hypot(st[i].x - st[i - 1].x, st[i].y - st[i - 1].y);
  let shot;
  if (len < 30 || sp.kind === 'Throw-in') {
    const P = gp(st[st.length - 1]);
    if (!P) return;
    let tx = P.x,
      tz = P.z,
      bd = 6;
    for (const p of teams[sp.tm].players) {
      if (p.off || all.indexOf(p) === sp.tk) continue;
      const d = Math.hypot(p.pos.x - P.x, p.pos.z - P.z);
      if (d < bd) {
        bd = d;
        tx = p.pos.x;
        tz = p.pos.z;
      }
    }
    shot = spPathTo(sp, tx, tz);
  } else {
    const raw = st.map(gp).filter(Boolean);
    if (raw.length < 2) return;
    const O0 = new THREE.Vector3(sp.O.x, 0, sp.O.z),
      off = O0.clone().sub(raw[0]),
      n = raw.length;
    const g = raw.map((P, i) => P.clone().addScaledVector(off, 1 - i / (n - 1)));
    const dur = Math.max(0.06, (st[st.length - 1].t - st[0].t) / 1000);
    shot = spBuildPath(sp, g, clamp(7 + (len / dur / innerHeight) * 13, 10, 30));
  }
  spSubmit(shot);
}
// The thrower has the ball in both hands: he picks it up at his chest, takes it back behind his head and lets go in front of it.
// p.thr: how firmly his hands follow the ball (0 none, 1 holding it)
const THROW_Y = 2.04,
  THROW_X = 0.3,
  THROW_T = 0.42;
function throwHold(sp, dt) {
  const p = all[sp.tk];
  if (sp.ph === 'flight') {
    p.thr = Math.max(0, (p.thr || 0) - dt * 3); // his arms follow through
    return;
  }
  p.thr = 1;
  let f, y;
  if (sp.ph === 'run') {
    const u = clamp(sp.t / THROW_T, 0, 1),
      back = smooth(0, 0.4, u),
      fwd = smooth(0.4, 1, u);
    f = lerp(lerp(0.1, -0.24, back), THROW_X, fwd);
    y = lerp(lerp(2, 1.86, back), THROW_Y, fwd) + 0.1 * Math.sin(Math.PI * fwd);
  } else {
    const u = sp.ph === 'setup' ? smooth(0.25, 0.7, sp.t) : 1;
    f = lerp(0.36, 0.1, u) + 0.1 * Math.sin(Math.PI * u);
    y = lerp(1.2, 2, u);
  }
  ball.pos.set(p.pos.x + sp.L.x * f, y, p.pos.z + sp.L.z * f);
}
function spStep(dt) {
  const sp = state.sp;
  sp.t += dt;
  for (const p of all) {
    p.kickAnim -= dt;
    p.header = (p.header || 0) - dt;
  }
  const tk = all[sp.tk];
  for (const p of all) p.stun -= dt;
  if (sp.mv) restartMove(sp.mv, dt, sp.ph === 'run' || sp.ph === 'flight', sp.ph === 'flight');
  if (sp.kind === 'Throw-in') throwHold(sp, dt);
  if (sp.ph === 'setup') {
    if (sp.t > (human[sp.tm] ? 1 : 0.7)) {
      sp.ph = 'aim';
      sp.t = 0;
    }
    return;
  }
  if (sp.ph === 'aim') {
    if (!human[sp.tm] && sp.t > (sp.kind === 'Corner' ? 1.4 : 0.9)) sp.shot = aiSP(sp);
    if (sp.t > (net.on ? 15 : 25) && !sp.shot) sp.shot = autoSP(sp, 'near');
    if (sp.shot) {
      sp.ph = 'run';
      sp.t = 0;
      moveTarget(
        sp.mv,
        sp.shot.pts,
        (sp.kind === 'Throw-in' ? THROW_T : 0.4) + pathLen(sp.shot.pts) / sp.shot.v,
        sp.kind === 'Corner' ? headermanOf(teams[sp.tm]) : null,
      );
    }
    return;
  }
  if (sp.ph === 'run') {
    const thr = sp.kind === 'Throw-in',
      T = thr ? THROW_T : 0.4,
      u = Math.min(1, sp.t / T);
    if (!thr) {
      const b = lerp(1.6, 0.5, u),
        m = u < 1 ? 3 : 0;
      tk.pos.set(sp.O.x - sp.L.x * b, 0, sp.O.z - sp.L.z * b);
      tk.vel.set(sp.L.x * m, 0, sp.L.z * m);
    }
    if (u >= 1) {
      if (!thr) {
        tk.kickAnim = 0.28;
        tk.vel.set(0, 0, 0);
      }
      sfx.kick(thr ? 0.15 : 0.5);
      sp.len = pathLen(sp.shot.pts);
      sp.ph = 'flight';
      sp.t = 0;
      chalExpire();
      if (sp.kind === 'Free kick') offsideSnap(tk);
      else state.offs = null;
    }
    return;
  }
  if (sp.ph === 'flight') {
    const L = sp.len,
      d = Math.min(L, sp.t * sp.shot.v),
      pts = sp.shot.pts;
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const sl = pts[i].distanceTo(pts[i - 1]);
      if (acc + sl >= d || i === pts.length - 1) {
        const f = sl > 0 ? clamp((d - acc) / sl, 0, 1) : 1;
        const prev = ball.pos.clone();
        ball.pos.lerpVectors(pts[i - 1], pts[i], f);
        ball.vel.copy(ball.pos).sub(prev).divideScalar(Math.max(dt, 1e-3));
        break;
      }
      acc += sl;
    }
    spinBall(dt);
    if (Math.abs(ball.pos.x) > FL - 0.6 && Math.abs(ball.pos.z) < GW + 1 && ball.pos.y < GH + 1.2) {
      state.lastTouch = sp.tm;
      state.lastKicker = all[sp.tk];
      spEnd();
      ball.gkTried = false;
      if (net.on && net.host) netSend(true);
      return;
    }
    // the ball crossed a touchline or goal line in flight: stop the set piece there and let normal play give the throw-in, goal kick, corner or goal
    // (a throw-in starts just outside the touchline, so only the goal line counts for it)
    if ((sp.kind !== 'Throw-in' && Math.abs(ball.pos.z) > FW + BR) || Math.abs(ball.pos.x) > FL + BR) {
      state.lastTouch = sp.tm;
      state.lastKicker = all[sp.tk];
      spEnd();
      ball.gkTried = false;
      if (net.on && net.host) netSend(true);
      return;
    }
    if (d >= L) spArrive();
  }
}
function spShowUI(on) {
  if (!on) {
    show('#soMsg', false);
    $('#soMsg').classList.remove('top');
  }
  spKey = '';
}
function spEnd() {
  state.mode = 'play';
  state.freeze = 0;
  ball.owner = null;
  spShowUI(false);
  state.sp.ph = 'done';
}
function spArrive() {
  const sp = state.sp,
    pts = sp.shot.pts,
    E = pts[pts.length - 1].clone(),
    dirv = E.clone()
      .sub(pts[pts.length - 2])
      .normalize(),
    v = sp.shot.v;
  spEnd();
  ball.pos.copy(E);
  ball.vel.copy(dirv).multiplyScalar(v * 0.6);
  ball.gkTried = false;
  state.lastTouch = sp.tm;
  state.lastKicker = all[sp.tk];
  let headed = false;
  if (E.y > 1.05) {
    let best = null,
      bd = 2.4;
    for (const p of all) {
      if (p.off || p.role === 'GK') continue;
      const d = Math.hypot(p.pos.x - E.x, p.pos.z - E.z);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    // from a corner, the headerman buries every cross he gets to: he has to run there and win it (restart-moves.js)
    const hm = sp.kind === 'Corner' ? headermanOf(teams[sp.tm]) : null;
    if (hm && all.indexOf(hm) !== sp.tk && Math.hypot(hm.pos.x - E.x, hm.pos.z - E.z) < 1) {
      hm.vel.multiplyScalar(0.5);
      if (!(hm.header > 0)) hm.header = 0.3;
      state.headed = { p: hm, time: state.time };
      hm.kickCD = 0.4;
      state.lastTouch = hm.team;
      state.lastKicker = hm;
      sfx.kick(0.45);
      const gx = teams[hm.team].dir * FL,
        gk = teams[1 - hm.team].players[0],
        side = gk.pos.z > 0 ? -1 : 1;
      const T = new THREE.Vector3(gx + teams[hm.team].dir * 1.2, rand(0.5, 1.9), side * rand(1.6, GW - 0.8)),
        hd = T.sub(E).normalize();
      ball.vel.copy(hd).multiplyScalar(19);
      ball.gkTried = true;
      ball.sure = state.time + 2;
      state.shots[hm.team]++;
      banner('', 'Header!', '', 0.9);
      if (net.on && net.host) netSend(true);
      return;
    }
    if (best && offsideHit(best)) return;
    if (best) {
      headed = true;
      if (!(best.header > 0)) best.header = 0.3;
      state.headed = { p: best, time: state.time };
      best.kickCD = 0.4;
      state.lastTouch = best.team;
      state.lastKicker = best;
      sfx.kick(0.4);
      const tdir = teams[best.team].dir,
        gx = tdir * FL;
      if (Math.abs(E.x - gx) < 20 && Math.abs(E.z) < 22) {
        // header at goal, away from the keeper
        const gk = teams[1 - best.team].players[0],
          side = Math.random() < 0.7 ? (gk.pos.z > 0 ? -1 : 1) : Math.random() < 0.5 ? -1 : 1;
        const T = new THREE.Vector3(gx, rand(0.3, 2.2), side * rand(1, GW - 0.5)),
          hd = T.sub(E).normalize();
        ball.vel.copy(hd).multiplyScalar(rand(14, 19));
        state.shots[best.team]++;
        if (best.team === sp.tm) banner('', 'Header!', '', 0.9);
      } else ball.vel.set(tdir * rand(9, 13), rand(5, 8), rand(-6, 6));
    }
  }
  if (!headed) {
    let recv = null,
      rd = 1e9;
    for (const q of teams[sp.tm].players) {
      if (q.off || q.role === 'GK' || all.indexOf(q) === sp.tk) continue;
      const d = Math.hypot(q.pos.x - E.x, q.pos.z - E.z);
      if (d < rd) {
        rd = d;
        recv = q;
      }
    }
    if (recv) {
      recv.expect = 2;
      if (human[recv.team]) setCtrl(recv);
    }
  }
  if (net.on && net.host) netSend(true);
}
function spRender() {
  const sp = state.sp;
  if (!sp || state.mode !== 'sp') return;
  const mine = sp.tm === net.me,
    aimPh = sp.ph === 'aim' || sp.ph === 'setup',
    key = [sp.n, sp.ph, sp.pending].join('|');
  if (key === spKey) return;
  spKey = key;
  let msg = '';
  if (aimPh && mine)
    msg = sp.pending
      ? 'Pass sent…'
      : sp.kind === 'Throw-in'
        ? 'Throw-in: tap a teammate to throw it to him, or press J.'
        : sp.kind === 'Corner'
          ? 'Corner: tap a teammate in the box or drag a line to cross it in. Players head it at goal. J short · E long.'
          : `${sp.kind}: tap a teammate or drag a line to pass it. J short pass · E long ball.`;
  else if (aimPh) msg = `${teams[sp.tm].name} ${sp.kind.toLowerCase()}…`;
  $('#soMsg').classList.add('top');
  $('#soMsg').textContent = msg;
  show('#soMsg', !!msg);
}

export { SP_KINDS, spKeyAct, spPathTo, spRender, spShowUI, spStep, spStroke, startSP };
