import {
  $,
  BR,
  CLUB_N,
  DIFF,
  FORMATIONS,
  all,
  applyFormation,
  applyStadium,
  assignCtrl,
  ball,
  banner,
  clamp,
  comm,
  ctrl,
  ctrls,
  formIdx,
  h2hApply,
  h2hDropLink,
  h2hPlaying,
  h2hRestore,
  h2hS,
  h2hStopSearch,
  homeMode,
  human,
  ment,
  net,
  openH2H,
  pickIdx,
  placeFormation,
  renderSummary,
  restoreSquads,
  setD,
  setH2hPlaying,
  setHomeView,
  setHud,
  setMatchup,
  sfx,
  show,
  soShowUI,
  startMatch,
  state,
  statsReset,
  stopRoom,
  striker,
  tagOf,
  teams,
  toHome,
  updateBoard,
} from '../game.js';

/* ---------- Online: matchmaking ---------- */
let roomP = null;
function getRoom() {
  if (!roomP) {
    try {
      roomP =
        window.claude && typeof window.claude.use === 'function'
          ? Promise.resolve(window.claude.use('room')).catch(() => null)
          : Promise.resolve(null);
    } catch (e) {
      roomP = Promise.resolve(null);
    }
  }
  return roomP;
}
getRoom();
const SEARCH_MS = 10000;
let searchTimer = 0,
  searchStart = 0;
