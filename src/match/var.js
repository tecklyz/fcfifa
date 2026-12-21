import {
  FL,
  FW,
  afterGoal,
  all,
  ball,
  banner,
  clamp,
  commEv,
  evPush,
  evWho,
  fullTime,
  halftime,
  lgPlaying,
  matchEnd,
  net,
  netSend,
  pick,
  rand,
  restart,
  sendOff,
  sfx,
  shirtN,
  startFK,
  state,
  take,
  teams,
  updateBoard,
} from '../game.js';

/* ---------- VAR: one check in each half ---------- */
// The first open-play goal of a half is checked (a hand goal is usually ruled out, others sometimes for offside or a foul).
// If there's no goal, the first penalty of the half is checked instead; if nothing happens, VAR checks a possible penalty late in the half.
const varHalf = () => (state.et ? 2 : state.halfDone ? 1 : 0);
const varFree = () => !state.pensOnly && !!state.matchLen && varHalf() < 2 && !(state.varUsed || [])[varHalf()];
function varUse() {
  state.varUsed = state.varUsed || [false, false];
  state.varUsed[varHalf()] = true;
}
function startVAR(delay = 0) {
  const v = state.varPending;
  if (!v) return;
  state.mode = 'var';
  state.varT = -delay;
  v.ph = 0;
  ball.vel.set(0, 0, 0);
  for (const p of all) p.vel.set(0, 0, 0);
  if (v.kind === 'goal') {
    v.reason = v.hand ? 'Possible handball' : pick(['Possible offside', 'Possible foul in the build-up']);
    v.over = Math.random() < (v.hand ? 0.75 : 0.3);
  } else if (v.kind === 'pen') {
    v.reason = 'Was it a foul?';
    v.over = Math.random() < 0.25;
  } else if (v.kind === 'foul') {
    v.reason = 'Was it a foul?';
    v.over = Math.random() < 0.3;
  } else if (v.kind === 'off') {
    v.reason = 'Was he offside?';
    v.over = Math.random() < 0.35;
  } else {
    v.reason = `Possible penalty for ${teams[v.tm].name}`;
    v.over = Math.random() < 0.25;
  } // "over" = the decision changes
  if (delay <= 0) varAnnounce();
}
function varAnnounce() {
  const v = state.varPending;
  v.ph = 1;
  const what =
    v.kind === 'goal' ? `Checking the goal · ${v.reason}` : v.kind === 'pen' ? 'Checking the penalty' : v.reason;
  if (v.ch != null) banner('VAR challenge', `${teams[v.ch].name} challenge · ${what}`, v.ch === 0 ? 'h' : 'a', 3.6);
  else banner('VAR check', what, '', 3.6);
  sfx.whistle(1);
  commEv('var', { kind: v.kind, reason: v.reason, t: v.kind === 'goal' ? v.t : v.tm });
  if (net.on && net.host) netSend(true);
}
function varStep(dt) {
  const v = state.varPending;
  if (!v) {
    state.mode = 'play';
    return;
  }
  state.varT += dt;
  if (v.ph === 0) {
    if (state.varT >= 0) varAnnounce();
    return;
  }
  if (v.ph === 1 && state.varT >= 3.6) {
    v.ph = 2;
    state.varT = 0;
    varDecide(v);
    return;
  }
  if (v.ph === 2 && state.varT >= 1.8) {
    state.varPending = null;
    varResume(v);
  }
}
const window_banner = (...a) => banner(...a);
function varDecide(v) {
  const banner = (a, b, c, d) =>
    window_banner(a, v.ch != null ? `${b} · challenge ${v.over ? 'won, kept' : 'lost'}` : b, c, d);
  if (v.ch != null && v.over && state.chal) state.chal[v.ch]++;
  if (v.kind === 'goal') {
    if (!v.over) {
      banner('Goal stands', 'VAR check complete', v.t === 0 ? 'h' : 'a', 1.8);
      commEv('varRes', { kind: 'goal', ok: 1 });
      return;
    }
    const why = v.hand ? 'Handball' : v.reason === 'Possible offside' ? 'Offside' : 'Foul in the build-up';
    state.score[v.t] = Math.max(0, state.score[v.t] - 1);
    updateBoard();
    if (v.p >= 0) {
      state.gls[v.p] = Math.max(0, (state.gls[v.p] || 1) - 1);
      try {
        if (lgPlaying && lgPlaying.sc.length) lgPlaying.sc.pop();
      } catch (e) {}
    }
    const sc = all[v.p];
    let card = '';
    if (v.hand && sc && !sc.off) {
      state.yel[sc.team]++;
      sc.yc = (sc.yc || 0) + 1;
      card = ' · yellow card';
      if (sc.yc >= 2) {
        state.red[sc.team]++;
        sendOff(sc);
        card = ' · second yellow, sent off';
      }
    }
    try {
      const E = state.events[v.ev];
      if (E) {
        E.dis = why;
        const sk = all[E.pI],
          as = all[E.asI];
        if (sk && sk.st) sk.st.g = Math.max(0, sk.st.g - 1);
        if (as && as.st) as.st.a = Math.max(0, as.st.a - 1);
      }
      if (v.hand && sc) evPush(Object.assign({ ty: sc.off ? '2y' : 'y', t: sc.team, hand: 1 }, evWho(sc)));
      if (v.hand && sc && sc.st) sc.st.y++;
    } catch (e) {}
    banner('No goal', `VAR: ${why}${card}`, 'r', 2);
    sfx.whistle(2);
    commEv('varRes', { kind: 'goal', ok: 0, why });
  } else if (v.kind === 'pen') {
    if (!v.over) {
      banner('Penalty stands', 'VAR check complete', '', 1.8);
      commEv('varRes', { kind: 'pen', ok: 1 });
      return;
    }
    const off = all[v.off];
    if (off) state.fouls[off.team] = Math.max(0, state.fouls[off.team] - 1);
    if (v.card === 'yellow' && off) {
      state.yel[off.team] = Math.max(0, state.yel[off.team] - 1);
      off.yc = Math.max(0, (off.yc || 1) - 1);
      if (off.st) off.st.y = Math.max(0, off.st.y - 1);
      const E = (state.events || [])
        .slice()
        .reverse()
        .find((e) => e.ty === 'y' && e.t === off.team && e.n === shirtN(off.num) && !e.dis);
      if (E) E.dis = 'no foul';
    }
    banner('No penalty', 'VAR: no foul, the decision is overturned', '', 2);
    commEv('varRes', { kind: 'pen', ok: 0 });
  } else if (v.kind === 'foul') {
    if (!v.over) {
      banner(v.inBox ? 'Penalty stands' : 'Free kick stands', 'VAR check complete', '', 1.8);
      commEv('varRes', { kind: 'pen', ok: 1 });
    } else {
      const off = all[v.off];
      if (off) {
        state.fouls[off.team] = Math.max(0, state.fouls[off.team] - 1);
        if (v.card === 'yellow') {
          state.yel[off.team] = Math.max(0, state.yel[off.team] - 1);
          off.yc = Math.max(0, (off.yc || 1) - 1);
          if (off.st) off.st.y = Math.max(0, off.st.y - 1);
        } else if (v.card === 'red') {
          state.red[off.team] = Math.max(0, state.red[off.team] - 1);
          if (off.st) off.st.r = Math.max(0, off.st.r - 1);
          if (v.second) {
            state.yel[off.team] = Math.max(0, state.yel[off.team] - 1);
            off.yc = Math.max(0, (off.yc || 2) - 1);
            if (off.st) off.st.y = Math.max(0, off.st.y - 1);
          }
          if (off.off) {
            off.off = false;
            off.mesh.visible = true;
            off.pos.set(clamp(v.x, -FL + 2, FL - 2), 0, clamp(v.z + 2, -FW + 1, FW - 1));
            off.vel.set(0, 0, 0);
          }
        }
        if (v.card) {
          const E = (state.events || [])
            .slice()
            .reverse()
            .find(
              (e) =>
                (e.ty === 'y' || e.ty === '2y' || e.ty === 'r') &&
                e.t === off.team &&
                e.n === shirtN(off.num) &&
                !e.dis,
            );
          if (E) E.dis = 'no foul';
        }
        updateBoard();
      }
      banner('No foul', 'VAR: the decision is overturned', '', 2);
      commEv('varRes', { kind: 'pen', ok: 0 });
    }
  } else if (v.kind === 'off') {
    if (!v.over) banner('Offside stands', 'VAR check complete', '', 1.8);
    else {
      state.offN[v.att] = Math.max(0, state.offN[v.att] - 1);
      banner('Onside!', 'VAR: the offside is overturned', v.att === 0 ? 'h' : 'a', 2);
      sfx.whistle(1);
    }
  } else {
    if (v.over) {
      banner('Penalty!', `VAR: penalty to ${teams[v.tm].name}`, v.tm === 0 ? 'h' : 'a', 2);
      sfx.whistle(1);
      commEv('varRes', { kind: 'chk', ok: 0, t: v.tm });
    } else {
      banner('No penalty', 'VAR check complete, play on', '', 1.8);
      commEv('varRes', { kind: 'chk', ok: 1 });
    }
  }
  if (net.on && net.host) netSend(true);
}
function varResume(v) {
  state.mode = 'play';
  if (v.kind === 'goal') {
    if (!v.over) {
      afterGoal();
      return;
    }
    if (state.clock >= matchEnd()) {
      fullTime();
      return;
    }
    if (state.halfDue) {
      state.halfDue = false;
      halftime();
      return;
    }
    const def = 1 - v.t,
      own = -teams[def].dir * FL;
    restart(def, own + teams[def].dir * 11, rand(-6, 6), 'Free kick');
    return;
  }
  if (v.kind === 'pen') {
    if (!v.over) startFK(v.tm, v.x, v.z, true);
    else restart(1 - v.tm, v.x, v.z, 'Free kick');
    return;
  }
  if (v.kind === 'foul') {
    if (!v.over) {
      if (v.inBox || v.direct) startFK(v.tm, v.x, v.z, v.inBox);
      else restart(v.tm, v.x, v.z, 'Free kick');
    } else restart(1 - v.tm, v.x, v.z, 'Free kick');
    return;
  }
  if (v.kind === 'off') {
    restart(v.over ? v.att : 1 - v.att, v.x, v.z, 'Free kick');
    return;
  }
  if (v.over) {
    const gx = teams[v.tm].dir * FL;
    startFK(v.tm, gx - teams[v.tm].dir * 11, 0, true);
    return;
  }
  ball.pos.copy(v.ball);
  ball.vel.set(0, 0, 0);
  if (v.owner >= 0 && all[v.owner] && !all[v.owner].off) take(all[v.owner]);
}

export { startVAR, varFree, varHalf, varStep, varUse };
