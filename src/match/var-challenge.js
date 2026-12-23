import {
  $,
  REC,
  all,
  ball,
  banner,
  clipNow,
  fkShowUI,
  guest,
  human,
  net,
  sendEv,
  show,
  spShowUI,
  startVAR,
  state,
  teams,
} from '../game.js';

/* ---------- VAR challenge (C): one per team each half, kept if the decision is overturned ---------- */
const chalTeam = () => (net.on ? net.me : human[0] ? 0 : 1);
function chalTarget(ti) {
  const m = state.mode,
    now = state.time,
    G = state.lastGoal,
    F = state.lastFoul,
    O = state.lastOff,
    B = state.lastBoxLoss;
  if (
    G &&
    !G.done &&
    G.t !== ti &&
    (state.goalTimer > 0 ||
      m === 'replay' ||
      (m === 'play' && state.koLock && Math.hypot(ball.pos.x, ball.pos.z) < 1.5))
  )
    return { kind: 'goal', src: G };
  if (F && !F.done && F.tm !== ti && now - F.time < 25 && (m === 'fk' || m === 'sp')) return { kind: 'foul', src: F };
  if (O && !O.done && O.att === ti && now - O.time < 25 && m === 'sp') return { kind: 'off', src: O };
  if (B && !B.done && B.tm === ti && now - B.time < 5 && m === 'play' && state.goalTimer <= 0 && !state.koLock)
    return { kind: 'chk', src: B };
  return null;
}
// once the kick is taken, the foul or offside it was given for can't be challenged any more
function chalExpire() {
  if (state.lastFoul) state.lastFoul.done = true;
  if (state.lastOff) state.lastOff.done = true;
}
function challenge(ti) {
  if (
    state.pensOnly ||
    !state.matchLen ||
    state.subC ||
    !['play', 'replay', 'fk', 'sp'].includes(state.mode) ||
    state.mode === 'var' ||
    (state.replay && state.replay.review)
  )
    return;
  if (guest()) {
    sendEv('chal');
    return;
  }
  if (state.varPending && state.mode !== 'replay' && state.goalTimer <= 0) return;
  if (!state.chal) state.chal = [1, 1];
  const nm = teams[ti].name;
  if (state.chal[ti] <= 0) {
    banner('No challenges left', `${nm} have used their VAR challenge this half`, '', 1.8);
    return;
  }
  const c = chalTarget(ti);
  if (!c) {
    banner('Nothing to challenge', 'Press C right after a goal, foul, penalty or offside against you', '', 2.2);
    return;
  }
  state.chal[ti]--;
  c.src.done = true;
  const S = c.src;
  if (c.kind === 'goal') {
    if (state.goalTimer > 0) {
      clipNow();
      state.goalTimer = 0;
    }
    if (state.mode === 'replay') {
      show('#replayTag', false);
      state.replay = null;
      REC.length = 0;
    }
    for (const p of all) {
      p.celeb = null;
      p.dive = null;
    }
    state.varPending = { kind: 'goal', t: S.t, p: S.p, hand: S.hand, off: S.off, seen: S.seen, ev: S.ev, ch: ti };
  } else if (c.kind === 'foul') {
    fkShowUI(false);
    spShowUI(false);
    state.varPending =
      S.inBox && S.card !== 'red'
        ? { kind: 'pen', tm: S.tm, x: S.x, z: S.z, off: S.off, card: S.card, clean: S.clean, ch: ti }
        : {
            kind: 'foul',
            tm: S.tm,
            x: S.x,
            z: S.z,
            off: S.off,
            card: S.card,
            second: S.second,
            inBox: S.inBox,
            direct: S.direct,
            clean: S.clean,
            ch: ti,
          };
  } else if (c.kind === 'off') {
    spShowUI(false);
    state.varPending = { kind: 'off', att: S.att, x: S.x, z: S.z, by: S.by, line: S.line, px: S.px, ch: ti };
  } else {
    const o = ball.owner;
    state.varPending = { kind: 'chk', tm: ti, ball: ball.pos.clone(), owner: o ? all.indexOf(o) : -1, foul: S.foul, ch: ti };
    ball.owner = null;
  }
  state.charge = -1;
  $('#power').hidden = true;
  startVAR();
}
function varLabel() {
  const b = $('#varBtn');
  if (!b) return;
  const n = state.chal ? state.chal[chalTeam()] : 1,
    t = `VAR (C) · ${n}`;
  if (b.textContent !== t) b.textContent = t;
  b.disabled = n <= 0;
  b.hidden = !!state.pensOnly;
}

export { chalExpire, chalTeam, challenge, varLabel };