function mmPresence(extra) {
  return {
    mm: Object.assign(
      { s: 'search', v: 11, club: pickIdx[0], fm: formIdx[0], len: state.matchLen, t: net.searchT },
      extra || {},
    ),
  };
}
async function findMatch() {
  if (net.searching || net.on) return;
  sfx.init();
  net.searching = true;
  net.proposed = null;
  searchStart = performance.now();
  $('#searchMsg').textContent = 'Looking for another player…';
  $('#searchCount').textContent = '10';
  $('#searchBar').style.transform = 'scaleX(1)';
  show('#searchOv', true);
  clearInterval(searchTimer);
  searchTimer = setInterval(() => {
    const left = SEARCH_MS - (performance.now() - searchStart);
    $('#searchCount').textContent = String(Math.max(0, Math.ceil(left / 1000)));
    $('#searchBar').style.transform = `scaleX(${clamp(left / SEARCH_MS, 0, 1)})`;
    if (left <= 0 && net.searching) stopSearch('No player found in 10 seconds. Try again, or play against the AI.');
  }, 100);
  const room = await getRoom();
  if (!net.searching) return;
  if (!room) {
    stopSearch('Online play only works when the game is open in Claude while you are signed in.');
    return;
  }
  net.room = room;
  net.searchT = Date.now();
  room.presence(mmPresence()).catch(() => {});
  net.unsubLobby = room.onPeers(matchTick, () => {
    if (net.searching) stopSearch('Online play is not available right now. Try again later.');
  });
  matchTick();
}
function stopSearch(msg) {
  net.searching = false;
  clearInterval(searchTimer);
  try {
    net.unsubLobby && net.unsubLobby();
  } catch (e) {}
  net.unsubLobby = null;
  if (net.room) net.room.presence({ mm: null }).catch(() => {});
  show('#searchOv', false);
  toHome(msg);
}
$('#cancelSearch').onclick = () => {
  if (h2hS || h2hDropLink()) {
    h2hStopSearch();
    openH2H();
    return;
  }
  if (net.peer || !net.room) stopRoom('');
  else stopSearch('');
  if (homeMode === null) setHomeView('pvp');
};
function myPeer(room) {
  const me = room.peers().find((p) => p.sameTab);
  return me && me.peer;
}
function matchTick() {
  if (!net.searching || !net.room) return;
  const room = net.room,
    me = myPeer(room);
  if (!me) return;
  const S = room
    .peers()
    .filter(
      (p) =>
        p.kind === 'viewer' &&
        p.presence &&
        p.presence.mm &&
        typeof p.presence.mm === 'object' &&
        p.presence.mm.s === 'search' &&
        p.presence.mm.v === 11 &&
        Number.isFinite(+p.presence.mm.t),
    )
    .sort((a, b) => +a.presence.mm.t - +b.presence.mm.t || (a.peer < b.peer ? -1 : 1));
  const i = S.findIndex((p) => p.peer === me);
  if (i < 0) return;
  const partner = S[i % 2 === 0 ? i + 1 : i - 1];
  if (!partner) {
    if (net.proposed) {
      net.proposed = null;
      room.presence(mmPresence({ to: null })).catch(() => {});
    }
    return;
  }
  if (net.proposed !== partner.peer) {
    net.proposed = partner.peer;
    room.presence(mmPresence({ to: partner.peer })).catch(() => {});
  }
  if (partner.presence.mm.to === me) beginMatch(me, partner);
}
async function beginMatch(me, partner) {
  net.searching = false;
  clearInterval(searchTimer);
  try {
    net.unsubLobby && net.unsubLobby();
  } catch (e) {}
  net.unsubLobby = null;
  const pm = partner.presence.mm,
    theirs = clamp(Math.floor(+pm.club) || 0, 0, CLUB_N - 1),
    len = [120, 240, 420].includes(+pm.len) ? +pm.len : 240;
  net.host = me < partner.peer;
  net.me = net.host ? 0 : 1;
  net.partner = partner.peer;
  net.savedPick = [pickIdx[0], pickIdx[1]];
  net.savedForm = [formIdx[0], formIdx[1]];
  const mine = pickIdx[0];
  pickIdx[0] = net.host ? mine : theirs;
  pickIdx[1] = net.host ? theirs : mine;
  const theirF = clamp(Math.floor(+pm.fm) || 0, 0, FORMATIONS.length - 1),
    myF = formIdx[0];
  formIdx[0] = net.host ? myF : theirF;
  formIdx[1] = net.host ? theirF : myF;
  applyFormation(0);
  applyFormation(1);
  if (!net.host) state.matchLen = len;
  net.room.presence({ mm: { s: 'playing' } }).catch(() => {});
  $('#searchMsg').textContent = 'Opponent found! Joining the match…';
  const clean = (x) =>
    String(x)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 20) || 'x';
  const name = ('fl11-' + [me, partner.peer].sort().map(clean).join('-')).slice(0, 48);
  try {
    net.game = await net.room.join(name);
  } catch (e) {
    restoreSaved();
    setMatchup(false);
    stopSearch('Could not join the match. Try again.');
    return;
  }
  Object.assign(net, {
    on: true,
    evSeq: 0,
    evs: [],
    remoteSeq: 0,
    remoteIn: { x: 0, z: 0, sp: false },
    hb: 0,
    lastHb: -1,
    lastSt: null,
    seen: null,
    bn: null,
    lastRecv: performance.now(),
  });
  human[1] = true;
  net.unsubGame = net.game.onPeers((ch) => {
    if (state.mode === 'play' && ch.left.some((p) => p.peer === net.partner)) netAbort('Your opponent left the match.');
  });
  setMatchup(false);
  show('#searchOv', false);
  if (net.host) startMatch();
  else startGuest();
}
function restoreSaved() {
  if (net.savedLen) {
    state.matchLen = net.savedLen;
    net.savedLen = null;
  }
  if (net.savedPick) {
    pickIdx[0] = net.savedPick[0];
    pickIdx[1] = net.savedPick[1];
    net.savedPick = null;
  }
  if (net.savedStad) {
    applyStadium(net.savedStad);
    net.savedStad = null;
  }
  if (net.savedMent) {
    ment[0] = net.savedMent[0];
    ment[1] = net.savedMent[1];
    net.savedMent = null;
  }
  if (net.savedForm) {
    formIdx[0] = net.savedForm[0];
    formIdx[1] = net.savedForm[1];
    net.savedForm = null;
    applyFormation(0);
    applyFormation(1);
  }
}
function startGuest() {
  sfx.init();
  setD(DIFF.normal);
  comm.stop();
  comm.seen = 0;
  statsReset();
  renderSummary(null);
  restoreSquads();
  state.subApplied = 0;
  state.subsLeft = [5, 5];
  Object.assign(state, {
    mode: 'play',
    pensOnly: false,
    replay: null,
    score: [0, 0],
    clock: 0,
    goalTimer: 0,
    shots: [0, 0],
    poss: [0, 0],
    charge: -1,
    freeze: 0,
    halfDone: false,
    so: null,
    pens: null,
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
  placeFormation(0);
  for (const p of all) p.net = null;
  ball.net = null;
  ball.owner = null;
  ball.pos.set(0, BR, 0);
  ball.vel.set(0, 0, 0);
  ctrls[0] = striker(teams[0]);
  assignCtrl((ctrls[1] = striker(teams[1])));
  $('#ctrlNum').textContent = tagOf(ctrl);
  $('#netTag').textContent = ` · Online vs ${teams[0].name}`;
  $('#pauseBtn').hidden = true;
  updateBoard();
  show('#menu', false);
  show('#endOv', false);
  show('#pauseOv', false);
  setHud(true);
  banner('Kick off', `${teams[0].name} vs ${teams[1].name}`, 'l', 1.6);
}
// left: the opponent closed the match. Without it the connection just dropped and nobody can tell whose fault it was, so no one gains
// from it: a player who was behind takes the loss, otherwise the match doesn't count.
function netAbort(msg, left) {
  let h2hP = null;
  if (typeof h2hPlaying !== 'undefined' && h2hPlaying && !h2hPlaying.done && msg) {
    h2hP = h2hPlaying;
    setH2hPlaying(null);
    const sc = state.score,
      me = net.me,
      gf = sc[me],
      ga = sc[1 - me];
    if (left) {
      h2hApply('W', gf, ga, 'Online player (left)', true);
      msg = 'Your opponent left the match. You get the win.';
    } else if (gf < ga) {
      h2hApply('L', gf, ga, 'Online player (connection lost)', true);
      msg = 'The connection was lost while you were behind, so it counts as a loss.';
    } else msg = 'The connection was lost. This match does not count.';
  }
  const g = net.game;
  net.game = null;
  try {
    net.unsubGame && net.unsubGame();
  } catch (e) {}
  net.unsubGame = null;
  if (g) g.leave().catch(() => {});
  net.peer = null;
  if (net.room) net.room.presence({ mm: null }).catch(() => {});
  net.on = false;
  net.host = false;
  net.me = 0;
  human[1] = false;
  net.partner = null;
  for (const p of all) p.net = null;
  ball.net = null;
  restoreSaved();
  setMatchup(false);
  if (state.mode === 'menu' || state.mode === 'end') placeFormation();
  assignCtrl((ctrls[0] = striker(teams[0])));
  $('#netTag').textContent = '';
  $('#pauseBtn').hidden = false;
  state.charge = -1;
  $('#power').hidden = true;
  if (h2hP) h2hRestore(h2hP);
  toHome(msg);
}

export { findMatch, netAbort, startGuest };
