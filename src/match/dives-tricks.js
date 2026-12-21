import * as THREE from 'three';
import {
  BR,
  FL,
  FW,
  G,
  GH,
  GW,
  all,
  ball,
  banner,
  canTrick,
  clamp,
  commEv,
  ctrls,
  dxz,
  evPush,
  evWho,
  foul,
  gkHolding,
  guest,
  human,
  inHands,
  isCtrl,
  isTricker,
  kick,
  koMine,
  lerp,
  matchEnd,
  nearestTo,
  net,
  playing,
  rand,
  restart,
  sendEv,
  sendOff,
  setCtrl,
  sfx,
  smooth,
  state,
  swCD,
  tagOf,
  take,
  teamInput,
  teams,
  trickKind,
  trickOdds,
  updateBoard,
} from '../game.js';

/* ---------- Dive (hidden key): 50% the referee buys it (penalty in the box, free kick outside);
   otherwise a yellow card for simulation in the box, or play on outside it ---------- */
function doDive(ti = net.me) {
  if (!playing()) return;
  if (guest() && ti === net.me) {
    sendEv('dv');
    return;
  }
  if (koMine(ti) || state.goalTimer > 0) return;
  const p = ctrls[ti];
  if (!p || p.off || p.role === 'GK' || ball.owner !== p || p.trick || p.fallT > 0) return;
  let o = null,
    od = 4.5;
  for (const q of all)
    if (q.team !== p.team && !q.off) {
      const d = dxz(q.pos, p.pos);
      if (d < od) {
        od = d;
        o = q;
      }
    }
  if (!o) {
    o = nearestTo(1 - p.team, p.pos, true);
    if (!o) return;
  }
  p.fallT = 1.6;
  p.stun = 1.6;
  p.vel.multiplyScalar(0.3);
  p.kickCD = 1;
  const gx = p.T.dir * FL,
    inBox = Math.abs(p.pos.x - gx) < 13 && Math.abs(p.pos.z) < 15;
  if (Math.random() < 0.5) {
    foul(o, p, 'trip');
    return;
  }
  ball.owner = null;
  ball.vel.set(p.vel.x * 0.6, 0, p.vel.z * 0.6);
  if (inBox) {
    const x = clamp(p.pos.x, -FL + 1, FL - 1),
      z = clamp(p.pos.z, -FW + 1, FW - 1);
    let card = 'yellow',
      second = false;
    state.fouls[p.team]++;
    if (p.st) p.st.fo++;
    state.yel[p.team]++;
    p.yc = (p.yc || 0) + 1;
    if (p.yc >= 2) {
      card = 'red';
      second = true;
      state.red[p.team]++;
    }
    evPush(Object.assign({ ty: card === 'red' ? '2y' : 'y', t: p.team, dive: 1 }, evWho(p)));
    if (p.st) {
      p.st.y++;
      if (second) p.st.r++;
    }
    if (card === 'red') sendOff(p);
    restart(1 - p.team, x, z, 'Free kick');
    updateBoard();
    sfx.whistle(1);
    banner(
      second ? 'Second yellow' : 'Yellow card',
      `${tagOf(p)} · ${teams[p.team].name} · simulation${second ? ' · sent off' : ''}`,
      second ? 'r' : 'y',
      2.6,
    );
    commEv('foul', { o: all.indexOf(p), v: all.indexOf(o), card: second ? 'second' : 'yellow', pen: 0 });
  } else banner('Play on', 'No foul · the referee waves it away', '', 1.5);
}
function doTrick(ti = net.me) {
  if (!playing()) return;
  if (guest() && ti === net.me) {
    sendEv('b');
    return;
  }
  if (koMine(ti)) return;
  const g = gkHolding(ti);
  if (g && isTricker(g)) {
    g.feet = true;
    startTrick(g);
    return;
  }
  const p = ctrls[ti];
  if (canTrick(p)) startTrick(p);
}
function startTrick(p) {
  const gx = p.T.dir * FL,
    f = Math.atan2(-p.pos.z * 0.6, gx - p.pos.x),
    fx = Math.cos(f),
    fz = Math.sin(f),
    dg = Math.hypot(gx - p.pos.x, p.pos.z);
  const ahead = (gx - p.pos.x) * p.T.dir > 0,
    inBox = Math.abs(p.pos.x - gx) < 13 && Math.abs(p.pos.z) < 15;
  const want = trickKind(p),
    kind =
      (want === 'bike' || want === 'volley') && dg < 38 && ahead ? want : want === 'hand' && inBox ? 'hand' : 'flick';
  const T1 = kind === 'bike' ? 0.95 : kind === 'hand' ? 0.9 : kind === 'volley' ? 0.85 : 0.78,
    S = new THREE.Vector3(p.pos.x - fx * 0.35, 0.25, p.pos.z - fz * 0.35);
  const E =
    kind === 'bike'
      ? new THREE.Vector3(p.pos.x + fx * 1.15, 1.55, p.pos.z + fz * 1.15)
      : kind === 'volley'
        ? new THREE.Vector3(p.pos.x + fx * 1.25, 0.75, p.pos.z + fz * 1.25)
        : kind === 'hand'
          ? new THREE.Vector3(p.pos.x + fx * 1.25, 2.45, p.pos.z + fz * 1.25)
          : new THREE.Vector3(p.pos.x + fx * 3.4, BR, p.pos.z + fz * 3.4);
  const r = Math.random(),
    g = trickOdds(p, kind),
    out = kind === 'hand' ? (r < g ? 'goal' : r < 0.6 ? 'miss' : 'card') : r < g ? 'goal' : 'miss'; // hand: 40% always seen by the referee
  p.trick = { t: 0, f, fx, fz, kind, bike: kind === 'bike', T1, S, E, out, goal: out === 'goal', hit: false };
  p.facing = f;
  p.vel.set(0, 0, 0);
  ball.owner = null;
  ball.scripted = true;
  ball.vel.set(0, 0, 0);
  state.lastTouch = p.team;
  state.lastKicker = p;
  for (const q of all) q.expect = 0;
  sfx.kick(0.25);
  commEv('trick', {
    p: all.indexOf(p),
    bike: kind === 'bike' ? 1 : 0,
    hand: kind === 'hand' ? 1 : 0,
    volley: kind === 'volley' ? 1 : 0,
  });
}
const trickCode = (k) => (!k ? 0 : k.kind === 'bike' ? 1 : k.kind === 'hand' ? 2 : k.kind === 'volley' ? 4 : 3);
function clearTricks() {
  for (const p of all) {
    p.trick = null;
    p.trickT = 0;
  }
  ball.scripted = false;
}
function trickStep(p, dt) {
  const k = p.trick;
  k.t += dt;
  const t = k.t;
  if (!k.hit) {
    const u = clamp(t / k.T1, 0, 1),
      ap = k.kind === 'bike' ? 3.5 : k.kind === 'hand' ? 3.4 : k.kind === 'volley' ? 2.9 : 2.6,
      y0 = k.S.y,
      y1 = k.E.y;
    ball.pos.set(
      lerp(k.S.x, k.E.x, u),
      lerp(y0, y1, u) + 4 * (ap - Math.max(y0, y1)) * u * (1 - u),
      lerp(k.S.z, k.E.z, u),
    );
    ball.vel.set(0, 0, 0);
  }
  if (k.kind === 'flick') {
    // rainbow flick only: run on to it and keep going
    p.facing = k.f;
    const go = t > 0.2 ? 5 : 0;
    p.vel.set(k.fx * go, 0, k.fz * go);
    if (t >= k.T1) {
      ball.scripted = false;
      ball.pos.copy(k.E);
      p.trick = null;
      take(p);
      if (p.role === 'GK') {
        p.feet = true;
        setCtrl(p);
      }
    }
    return;
  }
  if (k.kind === 'volley') {
    // let it drop and hit it on the volley
    p.facing = k.f;
    const mv = t > 0.25 && t < 0.65 ? 1.5 : 0;
    p.vel.set(k.fx * mv, 0, k.fz * mv);
    if (!k.hit && t >= k.T1) {
      k.hit = true;
      ball.scripted = false;
      ball.pos.copy(k.E);
      trickShot(p, k, 28);
      p.kickAnim = 0.35;
    }
    if (t >= 1.15) {
      p.trick = null;
      p.vel.set(0, 0, 0);
    }
    return;
  }
  if (k.kind === 'hand') {
    // run under it, leap, and punch it in
    p.facing = k.f;
    const mv = t > 0.25 && t < 0.7 ? 1.6 : 0;
    p.vel.set(k.fx * mv, 0, k.fz * mv);
    if (!k.hit && t >= k.T1) {
      k.hit = true;
      ball.scripted = false;
      ball.pos.copy(k.E);
      if (k.out === 'card') {
        handballCall(p);
        return;
      }
      trickShot(p, k, 22);
    }
    if (t >= 1.5) {
      p.trick = null;
      p.vel.set(0, 0, 0);
    }
    return;
  }
  // bicycle: turn your back to goal under the dropping ball, then leap and hit it over your head
  const turn = smooth(0.3, 0.72, t);
  p.facing = k.f + Math.PI * turn;
  const mv = t > 0.3 && t < 0.75 ? 1.3 : 0;
  p.vel.set(k.fx * mv, 0, k.fz * mv);
  if (!k.hit && t >= k.T1) {
    k.hit = true;
    ball.scripted = false;
    ball.pos.copy(k.E);
    trickShot(p, k, 30);
  }
  if (t >= 2.1) {
    p.trick = null;
    p.vel.set(0, 0, 0);
    p.stun = 0;
  }
}
// the referee sees the hand: yellow card (a second one is a red), free kick to the defending team
function handballCall(p) {
  const tm = 1 - p.team,
    x = clamp(p.pos.x, -FL + 1, FL - 1),
    z = clamp(p.pos.z, -FW + 1, FW - 1);
  p.trick = null;
  p.trickT = 0;
  ball.scripted = false;
  ball.owner = null;
  ball.vel.set(0, 0, 0);
  ball.pos.set(x, BR, z);
  state.fouls[p.team]++;
  state.yel[p.team]++;
  p.yc = (p.yc || 0) + 1;
  let second = false;
  if (p.yc >= 2) {
    second = true;
    state.red[p.team]++;
    sendOff(p);
  }
  evPush(Object.assign({ ty: second ? '2y' : 'y', t: p.team, hand: 1 }, evWho(p)));
  if (p.st) {
    p.st.y++;
    p.st.fo++;
    if (second) p.st.r++;
  }
  restart(tm, x, z, 'Free kick');
  const who = `${tagOf(p)} · ${teams[p.team].name}`;
  banner(
    second ? 'Second yellow' : 'Handball!',
    second ? `${who} is sent off · free kick to ${teams[tm].name}` : `Yellow card · ${who}`,
    second ? 'r' : 'y',
    2.6,
  );
  sfx.whistle(1);
  commEv('foul', { o: all.indexOf(p), v: -1, card: second ? 'second' : 'yellow', pen: 0, hand: 1 });
}
function trickShot(p, k, sp) {
  const gx = p.T.dir * FL,
    sg = Math.random() < 0.5 ? -1 : 1;
  let tz, ty;
  if (k.goal) {
    tz = sg * rand(1.4, GW - 0.75);
    ty = k.kind === 'hand' ? rand(0.4, 1.6) : rand(0.8, 2.05);
  } else if (Math.random() < 0.6) {
    tz = sg * rand(0, GW);
    ty = GH + rand(1.2, 3);
  } else {
    tz = sg * (GW + rand(1.2, 3.5));
    ty = rand(0.6, 1.8);
  }
  const tx = gx + p.T.dir * (k.goal ? 1.5 : 8),
    dx = tx - ball.pos.x,
    dz = tz - ball.pos.z,
    d = Math.hypot(dx, dz),
    tt = d / sp,
    vy = (ty - ball.pos.y + (G / 2) * tt * tt) / tt; // misses land well behind the goal, not in the net
  kick(p, (dx / d) * sp, vy, (dz / d) * sp, k.kind === 'hand' ? 0.6 : 1);
  p.kickAnim = 0;
  state.shots[p.team]++;
  state.lastShotT = state.time;
  if (k.goal) {
    ball.gkTried = true;
    ball.sure = state.time + tt + 0.4;
  }
}
function manualSwitch(ti = net.me) {
  if (!playing()) return;
  if (guest() && ti === net.me) {
    sendEv('s');
    return;
  }
  const c = ctrls[ti];
  if (ball.owner === c) return;
  const n = nearestTo(ti, ball.pos, true, c);
  if (n) {
    setCtrl(n);
    swCD[ti] = 1;
  }
}

