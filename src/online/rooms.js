import { Peer } from 'peerjs';
import {
  $,
  CLUB_N,
  FORMATIONS,
  STADIUMS,
  applyFormation,
  applyStadium,
  clamp,
  formIdx,
  human,
  ment,
  net,
  netAbort,
  pickIdx,
  setHomeView,
  setMatchup,
  sfx,
  show,
  stadium,
  startGuest,
  startMatch,
  state,
  toHome,
} from '../game.js';

/* ---------- Online: room codes (peer-to-peer, no backend) ---------- */
// The PeerJS public broker only introduces the two browsers; after that the match runs over a direct WebRTC data channel.
const PEER_PREFIX = 'fcfifa-room-';
function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 5; i++) s += A[(Math.random() * A.length) | 0];
  return s;
}
const cleanCode = (v) =>
  String(v || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
// Wraps a data connection in the same presence/peers/onPeers/leave shape the match sync already uses
function makeLink(conn, peer) {
  const L = {
    partnerPres: null,
    cbs: [],
    closed: false,
    onHello: null,
    presence(obj) {
      if (conn.open)
        try {
          conn.send(obj);
        } catch (e) {}
      return Promise.resolve();
    },
    peers() {
      return L.partnerPres ? [{ peer: 'partner', sameTab: false, presence: L.partnerPres }] : [];
    },
    onPeers(cb) {
      L.cbs.push(cb);
      return () => {
        L.cbs = L.cbs.filter((x) => x !== cb);
      };
    },
    leave() {
      L.closed = true;
      try {
        conn.close();
      } catch (e) {}
      try {
        peer.destroy();
      } catch (e) {}
      return Promise.resolve();
    },
  };
  conn.on('data', (d) => {
    if (!d || typeof d !== 'object') return;
    if (d.hello) {
      if (L.onHello) L.onHello(d.hello);
    } else L.partnerPres = Object.assign({}, L.partnerPres, d);
  });
  const gone = () => {
    if (!L.closed) {
      L.closed = true;
      L.cbs.forEach((cb) => cb({ left: [{ peer: 'partner' }] }));
    }
  };
  conn.on('close', gone);
  conn.on('error', gone);
  return L;
}
const helloMsg = () => ({
  hello: { v: 12, club: pickIdx[0], fm: formIdx[0], len: state.matchLen, mt: ment[0], st: stadium },
});
function showRoomOv(kind, code) {
  $('#searchKick').textContent = kind === 'host' ? 'Your room code' : 'Joining room';
  $('#searchCount').textContent = code;
  $('#searchMsg').textContent = kind === 'host' ? 'Setting up the room…' : 'Connecting to your friend…';
  $('.sbar').hidden = true;
  show('#copyCode', kind === 'host');
  $('#copyCode').textContent = 'Copy invite link';
  show('#searchOv', true);
}
function stopRoom(msg) {
  net.searching = false;
  clearTimeout(net.joinTimer);
  if (net.peer && !net.on) {
    try {
      net.peer.destroy();
    } catch (e) {}
  }
  net.peer = null;
  show('#searchOv', false);
  toHome(msg);
}
function createRoom() {
  if (net.searching || net.on) return;
  if (!Peer) {
    toHome('Online play could not load. Check your internet connection and reload the page.');
    return;
  }
  sfx.init();
  net.searching = true;
  const code = newCode();
  net.code = code;
  showRoomOv('host', code);
  const peer = new Peer(PEER_PREFIX + code.toLowerCase(), { debug: 0 });
  net.peer = peer;
  peer.on('open', () => {
    if (net.searching)
      $('#searchMsg').textContent = 'Send this code to your friend. The match starts as soon as they join.';
  });
  peer.on('error', (e) => {
    if (!net.searching) return;
    if (e && e.type === 'unavailable-id') {
      try {
        peer.destroy();
      } catch (_) {}
      net.searching = false;
      createRoom();
      return;
    }
    stopRoom('Could not create the room. Check your internet connection and try again.');
  });
  peer.on('connection', (conn) => {
    if (net.on || !net.searching) {
      try {
        conn.close();
      } catch (e) {}
      return;
    }
    conn.on('open', () => {
      if (net.on) return;
      const L = makeLink(conn, peer);
      L.onHello = (h) => beginRoomMatch(L, true, h);
      L.presence(helloMsg());
    });
  });
}
function joinRoom() {
  if (net.searching || net.on) return;
  const code = cleanCode($('#roomCode').value);
  if (code.length < 4) {
    const n = $('#homeNote');
    n.textContent = 'Type the room code your friend sent you.';
    n.hidden = false;
    $('#roomCode').focus();
    return;
  }
  if (!Peer) {
    toHome('Online play could not load. Check your internet connection and reload the page.');
    return;
  }
  sfx.init();
  net.searching = true;
  showRoomOv('join', code);
  const peer = new Peer({ debug: 0 });
  net.peer = peer;
  const fail = (m) => {
    if (net.searching) {
      stopRoom(m);
      setHomeView('pvp');
      $('#roomCode').value = code;
      const n = $('#homeNote');
      n.textContent = m;
      n.hidden = false;
    }
  };
  peer.on('error', (e) =>
    fail(
      e && e.type === 'peer-unavailable'
        ? `No room found with code ${code}. Check the code with your friend and try again.`
        : 'Could not join the room. Check your internet connection and try again.',
    ),
  );
  peer.on('open', () => {
    if (!net.searching) return;
    const conn = peer.connect(PEER_PREFIX + code.toLowerCase(), { reliable: true, serialization: 'json' });
    conn.on('open', () => {
      if (net.on) return;
      const L = makeLink(conn, peer);
      L.onHello = (h) => beginRoomMatch(L, false, h);
      L.presence(helloMsg());
    });
  });
  clearTimeout(net.joinTimer);
  net.joinTimer = setTimeout(
    () => fail('Could not reach that room. Make sure your friend still has it open, then try again.'),
    15000,
  );
}
function beginRoomMatch(L, host, h) {
  if (net.on) return;
  net.searching = false;
  clearTimeout(net.joinTimer);
  const theirs = clamp(Math.floor(+h.club) || 0, 0, CLUB_N - 1),
    len = [120, 240, 420].includes(+h.len) ? +h.len : 240,
    theirF = clamp(Math.floor(+h.fm) || 0, 0, FORMATIONS.length - 1);
  net.host = host;
  net.me = host ? 0 : 1;
  net.partner = 'partner';
  net.room = null;
  net.game = L;
  net.savedPick = [pickIdx[0], pickIdx[1]];
  net.savedForm = [formIdx[0], formIdx[1]];
  net.savedMent = [ment[0], ment[1]];
  net.savedStad = stadium;
  net.savedLen = state.matchLen;
  if (!host && STADIUMS.some((x) => x.id === h.st)) applyStadium(h.st);
  const theirM = clamp(Math.floor(+h.mt), 0, 4) || (+h.mt === 0 ? 0 : 2),
    myM = ment[0];
  ment[0] = host ? myM : theirM;
  ment[1] = host ? theirM : myM;
  const mine = pickIdx[0],
    myF = formIdx[0];
  pickIdx[0] = host ? mine : theirs;
  pickIdx[1] = host ? theirs : mine;
  formIdx[0] = host ? myF : theirF;
  formIdx[1] = host ? theirF : myF;
  applyFormation(0);
  applyFormation(1);
  if (!host) state.matchLen = len;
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
    shotN: 0,
    shot: null,
    lastRecv: performance.now(),
  });
  human[1] = true;
  net.unsubGame = L.onPeers((ch) => {
    const review = state.replay && state.replay.review; // watching a goal after full time
    if (!review && state.mode !== 'menu' && state.mode !== 'end' && ch.left.some((p) => p.peer === net.partner))
      netAbort('Your friend left the match.', performance.now() - net.lastRecv < 3000);
  }); // data right up to the close = they left; silence first = the connection died
  setMatchup(false);
  show('#searchOv', false);
  if (host) startMatch();
  else startGuest();
}
$('#createRoomBtn').onclick = () => createRoom();
$('#joinRoomBtn').onclick = () => joinRoom();
$('#roomCode').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') joinRoom();
});
$('#roomCode').addEventListener('input', (e) => {
  const v = cleanCode(e.target.value);
  if (v !== e.target.value) e.target.value = v;
});
$('#copyCode').onclick = () => {
  const url = location.origin + location.pathname + '?room=' + net.code,
    b = $('#copyCode');
  const done = () => {
    b.textContent = 'Link copied!';
  };
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard
      .writeText(url)
      .then(done)
      .catch(() => {
        b.textContent = url;
      });
  else b.textContent = url;
};
{
  const qp = cleanCode(new URLSearchParams(location.search).get('room'));
  if (qp) {
    setHomeView('pvp');
    $('#roomCode').value = qp;
  }
}

export { beginRoomMatch, helloMsg, makeLink, stopRoom };
