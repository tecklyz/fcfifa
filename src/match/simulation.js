import * as THREE from 'three';
import {
  $,
  BR,
  D,
  FL,
  FW,
  G,
  GH,
  GW,
  R10,
  SK,
  accel,
  aiFoulChance,
  aiPlayer,
  all,
  assignCtrl,
  ball,
  ballMesh,
  banner,
  celebStep,
  chaseBall,
  clamp,
  commEv,
  cornersDue,
  ctrls,
  dxz,
  fkStep,
  foul,
  fullTime,
  goal,
  guest,
  halfStep,
  halftime,
  human,
  inHands,
  isCtrl,
  lerpAngle,
  matchEnd,
  nearestTo,
  net,
  netFollow,
  netReadInput,
  netSend,
  offsideWatch,
  ovrQ,
  paceEvents,
  playing,
  rand,
  ranks,
  releaseCharge,
  replayStep,
  restart,
  setCtrl,
  sfx,
  skillBall,
  slideTick,
  soStep,
  spStep,
  stamTick,
  startReplay,
  state,
  steal,
  stepBurst,
  styOf,
  subQTick,
  subcStep,
  svInc,
  swCD,
  tagOf,
  take,
  teamInput,
  teamSprint,
  teams,
  trK,
  trickCode,
  trickStep,
  trophyStep,
  varLate,
  varStep,
} from '../game.js';

