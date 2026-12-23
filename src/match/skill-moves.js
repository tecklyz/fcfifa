import {
  bdoOf,
  starOf,
  BR,
  FORMATIONS,
  MOVE_LIST,
  all,
  ball,
  cardOf,
  clamp,
  commEv,
  ctrls,
  dxz,
  ghQueue,
  guest,
  idA,
  idN,
  isAdmin,
  koMine,
  namedLook,
  net,
  ovrQ,
  playing,
  sendEv,
  sfx,
  slotNum,
  state,
  teams,
} from '../game.js';

/* ---------- Skill moves (Q): every player has a signature move ---------- */
// dur: length; at: when the ball is pushed away; fwd/side: direction of the burst; spd: burst speed; fool: how well it beats defenders; rad: who it fools
const SK = {
  stepover: { name: 'Stepover', dur: 0.7, ub: 0.7, fwd: 0.55, side: 0.85, spd: 1.15, fool: 1, rad: 4 },
  roulette: { name: 'Roulette', dur: 1.1, ub: 0.82, fwd: 0.7, side: 0.7, spd: 1.1, fool: 1.15, rad: 3.6 },
  elastico: { name: 'Elastico', dur: 1.1, ub: 0.8, fwd: 0.45, side: 0.9, spd: 1.32, fool: 1.2, rad: 4 },
  ballroll: { name: 'Ball roll', dur: 0.75, ub: 0.6, fwd: 1, side: 0, spd: 1.05, fool: 0, rad: 0 },
  heel: { name: 'Heel to heel', dur: 1, ub: 0.72, fwd: 1, side: 0, spd: 1.25, fool: 0.9, rad: 3.6 },
  fake: { name: 'Fake shot', dur: 1.1, ub: 0.8, fwd: 0.2, side: 1, spd: 1.12, fool: 1.3, rad: 5 },
};
for (const k in SK) SK[k].at = SK[k].dur * (1 - SK[k].ub);
const SK_KEYS = Object.keys(SK);
let pskills = {};
try {
  const v = JSON.parse(localStorage.getItem('fcfifa-skills') || '{}');
  if (v && typeof v === 'object') pskills = v;
} catch (e) {}
function saveSkills(stamp) {
  if (!isAdmin()) return;
  try {
    localStorage.setItem('fcfifa-skills', JSON.stringify(pskills));
    localStorage.setItem('fcfifa-names-t', String(stamp || Date.now()));
  } catch (e) {}
  if (!stamp && typeof ghQueue === 'function') ghQueue();
}
// Playstyles, by the letters in data/player-styles.js. card: added to PAC SHO PAS DRI DEF PHY (keepers: DIV HAN KIC REF SPD POS).
// In a match: run = speed, aim = how far shots miss, pow = shot speed, pass = how far passes miss, tkl = winning the ball,
// keep = holding on to it, tire = how fast he tires, save = saving shots. moves: skill moves that fit him
const PLAY = {
  g: { name: 'Shot stopper', card: [3, 2, -2, 3, -3, 0], save: 0.02 },
  z: { name: 'Sweeper keeper', card: [0, 0, 6, 0, 5, 1], pass: 0.6 },
  s: { name: 'Speedster', card: [6, 0, -2, 2, -1, -3], run: 1.035, moves: ['stepover', 'heel'] },
  f: { name: 'Finisher', card: [1, 6, -2, 1, -4, 0], aim: 0.8, moves: ['fake', 'stepover'] },
  l: { name: 'Long shots', card: [-1, 6, 2, 0, 0, 1], aim: 0.92, pow: 1.6, moves: ['fake', 'ballroll'] },
  t: {
    name: 'Target man',
    card: [-3, 4, -1, -3, 0, 7],
    run: 0.985,
    aim: 0.88,
    keep: 0.05,
    moves: ['ballroll', 'fake'],
  },
  p: { name: 'Playmaker', card: [-3, 0, 7, 3, -2, -3], run: 0.99, pass: 0.55, moves: ['roulette', 'ballroll'] },
  d: {
    name: 'Dribbler',
    card: [3, 1, 1, 7, -4, -4],
    run: 1.01,
    keep: 0.08,
    moves: ['elastico', 'roulette', 'stepover', 'heel'],
  },
  x: { name: 'Crosser', card: [2, -1, 5, 1, 0, -2], run: 1.01, pass: 0.75, moves: ['stepover', 'fake'] },
  k: { name: 'Set-piece specialist', card: [-2, 4, 5, 1, -1, -2], aim: 0.85, pass: 0.75, moves: ['fake', 'ballroll'] },
  w: { name: 'Ball winner', card: [0, -4, -1, -3, 6, 4], tkl: 0.08, moves: ['ballroll'] },
  a: { name: 'Aerial wall', card: [-3, -1, -2, -4, 5, 6], run: 0.985, tkl: 0.05, moves: ['ballroll', 'fake'] },
  b: { name: 'Ball-playing defender', card: [-1, 0, 6, 2, 2, -2], pass: 0.65, tkl: 0.03, moves: ['ballroll', 'heel'] },
  e: { name: 'Engine', card: [1, 0, 1, 0, 2, 5], tire: 0.7, tkl: 0.03, moves: ['stepover', 'ballroll', 'heel'] },
};
const NO_PLAY = { name: '', card: [0, 0, 0, 0, 0, 0] };
const knownMove = {};
for (const k in MOVE_LIST) for (const nm of MOVE_LIST[k].split(', ')) knownMove[nm] = k;
function playOf(abbr, num) {
  const L = namedLook(abbr, num);
  return (L && PLAY[L.play]) || NO_PLAY;
}
const styOf = (p) => (p && p.T && !p.isRef ? playOf(idA(p), idN(p)) : NO_PLAY);
const SK_POOL = {
  FWD: ['elastico', 'roulette', 'stepover', 'heel', 'fake'],
  MID: ['roulette', 'ballroll', 'stepover', 'heel', 'elastico'],
  DEF: ['ballroll', 'stepover', 'fake', 'heel'],
};
function autoSkill(abbr, num, role) {
  const L = namedLook(abbr, num);
  if (L && knownMove[L.id]) return knownMove[L.id];
  const pool = playOf(abbr, num).moves || SK_POOL[role] || SK_POOL.MID;
  let h = 7;
  for (const ch of L ? L.id : abbr + num) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}
