import {
  $,
  DIFF,
  all,
  assignCtrl,
  ball,
  banner,
  buildSummary,
  comm,
  commEv,
  ctrls,
  drTokens,
  drawFormPrev,
  fkShowUI,
  guest,
  h2hPlaying,
  h2hRecord,
  human,
  kickoff,
  lgPlaying,
  lgRecord,
  makeBench,
  net,
  netSend,
  openClub,
  openDraft,
  openH2H,
  openLG,
  openUCL,
  openWC,
  placeFormation,
  renderSummary,
  restoreSquads,
  setD,
  sfx,
  soShowUI,
  startShootout,
  statRows,
  state,
  statsReset,
  striker,
  subCEnd,
  subLabel,
  syncMent,
  teams,
  uclPlaying,
  uclRecord,
  updateBoard,
  wcPlaying,
  wcRecord,
} from '../game.js';

/* ---------- Flow ---------- */
function show(el, on) {
  $(el).hidden = !on;
}
function setHud(on) {
  for (const id of ['#board', '#ctrlTag', '#tools', '#radar']) $(id).style.visibility = on ? 'visible' : 'hidden';
}
function startMatch(pensOnly) {
  pensOnly = pensOnly === true && !net.on;
  sfx.init();
  setD(net.on ? DIFF.normal : DIFF[state.diff]);
  if (!net.on) {
    human[1] = false;
    net.me = 0;
  }
  assignCtrl((ctrls[0] = striker(teams[0])));
  ctrls[1] = striker(teams[1]);
  $('#netTag').textContent = net.on ? ` · Online vs ${teams[1].name}` : '';
  $('#pauseBtn').hidden = net.on;
  show('#searchOv', false);
  Object.assign(state, {
    mode: 'play',
    score: [0, 0],
    clock: 0,
    goalTimer: 0,
    shots: [0, 0],
    poss: [0, 0],
    charge: -1,
    halfDone: false,
    halfDue: false,
    so: null,
    pens: null,
    pensOnly,
    fk: null,
    et: null,
    fouls: [0, 0],
    yel: [0, 0],
    red: [0, 0],
    offN: [0, 0],
    offs: null,
    corners: [0, 0],
  });
  for (const p of all) {
    p.dive = null;
    p.off = false;
    p.yc = 0;
    p.slide = 0;
    p.mesh.visible = true;
  }
  soShowUI(false);
  show('#halfOv', false);
  updateBoard();
  show('#menu', false);
  show('#endOv', false);
  show('#pauseOv', false);
  setHud(true);
  comm.reset();
  state.gls = {};
  state.varUsed = [false, false];
  state.varPending = null;
  state.chal = [1, 1];
  state.lastGoal = state.lastFoul = state.lastOff = state.lastBoxLoss = null;
  subCEnd(true);
  state.subQ = [];
  statsReset();
  renderSummary(null);
  restoreSquads();
  state.bench = [makeBench(0), makeBench(1)];
  state.subsLeft = [5, 5];
  state.lastSub = [-99, -99];
  state.subLog = [];
  state.subT = 1;
  subLabel();
  if (pensOnly) {
    placeFormation(0);
    ball.owner = null;
    commEv('introPens', {});
    startShootout();
    return;
  }
  kickoff(0);
  banner('Kick off', `${teams[0].name} vs ${teams[1].name}`, 'l', 1.6);
  commEv('intro', {});
  if (net.on) netSend(true);
}
function endMatch() {
  state.mode = 'end';
  sfx.whistle(3);
  state.charge = -1;
  $('#power').hidden = true;
  try {
    if (!guest()) state.summary = buildSummary();
  } catch (e) {
    state.summary = null;
  }
  commEv('ft', {});
  const [a, b] = state.score;
  $('#endScore').textContent = `${a} – ${b}`;
  const pe = state.pens,
    won = pe ? (pe[0] > pe[1] ? 0 : 1) : a > b ? 0 : a < b ? 1 : -1,
    pTxt = pe ? ` ${pe[0]}–${pe[1]} on penalties` : '';
  $('#endLine').textContent = net.on
    ? won < 0
      ? 'A draw after 90.'
      : won === net.me
        ? `You win${pTxt}! Good game.`
        : `You lost${pTxt}. Good game.`
    : pe
      ? `${teams[won].name} win${pTxt}.`
      : a > b
        ? `${teams[0].name} take it under the lights.`
        : a < b
          ? `${teams[1].name} win this one. Run it back?`
          : 'Honours even after 90.';
  if (state.et && !state.pensOnly && !pe && a !== b) $('#endLine').textContent += ' (after extra time)';
  soShowUI(false);
  show('#halfOv', false);
  for (const p of all) p.dive = null;
  $('#againBtn').textContent = net.on ? 'New room' : state.pensOnly ? 'New shootout' : 'Play again';
  $('#menuBtn').textContent = net.on ? 'Back to home' : 'Change settings';
  if (net.on && net.host) netSend(true);
  const tp = state.poss[0] + state.poss[1] || 1,
    pa = Math.round((state.poss[0] / tp) * 100);
  if (state.pensOnly) {
    $('#endScore').textContent = pe ? `${pe[0]} – ${pe[1]}` : '0 – 0';
    $('#endLine').textContent = pe ? `${teams[won].name} win the shootout ${pe[0]}–${pe[1]}.` : '';
  }
  try {
    renderSummary(state.summary);
  } catch (e) {
    renderSummary(null);
  }
  $('#endStats').innerHTML = state.pensOnly
    ? ''
    : statRows() +
      (state.pens
        ? `<span class="l">${state.pens[0]}</span><span class="c">Penalties</span><span>${state.pens[1]}</span>`
        : '');
  if (!net.on && !state.pensOnly) {
    const sc = state.score,
      me = 0,
      w = pe ? (pe[0] > pe[1] ? 0 : 1) : sc[0] > sc[1] ? 0 : sc[0] < sc[1] ? 1 : -1,
      g = w === me ? 5 : w < 0 ? 3 : 2;
    drTokens(g);
    $('#endLine').textContent += ` +${g} draft tokens.`;
  }
  if (h2hPlaying) h2hRecord();
  if (wcPlaying && !net.on) wcRecord();
  if (uclPlaying && !net.on) uclRecord();
  if (lgPlaying && !net.on) lgRecord();
  show('#endOv', true);
}
function pause(on) {
  if (net.on || !$('#subOv').hidden) return; // the substitutions screen pauses the match itself
  syncMent();
  if (state.mode !== 'play' && state.mode !== 'pause') return;
  state.mode = on ? 'pause' : 'play';
  show('#pauseOv', on);
  if (on) comm.stop();
  if (on) {
    state.charge = -1;
    $('#power').hidden = true;
  }
}
function toMenu() {
  subCEnd(true);
  state.subQ = [];
  show('#subOv', false);
  state.subPrev = null;
  state.mode = 'menu';
  state.replay = null;
  show('#replayTag', false);
  comm.stop();
  for (const p of all) {
    p.off = false;
    p.mesh.visible = true;
    p.dive = null;
  }
  fkShowUI(false);
  updateBoard();
  if (typeof soShowUI === 'function') {
    soShowUI(false);
  }
  show('#halfOv', false);
  show('#pauseOv', false);
  show('#endOv', false);
  show('#searchOv', false);
  show('#menu', true);
  setHud(false);
}
let homeMode = null;
$('#fcBack').addEventListener('click', () => $('#modePick').classList.remove('fcOpen'));
function setHomeView(mode) {
  homeMode = mode;
  show('#modePick', !mode);
  show('#setup', !!mode);
  if (mode) {
    $('#homeNote').hidden = true;
    const pvp = mode === 'pvp',
      pens = mode === 'pens';
    $('#pick').classList.toggle('solo', pvp);
    show('#diffRow', !pvp);
    $('#kitNote').style.display = pvp ? 'none' : '';
    $('#setupSub').textContent = pvp
      ? 'Pick your club, then create a room and send your friend the code, or type their code to join. The match length of whoever creates the room is used.'
      : pens
        ? 'Pick both clubs and go straight to penalties. Five kicks each, then sudden death. Difficulty sets how well the AI keeper reads your shot.'
        : 'Pick your club and the opponent. You attack left to right.';
    $('#startBtn').textContent = pvp ? 'Find opponent' : pens ? 'Start shootout' : 'Kick off';
    show('#formRowOpp', !pvp && !pens);
    show('#mentRowOpp', !pvp && !pens);
    show('#mentRowMe', !pens);
    show('#startBtn', !pvp);
    show('#roomRow', pvp);
    show('#formRowMe', !pens);
    show('#lenRow', !pens);
    show('#formPrev', !pens);
    drawFormPrev();
  }
}
function toHome(msg) {
  toMenu();
  setHomeView(null);
  const n = $('#homeNote');
  n.textContent = msg || '';
  n.hidden = !msg;
}
document.querySelectorAll('.mode').forEach((b) =>
  b.addEventListener('click', () => {
    sfx.init();
    if (b.dataset.mode === 'fc') {
      $('#modePick').classList.add('fcOpen');
      return;
    }
    if (b.dataset.mode === 'club') {
      openClub();
      return;
    }
    if (b.dataset.mode === 'h2h') {
      openH2H();
      return;
    }
    if (b.dataset.mode === 'draft') {
      openDraft();
      return;
    }
    if (b.dataset.mode === 'wc') {
      openWC();
      return;
    }
    if (b.dataset.mode === 'ucl') {
      openUCL();
      return;
    }
    if (b.dataset.mode === 'lg') {
      openLG();
      return;
    }
    setHomeView(b.dataset.mode);
  }),
);
$('#backBtn').onclick = () => setHomeView(null);

export { endMatch, homeMode, pause, setHomeView, setHud, show, startMatch, toHome, toMenu };
