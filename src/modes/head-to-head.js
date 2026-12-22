import { Peer } from 'peerjs';
import {
  $,
  AK,
  CLUBS,
  CLUB_N,
  FORMATIONS,
  applyFormation,
  banner,
  beginRoomMatch,
  clubIdx,
  clubOf,
  drTokens,
  draftInv,
  esc,
  formIdx,
  h2hOpp,
  helloMsg,
  luNum,
  makeLink,
  natPos,
  net,
  netAbort,
  openClub,
  ovrFor,
  pickIdx,
  posClose,
  posOf,
  setH2hOpp,
  setMatchup,
  sfx,
  show,
  slotNum,
  startMatch,
  state,
  teams,
  toHome,
  toMenu,
} from '../game.js';

/* ---------- Head to Head: ranked 2-minute matches with your own club ---------- */
const H2H_KEY = AK('fcfifa-h2h');
let h2h = { pts: 0, best: 0, w: 0, d: 0, l: 0, streak: 0, recent: [] };
try {
  const v = JSON.parse(localStorage.getItem(H2H_KEY) || 'null');
  if (v && typeof v.pts === 'number') h2h = Object.assign(h2h, v);
} catch (e) {}
const h2hSave = () => {
  try {
    localStorage.setItem(H2H_KEY, JSON.stringify(h2h));
  } catch (e) {}
};
const H2H_DIVS = [
  ['Amateur', 3, '#8d6e4f'],
  ['Semi-Pro', 3, '#9aa6b2'],
  ['Pro', 3, '#e0b23c'],
  ['World Class', 3, '#3cc6ff'],
  ['Legendary', 3, '#b35cff'],
  ['FC Champion', 1, '#ff4d6d'],
];
const H2H_T = [];
H2H_DIVS.forEach(([n, c, col], d) => {
  for (let i = c; i >= 1; i--) H2H_T.push({ name: c > 1 ? `${n} ${['', 'I', 'II', 'III'][i]}` : n, div: d, col });
});
const H2H_STEP = 100,
  h2hTier = (pts) => Math.min(H2H_T.length - 1, Math.floor(pts / H2H_STEP));
const h2hDivStart = (d) => H2H_T.findIndex((t) => t.div === d) * H2H_STEP;
const h2hOppBase = (t) => Math.round(86 + t * 2.8); // Amateur III ≈ 86 … FC Champion ≈ 128
const h2hDiff = (t) => (t < 4 ? 'easy' : t < 10 ? 'normal' : 'hard');
let h2hPlaying = null,
  h2hS = null;