function roleOfNum(abbr, num) {
  {
    const c = cardOf(num);
    if (c) return c.pos === 'GK' ? 'GK' : roleOfNum(c.a, c.n);
  }
  const b = bdoOf(abbr, num);
  if (b) return ['ST', 'LW', 'RW'].includes(b.pos) ? 'FWD' : b.pos === 'GK' ? 'GK' : b.pos === 'CB' ? 'DEF' : 'MID';
  if (num === 1) return 'GK';
  if (num >= 12) return ['DEF', 'DEF', 'MID', 'MID', 'FWD'][num - 12] || 'MID';
  try {
    const T = { abbr },
      F = FORMATIONS[0];
    const f = F.slots.find((f) => slotNum(T, F, f) === num);
    if (f) return f.role;
  } catch (e) {}
  return 'MID';
}
function sigMove(p) {
  if (!p || !p.T) return 'stepover';
  const [a, n] = starOf(idA(p), idN(p)),
    m = pskills[a];
  const k = m && m[n];
  return SK[k] ? k : autoSkill(a, n, p.role);
}
function stepover(p) {
  if (!p || ball.owner !== p || (p.stepCD || 0) > 0 || p.stun > 0 || state.freeze > 0 || state.goalTimer > 0)
    return false;
  const kind = sigMove(p),
    S = SK[kind];
  p.skK = kind;
  p.skDur = S.dur;
  if (p.st) p.st.sk++;
  p.stepCD = Math.max(0.8, S.dur + 0.3);
  p.stepAnim = S.dur;
  p.stepDone = false;
  p.stepLeg = -(p.stepLeg || -1);
  if (Math.random() < 0.45) commEv('skill', { p: all.indexOf(p), k: SK_KEYS.indexOf(kind) });
  const f = p.facing,
    s = p.stepLeg,
    fx = s * Math.sin(f),
    fz = -s * Math.cos(f);
  const fool = Math.min(
    0.95,
    (p.team === 0 && !net.on ? { easy: 0.85, normal: 0.7, hard: 0.5 }[state.diff] || 0.7 : 0.6) *
      S.fool *
      (0.8 + 0.4 * ovrQ(p)),
  );
  for (const o of teams[1 - p.team].players) {
    if (o.role === 'GK') continue;
    if (dxz(o.pos, p.pos) < S.rad && Math.random() < fool) {
      o.stun = Math.max(o.stun, 0.4 + Math.random() * 0.25);
      o.vel.x += fx * 3.2;
      o.vel.z += fz * 3.2;
      o.tackleCD = Math.max(o.tackleCD, 0.6);
    }
  }
  sfx.kick(0.1);
  return true;
}
const kfI = (u, K) => {
  if (u <= K[0][0]) return 0;
  for (let i = 1; i < K.length; i++)
    if (u <= K[i][0]) {
      const a = K[i - 1][0],
        b = K[i][0],
        t = (u - a) / (b - a || 1);
      return [i - 1, t * t * (3 - 2 * t)];
    }
  return [K.length - 2, 1];
};
const kf = (u, K) => {
  const r = kfI(u, K);
  if (r === 0) return K[0][1];
  const [i, t] = r;
  return K[i][1] + (K[i + 1][1] - K[i][1]) * t;
};
const kfv = (u, K) => {
  const r = kfI(u, K);
  if (r === 0) return K[0].slice(1);
  const [i, t] = r;
  return [1, 2, 3].map((j) => K[i][j] + (K[i + 1][j] - K[i][j]) * t);
};
const SK_BALL = {
  stepover: [
    [0, 0.05, 0.42, 0],
    [1, 0.05, 0.45, 0],
  ],
  // pushed outside with the outside of the foot, then the foot wraps round and snaps it back across to the inside
  elastico: [
    [0, 0.05, 0.42, 0],
    [0.2, 0.13, 0.45, 0],
    [0.55, 0.42, 0.48, 0],
    [0.62, 0.45, 0.5, 0],
    [0.8, -0.35, 0.55, 0],
    [1, -0.4, 0.6, 0],
  ],
  // sole on top, rolled forward
  ballroll: [
    [0, 0.08, 0.38, 0],
    [0.2, 0.08, 0.4, 0],
    [0.6, 0.08, 0.95, 0],
    [1, 0.08, 1.1, 0],
  ],
  // sole drags it back under the body, kicking heel knocks it behind the standing foot, standing heel pops it forward
  heel: [
    [0, 0, 0.4, 0],
    [0.3, 0.04, 0.05, 0],
    [0.45, -0.07, -0.22, 0.04],
    [0.58, -0.04, -0.12, 0.08],
    [0.72, 0, 0.55, 0.14],
    [1, 0, 0.7, 0.05],
  ],
  // the ball waits while he winds up and swings through, then the inside of the foot drags it across
  fake: [
    [0, 0.05, 0.45, 0],
    [0.62, 0.05, 0.45, 0],
    [0.8, -0.4, 0.55, 0],
    [1, -0.45, 0.6, 0],
  ],
  // sole drags it back as he turns his back, the other sole takes it on round the spin
  roulette: [
    [0, 0.06, 0.42, 0],
    [0.4, 0.1, 0.12, 0],
    [0.75, -0.35, 0.15, 0],
    [0.82, -0.45, 0.3, 0],
    [1, -0.5, 0.4, 0],
  ],
};
function skillBall(p) {
  const K = SK_BALL[p.skK];
  if (!K || !(p.stepAnim > 0) || p.stepDone) return false;
  const u = clamp(1 - p.stepAnim / (p.skDur || 1), 0, 1),
    [x, z, y] = kfv(u, K),
    s = p.stepLeg < 0 ? -1 : 1,
    f = p.facing,
    fx = Math.cos(f),
    fz = Math.sin(f),
    lx = Math.sin(f),
    lz = -Math.cos(f);
  ball.pos.set(p.pos.x + fx * z + lx * x * s, BR + y, p.pos.z + fz * z + lz * x * s);
  ball.vel.set(0, 0, 0);
  return true;
}
function stepBurst(p) {
  p.stepDone = true;
  if (ball.owner !== p) return;
  const S = SK[p.skK] || SK.stepover,
    f = p.facing,
    s = p.stepLeg,
    Lx = -Math.sin(f),
    Lz = Math.cos(f);
  let dx = Math.cos(f) * S.fwd + s * Lx * S.side,
    dz = Math.sin(f) * S.fwd + s * Lz * S.side;
  const m = Math.hypot(dx, dz) || 1;
  dx /= m;
  dz /= m;
  if (p.skK === 'fake' || p.skK === 'ballroll' || p.skK === 'elastico') p.facing = Math.atan2(dz, dx);
  const v = p.speed * S.spd;
  p.vel.x = dx * v;
  p.vel.z = dz * v;
  ball.vel.set(dx * (v + 1.6), 0, dz * (v + 1.6));
  p.touchAnim = 0.22;
  p.touchFoot = s < 0 ? 1 : 0;
  p.touchCD = 0.3;
  state.lastTouch = p.team;
}
function doStepover(ti = net.me) {
  if (!playing()) return;
  if (guest() && ti === net.me) {
    sendEv('v');
    return;
  }
  if (koMine(ti)) return;
  stepover(ctrls[ti]);
}
/* Key 1 tricks. Bicycle players: rainbow flick, then a bicycle kick within about 38 m of goal.
   Hand players: rainbow flick, then a leap and a punch into the net when inside the penalty box.
   Both go in four times in five; out of range it's just the rainbow flick. */
