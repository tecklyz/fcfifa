import {
  celebFor,
  isSiu,
  BR,
  FL,
  FW,
  GOAL_T,
  REC,
  all,
  ball,
  banner,
  clearTricks,
  commEv,
  dxz,
  evPush,
  evWho,
  fwdOrder,
  human,
  idA,
  idN,
  lgPlaying,
  nearestTo,
  net,
  setCtrl,
  sfx,
  startSP,
  state,
  striker,
  tagOf,
  take,
  teams,
  updateBoard,
  slotZ,
} from '../game.js';

/* ---------- Restarts ---------- */
function placeFormation(kickTeam) {
  teams.forEach((T, ti) => {
    const dir = T.dir;
    for (const p of T.players) {
      if (p.off) {
        p.pos.set(0, 0, FW + 6);
        p.vel.set(0, 0, 0);
        continue;
      }
      let a = Math.min(p.f.a, -0.8),
        z = slotZ(p.f, dir);
      // the side not kicking off stays outside the centre circle
      if (kickTeam !== undefined && ti !== kickTeam && p.role !== 'GK') {
        const r = Math.hypot(a, z);
        if (r < 7.8) {
          a *= 7.8 / r;
          z *= 7.8 / r;
        }
      }
      p.pos.set(a * dir, 0, z);
      p.vel.set(0, 0, 0);
      p.facing = dir > 0 ? 0 : Math.PI;
      p.stun = 0;
      p.kickCD = 0;
      p.expect = 0;
      p.slide = 0;
      p.celeb = null;
    }
  });
}
function kickoff(ti) {
  REC.length = 0;
  state.offs = state.missOff = state.passOff = state.lastOn = null;
  clearTricks();
  placeFormation(ti);
  const T = teams[ti],
    fo = fwdOrder(T),
    taker = fo[0],
    mate = fo[1];
  taker.pos.set(-T.dir * 0.7, 0, 0);
  mate.pos.set(-T.dir * 2, 0, 5);
  ball.pos.set(0, BR, 0);
  ball.vel.set(0, 0, 0);
  ball.owner = null;
  take(taker);
  state.koLock = { tm: ti, tk: taker };
  for (const h of [0, 1]) if (human[h] && h !== ti) setCtrl(striker(teams[h]));
  state.freeze = 1.1;
  sfx.whistle(1);
}
function restart(ti, x, z, kind) {
  // every throw-in, corner, goal kick and long free kick is a set piece: the taker must pass it, nobody dribbles off
  if (state.mode === 'play') {
    startSP(ti, x, z, kind);
    return;
  }
  const T = teams[ti];
  let taker = kind === 'Goal kick' ? T.players[0] : nearestTo(ti, { x, z }, true);
  ball.pos.set(x, BR, z);
  ball.vel.set(0, 0, 0);
  ball.owner = null;
  let ax, az;
  if (kind === 'Corner') {
    ax = T.dir * (FL - 8) - x;
    az = -z;
  } else if (kind === 'Goal kick') {
    ax = -x;
    az = -z * 0.3;
  } else {
    ax = T.dir * 12;
    az = -z * 0.6;
  }
  const m = Math.hypot(ax, az) || 1;
  taker.facing = Math.atan2(az / m, ax / m);
  taker.pos.set(x - (ax / m) * 0.75, 0, z - (az / m) * 0.75);
  taker.vel.set(0, 0, 0);
  take(taker);
  for (const o of teams[1 - ti].players) {
    const d = dxz(o.pos, ball.pos);
    if (d < 6) {
      const k = (6 - d) / (d || 1);
      o.pos.x += (o.pos.x - x) * k;
      o.pos.z += (o.pos.z - z) * k;
    }
  }
  state.freeze = 1.3;
  sfx.whistle(1);
  banner('', `${kind} · ${T.name}`, '', 1.2);
}
function goal(scorerTeam) {
  ball.owner = null;
  if (!state.halfDone && state.clock >= state.matchLen / 2 - 0.01) {
    state.halfDone = true;
    state.halfDue = true;
  }
  const handGoal = all.some((q) => q.trick && q.trick.kind === 'hand' && q.team === scorerTeam);
  ball.sure = 0;
  for (const q of all) {
    q.trick = null;
    q.trickT = 0;
  }
  ball.scripted = false;
  state.score[scorerTeam]++;
  state.goalTimer = GOAL_T;
  state.kickoffNext = 1 - scorerTeam;
  const k = state.lastKicker,
    T = teams[scorerTeam];
  const hero = k && k.team === scorerTeam && !k.off ? k : nearestTo(scorerTeam, ball.pos, true);
  if (hero) {
    const gd = T.dir,
      sz = Math.sign(hero.pos.z) || 1,
      dx = -gd * 0.55,
      dz = sz * (Math.abs(hero.pos.z) > FW - 8 ? -0.4 : 1),
      m = Math.hypot(dx, dz);
    // his own celebration; a keeper who scores does the aeroplane, then drops to his knees with both gloves in the air
    const c = celebFor(idA(hero), idN(hero)),
      gk = hero.role === 'GK',
      siu = !gk && isSiu(c);
    // runners circle towards the middle of the pitch
    hero.celeb = { t: 0, dx: dx / m, dz: dz / m, turn: -Math.sign(dx * dz) || 1, ...c, gk };
    state.siuGoal = siu;
    hero.slide = 0;
    hero.stun = 0;
    state.goalTimer = GOAL_T + (siu ? 0.9 : 0.6);
  }
  state.goalT0 = state.goalTimer;
  const who = k && k.team === scorerTeam ? `${tagOf(k)} · ${T.name}` : `Own goal · ${T.name}`;
  banner('Goal', who, scorerTeam === 0 ? 'h' : 'a', 3);
  sfx.whistle(1);
  sfx.roar();
  updateBoard();
  const siuY = !!state.siuGoal;
  state.siuGoal = false;
  if (siuY) sfx.siuCrowd(0.5);
  const own = !(k && k.team === scorerTeam),
    ki = own ? -1 : all.indexOf(k);
  try {
    if (lgPlaying && !own && k) lgPlaying.sc.push(teams[k.team].abbr + '#' + k.num);
  } catch (e) {}
  state.gls = state.gls || {};
  if (ki >= 0) state.gls[ki] = (state.gls[ki] || 0) + 1;
  const gKind = state.goalKind || (k && state.headed?.p === k && state.time - state.headed.time < 1.5 ? 'header' : 'open');
  commEv('goal', { p: ki, t: scorerTeam, own, siu: siuY ? 1 : 0, g: ki >= 0 ? state.gls[ki] : 0, kind: gKind });
  state.goalKind = null;
  let evI = -1;
  try {
    if (own) evI = evPush({ ty: 'og', t: scorerTeam });
    else if (k) {
      const af = state.assistFor,
        as = af && af.to === k && state.time - af.t < 12 && af.by !== k && af.by.team === k.team ? af.by : null;
      if (k.st) k.st.g++;
      if (as && as.st) as.st.a++;
      evI = evPush(
        Object.assign(
          { ty: 'g', t: scorerTeam, kind: gKind, as: as ? evWho(as) : null, asI: as ? all.indexOf(as) : -1, pI: ki },
          evWho(k),
        ),
      );
    }
    state.assistFor = null;
    state.passFrom = null;
  } catch (e) {}
  // what really happened, in case it's challenged: a missed offside or a handball. seen: where the scorer was when it was played to him
  const mo = state.missOff,
    seen = own || !k ? null : state.lastOn?.p === k ? state.lastOn : state.passOff?.at.get(k) || null;
  state.lastGoal = {
    t: scorerTeam,
    p: ki,
    hand: handGoal,
    ev: evI,
    off: mo && mo.p.team === scorerTeam && !own && state.time - mo.time < 20 ? mo : null,
    seen,
    done: false,
  };
  state.missOff = null;
}

export { goal, kickoff, placeFormation, restart };
