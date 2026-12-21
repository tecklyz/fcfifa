import { $, DIFF, FL, ball, refShowCard, sfx, striker, tagOf, teams } from '../game.js';

/* ---------- State ---------- */
const state = {
  mode: 'menu',
  diff: 'normal',
  matchLen: 240,
  score: [0, 0],
  clock: 0,
  freeze: 0,
  goalTimer: 0,
  lastTouch: 0,
  lastKicker: null,
  switchCD: 0,
  charge: -1,
  shots: [0, 0],
  poss: [0, 0],
  bannerT: 0,
  kickoffNext: 1,
  time: 0,
};
// Online play: one browser hosts the match; the other sends its controls and mirrors the host's state.
const net = {
  on: false,
  host: false,
  me: 0,
  room: null,
  game: null,
  partner: null,
  searching: false,
  proposed: null,
  searchT: 0,
  evSeq: 0,
  evs: [],
  remoteSeq: 0,
  remoteIn: { x: 0, z: 0, sp: false },
  hb: 0,
  lastHb: -1,
  lastRecv: 0,
  sendT: 0,
  frame: 0,
  kc: 0,
  wc: 0,
  wn: 1,
  rc: 0,
  bn: null,
  bnN: 0,
  seen: null,
  lastSt: null,
  savedPick: null,
};
const human = [true, false];
const ctrls = [striker(teams[0]), striker(teams[1])];
let ctrl = ctrls[0];
let D = DIFF.normal;
const ranks = [[], []],
  swCD = [0, 0];
const isCtrl = (p) => human[p.team] && ctrls[p.team] === p;

const gkInBox = (p) => Math.abs(p.pos.x + p.T.dir * FL) < 13 && Math.abs(p.pos.z) < 15;
const inHands = (o) => !!o && o.role === 'GK' && !o.feet;
function setCtrl(p) {
  if (p && human[p.team] && (p.role !== 'GK' || (p.feet && ball.owner === p)) && !p.off) {
    ctrls[p.team] = p;
    if (p.team === net.me) {
      ctrl = p;
      $('#ctrlNum').textContent = tagOf(p);
    }
  }
}
function nearestTo(ti, pt, exGK, exP) {
  let b = null,
    bd = 1e9;
  for (const p of teams[ti].players) {
    if (p.off) continue;
    if (exGK && p.role === 'GK') continue;
    if (p === exP) continue;
    const d = (p.pos.x - pt.x) ** 2 + (p.pos.z - pt.z) ** 2;
    if (d < bd) {
      bd = d;
      b = p;
    }
  }
  return b;
}
function nearestOpp(p) {
  return nearestTo(1 - p.team, p.pos, false);
}

const BANNER_COL = { h: 'var(--home)', a: 'var(--away)', l: 'var(--lamp)', y: '#ffd400', r: '#ff4a3d' };
function banner(big, small, col, dur = 1.6) {
  const b = $('#banner');
  b.textContent = '';
  if (col === 'y' || col === 'r') {
    const c = document.createElement('i');
    c.className = 'cardIco';
    c.style.background = col === 'y' ? '#ffd400' : '#e5322d';
    b.append(c);
  }
  if (big) b.append(document.createTextNode(big));
  if (small) {
    const e = document.createElement('small');
    e.textContent = small;
    if (!big) e.style.margin = '0';
    b.append(e);
  }
  if (/^(Off the (bar|post)|Saved|Wide|Over the bar|Missed)/.test(big || '')) sfx.ooh();
  if (col === 'y' || col === 'r') refShowCard(col);
  b.style.color = BANNER_COL[col] || 'var(--chalk)';
  b.classList.add('on');
  state.bannerT = dur;
  if (net.on && net.host) net.bn = { n: ++net.bnN, b: big || '', s: small || '', c: col || '', d: dur };
}

// setters: other modules can read these variables but only this module can assign them
export function assignCtrl(v) {
  return (ctrl = v);
}
export function setD(v) {
  return (D = v);
}

export {
  D,
  banner,
  ctrl,
  ctrls,
  gkInBox,
  human,
  inHands,
  isCtrl,
  nearestOpp,
  nearestTo,
  net,
  ranks,
  setCtrl,
  state,
  swCD,
};
