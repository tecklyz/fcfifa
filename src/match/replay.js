import * as THREE from 'three';
import {
  $,
  BR,
  SK,
  SK_KEYS,
  all,
  ball,
  ballMesh,
  banner,
  canvas,
  clamp,
  endTrophy,
  fullTime,
  guest,
  halftime,
  kickoff,
  lerp,
  lerpAngle,
  matchEnd,
  net,
  netSend,
  sfx,
  shirtN,
  show,
  startVAR,
  state,
  teams,
  trickCode,
  troph,
} from '../game.js';

/* ---------- Goal celebration and replay ---------- */
const GOAL_T = 3.8,
  REC = [],
  REC_MAX = 6,
  REPLAY_CLIP = 4.2,
  REPLAY_RATE = 0.6;
const CLIPS = []; // one saved replay per goal, in the order the goals went in, so they can be rewatched at full time
let recT = 0;
// Scorer sprints toward the crowd, then drops to his knees and slides along the grass
function celebStep(p, dt) {
  const c = p.celeb;
  c.t += dt;
  if (c.gk) {
    const v = c.t < 1.45 ? 7 : c.t < 1.7 ? 7 * (1 - (c.t - 1.45) / 0.25) : 0,
      a = Math.atan2(c.dz, c.dx) + Math.sin(c.t * 3.2) * 0.45 * (c.t < 1.45 ? 1 : 0);
    p.vel.x = Math.cos(a) * v;
    p.vel.z = Math.sin(a) * v;
    if (c.t < 1.7) p.facing = a;
    return;
  }
  if (c.point || c.dance) {
    const run = 7.2,
      v = c.t < 0.9 ? run : c.t < 1.1 ? run * (1 - (c.t - 0.9) / 0.2) : 0;
    p.vel.x = c.dx * v;
    p.vel.z = c.dz * v;
    if (c.t < 1.1) p.facing = Math.atan2(c.dz, c.dx);
    return;
  }
  if (c.siu) {
    const run = 7.2,
      v = c.t < 0.9 ? run : c.t < 1.1 ? run * (1 - (c.t - 0.9) / 0.2) : 0;
    p.vel.x = c.dx * v;
    p.vel.z = c.dz * v;
    if (c.t < 1.1) p.facing = Math.atan2(c.dz, c.dx);
    else {
      if (c.f0 === undefined) c.f0 = p.facing;
      const u = clamp((c.t - 1.1) / 0.45, 0, 1);
      p.facing = c.f0 + Math.PI * u * u * (3 - 2 * u);
    }
    if (!c.said && c.t >= 1.55) {
      c.said = true;
      sfx.roar();
      banner('SIUUU!', `#${shirtN(p.num)} ${teams[p.team].name}`, p.team === 0 ? 'h' : 'a', 2.2);
    }
    return;
  }
  const run = 7.6,
    v = c.t < 0.85 ? run : run * Math.max(0, 1 - (c.t - 0.85) / 1.15);
  p.vel.x = c.dx * v;
  p.vel.z = c.dz * v;
  p.facing = Math.atan2(c.dz, c.dx);
}
// Every rendered frame of open play is kept for the last few seconds so a goal can be replayed
function recFrame(dt) {
  recT += dt;
  const m = state.mode;
  if (!(m === 'play' || m === 'fk' || m === 'sp')) return;
  if (state.goalTimer > 0 && state.goalTimer < (state.goalT0 || GOAL_T) - 1.1) return;
  const P = new Float32Array(all.length * 14);
  all.forEach((p, i) => {
    const o = i * 14;
    P[o + 13] = p.trick ? p.trick.t + trickCode(p.trick) * 100 : 0;
    P[o] = p.pos.x;
    P[o + 1] = p.pos.z;
    P[o + 2] = p.facing;
    P[o + 3] = p.vel.x;
    P[o + 4] = p.vel.z;
    P[o + 5] = Math.max(0, p.kickAnim || 0);
    P[o + 6] = Math.max(0, p.touchAnim || 0);
    P[o + 7] = p.touchFoot || 0;
    P[o + 8] = Math.max(0, p.stepAnim || 0);
    P[o + 9] = (p.stepLeg < 0 ? -1 : 1) * (1 + Math.max(0, SK_KEYS.indexOf(p.skK || 'stepover')));
    P[o + 10] = Math.max(0, p.slide || 0);
    P[o + 11] = Math.max(0, p.stun || 0);
    P[o + 12] = p.off ? 1 : 0;
  });
  REC.push({ t: recT, P, b: [ball.pos.x, ball.pos.y, ball.pos.z], o: ball.owner ? all.indexOf(ball.owner) : -1 });
  while (REC.length && recT - REC[0].t > REC_MAX) REC.shift();
}
function clipNow() {
  if (REC.length < 10) {
    CLIPS.push(null);
    return null;
  }
  const end = REC[REC.length - 1].t,
    i0 = Math.max(
      0,
      REC.findIndex((f) => f.t >= end - REPLAY_CLIP),
    );
  const c = { frames: REC.slice(i0), t0: REC[i0].t, dur: (end - REC[i0].t) / REPLAY_RATE };
  CLIPS.push(c);
  return c;
}
function startReplay(guestSide) {
  const c = clipNow();
  if (!c) {
    if (!guestSide) afterGoal();
    return;
  }
  state.replay = { frames: c.frames, t0: c.t0, t: 0, dur: c.dur, idx: 0, snap: true };
  state.mode = 'replay';
  for (const p of all) {
    p.celeb = null;
    p.dive = null;
  }
  $('#replayTag').querySelector('span').textContent = guestSide ? '' : 'Press any key or tap to skip';
  show('#replayTag', true);
  if (net.on && net.host) netSend(true);
}
function replayStep() {
  const r = state.replay;
  if (r && r.t >= r.dur) endReplay();
}
// Rewatch a goal from the full-time screen
function watchGoal(gi) {
  const c = CLIPS[gi];
  if (!c || state.mode !== 'end') return;
  for (const p of all) {
    p.celeb = null;
    p.dive = null;
  }
  state.replay = { frames: c.frames, t0: c.t0, t: 0, dur: c.dur, idx: 0, snap: true, review: true };
  state.mode = 'replay';
  show('#endOv', false);
  state.bannerT = 0;
  $('#banner').classList.remove('on');
  $('#replayTag').querySelector('span').textContent = 'Tap or press any key to go back';
  show('#replayTag', true);
}
function endReplay() {
  if (state.mode !== 'replay') return;
  if (state.replay && state.replay.review) {
    show('#replayTag', false);
    state.replay = null;
    state.mode = 'end';
    for (const p of all) {
      p.mesh.visible = !p.off;
      p.vel.set(0, 0, 0);
      p.kickAnim = 0;
      p.stepAnim = 0;
      p.slide = 0;
      p.trickT = 0;
      p.trickB = 0;
    }
    show('#endOv', true);
    return;
  }
  show('#replayTag', false);
  state.mode = 'play';
  state.replay = null;
  REC.length = 0;
  if (guest()) return;
  afterGoal();
  if (net.on && net.host) netSend(true);
}
function afterGoal() {
  if (state.varPending && state.varPending.kind === 'goal' && state.mode !== 'var') {
    startVAR(0);
    return;
  }
  state.mode = 'play';
  if (state.clock >= matchEnd()) {
    fullTime();
    return;
  }
  if (state.halfDue) {
    state.halfDue = false;
    halftime();
    return;
  }
  kickoff(state.kickoffNext);
}
function replayApply(dt) {
  const r = state.replay;
  if (!r) return;
  r.t += dt;
  const F = r.frames,
    tt = Math.min(r.t0 + r.t * REPLAY_RATE, F[F.length - 1].t);
  while (r.idx < F.length - 2 && F[r.idx + 1].t <= tt) r.idx++;
  const a = F[r.idx],
    b = F[Math.min(r.idx + 1, F.length - 1)],
    f = b.t > a.t ? clamp((tt - a.t) / (b.t - a.t), 0, 1) : 0;
  all.forEach((p, i) => {
    const o = i * 14;
    const tk = b.P[o + 13] > 0 ? b.P[o + 13] : a.P[o + 13],
      tc = Math.floor(tk / 100);
    p.trickB = tc;
    p.trickT = tk > 0 ? lerp(a.P[o + 13] % 100 || tk % 100, tk % 100, f) : 0;
    p.pos.x = lerp(a.P[o], b.P[o], f);
    p.pos.z = lerp(a.P[o + 1], b.P[o + 1], f);
    p.facing = lerpAngle(a.P[o + 2], b.P[o + 2], f);
    p.vel.x = a.P[o + 3];
    p.vel.z = a.P[o + 4];
    p.kickAnim = a.P[o + 5];
    p.touchAnim = a.P[o + 6];
    p.touchFoot = a.P[o + 7];
    p.stepAnim = a.P[o + 8];
    p.stepLeg = a.P[o + 9] < 0 ? -1 : 1;
    p.skK = SK_KEYS[Math.abs(a.P[o + 9]) - 1] || 'stepover';
    p.skDur = SK[p.skK].dur;
    p.slide = a.P[o + 10];
    p.stun = a.P[o + 11];
    p.mesh.visible = !(a.P[o + 12] > 0);
  });
  const ox = ball.pos.x,
    oz = ball.pos.z;
  ball.pos.set(lerp(a.b[0], b.b[0], f), lerp(a.b[1], b.b[1], f), lerp(a.b[2], b.b[2], f));
  const dx = ball.pos.x - ox,
    dz = ball.pos.z - oz,
    d = Math.hypot(dx, dz);
  if (d > 1e-4 && d < 3) ballMesh.rotateOnWorldAxis(new THREE.Vector3(dz / d, 0, -dx / d), d / BR);
  ball.owner = a.o >= 0 ? all[a.o] : null;
}
canvas.addEventListener('pointerdown', () => {
  if (state.mode === 'trophy') {
    if (troph && troph.t > 1.5) endTrophy();
    return;
  }
  if (state.mode === 'replay' && (!guest() || (state.replay && state.replay.review))) endReplay();
});

export {
  CLIPS,
  GOAL_T,
  REC,
  REPLAY_RATE,
  afterGoal,
  celebStep,
  clipNow,
  endReplay,
  recFrame,
  replayApply,
  replayStep,
  startReplay,
  watchGoal,
};