const myTeamOvr = () => {
  if (!draftInv.myClub) return 0;
  const T = { abbr: draftInv.myClub },
    F = FORMATIONS[formIdx[0]];
  let t = 0;
  for (const f of F.slots) {
    const n = luNum(T.abbr, slotNum(T, F, f)),
      o = ovrFor(T.abbr, n);
    t += posClose(natPos(T.abbr, n), posOf(f), o) ? o : Math.round(o * 0.8);
  }
  return Math.round(t / F.slots.length);
};
function openH2H() {
  toMenu();
  show('#menu', false);
  show('#h2hOv', true);
  renderH2H();
  $('#h2hOv').scrollTop = 0;
}
function renderH2H() {
  const el = $('#h2hBody'),
    t = h2hTier(h2h.pts),
    T = H2H_T[t],
    nx = H2H_T[t + 1],
    into = h2h.pts - t * H2H_STEP,
    pct = nx ? Math.min(100, (into / H2H_STEP) * 100) : 100,
    mine = draftInv.myClub;
  const rec = h2h.recent
    .slice(0, 8)
    .map(
      (r) =>
        `<li><i class="h2r ${r.r}">${r.r}</i><b>${r.gf}–${r.ga}</b><span>${esc(r.opp)}</span><em>${r.d >= 0 ? '+' : ''}${r.d}</em></li>`,
    )
    .join('');
  el.innerHTML = `<div class="kick">Football Centre</div><h2 class="wcH">Head to Head</h2>
    <div class="h2hTop"><div class="h2hBadge" style="--c:${T.col}"><small>Division</small><b>${esc(T.name)}</b></div>
      <div class="h2hProg"><div class="sub">${nx ? `${into} / ${H2H_STEP} points to <b>${esc(nx.name)}</b>` : `${h2h.pts - t * H2H_STEP} points above the top`}</div><div class="h2hBar"><i style="width:${pct.toFixed(1)}%;background:${T.col}"></i></div>
        <div class="h2hStats"><span><b>${h2h.w}</b> W</span><span><b>${h2h.d}</b> D</span><span><b>${h2h.l}</b> L</span><span>🔥 <b>${h2h.streak}</b> streak</span>${mine ? `<span>Team OVR <b>${myTeamOvr()}</b></span>` : ''}</div></div></div>
    ${
      mine
        ? `<button type="button" class="btn h2hFind" id="h2hGo">Find match</button>
      <p class="sub" style="text-align:center;margin:6px 0 0">You play with your own club (${esc(clubOf(mine).name)}). 2-minute matches. Against another player both clubs use their standard squads and ratings, so it's a fair match; against the AI you use your own lineup, draft cards and upgrades. If no other player is found in 5 seconds you play the AI, and AI clubs get stronger as you climb.</p>`
        : `<p class="clubMsg">Pick your starter club in My Club first: Head to Head is played with your own club.</p><button type="button" class="btn" id="h2hClub">Go to My Club</button>`
    }
    <div class="h2hCols"><div><h3>Recent matches</h3>${rec ? `<ul class="h2hRec">${rec}</ul>` : '<p class="sub">No matches yet.</p>'}</div>
      <div><h3>Points</h3><ul class="h2hRules"><li>Win: <b>+30</b>, plus up to +15 on a win streak</li><li>Draw: <b>+10</b></li><li>Loss: <b>−10</b> in Amateur and Semi-Pro (you can't drop out of them), <b>−20</b> from Pro up</li><li>Each tier is ${H2H_STEP} points. First time in a new division: bonus draft tokens</li></ul></div></div>
    <div class="wcBtns">${mine ? '<button class="ibtn" id="h2hClub2" type="button">My Club</button>' : ''}<button class="ibtn" id="h2hBack" type="button">Back to menu</button></div>`;
  if ($('#h2hGo')) $('#h2hGo').onclick = h2hFind;
  if ($('#h2hClub'))
    $('#h2hClub').onclick = () => {
      show('#h2hOv', false);
      openClub();
    };
  if ($('#h2hClub2'))
    $('#h2hClub2').onclick = () => {
      show('#h2hOv', false);
      openClub();
    };
  $('#h2hBack').onclick = () => {
    show('#h2hOv', false);
    toHome('');
  };
}
// --- matchmaking: try to meet another player through the PeerJS broker for 5 seconds, otherwise play the AI ---
const H2H_PREFIX = 'fcfifa-h2h-v1-',
  H2H_SLOTS = 4,
  H2H_WAIT = 5000;
function h2hFind() {
  if (!draftInv.myClub || h2hS || net.on) return;
  sfx.init();
  show('#h2hOv', false);
  const S = (h2hS = { t0: performance.now(), peers: [], done: false });
  $('#searchKick').textContent = 'Head to Head';
  $('#searchMsg').textContent = 'Searching for an opponent…';
  $('.sbar').hidden = false;
  show('#copyCode', false);
  show('#searchOv', true);
  const tick = () => {
    if (S.done) return;
    const e = performance.now() - S.t0;
    $('#searchCount').textContent = Math.max(0, Math.ceil((H2H_WAIT - e) / 1000));
    $('#searchBar').style.width = Math.min(100, (e / H2H_WAIT) * 100) + '%';
    if (e >= H2H_WAIT) {
      h2hStopSearch();
      $('#searchMsg').textContent = 'No player found. Playing the AI.';
      setTimeout(h2hStartAI, 500);
      return;
    }
    S.timer = setTimeout(tick, 100);
  };
  tick();
  try {
    if (Peer) h2hSlot(0);
  } catch (e) {}
}
function h2hSlot(k) {
  const S = h2hS;
  if (!S || S.done || k >= H2H_SLOTS) return;
  let peer;
  try {
    peer = new Peer(H2H_PREFIX + k, { debug: 0 });
  } catch (e) {
    return;
  }
  S.peers.push(peer);
  peer.on('connection', (conn) => {
    if (S.done || net.on) {
      try {
        conn.close();
      } catch (e) {}
      return;
    }
    conn.on('open', () => h2hLink(conn, peer, true));
  });
  peer.on('error', (e) => {
    if (S.done) return;
    if (e && e.type === 'unavailable-id') {
      try {
        peer.destroy();
      } catch (_) {}
      h2hJoin(k);
    }
  });
}
function h2hJoin(k) {
  const S = h2hS;
  if (!S || S.done) return;
  let peer;
  try {
    peer = new Peer({ debug: 0 });
  } catch (e) {
    return;
  }
  S.peers.push(peer);
  let moved = false;
  const next = () => {
    if (moved || S.done) return;
    moved = true;
    try {
      peer.destroy();
    } catch (e) {}
    h2hSlot(k + 1);
  };
  const tm = setTimeout(next, 1500);
  peer.on('error', next);
  peer.on('open', () => {
    if (S.done || moved) return;
    const conn = peer.connect(H2H_PREFIX + k, { reliable: true, serialization: 'json' });
    conn.on('open', () => {
      if (S.done || moved) return;
      clearTimeout(tm);
      h2hLink(conn, peer, false);
    });
    conn.on('error', next);
  });
}
function h2hStopSearch(keep) {
  const S = h2hS;
  if (!S) return;
  S.done = true;
  clearTimeout(S.timer);
  for (const p of S.peers)
    if (p !== keep) {
      try {
        p.destroy();
      } catch (e) {}
    }
  h2hS = null;
  show('#searchOv', false);
}
function h2hSaveState() {
  return { pick: [pickIdx[0], pickIdx[1]], form: [formIdx[0], formIdx[1]], diff: state.diff, len: state.matchLen };
}
let h2hPending = null; // connected to an opponent, but their game hasn't answered yet
function h2hDropLink(P = h2hPending) {
  if (!P || P !== h2hPending) return false;
  h2hPending = null;
  clearTimeout(P.timer);
  P.L.leave();
  h2hRestore(h2hPlaying);
  h2hPlaying = null;
  show('#searchOv', false);
  return true;
}
// closing or reloading the page during an online match counts as leaving it, the same as quitting
addEventListener('pagehide', () => {
  const P = h2hPlaying;
  if (!P || !P.online || P.done || !net.on || state.mode === 'end') return;
  P.done = true;
  const gf = state.score[net.me];
  h2hApply('L', gf, Math.max(state.score[1 - net.me], gf + 1), P.opp + ' (you left)', true);
});
function h2hLink(conn, peer, host) {
  if (!h2hS || net.on) {
    try {
      conn.close();
    } catch (e) {}
    return;
  }
  h2hStopSearch(peer);
  h2hPlaying = { online: true, saved: h2hSaveState(), opp: 'Online player' };
  pickIdx[0] = clubIdx(draftInv.myClub);
  state.matchLen = 120;
  const L = makeLink(conn, peer);
  $('#searchMsg').textContent = 'Opponent found. Starting the match…';
  show('#searchOv', true);
  // the opponent can vanish before the match starts: then play the AI instead of waiting forever
  const P = (h2hPending = { L, timer: setTimeout(() => h2hDropLink(P) && h2hStartAI(), 4000) });
  L.onHello = (h) => {
    if (h2hPending !== P) return;
    h2hPending = null;
    clearTimeout(P.timer);
    beginRoomMatch(L, host, Object.assign({}, h, { len: 120 }));
  };
  L.presence(helloMsg());
}
function h2hStartAI() {
  if (net.on) return;
  const t = h2hTier(h2h.pts),
    mine = draftInv.myClub,
    C = CLUBS.slice(0, CLUB_N).filter((c) => c.abbr !== mine),
    oc = C[Math.floor(Math.random() * C.length)];
  setH2hOpp({
    abbr: oc.abbr,
    base: h2hOppBase(t),
    seed: Math.floor(Math.random() * 1e6),
    name: 'Manager' + (1000 + Math.floor(Math.random() * 9000)),
  });
  h2hPlaying = { online: false, saved: h2hSaveState(), opp: h2hOpp.name };
  pickIdx[0] = clubIdx(mine);
  pickIdx[1] = clubIdx(oc.abbr);
  formIdx[1] = Math.floor(Math.random() * FORMATIONS.length);
  state.diff = h2hDiff(t);
  state.matchLen = 120;
  setMatchup(false);
  applyFormation(0);
  applyFormation(1);
  startMatch(false);
  let o = 0;
  for (const p of teams[1].players) o += ovrFor(oc.abbr, p.num);
  o = Math.round(o / teams[1].players.length);
  banner('Head to Head', `${h2hOpp.name} (${oc.name}) · OVR ${o}`, 'l', 2.8);
}
function h2hApply(res, gf, ga, opp, online) {
  const t0 = h2hTier(h2h.pts),
    div = H2H_T[t0].div;
  let d;
  if (res === 'W') {
    h2h.streak = Math.max(0, h2h.streak) + 1;
    d = 30 + Math.min(15, 5 * (h2h.streak - 1));
    h2h.w++;
  } else if (res === 'D') {
    h2h.streak = 0;
    d = 10;
    h2h.d++;
  } else {
    h2h.streak = 0;
    d = div < 2 ? -10 : -20;
    h2h.l++;
  }
  let pts = Math.max(0, h2h.pts + d);
  if (div < 2) pts = Math.max(pts, h2hDivStart(div));
  d = pts - h2h.pts;
  h2h.pts = pts;
  const t1 = h2hTier(pts);
  let msg = t1 > t0 ? ` Promoted to ${H2H_T[t1].name}!` : t1 < t0 ? ` Relegated to ${H2H_T[t1].name}.` : '';
  if (t1 > h2h.best) {
    for (let t = h2h.best + 1; t <= t1; t++)
      if (t === h2hDivStart(H2H_T[t].div) / H2H_STEP) {
        const b = 10 * (H2H_T[t].div + 1);
        drTokens(b);
        msg += ` New division bonus: +${b} draft tokens.`;
      }
    h2h.best = t1;
  }
  if (res === 'W') drTokens(3);
  h2h.recent.unshift({ r: res, gf, ga, opp, d, on: !!online });
  h2h.recent = h2h.recent.slice(0, 20);
  h2hSave();
  return { d, msg };
}
function h2hRecord() {
  const P = h2hPlaying;
  if (!P || P.done) return;
  P.done = true;
  const me = net.on ? net.me : 0,
    s = state.score,
    gf = s[me],
    ga = s[1 - me],
    res = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
  if (net.on) {
    const g = res === 'W' ? 5 : res === 'D' ? 3 : 2;
    drTokens(g);
  }
  const { d, msg } = h2hApply(res, gf, ga, P.opp, P.online);
  $('#endLine').textContent +=
    ` Head to Head: ${d >= 0 ? '+' : ''}${d} points${res === 'W' ? ', +3 bonus tokens' : ''}.${msg}`;
  $('#againBtn').textContent = 'Back to Head to Head';
  $('#menuBtn').textContent = 'Main menu';
}
function h2hRestore(P) {
  setH2hOpp(null);
  if (P && P.saved) {
    const S = P.saved;
    pickIdx[0] = S.pick[0];
    pickIdx[1] = S.pick[1];
    formIdx[0] = S.form[0];
    formIdx[1] = S.form[1];
    state.diff = S.diff;
    state.matchLen = S.len;
    setMatchup(false);
    applyFormation(0);
    applyFormation(1);
  }
}
function h2hFinish(toMain) {
  const P = h2hPlaying;
  h2hPlaying = null;
  if (net.on) netAbort('');
  h2hRestore(P);
  if (toMain) toHome('');
  else openH2H();
}
function h2hQuit() {
  const P = h2hPlaying;
  if (P && !P.done) {
    P.done = true;
    const s = state.score,
      me = net.on ? net.me : 0;
    h2hApply('L', s[me], Math.max(s[1 - me], s[me] + 1), P.opp + ' (you quit)', P.online);
  }
  h2hPlaying = null;
  h2hRestore(P);
}

// setters: other modules can read these variables but only this module can assign them
export function setH2hPlaying(v) {
  return (h2hPlaying = v);
}

export { h2hApply, h2hDropLink, h2hFinish, h2hPlaying, h2hQuit, h2hRecord, h2hRestore, h2hS, h2hStopSearch, openH2H };