/* ---------- Simulation ---------- */
function step(dt) {
  state.time += dt;
  if (!guest()) subQTick();
  if (state.bannerT > 0) {
    state.bannerT -= dt;
    if (state.bannerT <= 0) $('#banner').classList.remove('on');
  }
  if (state.mode === 'trophy') {
    trophyStep(dt);
    return;
  }
  if (
    state.mode === 'so' ||
    state.mode === 'half' ||
    state.mode === 'fk' ||
    state.mode === 'replay' ||
    state.mode === 'sp' ||
    state.mode === 'var' ||
    state.mode === 'subc'
  ) {
    if (state.mode === 'replay' && state.replay && state.replay.review) {
      replayStep();
      return;
    }
    if (guest()) {
      netFollow(dt);
      return;
    }
    if (net.on) netReadInput();
    if (state.mode === 'so') soStep(dt);
    else if (state.mode === 'fk') fkStep(dt);
    else if (state.mode === 'replay') replayStep();
    else if (state.mode === 'sp') spStep(dt);
    else if (state.mode === 'var') varStep(dt);
    else if (state.mode === 'subc') subcStep(dt);
    else halfStep(dt);
    if (net.on) netSend(false);
    return;
  }
  if (!playing()) return;
  if (guest()) {
    netFollow(dt);
    return;
  }
  if (net.on) netReadInput();
  for (const p of all) {
    p.kickCD -= dt;
    p.stun -= dt;
    p.expect -= dt;
    p.tackleCD -= dt;
    p.kickAnim -= dt;
    p.touchAnim = (p.touchAnim || 0) - dt;
    p.stepCD = (p.stepCD || 0) - dt;
    if (p.stepAnim > 0) {
      p.stepAnim -= dt;
      if (!p.stepDone && p.stepAnim < (SK[p.skK] || SK.stepover).at) stepBurst(p);
    }
    p.slideCD = (p.slideCD || 0) - dt;
    p.rush = (p.rush || 0) - dt;
    p.header = (p.header || 0) - dt;
    p.rushCD = (p.rushCD || 0) - dt;
    if (p.slide > 0) slideTick(p, dt);
    if (p.celeb) celebStep(p, dt);
    if (p.dive) {
      p.dive.t += dt;
      if (p.dive.t > 1.3) p.dive = null;
    }
  }
  if (state.mode !== 'play') return;
  if (state.koLock && ball.owner !== state.koLock.tk) state.koLock = null;
  swCD[0] -= dt;
  swCD[1] -= dt;
  state.freeze -= dt;
  if (state.goalTimer > 0) {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      startReplay(false);
      return;
    }
  } else {
    state.clock += dt;
    if (ball.owner) state.poss[ball.owner.team] += dt;
    if (!state.halfDone && state.clock >= state.matchLen / 2) {
      state.clock = state.matchLen / 2;
      halftime();
      return;
    }
    if (state.clock >= matchEnd()) {
      state.clock = matchEnd();
      fullTime();
      return;
    }
  }

  for (const ti of [0, 1]) {
    ranks[ti] = teams[ti].players
      .filter((p) => p.role !== 'GK' && !p.off)
      .sort((a, b) => dxz(a.pos, ball.pos) - dxz(b.pos, ball.pos));
  }

  // human-controlled players (you, plus your online opponent when hosting)
  for (const ti of [0, 1]) {
    if (!human[ti]) continue;
    let c = ctrls[ti];
    if (c.slide > 0 || c.celeb) continue;
    if (state.koLock && state.koLock.tk === c) {
      accel(c, 0, 0, dt);
      continue;
    }
    if ((!ball.owner || ball.owner.team !== ti) && swCD[ti] <= 0 && c.expect <= 0) {
      const r = ranks[ti][0];
      if (r !== c && dxz(c.pos, ball.pos) > dxz(r.pos, ball.pos) + 3.5) {
        setCtrl(r);
        swCD[ti] = 0.8;
        c = ctrls[ti];
      }
    }
    const iw = teamInput(ti),
      im = Math.hypot(iw.x, iw.z),
      sprint = teamSprint(ti);
    let sp = c.speed * (sprint ? 1.32 : 1) * (ball.owner === c ? 0.93 : 1);
    if (c.stun > 0) sp *= 0.3;
    if (c.stepAnim > (SK[c.skK] || SK.stepover).at) sp *= c.skK === 'ballroll' ? 0.5 : 0.12;
    if (im > 0.1) accel(c, iw.x * sp, iw.z * sp, dt);
    else if (c.expect > 0 && !ball.owner) chaseBall(c, sp, dt);
    else accel(c, 0, 0, dt);
  }
  if (state.charge >= 0) {
    state.charge += dt / 1.05;
    $('#powerFill').style.width = Math.min(100, state.charge * 100) + '%';
    if (state.charge >= 1.12) releaseCharge();
  }

  if (state.offs) {
    offsideWatch();
    if (state.mode !== 'play') return;
  }
  for (const p of all) if (!isCtrl(p) && !p.trick) aiPlayer(p, dt);
  paceEvents(dt);
  stamTick(dt);
  varLate();
  for (const ti of [0, 1]) {
    const c = ctrls[ti];
    if (c && c.role === 'GK' && human[ti] && ball.owner !== c) {
      const n = nearestTo(ti, ball.pos, true);
      if (n) {
        ctrls[ti] = n;
        if (ti === net.me) {
          assignCtrl(n);
          $('#ctrlNum').textContent = tagOf(n);
        }
      }
    }
  }
  for (const p of all)
    if (p.trick) {
      trickStep(p, dt);
      p.trickT = p.trick ? p.trick.t : 0;
      p.trickB = trickCode(p.trick);
    } else p.trickT = 0;

  // AI tackles
  const o = ball.owner;
  if (o && o.role !== 'GK' && state.freeze <= 0 && state.goalTimer <= 0 && !state.koLock) {
    for (const p of teams[1 - o.team].players) {
      if (isCtrl(p) || p.stun > 0 || p.role === 'GK' || p.off || p.slide > 0) continue;
      if (dxz(p.pos, o.pos) < 1.25) {
        const rate = (p.team === 1 && !net.on ? D.tackle : 1) * (isCtrl(o) && teamSprint(o.team) ? 1.3 : 1);
        if (Math.random() < rate * dt) {
          if (Math.random() < aiFoulChance(p, 0.1)) foul(p, o, 'tackle');
          else steal(p);
          break;
        }
      }
    }
  }

  if (state.mode !== 'play') return;
  // integrate players
  for (const p of all) {
    if (p.off) continue;
    p.pos.addScaledVector(p.vel, dt);
    p.pos.x = clamp(p.pos.x, -FL - 3, FL + 3);
    p.pos.z = clamp(p.pos.z, -FW - 2.5, FW + 2.5);
    const s = Math.hypot(p.vel.x, p.vel.z);
    if (s > 0.6) p.facing = lerpAngle(p.facing, Math.atan2(p.vel.z, p.vel.x), 1 - Math.exp(-(isCtrl(p) ? 14 : 9) * dt));
  }
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i],
        b = all[j],
        dx = b.pos.x - a.pos.x,
        dz = b.pos.z - a.pos.z,
        d = Math.hypot(dx, dz);
      if (d < 0.85 && d > 0 && !a.off && !b.off) {
        const k = (0.85 - d) / 2 / d;
        a.pos.x -= dx * k;
        a.pos.z -= dz * k;
        b.pos.x += dx * k;
        b.pos.z += dz * k;
      }
    }

  // kick-off: the other team stays 10 yards back until the ball is played
  if (state.koLock) {
    for (const p of teams[1 - state.koLock.tm].players) {
      if (p.off) continue;
      const dx = p.pos.x - ball.pos.x,
        dz = p.pos.z - ball.pos.z,
        d = Math.hypot(dx, dz);
      if (d < R10) {
        if (d > 0.01) {
          p.pos.x = ball.pos.x + (dx / d) * R10;
          p.pos.z = ball.pos.z + (dz / d) * R10;
        } else {
          p.pos.x = ball.pos.x - p.T.dir * R10;
        }
      }
    }
  }
  stepBall(dt);
  if (net.on) netSend(false);
}
// a ball nobody will fetch (after a goal or a missed penalty) stops at the boards instead of rolling away for ever
function ballBarrier() {
  const X = FL + 8,
    Z = FW + 6;
  if (Math.abs(ball.pos.x) > X) {
    ball.pos.x = clamp(ball.pos.x, -X, X);
    ball.vel.x *= -0.2;
  }
  if (Math.abs(ball.pos.z) > Z) {
    ball.pos.z = clamp(ball.pos.z, -Z, Z);
    ball.vel.z *= -0.2;
  }
}
function stepBall(dt) {
  const prev = ball.pos.clone();
  if (ball.scripted) return;
  if (inHands(ball.owner)) {
    const g = ball.owner;
    ball.pos.set(g.pos.x + Math.cos(g.facing) * 0.32, 1.12, g.pos.z + Math.sin(g.facing) * 0.32);
    ball.vel.set(0, 0, 0);
    return;
  }
  if (ball.owner && skillBall(ball.owner)) return;
  if (ball.owner) dribble(ball.owner, dt);
  // fast shots move in small steps so they can't skip through a post or the crossbar between frames
  for (
    let ns = Math.max(1, Math.min(12, Math.ceil((ball.vel.length() * dt) / 0.1))), h = dt / ns, si = 0;
    si < ns;
    si++
  ) {
    ball.vel.y -= G * h;
    ball.pos.addScaledVector(ball.vel, h);
    if (ball.pos.y < BR) {
      ball.pos.y = BR;
      ball.vel.y = ball.vel.y < -1.5 ? -ball.vel.y * 0.55 : 0;
    }
    const ground = ball.pos.y <= BR + 0.02,
      f = Math.exp(-(ground ? (ball.owner ? 1.9 : 0.85) : 0.06) * h);
    ball.vel.x *= f;
    ball.vel.z *= f;
    if (ground && Math.hypot(ball.vel.x, ball.vel.z) < 0.15) {
      ball.vel.x = 0;
      ball.vel.z = 0;
    }
    // posts & bar
    for (const s of [-1, 1]) {
      if (ball.pos.y < GH)
        for (const zp of [-GW, GW]) {
          const dx = ball.pos.x - s * FL,
            dz = ball.pos.z - zp,
            d = Math.hypot(dx, dz);
          if (d < BR + 0.1 && d > 0) {
            const nx = dx / d,
              nz = dz / d,
              vn = ball.vel.x * nx + ball.vel.z * nz;
            if (vn < 0) {
              ball.vel.x -= 1.8 * vn * nx;
              ball.vel.z -= 1.8 * vn * nz;
              sfx.kick(0.6);
            }
            ball.pos.x = s * FL + nx * (BR + 0.1);
            ball.pos.z = zp + nz * (BR + 0.1);
          }
        }
      if (Math.abs(ball.pos.z) < GW) {
        const dx = ball.pos.x - s * FL,
          dy = ball.pos.y - GH,
          d = Math.hypot(dx, dy);
        if (d < BR + 0.1 && d > 0) {
          const nx = dx / d,
            ny = dy / d,
            vn = ball.vel.x * nx + ball.vel.y * ny;
          if (vn < 0) {
            ball.vel.x -= 1.8 * vn * nx;
            ball.vel.y -= 1.8 * vn * ny;
            sfx.kick(0.8);
            if (vn < -6 && state.goalTimer <= 0) {
              banner('Off the bar!', '', '', 1.2);
              commEv('wood', { bar: 1 });
            }
          }
          ball.pos.x = s * FL + nx * (BR + 0.1);
          ball.pos.y = GH + ny * (BR + 0.1);
        }
      }
    }
  }
  // spin
  const sv = Math.hypot(ball.vel.x, ball.vel.z);
  if (sv > 0.05) {
    ballMesh.rotateOnWorldAxis(new THREE.Vector3(ball.vel.z / sv, 0, -ball.vel.x / sv), (sv * dt) / BR);
  }

  // inside the net
  // only a ball that crossed the line under the bar and between the posts is in the net (not one that flew over)
  if (Math.abs(ball.pos.x) <= FL) ball.netIn = false;
  const inNet =
    Math.abs(ball.pos.x) > FL &&
    Math.abs(ball.pos.z) < GW + 0.2 &&
    Math.abs(prev.x) <= FL + 2.2 &&
    (ball.netIn || (Math.abs(prev.x) <= FL && Math.abs(prev.z) < GW && prev.y < GH));
  if (inNet) {
    ball.netIn = true;
    const s = Math.sign(ball.pos.x);
    if (Math.abs(ball.pos.x) > FL + 1.9) {
      ball.pos.x = s * (FL + 1.9);
      ball.vel.x *= -0.15;
      ball.vel.z *= 0.5;
    }
    if (Math.abs(ball.pos.z) > GW - 0.15) {
      ball.pos.z = Math.sign(ball.pos.z) * (GW - 0.15);
      ball.vel.z *= -0.2;
    }
    if (ball.pos.y > GH - 0.2) {
      ball.pos.y = GH - 0.2;
      ball.vel.y = Math.min(0, ball.vel.y);
    }
    if (state.goalTimer <= 0 && Math.abs(ball.pos.x) > FL + BR) goal(s > 0 ? 0 : 1);
    return;
  }
  if (state.goalTimer > 0) ballBarrier();
  if (state.goalTimer > 0 || ball.scripted) return;
  if (ball.owner && Math.abs(ball.pos.z) < FW + BR && Math.abs(ball.pos.x) < FL + BR) return;
  // out of play
  if (Math.abs(ball.pos.z) > FW + BR) {
    const ti = 1 - state.lastTouch;
    restart(ti, clamp(ball.pos.x, -FL + 1, FL - 1), Math.sign(ball.pos.z) * (FW - 0.3), 'Throw-in');
    return;
  }
  if (Math.abs(ball.pos.x) > FL + BR) {
    const s = Math.sign(ball.pos.x),
      def = s > 0 ? 1 : 0;
    if (state.lastTouch !== def && state.time - (state.lastShotT ?? -99) < 3.5 && state.lastKicker)
      commEv('miss', { p: all.indexOf(state.lastKicker), over: ball.pos.y > GH ? 1 : 0 });
    let defl = false;
    if (state.lastTouch !== def && cornersDue() > 0.4 && Math.abs(ball.pos.z) < FW * 0.85 && Math.random() < 0.85) {
      defl = true;
      banner('Deflected', 'Off a defender and behind', '', 1.2);
    }
    if (state.lastTouch !== def && !defl) restart(def, s * (FL - 5), 0, 'Goal kick');
    else restart(1 - def, s * (FL - 0.6), Math.sign(ball.pos.z || 1) * (FW - 0.6), 'Corner');
    return;
  }
  pickup();
}
// The player on the ball knocks it a little ahead with the foot that is swinging forward, runs onto it and touches it again.
function dribble(p, dt) {
  p.touchCD = (p.touchCD || 0) - dt;
  const fx = Math.cos(p.facing),
    fz = Math.sin(p.facing),
    spd = Math.hypot(p.vel.x, p.vel.z),
    me = isCtrl(p);
  const rx = ball.pos.x - p.pos.x,
    rz = ball.pos.z - p.pos.z,
    dist = Math.hypot(rx, rz) || 1e-3;
  if (dist > 4 || ball.pos.y > 1.4) {
    ball.owner = null;
    return;
  }
  if (spd < 1.4) {
    // shielding or standing: roll it under the sole and keep it at the feet
    const tx = p.pos.x + fx * 0.5,
      tz = p.pos.z + fz * 0.5,
      k = Math.min(1, dt * 6);
    ball.vel.x += ((tx - ball.pos.x) * 4 - ball.vel.x) * k;
    ball.vel.z += ((tz - ball.pos.z) * 4 - ball.vel.z) * k;
    if (dist > 0.9 && p.touchCD <= 0) {
      p.touchCD = 0.35;
      p.touchAnim = 0.22;
      p.touchFoot = Math.cos(p.phase) > 0 ? 0 : 1;
    }
    return;
  }
  const sprint = me && teamSprint(p.team),
    dx = p.vel.x / spd,
    dz = p.vel.z / spd;
  const lead = rx * dx + rz * dz,
    cosA = lead / dist;
  // close control: the ball is steered back into the runner's path between touches (harder pull when it drifts or he turns)
  const tx = p.pos.x + dx * (0.6 + 0.04 * spd),
    tz = p.pos.z + dz * (0.6 + 0.04 * spd);
  const want = { x: p.vel.x + (tx - ball.pos.x) * 3, z: p.vel.z + (tz - ball.pos.z) * 3 };
  const pull = (me ? 2.4 : 1.8) + (dist > 1.1 ? 5 : 0) + (cosA < 0.7 ? 4 : 0),
    k = Math.min(1, dt * pull);
  ball.vel.x += (want.x - ball.vel.x) * k;
  ball.vel.z += (want.z - ball.vel.z) * k;
  // touches: when he catches up with it, or straight away when he cuts in a new direction
  const turning = cosA < 0.75 && dist < 1.8 && p.touchCD < 0.2;
  if ((p.touchCD <= 0 && dist < 1.3 && lead < 0.55 + 0.04 * spd) || turning) {
    const push = spd + (sprint ? 1.9 : 1.3) + Math.random() * 0.3,
      side = (Math.random() - 0.5) * 0.2;
    ball.vel.x = dx * push - dz * side;
    ball.vel.z = dz * push + dx * side;
    ball.vel.y = 0;
    if (lead < 0.25 || turning) {
      ball.pos.x = p.pos.x + dx * 0.45;
      ball.pos.z = p.pos.z + dz * 0.45;
    }
    p.touchCD = sprint ? 0.34 : 0.3;
    p.touchAnim = 0.22;
    p.touchFoot = Math.cos(p.phase) > 0 ? 0 : 1;
    state.lastTouch = p.team;
  }
}
function pickup() {
  if (ball.sure && state.time < ball.sure) return;
  if (ball.owner) return;
  const bs = ball.vel.length();
  let best = null,
    bd = 1e9;
  for (const p of all) {
    if (p.kickCD > 0 || p.stun > 0 || p.slide > 0 || p.off) continue;
    const box = p.role === 'GK' && Math.abs(p.pos.z) < 16 && Math.abs(p.pos.x + p.T.dir * FL) < 15;
    const tk = box ? trK(p) : 0,
      reach = box ? 1.7 + 0.6 * tk : 1.05,
      hmax = box ? GH + 0.3 + 0.45 * tk : 1.15,
      d = dxz(p.pos, ball.pos);
    if (d < reach && ball.pos.y < hmax && d < bd) {
      bd = d;
      best = p;
    }
  }
  if (!best) return;
  if (best.role === 'GK' && bs > 15 && !ball.gkTried) {
    ball.gkTried = true;
    const save = clamp(
      0.82 -
        (bs - 15) * 0.028 +
        (best.team === 1 ? D.save : 0) +
        (ovrQ(best) - 0.5) * 0.2 +
        0.14 * trK(best) +
        (styOf(best).save || 0),
      0.2,
      0.96,
    );
    if (Math.random() > save) {
      if (Math.random() < 0.55) {
        ball.vel.x *= -0.35;
        ball.vel.z = rand(-12, 12);
        ball.vel.y = 3.5;
        best.kickCD = 0.6;
        state.lastTouch = best.team;
        sfx.kick(0.5);
        sfx.ooh();
        svInc(all.indexOf(best));
        commEv('save', { p: all.indexOf(best), t: best.team });
      } else best.kickCD = 0.5;
      return;
    }
    sfx.ooh();
    svInc(all.indexOf(best));
    commEv('save', { p: all.indexOf(best), t: best.team, hold: 1 });
  }
  take(best);
}

export { ballBarrier, step };
