import * as THREE from 'three';
import {
  $,
  BR,
  D,
  FL,
  FW,
  GH,
  GW,
  SPOT,
  all,
  ball,
  banner,
  chalExpire,
  clamp,
  clearTricks,
  commEv,
  ctrls,
  dxz,
  evPush,
  evWho,
  goal,
  guest,
  human,
  lerp,
  nearestTo,
  net,
  netSend,
  pathLen,
  rand,
  reach2,
  restart,
  sendEv,
  setCtrl,
  setPieceTaker,
  sfx,
  show,
  spinBall,
  state,
  svInc,
  tagOf,
  take,
  teams,
  touchOn,
  updateBoard,
  restartMove,
  gkLand,
  gkLandHold,
} from '../game.js';

/* ---------- Fouls, cards and free kicks ---------- */
let fkKey = '';
function cardRows() {
  const f = state.fouls || [0, 0],
    y = state.yel || [0, 0],
    r = state.red || [0, 0];
  const o = state.offN || [0, 0],
    cn = state.corners || [0, 0];
  return `<span class="l">${cn[0]}</span><span class="c">Corners</span><span>${cn[1]}</span><span class="l">${f[0]}</span><span class="c">Fouls</span><span>${f[1]}</span><span class="l">${o[0]}</span><span class="c">Offsides</span><span>${o[1]}</span><span class="l">${y[0]}</span><span class="c">Yellow cards</span><span>${y[1]}</span><span class="l">${r[0]}</span><span class="c">Red cards</span><span>${r[1]}</span>`;
}
function sendOff(p) {
  p.off = true;
  p.mesh.visible = false;
  p.vel.set(0, 0, 0);
  p.slide = 0;
  p.pos.set(0, 0, FW + 6);
  if (ball.owner === p) ball.owner = null;
  if (human[p.team] && ctrls[p.team] === p) {
    const n = nearestTo(p.team, ball.pos, true);
    if (n) setCtrl(n);
  }
  updateBoard();
}
// kind: 'behind' (slide from behind), 'slide' (slide that took the man, not the ball), 'tackle' (clumsy standing tackle)
function foul(off, vic, kind) {
  if (state.mode !== 'play' || state.goalTimer > 0 || !off || !vic || off.team === vic.team) return;
  const r = Math.random() * (off.team === 1 && !human[1] ? 1.5 : 1);
  let card = null,
    second = false;
  if (off.role === 'GK') kind = 'none';
  if (kind === 'none') card = null;
  else if (kind === 'behind') card = r < 0.1 ? 'red' : r < 0.6 ? 'yellow' : null;
  else if (kind === 'slide') card = r < 0.03 ? 'red' : r < 0.3 ? 'yellow' : null;
  else card = r < 0.12 ? 'yellow' : null;
  const tm = vic.team,
    gx = teams[tm].dir * FL,
    x = clamp(vic.pos.x, -FL + 1, FL - 1),
    z = clamp(vic.pos.z, -FW + 1, FW - 1);
  state.fouls[off.team]++;
  vic.stun = Math.max(vic.stun, 0.9);
  if (off.st) off.st.fo++;
  if (card === 'yellow') {
    state.yel[off.team]++;
    off.yc = (off.yc || 0) + 1;
    if (off.yc >= 2) {
      card = 'red';
      second = true;
    }
  }
  if (card === 'red') {
    state.red[off.team]++;
    sendOff(off);
  }
  if (card) {
    evPush(Object.assign({ ty: card === 'red' ? (second ? '2y' : 'r') : 'y', t: off.team }, evWho(off)));
    if (off.st) {
      if (card === 'red' && !second) off.st.r++;
      else off.st.y++;
      if (second) off.st.r++;
    }
  }
  ball.owner = null;
  ball.vel.set(0, 0, 0);
  const inBox = Math.abs(x - gx) < 13 && Math.abs(z) < 15,
    direct = !inBox && Math.hypot(gx - x, z) < 30 && Math.abs(z) < 24;
  // for VAR: a standing tackle from the front, without a card, got the ball; from the side, from behind or sliding into him is a foul
  const front = ((off.pos.x - vic.pos.x) * Math.cos(vic.facing) + (off.pos.z - vic.pos.z) * Math.sin(vic.facing)) / (dxz(off.pos, vic.pos) || 1),
    clean = kind === 'tackle' && !card && front > 0.5;
  state.lastFoul = { clean, tm, x, z, off: all.indexOf(off), card, second, inBox, direct, time: state.time, done: false };
  if (inBox || direct) startFK(tm, x, z, inBox);
  else restart(tm, x, z, 'Free kick');
  const who = `${tagOf(off)} · ${teams[off.team].name}`,
    kt = inBox ? 'Penalty' : 'Free kick';
  if (card)
    banner(
      card === 'red' ? (second ? 'Second yellow' : 'Red card') : 'Yellow card',
      card === 'red' ? `${who} is sent off · ${kt}` : `${who} · ${kt}`,
      card === 'red' ? 'r' : 'y',
      2.6,
    );
  else banner('Foul', `${who} · ${kt}`, '', 1.8);
  sfx.whistle(1);
  commEv('foul', {
    o: all.indexOf(off),
    v: all.indexOf(vic),
    card: card ? (second ? 'second' : card) : null,
    pen: inBox ? 1 : 0,
  });
}
function fkGeom(fk, x, z) {
  fk.dir = teams[fk.tm].dir;
  fk.gx = fk.dir * FL;
  fk.O = new THREE.Vector3(x, BR, z);
  const ax = fk.gx - x,
    az = -z,
    L = Math.hypot(ax, az) || 1;
  fk.A = new THREE.Vector3(ax / L, 0, az / L);
  fk.Lg = L;
}
// Direct free kick or penalty during the match: the camera sits behind the ball and the taker draws the shot
function startFK(tm, x, z, pen) {
  const T = teams[tm],
    Dt = teams[1 - tm];
  state.mode = 'fk';
  state.assistFor = null;
  state.passFrom = null;
  state.charge = -1;
  $('#power').hidden = true;
  state.offs = state.missOff = state.passOff = state.lastOn = null;
  clearTricks();
  const fk = {
    tm,
    pen,
    ph: 'setup',
    t: 0,
    n: (state.fkN = (state.fkN || 0) + 1),
    shot: null,
    dv: null,
    dvSet: false,
    myDive: null,
    pending: false,
    out: null,
    wall: [],
  };
  if (pen) {
    x = T.dir * SPOT;
    z = 0;
  }
  fkGeom(fk, x, z);
  const sh = setPieceTaker(T),
    kp = Dt.players[0];
  fk.sh = all.indexOf(sh);
  fk.kp = all.indexOf(kp);
  commEv(pen ? 'penTake' : 'fkDirect', { p: fk.sh, t: tm });
  for (const p of all) {
    p.vel.set(0, 0, 0);
    p.slide = 0;
    p.dive = null;
    p.kickAnim = 0;
    p.stepAnim = 0;
    p.touchAnim = 0;
  }
  ball.owner = null;
  ball.vel.set(0, 0, 0);
  ball.pos.copy(fk.O);
  sh.pos.copy(fk.O).addScaledVector(fk.A, -2.2);
  sh.pos.y = 0;
  sh.facing = Math.atan2(fk.A.z, fk.A.x);
  sh.stun = 0;
  kp.pos.set(fk.gx - fk.dir * 0.45, 0, pen ? 0 : clamp(fk.O.z * 0.12, -1.5, 1.5));
  kp.facing = fk.dir > 0 ? Math.PI : 0;
  kp.stun = 0;
  if (!pen) {
    const wd = new THREE.Vector3(fk.gx, BR, Math.sign(z || 1) * GW * 0.45).sub(fk.O);
    wd.y = 0;
    wd.normalize();
    const wc = fk.O.clone().addScaledVector(wd, 7.5),
      px = -fk.A.z,
      pz = fk.A.x;
    fk.wallLat = (wc.x - fk.O.x) * px + (wc.z - fk.O.z) * pz;
    fk.wallAl = (wc.x - fk.O.x) * fk.A.x + (wc.z - fk.O.z) * fk.A.z;
    Dt.players
      .filter((p) => p !== kp && !p.off)
      .sort((a, b) => dxz(a.pos, wc) - dxz(b.pos, wc))
      .slice(0, 4)
      .forEach((p, i) => {
        const o = (i - 1.5) * 0.7;
        p.pos.set(wc.x + px * o, 0, wc.z + pz * o);
        p.facing = Math.atan2(fk.O.z - p.pos.z, fk.O.x - p.pos.x);
        p.stun = 0;
        fk.wall.push(all.indexOf(p));
      });
  }
  const busy = new Set([sh, kp, ...fk.wall.map((i) => all[i])]);
  for (const p of all) {
    if (busy.has(p) || p.off) continue;
    if (pen) {
      if (Math.abs(p.pos.x - fk.gx) < 14.5 && Math.abs(p.pos.z) < 16.5) p.pos.x = fk.gx - fk.dir * 15.5;
    } else {
      const d = dxz(p.pos, fk.O);
      if (d < 8) {
        if (d > 0.01) {
          p.pos.x = fk.O.x + ((p.pos.x - fk.O.x) * 8) / d;
          p.pos.z = fk.O.z + ((p.pos.z - fk.O.z) * 8) / d;
        } else p.pos.x -= fk.dir * 8;
      }
    }
    p.pos.x = clamp(p.pos.x, -FL - 2, FL + 2);
    p.pos.z = clamp(p.pos.z, -FW - 2, FW + 2);
  }
  if (human[tm]) setCtrl(sh);
  // you can move a player who isn't in the wall
  if (human[1 - tm] && fk.wall.includes(all.indexOf(ctrls[1 - tm]))) {
    const n = Dt.players
      .filter((p) => !p.off && p !== kp && !busy.has(p))
      .sort((a, b) => dxz(a.pos, fk.O) - dxz(b.pos, fk.O))[0];
    if (n) setCtrl(n);
  }
  busy.delete(sh);
  fk.mv = { kind: pen ? 'Penalty' : 'Direct', tm, tk: sh, O: fk.O, fixed: busy, keeper: kp, kz: kp.pos.z };
  state.fk = fk;
  fkShowUI(true);
  if (net.on && net.host) netSend(true);
}
function fkShowUI(on) {
  if (on) show('#touch', false);
  else {
    show('#soMsg', false);
    show('#soDive', false);
    if (touchOn && state.mode !== 'so') show('#touch', true);
  }
  fkKey = '';
}
function fkRender() {
  const fk = state.fk;
  if (!fk || state.mode !== 'fk') return;
  const mine = fk.tm === net.me,
    aimPh = fk.ph === 'aim' || fk.ph === 'setup';
  const key = [fk.n, fk.ph, fk.myDive, fk.pending].join('|');
  if (key === fkKey) return;
  fkKey = key;
  let msg = '';
  if (aimPh && mine)
    msg = fk.pending
      ? 'Shot sent…'
      : fk.pen
        ? 'Penalty! Drag a line from the ball to where you want it to go. Draw faster to hit it harder.'
        : 'Free kick: drag a line from the ball toward goal. Curve it round the wall, and draw faster to hit it harder.';
  else if (aimPh)
    msg = fk.pen
      ? fk.myDive === null || fk.myDive === undefined
        ? `${teams[fk.tm].name} penalty. Pick your keeper's dive.`
        : 'Dive picked. Wait for the kick…'
      : `${teams[fk.tm].name} free kick…`;
  $('#soMsg').textContent = msg;
  show('#soMsg', !!msg);
  show('#soDive', aimPh && !mine && fk.pen);
  document
    .querySelectorAll('#soDive button')
    .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.s === fk.myDive)));
}
function fkDive(sd) {
  const fk = state.fk;
  if (!fk || !fk.pen || !(fk.ph === 'aim' || fk.ph === 'setup') || 1 - fk.tm !== net.me) return;
  fk.myDive = sd;
  fkKey = '';
  if (guest()) {
    sendEv('g', sd);
    return;
  }
  fk.dv = sd * fk.dir; // left and right as seen on screen: the view is turned round when they attack the other way
  fk.dvSet = true;
}
function aiFK(fk) {
  const acc = fk.tm === 1 && !net.on ? D.acc : 0.72;
  let side = Math.random() < 0.5 ? -1 : 1;
  if (!fk.pen) {
    side = -Math.sign(fk.O.z || side);
    if (Math.random() < 0.35) side = -side;
  }
  const tz = clamp(side * rand(2.4, 4.3) + (Math.random() - 0.5) * (1 - acc) * 5, -GW - 1.5, GW + 1.5);
  const ty = fk.pen
    ? Math.random() < 0.6
      ? rand(0.25, 1.1)
      : rand(1.2, 2.3)
    : clamp(rand(0.9, 2.3) + (Math.random() - 0.5) * (1 - acc) * 2, 0.3, 3.4);
  const E = new THREE.Vector3(fk.gx, ty, tz),
    uw = fk.pen ? 0.5 : clamp(fk.wallAl / fk.Lg, 0.05, 0.95);
  let h = 0.3 * ty,
    bend = (Math.random() - 0.5) * 0.8;
  if (!fk.pen) {
    h =
      (Math.max(0, (2.5 - lerp(BR, ty, uw)) / Math.sin(Math.PI * uw)) + rand(0, 0.3)) *
      (Math.random() < 0.15 ? 0.6 : 1);
    bend = -side * rand(0.6, 1.8);
  }
  const pts = [];
  for (let k = 0; k < 24; k++) {
    const u = k / 23,
      P = fk.O.clone().lerp(E, u);
    P.y = Math.max(BR, lerp(BR, ty, u) + Math.sin(u * Math.PI) * h);
    P.z += Math.sin(u * Math.PI) * bend;
    pts.push(P);
  }
  return { pts, v: fk.pen ? rand(16, 27) : rand(20, 27) };
}
function fkStep(dt) {
  const fk = state.fk;
  fk.t += dt;
  for (const p of all) {
    p.kickAnim -= dt;
    p.stun -= dt;
    if (p.dive) p.dive.t += dt;
  }
  const sh = all[fk.sh],
    kp = all[fk.kp];
  if (fk.mv) restartMove(fk.mv, dt, fk.ph === 'run', fk.ph === 'flight');
  if (fk.ph === 'setup') {
    if (fk.t > 1.5) {
      fk.ph = 'aim';
      fk.t = 0;
    }
    return;
  }
  if (fk.ph === 'aim') {
    if (!human[fk.tm] && fk.t > 1.8) fk.shot = aiFK(fk);
    if (net.on && fk.t > 20 && !fk.shot) fk.shot = aiFK(fk);
    if (fk.shot) {
      fk.ph = 'run';
      fk.t = 0;
    }
    return;
  }
  if (fk.ph === 'run') {
    const u = Math.min(1, fk.t / 0.5),
      m = u < 1 ? 3.4 : 0;
    sh.pos.copy(fk.O).addScaledVector(fk.A, -lerp(2.2, 0.5, u));
    sh.pos.y = 0;
    sh.facing = Math.atan2(fk.A.z, fk.A.x);
    sh.vel.set(fk.A.x * m, 0, fk.A.z * m);
    if (u >= 1) fkStrike();
    return;
  }
  if (fk.ph === 'flight') {
    const L = fk.len,
      d = Math.min(L, fk.t * fk.shot.v),
      pts = fk.shot.pts;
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
    if (fk.keepZ !== undefined && kp.dive) kp.pos.z += (fk.keepZ - kp.pos.z) * Math.min(1, dt * 7);
    if (d >= L) fkResolve();
  }
}
function fkStrike() {
  const fk = state.fk,
    sh = all[fk.sh],
    kp = all[fk.kp];
  let pts = fk.shot.pts;
  chalExpire();
  sh.kickAnim = 0.28;
  sh.vel.set(0, 0, 0);
  sfx.kick(clamp((fk.shot.v - 10) / 24, 0.2, 1));
  // stretch the drawn path so it ends on the goal line
  let E = pts[pts.length - 1];
  const ex = E.x - fk.O.x,
    want = fk.gx - fk.O.x;
  if (Math.abs(ex) > 0.5 && Math.sign(ex) === Math.sign(want)) {
    const s = want / ex;
    for (const q of pts) q.x = fk.O.x + (q.x - fk.O.x) * s;
  }
  if (!fk.pen) {
    const px = -fk.A.z,
      pz = fk.A.x;
    for (let k = 1; k < pts.length; k++) {
      const q = pts[k],
        al = (q.x - fk.O.x) * fk.A.x + (q.z - fk.O.z) * fk.A.z;
      if (al >= fk.wallAl) {
        const lat = (q.x - fk.O.x) * px + (q.z - fk.O.z) * pz;
        if (Math.abs(lat - fk.wallLat) < 1.4 + BR && q.y < 2.15) {
          fk.out = 'wall';
          pts = fk.shot.pts = pts.slice(0, k + 1);
        }
        break;
      }
    }
  }
  fk.len = pathLen(pts);
  const T = fk.len / fk.shot.v;
  E = pts[pts.length - 1];
  const az = Math.abs(E.z);
  let dv = null;
  if (!fk.out) {
    const barHit = Math.abs(E.y - GH) < BR + 0.12 && az < GW + 0.1,
      postHit = Math.abs(az - GW) < BR + 0.12 && E.y < GH + 0.1;
    if (Math.abs(E.x - fk.gx) > 1) fk.out = 'miss';
    else if (barHit) fk.out = 'bar';
    else if (postHit) fk.out = 'post';
    else if (az > GW || E.y > GH) fk.out = 'miss';
    else if (fk.pen) {
      if (!fk.dvSet) {
        const read = { easy: 0.22, normal: 0.34, hard: 0.5 }[kp.team === 1 && !net.on ? state.diff : 'normal'] || 0.34;
        fk.dv = Math.random() < read ? (az < 1.1 ? 0 : Math.sign(E.z)) : [-1, 0, 1][(Math.random() * 3) | 0];
      }
      dv = fk.dv;
      const reach = reach2(T),
        hr = 2.35 - Math.max(0, az - 2.5) * 0.25;
      fk.out = (dv === 0 ? az < 1.15 && E.y < 2.35 : (Math.sign(E.z) === dv || az < 0.6) && az < reach && E.y < hr)
        ? 'save'
        : 'goal';
    } else {
      const gap = E.z - kp.pos.z,
        mult = kp.team === 1 && !net.on ? { easy: 0.8, normal: 1, hard: 1.2 }[state.diff] || 1 : 1,
        reach = (1 + 2.6 * Math.min(T, 1.1)) * mult;
      fk.out = Math.abs(gap) < reach && E.y < 2.45 && Math.random() < 0.82 ? 'save' : 'goal';
      dv = Math.abs(gap) < 0.8 ? 0 : Math.sign(gap);
    }
  } else dv = null;
  if (dv === null && fk.out !== 'wall') {
    const g = E.z - kp.pos.z;
    dv = Math.abs(g) < 0.8 ? 0 : Math.sign(g);
  }
  if (dv !== null) {
    fk.keepZ = fk.out === 'save' ? clamp(E.z, -3.6, 3.6) : kp.pos.z + dv * Math.min(2.6, reach2(T));
    kp.dive = { s: dv * fk.dir, t: 0 };
  }
  fk.ph = 'flight';
  fk.t = 0;
}
function fkEnd() {
  const fk = state.fk;
  fk.ph = 'done';
  state.mode = 'play';
  state.freeze = 0;
  ball.owner = null;
  ball.gkTried = true;
  fkShowUI(false);
  for (const p of [all[fk.sh], all[fk.kp]]) p.vel.set(0, 0, 0);
  gkLand(all[fk.kp]);
  if (net.on && net.host) netSend(true);
}
function fkResolve() {
  const fk = state.fk,
    v = fk.shot.v,
    sh = all[fk.sh],
    kp = all[fk.kp],
    dir = fk.dir,
    d = ball.vel.clone(),
    out = fk.out,
    E = ball.pos.clone();
  if (d.lengthSq() < 1e-6) d.copy(fk.A);
  d.normalize();
  state.shots[fk.tm]++;
  state.lastKicker = sh;
  state.lastTouch = fk.tm;
  fkEnd();
  if (out === 'goal') {
    ball.vel.copy(d).multiplyScalar(v * 0.55);
    ball.pos.x = fk.gx + dir * 0.3;
    ball.netIn = true;
    state.goalKind = fk.pen ? 'pen' : 'fk';
    goal(fk.tm);
    return;
  }
  if (out === 'save') {
    kp.stun = 0.7;
    if (v < 21 && Math.random() < 0.5) {
      kp.stun = 0;
      take(kp);
      gkLandHold(kp);
    } else {
      ball.vel.set(-dir * v * 0.3, 3 + Math.random() * 2, (Math.random() - 0.5) * 8);
      state.lastTouch = kp.team;
      kp.kickCD = 0.5;
    }
    banner('Saved!', `${teams[kp.team].name} keeper`, kp.team === 0 ? 'h' : 'a', 1.6);
    sfx.kick(0.5);
    svInc(fk.kp);
    commEv('save', { p: fk.kp, t: kp.team, hold: ball.owner === kp ? 1 : 0 });
    return;
  }
  if (out === 'post') {
    ball.pos.x = fk.gx - dir * (BR + 0.2);
    ball.vel.set(-dir * v * 0.25, 1.5, -Math.sign(E.z || 1) * 5);
    banner('Off the post!', '', '', 1.4);
    sfx.kick(0.7);
    commEv('wood', { bar: 0 });
    return;
  }
  if (out === 'bar') {
    ball.pos.x = fk.gx - dir * (BR + 0.2);
    ball.pos.y = Math.min(ball.pos.y, GH - 0.05);
    ball.vel.set(-dir * v * rand(0.25, 0.4), E.y >= GH ? rand(3, 5) : -rand(2, 4), (Math.random() - 0.5) * 4);
    banner('Off the bar!', '', '', 1.4);
    sfx.kick(0.8);
    commEv('wood', { bar: 1 });
    return;
  }
  if (out === 'wall') {
    ball.vel.set(-fk.A.x * v * 0.3 + rand(-3, 3), 2.5, -fk.A.z * v * 0.3 + rand(-3, 3));
    state.lastTouch = 1 - fk.tm;
    banner('Blocked', 'Into the wall', '', 1.4);
    sfx.kick(0.6);
    commEv('wall', {});
    return;
  }
  ball.vel.copy(d).multiplyScalar(v);
  banner(E.y > GH ? 'Over the bar' : 'Wide', '', '', 1.4);
  commEv('miss', { p: fk.sh, over: E.y > GH ? 1 : 0 });
}

// setters: other modules can read these variables but only this module can assign them
export function setFkKey(v) {
  return (fkKey = v);
}

export { cardRows, fkDive, fkGeom, fkKey, fkRender, fkShowUI, fkStep, foul, sendOff, startFK };