// Slide tackle: a lunge along the ground that pokes the ball away; a miss leaves the slider on the floor for a moment
const SL = 0.55;
// Corners: about ten a match. When fewer than that pace, shots and crosses that go behind take a deflection,
// and defenders under pressure in their own box clear it out of play.
function cornersDue() {
  if (!state.matchLen || state.pensOnly) return 0;
  const c = state.corners || [0, 0];
  return 11 * clamp(state.clock / matchEnd(), 0, 1) - (c[0] + c[1]);
}
// Keeps the AI's fouls (about 16) on pace through the match.
function paceEvents(dt) {
  const o = ball.owner;
  if (!o || inHands(o) || o.trick || state.mode !== 'play' || state.koLock || state.goalTimer > 0) return;
  const D = teams[1 - o.team];
  let d = null,
    dd = 99;
  for (const q of D.players) {
    if (q.off || q.role === 'GK' || q.stun > 0) continue;
    const x = dxz(q.pos, o.pos);
    if (x < dd) {
      dd = x;
      d = q;
    }
  }
  if (!d) return;
  // the AI opponent (not a human) catches your man
  if (d.team === 1 && !human[1] && !isCtrl(d) && dd < 1.7 && state.matchLen) {
    const due = 16 * clamp(state.clock / state.matchLen, 0, 1) - ((state.fouls && state.fouls[1]) || 0);
    if (due > 0.7 && Math.random() < dt * 1.3 * Math.min(3, due))
      foul(d, o, Math.random() < 0.15 ? 'behind' : 'tackle');
  }
}
// The AI opponent aims for about sixteen fouls a match: each challenge's foul chance drifts up when it is behind that pace and down when ahead
function aiFoulChance(p, base) {
  if (p.team !== 1 || human[1] || !state.matchLen) return base;
  const due = 16 * clamp(state.clock / state.matchLen, 0, 1) - ((state.fouls && state.fouls[1]) || 0);
  return clamp(base * 1.5 + due * 0.18, 0.05, 0.92);
}
function slideTackle(p, iw) {
  if (state.koLock) return false;
  if (
    !p ||
    p.role === 'GK' ||
    p.slide > 0 ||
    (p.slideCD || 0) > 0 ||
    p.stun > 0 ||
    ball.owner === p ||
    state.freeze > 0 ||
    state.goalTimer > 0
  )
    return false;
  let dx = iw ? iw.x : 0,
    dz = iw ? iw.z : 0;
  if (Math.hypot(dx, dz) < 0.2) {
    dx = Math.cos(p.facing);
    dz = Math.sin(p.facing);
  }
  const m = Math.hypot(dx, dz);
  dx /= m;
  dz /= m;
  const sp = Math.max(Math.hypot(p.vel.x, p.vel.z), 6.5) + 3.8;
  p.vel.x = dx * sp;
  p.vel.z = dz * sp;
  p.facing = Math.atan2(dz, dx);
  p.slideDir = { x: dx, z: dz };
  p.slide = SL;
  p.slideCD = 1.4;
  p.slideHit = false;
  p.kickAnim = 0;
  return true;
}
function slideTick(p, dt) {
  p.slide -= dt;
  const k = Math.exp(-2.6 * dt);
  p.vel.x *= k;
  p.vel.z *= k;
  const sd = p.slideDir || { x: Math.cos(p.facing), z: Math.sin(p.facing) };
  if (!p.slideHit) {
    const fx = p.pos.x + sd.x * 0.6,
      fz = p.pos.z + sd.z * 0.6,
      o = ball.owner;
    if (Math.hypot(ball.pos.x - fx, ball.pos.z - fz) < 1.05 && ball.pos.y < 0.9 && !(o && o.team === p.team)) {
      const behind = o && sd.x * Math.cos(o.facing) + sd.z * Math.sin(o.facing) > 0.5;
      if (behind && Math.random() < aiFoulChance(p, 0.7)) {
        p.slideHit = 'foul';
        foul(p, o, 'behind');
        return;
      }
      if (o && Math.random() < aiFoulChance(p, 0.15)) {
        p.slideHit = 'foul';
        foul(p, o, 'slide');
        return;
      } else {
        p.slideHit = true;
        if (o) {
          o.stun = Math.max(o.stun, 0.8);
          o.kickCD = 0.7;
        }
        ball.owner = null;
        ball.gkTried = false;
        const bs = 6 + Math.hypot(p.vel.x, p.vel.z) * 0.4;
        ball.vel.set(sd.x * bs + rand(-1, 1), 0.8, sd.z * bs + rand(-1, 1));
        p.kickCD = 0.25;
        state.lastTouch = p.team;
        state.lastKicker = p;
        for (const q of all) q.expect = 0;
        sfx.kick(0.45);
      }
    }
  }
  if (!p.slideHit) {
    const o = ball.owner;
    if (o && o.team !== p.team && dxz(p.pos, o.pos) < 0.75) {
      if (Math.random() < aiFoulChance(p, 1)) {
        p.slideHit = 'foul';
        foul(p, o, 'slide');
        return;
      }
      p.slideHit = 'miss';
    }
  }
  if (p.slide <= 0) {
    p.slide = 0;
    if (p.slideHit !== true) p.stun = Math.max(p.stun, 0.5);
  }
}
function doSlide(ti = net.me) {
  if (!playing()) return;
  if (guest() && ti === net.me) {
    sendEv('z');
    return;
  }
  slideTackle(ctrls[ti], teamInput(ti));
}

export {
  SL,
  aiFoulChance,
  clearTricks,
  cornersDue,
  doDive,
  doSlide,
  doTrick,
  manualSwitch,
  paceEvents,
  slideTackle,
  slideTick,
  trickCode,
  trickStep,
};
