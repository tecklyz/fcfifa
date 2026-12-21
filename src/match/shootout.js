import * as THREE from 'three';
import {
  $,
  BR,
  FL,
  G,
  GH,
  GW,
  all,
  ball,
  ballBarrier,
  ballMesh,
  banner,
  clamp,
  commEv,
  cone,
  endMatch,
  fkDive,
  fwdOrder,
  guest,
  human,
  lerp,
  net,
  netSend,
  rand,
  ring,
  sendEv,
  setCtrl,
  setPieceTaker,
  sfx,
  show,
  state,
  teams,
  touchOn,
  uclPlaying,
} from '../game.js';

/* ---------- Penalty shootout ---------- */
const SPOT = FL - 9;
function startShootout() {
  state.mode = 'so';
  state.charge = -1;
  $('#power').hidden = true;
  state.so = {
    k: [[], []],
    tm: 0,
    idx: [0, 0],
    ph: 'setup',
    t: 0,
    n: 0,
    tk: 0,
    kp: 0,
    shot: null,
    dv: null,
    dvSet: false,
    out: null,
  };
  sfx.whistle(2);
  banner(
    'Penalties',
    state.pensOnly
      ? `${teams[0].name} vs ${teams[1].name} · best of five`
      : state.et
        ? uclPlaying && uclPlaying.agg
          ? 'Level on aggregate after extra time'
          : 'Level after extra time'
        : 'Level after 90 minutes',
    'l',
    2.2,
  );
  soShowUI(true);
  commEv('so', {});
  setupKick(0);
  if (net.on && net.host) netSend(true);
}
function soShowUI(on) {
  show('#soPanel', on);
  $('#radar').style.visibility = on ? 'hidden' : state.mode === 'menu' ? 'hidden' : 'visible';
  if (on) {
    show('#touch', false);
  } else {
    show('#soMsg', false);
    show('#soDive', false);
    if (touchOn) show('#touch', true);
  }
  ring.visible = cone.visible = !on;
  soKey = '';
}
function setupKick(tm) {
  const so = state.so;
  so.tm = tm;
  so.ph = 'setup';
  so.t = 0;
  so.n++;
  so.shot = null;
  so.dv = null;
  so.dvSet = false;
  so.out = null;
  so.myDive = null;
  so.pending = false;
  const T = teams[tm],
    d0 = setPieceTaker(T),
    order = [d0, ...fwdOrder(T).filter((p) => p !== d0)],
    taker = order[so.idx[tm]++ % order.length],
    keeper = teams[1 - tm].players[0];
  so.tk = all.indexOf(taker);
  so.kp = all.indexOf(keeper);
  let i = 0;
  for (const p of all) {
    p.vel.set(0, 0, 0);
    p.dive = null;
    p.stun = 0;
    p.kickAnim = 0;
    p.slide = 0;
    if (p === taker) {
      p.pos.set(SPOT - 2.2, 0, 0);
      p.facing = 0;
    } else if (p === keeper) {
      p.pos.set(FL - 0.45, 0, 0);
      p.facing = Math.PI;
    } else {
      p.pos.set(-1 + (i % 2) * 1.2, 0, -8 + Math.floor(i / 2) * 1.6);
      p.facing = 0;
      i++;
    }
  }
  ball.owner = null;
  ball.pos.set(SPOT, BR, 0);
  ball.vel.set(0, 0, 0);
  if (human[tm]) setCtrl(taker);
}
function soScore(tm) {
  return state.so.k[tm].reduce((a, b) => a + b, 0);
}
function soDecided() {
  const so = state.so,
    a = soScore(0),
    b = soScore(1),
    na = so.k[0].length,
    nb = so.k[1].length;
  if (na <= 5 && nb <= 5) {
    if (a + (5 - na) < b) return 1;
    if (b + (5 - nb) < a) return 0;
    if (na === 5 && nb === 5 && a !== b) return a > b ? 0 : 1;
    return -1;
  }
  if (na === nb && a !== b) return a > b ? 0 : 1;
  return -1;
}
function aiShot() {
  const side = Math.random() < 0.5 ? -1 : 1,
    z = side * rand(1.4, 4.3),
    y = Math.random() < 0.6 ? rand(0.25, 1.1) : rand(1.2, 2.3),
    v = rand(16, 27),
    bend = (Math.random() - 0.5) * 0.8;
  const pts = [];
  for (let k = 0; k < 24; k++) {
    const u = k / 23;
    pts.push(
      new THREE.Vector3(
        lerp(SPOT, FL, u),
        Math.max(BR, lerp(BR, y, u) + Math.sin(u * Math.PI) * 0.3 * y),
        lerp(0, z, u) + Math.sin(u * Math.PI) * bend,
      ),
    );
  }
  return { pts, v };
}
function pathLen(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]);
  return L;
}
function soStep(dt) {
  const so = state.so;
  so.t += dt;
  for (const p of all) {
    p.kickAnim -= dt;
    if (p.dive) p.dive.t += dt;
  }
  const taker = all[so.tk],
    keeper = all[so.kp];
  if (so.ph === 'setup') {
    if (so.t > 1.1) {
      so.ph = 'aim';
      so.t = 0;
    }
    return;
  }
  if (so.ph === 'aim') {
    if (!human[so.tm] && so.t > 2.4) so.shot = aiShot();
    if (net.on && so.t > 15 && !so.shot) so.shot = aiShot();
    if (so.shot) {
      so.ph = 'run';
      so.t = 0;
    }
    return;
  }
  if (so.ph === 'run') {
    const u = Math.min(1, so.t / 0.5);
    taker.pos.x = lerp(SPOT - 2.2, SPOT - 0.5, u);
    taker.vel.x = u < 1 ? 3.4 : 0;
    if (u >= 1) soStrike();
    return;
  }
  if (so.ph === 'flight') {
    const L = so.len,
      d = Math.min(L, so.t * so.shot.v);
    let acc = 0,
      pts = so.shot.pts;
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
    moveKeeper(keeper, dt);
    if (d >= L) soResolve();
    return;
  }
  if (so.ph === 'result') {
    soBall(dt);
    moveKeeper(keeper, dt);
    if (so.t > 2) {
      so.k[so.tm].push(so.out === 'goal' ? 1 : 0);
      const w = soDecided();
      if (w >= 0) finishShootout();
      else {
        const na = so.k[0].length,
          nb = so.k[1].length;
        setupKick(na <= nb ? 0 : 1);
      }
    }
  }
}
function soStrike() {
  const so = state.so,
    taker = all[so.tk],
    keeper = all[so.kp];
  taker.kickAnim = 0.28;
  taker.vel.x = 0;
  sfx.kick(clamp((so.shot.v - 10) / 24, 0.2, 1));
  so.len = pathLen(so.shot.pts);
  const T = so.len / so.shot.v,
    E = so.shot.pts[so.shot.pts.length - 1];
  // keeper picks a side: the human choice, or the AI's read of the shot
  if (!so.dvSet) {
    const read = { easy: 0.22, normal: 0.34, hard: 0.5 }[net.on ? 'normal' : state.diff] || 0.34;
    so.dv = Math.random() < read ? (Math.abs(E.z) < 1.1 ? 0 : Math.sign(E.z)) : [-1, 0, 1][(Math.random() * 3) | 0];
  }
  const az = Math.abs(E.z);
  if (Math.abs(E.y - GH) < BR + 0.12 && az < GW + 0.1) so.out = 'bar';
  else if (Math.abs(az - GW) < BR + 0.12 && E.y < GH + 0.1) so.out = 'post';
  else if (az > GW || E.y > GH) so.out = 'miss';
  else {
    const reach = clamp(1.7 + 4.2 * T, 1.7, 4.6),
      hr = 2.35 - Math.max(0, az - 2.5) * 0.25;
    const saves =
      so.dv === 0 ? az < 1.15 && E.y < 2.35 : (Math.sign(E.z) === so.dv || az < 0.6) && az < reach && E.y < hr;
    so.out = saves ? 'save' : 'goal';
  }
  so.keepZ = so.out === 'save' ? clamp(E.z, -3.6, 3.6) : so.dv * Math.min(2.6, reach2(T));
  keeper.dive = { s: so.dv, t: 0 };
  so.ph = 'flight';
  so.t = 0;
}
const reach2 = (T) => clamp(1.7 + 4.2 * T, 1.7, 4.6);
function moveKeeper(k, dt) {
  const so = state.so;
  if (so.keepZ === undefined || !k.dive) return;
  k.pos.z += (so.keepZ - k.pos.z) * Math.min(1, dt * 7);
  k.pos.x = Math.min(FL - 0.3, k.pos.x + dt * 0.6);
}
function soResolve() {
  const so = state.so,
    v = so.shot.v,
    T = teams[so.tm],
    dir = ball.vel.clone().normalize();
  if (so.out === 'goal') {
    ball.vel.copy(dir).multiplyScalar(v * 0.55);
    sfx.roar();
    banner('Goal!', `${T.name} score`, so.tm === 0 ? 'h' : 'a', 1.8);
  } else if (so.out === 'save') {
    ball.vel.set(-v * 0.32, 3 + Math.random() * 2, (Math.random() - 0.5) * 7);
    sfx.kick(0.5);
    banner('Saved!', `${teams[1 - so.tm].name} keeper`, so.tm === 0 ? 'a' : 'h', 1.8);
  } else if (so.out === 'post') {
    ball.vel.set(-v * 0.25, 1.5, -Math.sign(ball.pos.z || 1) * 5);
    sfx.kick(0.7);
    banner('Off the post!', `${T.name} miss`, '', 1.8);
  } else if (so.out === 'bar') {
    ball.pos.x = FL - (BR + 0.2);
    ball.vel.set(-v * 0.32, ball.pos.y >= GH ? 4 : -3, (Math.random() - 0.5) * 4);
    sfx.kick(0.8);
    banner('Off the bar!', `${T.name} miss`, '', 1.8);
  } else {
    ball.vel.copy(dir).multiplyScalar(v);
    banner('Missed!', `${T.name} miss`, '', 1.8);
  }
  so.ph = 'result';
  so.t = 0;
  commEv('soKick', { p: so.tk, out: so.out, t: so.tm });
}
function soBall(dt) {
  const so = state.so;
  ball.vel.y -= G * dt;
  ball.pos.addScaledVector(ball.vel, dt);
  if (ball.pos.y < BR) {
    ball.pos.y = BR;
    ball.vel.y = ball.vel.y < -1.5 ? -ball.vel.y * 0.5 : 0;
    ball.vel.x *= 0.92;
    ball.vel.z *= 0.92;
  }
  ballBarrier();
  if (so.out === 'goal') {
    if (ball.pos.x > FL + 1.8) {
      ball.pos.x = FL + 1.8;
      ball.vel.x *= -0.15;
      ball.vel.z *= 0.4;
    }
    if (Math.abs(ball.pos.z) > GW - 0.2) {
      ball.pos.z = Math.sign(ball.pos.z) * (GW - 0.2);
      ball.vel.z *= -0.2;
    }
    if (ball.pos.y > GH - 0.2) {
      ball.pos.y = GH - 0.2;
      ball.vel.y = Math.min(0, ball.vel.y);
    }
  }
  spinBall(dt);
}
function spinBall(dt) {
  const sv = Math.hypot(ball.vel.x, ball.vel.z);
  if (sv > 0.05) ballMesh.rotateOnWorldAxis(new THREE.Vector3(ball.vel.z / sv, 0, -ball.vel.x / sv), (sv * dt) / BR);
}
function finishShootout() {
  state.pens = [soScore(0), soScore(1)];
  soShowUI(false);
  state.so.ph = 'done';
  endMatch();
}
function chooseDive(sd) {
  if (state.mode === 'fk') {
    fkDive(sd);
    return;
  }
  const so = state.so;
  if (state.mode !== 'so' || !so || so.ph === 'flight' || so.ph === 'result' || so.ph === 'run') return;
  if (1 - so.tm !== net.me) return;
  if (guest()) {
    sendEv('g', sd);
    so.myDive = sd;
    soKey = '';
    return;
  }
  so.dv = sd;
  so.dvSet = true;
  so.myDive = sd;
  soKey = '';
}
// keep the shootout board, prompt and dive buttons in step with the kick
let soKey = '';
function soRender() {
  const so = state.so;
  if (!so || state.mode !== 'so') return;
  const mine = so.tm === net.me,
    keeping = 1 - so.tm === net.me,
    aimPh = so.ph === 'aim' || so.ph === 'setup';
  const key = [so.n, so.ph, so.k[0].join(''), so.k[1].join(''), so.myDive, so.pending].join('|');
  if (key === soKey) return;
  soKey = key;
  $('#soA0').textContent = teams[0].abbr;
  $('#soA1').textContent = teams[1].abbr;
  for (const tm of [0, 1]) {
    const n = Math.max(5, so.k[0].length, so.k[1].length),
      el = $('#soD' + tm);
    el.textContent = '';
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i');
      const r = so.k[tm][i];
      if (r === 1) d.className = 'g';
      else if (r === 0) d.className = 'm';
      el.append(d);
    }
  }
  let msg = '';
  if (aimPh && mine)
    msg = so.pending
      ? 'Shot sent…'
      : 'Your kick: drag a line from the ball to where you want it to go. Draw faster to hit it harder.';
  else if (aimPh && keeping)
    msg =
      so.myDive === undefined || so.myDive === null
        ? `${teams[so.tm].name} to shoot. Pick your keeper's dive before the kick.`
        : 'Dive picked. Wait for the kick…';
  $('#soMsg').textContent = msg;
  show('#soMsg', !!msg);
  show('#soDive', aimPh && keeping);
  document
    .querySelectorAll('#soDive button')
    .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.s === so.myDive)));
}

// setters: other modules can read these variables but only this module can assign them
export function setSoKey(v) {
  return (soKey = v);
}

export { SPOT, chooseDive, pathLen, reach2, soKey, soRender, soShowUI, soStep, spinBall, startShootout };