const TRICKERS = { MUN: 7, RMA: 7, NAS: 7, JUV: 7, POR: 7, SWE: 10 };
const HANDERS = { BAR: 10, MIA: 10 };
const TEC_TRICK = { 7: 'bike', 9: 'bike', 8: 'bike', 10: 'hand' };
// is he the player with the number this list gives for his team?
const isStar = (p, L) => {
  const [a, n] = starOf(idA(p), idN(p));
  return L[a] === n;
};
const trickKind = (p) =>
  !p || !p.T
    ? null
    : p.role === 'GK'
      ? idA(p) === 'TEC'
        ? 'bike'
        : 'volley'
      : idA(p) === 'TEC'
        ? TEC_TRICK[idN(p)] || 'volley'
        : isStar(p, TRICKERS)
          ? 'bike'
          : isStar(p, HANDERS) || idA(p) === 'ARG'
            ? 'hand'
            : null;
// chance the finish goes in: Tecklyz 7 80%, 9 10%, 8 5%, 10 (hand) 5%, everyone else's volley 80%; elsewhere bicycle 80%, hand 50%
const TEC_ODDS = { 7: 0.8, 9: 0.1, 8: 0.05, 10: 0.05 };
const trickOdds = (p, kind) => (idA(p) === 'TEC' ? (TEC_ODDS[idN(p)] ?? 0.8) : kind === 'hand' ? 0.5 : 0.8);
const isTricker = (p) => !!trickKind(p);
const canTrick = (p) => isTricker(p) && !p.off && ball.owner === p && !p.trick;

// setters: other modules can read these variables but only this module can assign them
export function setPskills(v) {
  return (pskills = v);
}

export {
  isStar,
  SK,
  SK_KEYS,
  PLAY,
  autoSkill,
  playOf,
  styOf,
  canTrick,
  doStepover,
  isTricker,
  kf,
  pskills,
  roleOfNum,
  saveSkills,
  sigMove,
  skillBall,
  stepBurst,
  stepover,
  trickKind,
  trickOdds,
};
