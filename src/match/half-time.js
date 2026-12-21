import {
  $,
  all,
  ball,
  banner,
  cardRows,
  commEv,
  endMatch,
  flushSubs,
  h2hPlaying,
  kickoff,
  lgPlaying,
  net,
  netSend,
  sfx,
  show,
  startShootout,
  state,
  teams,
  uclPlaying,
  wcPlaying,
} from '../game.js';

/* ---------- Half-time ---------- */
function statRows() {
  const tp = state.poss[0] + state.poss[1] || 1,
    pa = Math.round((state.poss[0] / tp) * 100);
  return (
    `<span class="l">${pa}%</span><span class="c">Possession</span><span>${100 - pa}%</span><span class="l">${state.shots[0]}</span><span class="c">Shots</span><span>${state.shots[1]}</span>` +
    cardRows()
  );
}
function showHalf() {
  $('#halfHome').textContent = teams[0].name;
  $('#halfAway').textContent = teams[1].name;
  $('#halfScore').textContent = `${state.score[0]} – ${state.score[1]}`;
  $('#halfStats').innerHTML = statRows();
  $('#secondHalfBtn').hidden = net.on;
  show('#halfOv', true);
}
function halftime() {
  flushSubs();
  state.halfDone = true;
  state.mode = 'half';
  state.halfT = 10;
  state.charge = -1;
  $('#power').hidden = true;
  for (const p of all) {
    p.vel.set(0, 0, 0);
  }
  ball.vel.set(0, 0, 0);
  sfx.whistle(2);
  showHalf();
  halfMsg();
  commEv('half', {});
  if (net.on && net.host) netSend(true);
}
function halfMsg() {
  $('#halfMsg').textContent = net.on
    ? `The second half starts in ${Math.max(0, Math.ceil(state.halfT))} seconds.`
    : 'The match is paused. Start the second half when you are ready.';
}
function halfStep(dt) {
  if (!net.on) return;
  state.halfT -= dt;
  halfMsg();
  if (state.halfT <= 0) secondHalf();
}
function secondHalf() {
  if (state.mode !== 'half') return;
  show('#halfOv', false);
  state.mode = 'play';
  state.lastGoal = null;
  state.chal = [1, 1];
  for (const p of all) if (p.stam != null) p.stam = Math.min(1, p.stam + 0.08);
  kickoff(1);
  banner('Second half', `${teams[1].name} kick off`, 'l', 1.6);
  commEv('second', {});
  if (net.on && net.host) netSend(true);
}
// Extra time: whenever a match needs a winner and it's level at full time (on aggregate in a Champions League second leg),
// play a short extra period (a quarter of the match length, at least 30 seconds), then penalties if it's still level.
const matchEnd = () => state.matchLen + (state.et ? state.et.len : 0);
function matchMinute() {
  if (state.et && state.clock > state.matchLen)
    return 90 + Math.min(30, Math.floor(((state.clock - state.matchLen) / state.et.len) * 30));
  return Math.min(90, Math.floor((state.clock / state.matchLen) * 90));
}
function needsWinner() {
  if (state.pensOnly || lgPlaying || h2hPlaying) return false;
  if (wcPlaying) return wcPlaying.ko;
  if (uclPlaying) return uclPlaying.ko;
  return true;
}
function isLevel() {
  const s = state.score,
    g = uclPlaying && uclPlaying.agg;
  return g ? s[0] + g.me === s[1] + g.opp : s[0] === s[1];
}
function fullTime() {
  if (needsWinner() && isLevel()) {
    if (!state.et) {
      startET();
      return;
    }
    startShootout();
  } else endMatch();
}
function startET() {
  state.lastGoal = null;
  state.chal = [1, 1];
  state.et = { len: Math.max(30, Math.round(state.matchLen / 4)) };
  state.halfDue = false;
  sfx.whistle(2);
  kickoff(0);
  banner('Extra time', uclPlaying && uclPlaying.agg ? 'Level on aggregate' : 'Level after 90 minutes', 'l', 2.2);
  commEv('et', {});
  if (net.on && net.host) netSend(true);
}

export { fullTime, halfMsg, halfStep, halftime, matchEnd, matchMinute, secondHalf, showHalf, statRows };
