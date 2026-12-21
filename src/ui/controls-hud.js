import {
  $,
  STADIUMS,
  applyStadium,
  ball,
  gkHolding,
  joy,
  joyId,
  keys,
  knob,
  koMine,
  net,
  setJoyId,
  stadium,
  state,
  teams,
  touchOn,
  uclPlaying,
} from '../game.js';

/* ---------- On-screen controls reminder ---------- */
let keysOn = true;
try {
  keysOn = localStorage.getItem('fcfifa-keys') !== 'off';
} catch (e) {}
const KB = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join(' ');
const HUD_SETS = {
  play: [
    [KB('W', 'A', 'S', 'D'), 'Move'],
    [KB('Shift'), 'Sprint'],
    [KB('J') + ' / ' + KB('Space'), 'Pass · tackle'],
    [KB('K') + ' hold', 'Shoot'],
    [KB('Z'), 'Slide tackle'],
    [KB('Q'), 'Stepover'],
    [KB('L'), 'Switch player'],
    [KB('P'), 'Pause'],
    [KB('H'), 'Hide controls'],
  ],
  shoot: [
    ['Drag from ball', 'Aim the shot'],
    ['Drag faster', 'Hit it harder'],
    [KB('H'), 'Hide controls'],
  ],
  sp: [
    ['Tap a teammate', 'Pass to him'],
    ['Drag a line', 'Bend the pass'],
    [KB('J'), 'Short pass'],
    [KB('E'), 'Long ball'],
  ],
  dive: [
    [KB('A'), 'Dive left'],
    [KB('S'), 'Stay in the middle'],
    [KB('D'), 'Dive right'],
    [KB('H'), 'Hide controls'],
  ],
};
let keysKey = '';
// On-screen stick and buttons: shown in open play, swapped between attack and defence by who has the ball
let padSide = 'att',
  knobKey = '',
  padGK = false;
function padTick() {
  const ko = state.mode === 'play' && !!koMine(net.me);
  if ($('#koMsg').hidden === ko) $('#koMsg').hidden = !ko;
  $('#pads').classList.toggle('ko', ko);
  const gh = state.mode === 'play' && !!gkHolding(net.me);
  // while your keeper holds the ball the stick steps aside so you can draw the kick anywhere
  if ($('#touch').classList.contains('drawing') !== gh) {
    $('#touch').classList.toggle('drawing', gh);
    if (gh && joyId !== null) {
      setJoyId(null);
      joy.x = joy.y = 0;
      knob.style.transform = '';
      knobKey = '';
    }
  }
  if ($('#gkMsg').hidden === gh) $('#gkMsg').hidden = !gh;
  if (gh !== padGK) {
    padGK = gh;
    const setT = (sel, t) => {
      const b = document.querySelector(sel + ' b');
      if (b) b.textContent = t;
    };
    setT('#pads .pb.att[data-act=pass]', gh ? 'Throw' : 'Pass');
    setT('#pads .pb.att[data-act=lob]', gh ? 'Dropkick' : 'Lob');
    setT('#pads .pb.att[data-act=shoot]', gh ? 'Kick' : 'Shoot');
    $('#pads').classList.toggle('gk', gh);
  }
  const want = state.mode === 'play' && !(state.goalTimer > 0) && (touchOn || keysOn),
    el = $('#touch');
  if (el.hidden === want) el.hidden = !want;
  if (!want) return;
  const o = ball.owner;
  if (o) {
    const side = o.team === net.me ? 'att' : 'def';
    if (side !== padSide) {
      padSide = side;
      $('#pads').dataset.side = side;
      $('#padTag').textContent = side === 'att' ? 'Attack' : 'Defend';
    }
  }
  if (joyId === null) {
    const sx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0),
      sy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0),
      m = Math.hypot(sx, sy) || 1,
      k = sx + ',' + sy;
    if (k !== knobKey) {
      knobKey = k;
      knob.style.transform = sx || sy ? `translate(${(sx / m) * 36}px,${(sy / m) * 36}px)` : '';
    }
  }
}
const JK = {
  KeyW: 'w',
  ArrowUp: 'w',
  KeyA: 'a',
  ArrowLeft: 'a',
  KeyS: 's',
  ArrowDown: 's',
  KeyD: 'd',
  ArrowRight: 'd',
};
function padLight(code, on) {
  if (!/^[A-Za-z]+$/.test(code)) return;
  document.querySelectorAll(`#pads .pb[data-k~="${code}"]`).forEach((b) => b.classList.toggle('held', on));
  const j = JK[code];
  if (j) document.querySelector('#joy .jk.' + j).classList.toggle('on', on);
}
function keysHudTick() {
  let set = null;
  const m = state.mode;
  if (m === 'play') set = null;
  else if (m === 'so' && state.so) set = state.so.tm === net.me ? 'shoot' : 'dive';
  else if (m === 'sp' && state.sp) set = state.sp.tm === net.me ? 'sp' : null;
  else if (m === 'fk' && state.fk) set = state.fk.tm === net.me ? 'shoot' : state.fk.pen ? 'dive' : null;
  if (!keysOn || touchOn) set = null;
  padTick();
  if (set === keysKey) return;
  keysKey = set;
  const el = $('#keysHud');
  el.hidden = !set;
  if (!set) return;
  el.innerHTML = HUD_SETS[set].map(([k, d]) => `<span>${k}</span><span>${d}</span>`).join('');
}
function buildStadSeg() {
  const el = $('#stadSeg');
  el.innerHTML = STADIUMS.map(
    (s) =>
      `<button type="button" data-id="${s.id}" title="${s.desc}" aria-pressed="${s.id === stadium}">${s.name}</button>`,
  ).join('');
  el.querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => {
      applyStadium(b.dataset.id);
      try {
        localStorage.setItem('fcfifa-stadium', b.dataset.id);
      } catch (e) {}
    }),
  );
}
function updateBoard() {
  const t = `${state.score[0]} – ${state.score[1]}`;
  $('#score').textContent = t;
  $('#pauseScore').textContent = t;
  try {
    const g = uclPlaying && uclPlaying.agg;
    $('#aggTag').hidden = !g || state.mode === 'menu';
    if (g)
      $('#aggTag').textContent =
        `Aggregate ${teams[0].abbr} ${state.score[0] + g.me} – ${state.score[1] + g.opp} ${teams[1].abbr}`;
  } catch (e) {}
  for (const ti of [0, 1]) $('#rc' + ti).innerHTML = '<i></i>'.repeat(teams[ti].players.filter((p) => p.off).length);
}

// setters: other modules can read these variables but only this module can assign them
export function setKeysOn(v) {
  return (keysOn = v);
}
export function setKnobKey(v) {
  return (knobKey = v);
}

export { buildStadSeg, keysHudTick, keysOn, knobKey, padLight, updateBoard };
