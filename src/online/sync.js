import * as THREE from 'three';
import {
  celebCode,
  celebFrom,
  $,
  BR,
  FL,
  FW,
  SK,
  SK_KEYS,
  SPOT,
  SP_KINDS,
  actionLob,
  actionPass,
  all,
  assignCtrl,
  ball,
  ballMesh,
  banner,
  challenge,
  chosenSub,
  clamp,
  clipNow,
  comm,
  commApply,
  ctrl,
  ctrls,
  doDive,
  doShoot,
  doSlide,
  doStepover,
  doTrick,
  endMatch,
  endReplay,
  fkGeom,
  fkShowUI,
  gkAct,
  gkRush,
  guestSubC,
  halfMsg,
  inputWorld,
  lerpAngle,
  localSprint,
  manualSwitch,
  net,
  netAbort,
  offVis,
  releaseCharge,
  renderSummary,
  sfx,
  show,
  showHalf,
  showOffLines,
  soShowUI,
  spShowUI,
  startReplay,
  state,
  subApply,
  subCEnd,
  subLabel,
  tagOf,
  teams,
  trickCode,
  tryTackle,
  updateBoard,
} from '../game.js';

/* ---------- Online: match sync ---------- */
const r2 = (v) => Math.round(v * 100) / 100;
const partnerPresence = () => {
  const g = net.game;
  if (!g) return null;
  const pr = g.peers().find((p) => p.peer === net.partner && !p.sameTab);
  return pr && pr.presence;
};
function netSend(force) {
  const now = performance.now();
  if (!net.game || (!force && now - net.sendT < 33)) return;
  net.sendT = now;
  if (net.host) {
    net.frame++;
    const st = {
      k: net.frame,
      P: all.map((p) => [
        r2(p.pos.x),
        r2(p.pos.z),
        r2(p.facing),
        r2(p.vel.x),
        r2(p.vel.z),
        r2(Math.max(0, p.kickAnim)),
        r2(Math.max(0, p.stun)),
        r2(Math.max(0, p.touchAnim || 0)),
        p.touchFoot || 0,
        r2(Math.max(0, p.stepAnim || 0)),
        (p.stepLeg < 0 ? -1 : 1) * (1 + Math.max(0, SK_KEYS.indexOf(p.skK || 'stepover'))),
        r2(Math.max(0, p.slide || 0)),
        r2(p.celeb ? p.celeb.t : 0),
        r2(Math.max(0, p.header || 0)),
        p.celeb ? (p.celeb.gk ? -1 : celebCode(p.celeb)) : 0, // which celebration; -1 is the keeper's
        r2(p.trick ? p.trick.t : 0),
        trickCode(p.trick),
        r2(Math.max(0, p.fallT || 0)),
        r2(p.thr || 0),
      ]),
      gp: teams.map((T) => (T.players[0].gkP ? T.players[0].gkP.map(r2) : 0)),
      B: [r2(ball.pos.x), r2(ball.pos.y), r2(ball.pos.z), r2(ball.vel.x), r2(ball.vel.y), r2(ball.vel.z)],
      o: ball.owner ? all.indexOf(ball.owner) : -1,
      c: [all.indexOf(ctrls[0]), all.indexOf(ctrls[1])],
      s: [state.score[0], state.score[1]],
      t: r2(state.clock),
      g: r2(state.goalTimer),
      kn: state.kickoffNext,
      lk: state.lastKicker ? all.indexOf(state.lastKicker) : -1,
      ml: state.matchLen,
      et: state.et ? state.et.len : 0,
      m: state.mode,
      ht: r2(state.halfT || 0),
      pe: state.pens,
      so: state.so
        ? {
            k: state.so.k,
            tm: state.so.tm,
            ph: state.so.ph,
            tk: state.so.tk,
            kp: state.so.kp,
            n: state.so.n,
            dv: state.so.ph === 'flight' || state.so.ph === 'result' ? state.so.dv : null,
            dt: r2(all[state.so.kp] && all[state.so.kp].dive ? all[state.so.kp].dive.t : 0),
            md: state.so.dvSet && state.so.tm === 0 ? state.so.dv : null,
          }
        : null,
      bn: net.bn,
      kc: net.kc,
      wc: net.wc,
      wn: net.wn,
      rc: net.rc,
      sh: [state.shots[0], state.shots[1]],
      po: [r2(state.poss[0]), r2(state.poss[1])],
      fo: state.fouls,
      ms: state.mode === 'end' ? state.summary : null,
      bh: state.bench || null,
      sl: state.subLog || [],
      ch: state.chal || [1, 1],
      sc:
        state.subC && !state.subC.guest
          ? [all.indexOf(state.subC.p), state.subC.ti, state.subC.q.b.num, state.subC.q.b.look, state.subC.t]
          : null,
      sn: state.subsLeft || [5, 5],
      sm: all.map((p) => Math.round((p.stam ?? 1) * 100)),
      gf: ball.owner && ball.owner.feet ? 1 : 0,
      cn: state.corners || [0, 0],
      cm: comm.log,
      ofn: state.offN || [0, 0],
      ol: offVis.t > 0 ? [r2(offVis.a), r2(offVis.b), r2(offVis.t)] : null,
      cd: [state.yel, state.red],
      off: all.map((p, i) => (p.off ? i : -1)).filter((i) => i >= 0),
      ko: state.koLock ? state.koLock.tm : -1,
      sp:
        state.mode === 'sp' && state.sp
          ? {
              kind: state.sp.kind,
              tm: state.sp.tm,
              n: state.sp.n,
              ph: state.sp.ph,
              tk: state.sp.tk,
              O: [r2(state.sp.O.x), r2(state.sp.O.y), r2(state.sp.O.z)],
              L: [r2(state.sp.L.x), r2(state.sp.L.z)],
            }
          : null,
      fk:
        state.mode === 'fk' && state.fk
          ? {
              tm: state.fk.tm,
              n: state.fk.n,
              ph: state.fk.ph,
              pen: state.fk.pen,
              O: [r2(state.fk.O.x), r2(state.fk.O.z)],
              kp: state.fk.kp,
              dv: state.fk.ph === 'flight' && all[state.fk.kp].dive ? all[state.fk.kp].dive.s : null,
              dt: r2(all[state.fk.kp].dive ? all[state.fk.kp].dive.t : 0),
            }
          : null,
    };
    net.game.presence({ st }).catch(() => {});
  } else {
    const iw = inputWorld();
    net.game
      .presence({
        inp: { h: ++net.hb, x: r2(iw.x), z: r2(iw.z), sp: localSprint(), ev: net.evs, shot: net.shot || null },
      })
      .catch(() => {});
  }
}
function sendEv(type, a, b) {
  net.evSeq++;
  net.evs.push([net.evSeq, type, a || 0, b || 0]);
  if (net.evs.length > 8) net.evs.shift();
  netSend(true);
}
function netReadInput() {
  const inp = (partnerPresence() || {}).inp;
  const now = performance.now();
  if (inp && typeof inp === 'object') {
    if (inp.h !== net.lastHb) {
      net.lastHb = inp.h;
      net.lastRecv = now;
    }
    const n = (v) => clamp(Number(v) || 0, -1, 1);
    net.remoteIn = { x: n(inp.x), z: n(inp.z), sp: inp.sp === true };
    if (Array.isArray(inp.ev))
      for (const e of inp.ev) {
        if (!Array.isArray(e)) continue;
        const sq = Number(e[0]);
        if (!(sq > net.remoteSeq)) continue;
        net.remoteSeq = sq;
        if (e[1] === 'p') actionPass(1);
        else if (e[1] === 'k') doShoot(1, clamp(Number(e[2]) || 0, 0, 1), n(e[3]));
        else if (e[1] === 't') {
          if (ball.owner && ball.owner.team === 0) tryTackle(ctrls[1]);
        } else if (e[1] === 's') manualSwitch(1);
        else if (e[1] === 'v') doStepover(1);
        else if (e[1] === 'b') doTrick(1);
        else if (e[1] === 'chal') challenge(1);
        else if (e[1] === 'dv') doDive(1);
        else if (e[1] === 'sub') chosenSub(1, e[2] | 0, e[3] | 0);
        else if (e[1] === 'r') gkRush(1);
        else if (e[1] === 'd') gkAct(1, null, clamp(Number(e[2]) || 0, -FL, FL), clamp(Number(e[3]) || 0, -FW, FW));
        else if (e[1] === 'e') actionLob(1);
        else if (e[1] === 'z') doSlide(1);
        else if (e[1] === 'g' && state.mode === 'fk') {
          const fk = state.fk;
          if (fk && fk.pen && fk.tm === 0 && (fk.ph === 'aim' || fk.ph === 'setup')) {
            fk.dv = Math.sign(Number(e[2]) || 0);
            fk.dvSet = true;
          }
        } else if (e[1] === 'g') {
          const so = state.so;
          if (state.mode === 'so' && so && so.tm === 0 && (so.ph === 'aim' || so.ph === 'setup')) {
            so.dv = Math.sign(Number(e[2]) || 0);
            so.dvSet = true;
          }
        }
      }
    const sh = inp.shot,
      so = state.so;
    if (state.mode !== 'subc' && sh && typeof sh === 'object' && Number(sh.n) > (net.shotN || 0)) {
      net.shotN = Number(sh.n);
      const spx = state.sp;
      if (
        state.mode === 'sp' &&
        spx &&
        spx.tm === 1 &&
        spx.ph === 'aim' &&
        !spx.shot &&
        Array.isArray(sh.p) &&
        sh.p.length === 72
      ) {
        const v = sh.p.map((x) => Number(x));
        if (v.every(Number.isFinite)) {
          const pts = [];
          for (let i = 0; i < 24; i++)
            pts.push(
              new THREE.Vector3(
                clamp(v[i * 3], -FL - 2, FL + 2),
                clamp(v[i * 3 + 1], BR, 12),
                clamp(v[i * 3 + 2], -FW - 1, FW + 1),
              ),
            );
          spx.shot = { pts, v: clamp(Number(sh.v) || 16, 8, 34) };
        }
      }
      const fk = state.fk;
      if (
        state.mode === 'fk' &&
        fk &&
        fk.tm === 1 &&
        fk.ph === 'aim' &&
        !fk.shot &&
        Array.isArray(sh.p) &&
        sh.p.length === 72
      ) {
        const v = sh.p.map((x) => Number(x));
        if (v.every(Number.isFinite)) {
          const pts = [];
          for (let i = 0; i < 24; i++)
            pts.push(
              new THREE.Vector3(
                clamp(v[i * 3], -FL - 2, FL + 2),
                clamp(v[i * 3 + 1], BR, 9),
                clamp(v[i * 3 + 2], -FW, FW),
              ),
            );
          fk.shot = { pts, v: clamp(Number(sh.v) || 18, 10, 34) };
        }
      }
      if (
        state.mode === 'so' &&
        so &&
        so.tm === 1 &&
        so.ph === 'aim' &&
        !so.shot &&
        Array.isArray(sh.p) &&
        sh.p.length === 72
      ) {
        const v = sh.p.map((x) => Number(x));
        if (v.every(Number.isFinite)) {
          const pts = [];
          for (let i = 0; i < 24; i++)
            pts.push(
              new THREE.Vector3(
                clamp(v[i * 3], SPOT - 1, FL + 1),
                clamp(v[i * 3 + 1], BR, 9),
                clamp(v[i * 3 + 2], -16, 16),
              ),
            );
          so.shot = { pts, v: clamp(Number(sh.v) || 18, 10, 34) };
        }
      }
    }
  }
  if (now - net.lastRecv > 8000) netAbort('Lost connection to your opponent.');
}
function netFollow(dt) {
  const st = (partnerPresence() || {}).st,
    now = performance.now();
  if (st && typeof st === 'object' && st !== net.lastSt) {
    net.lastSt = st;
    if (st.k !== net.lastHb) {
      net.lastHb = st.k;
      net.lastRecv = now;
    }
    applyState(st);
    if (state.mode === 'end' || state.mode === 'menu') return;
  }
  for (const p of all) {
    p.kickAnim -= dt;
    p.stun -= dt;
    p.touchAnim = (p.touchAnim || 0) - dt;
    p.stepAnim = (p.stepAnim || 0) - dt;
    p.slide = Math.max(0, (p.slide || 0) - dt);
    p.header = (p.header || 0) - dt;
    if (p.dive) {
      p.dive.t += dt;
      if ((state.mode === 'play' && p.dive.t > 1.3) || state.mode === 'sp') p.dive = null;
    }
    if (p.net) {
      p.net.x += p.vel.x * dt;
      p.net.z += p.vel.z * dt;
      const k = Math.min(1, dt * 12);
      p.pos.x += (p.net.x - p.pos.x) * k;
      p.pos.z += (p.net.z - p.pos.z) * k;
      p.facing = lerpAngle(p.facing, p.net.f, Math.min(1, dt * 12));
    }
  }
  if (ball.net) {
    ball.net.x += ball.vel.x * dt;
    ball.net.z += ball.vel.z * dt;
    ball.net.y = Math.max(BR, ball.net.y + ball.vel.y * dt);
    const k = Math.min(1, dt * 14);
    const ox = ball.pos.x,
      oz = ball.pos.z;
    ball.pos.x += (ball.net.x - ball.pos.x) * k;
    ball.pos.y += (ball.net.y - ball.pos.y) * k;
    ball.pos.z += (ball.net.z - ball.pos.z) * k;
    const dx = ball.pos.x - ox,
      dz = ball.pos.z - oz,
      d = Math.hypot(dx, dz);
    if (d > 1e-4) ballMesh.rotateOnWorldAxis(new THREE.Vector3(dz / d, 0, -dx / d), d / BR);
  }
  if (state.goalTimer > 0) state.goalTimer -= dt;
  if (state.charge >= 0) {
    state.charge += dt / 1.05;
    $('#powerFill').style.width = Math.min(100, state.charge * 100) + '%';
    if (state.charge >= 1.12) releaseCharge();
  }
  netSend(false);
  if (now - net.lastRecv > 8000) netAbort('Lost connection to your opponent.');
}
// the summary comes from the opponent's computer and is shown as HTML, so keep only the expected fields as plain numbers and text
function cleanSummary(ms) {
  const o = (v) => (v && typeof v === 'object' ? v : {}),
    int = (v, hi) => clamp(Math.floor(Number(v)) || 0, 0, hi),
    txt = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : ''),
    pm = o(ms.pm);
  return {
    pm: {
      t: pm.t === 1 ? 1 : 0,
      abbr: txt(pm.abbr, 4),
      n: int(pm.n, 99),
      nm: txt(pm.nm),
      role: txt(pm.role, 3),
      rating: clamp(Number(pm.rating) || 0, 0, 10),
      line: txt(pm.line, 160),
    },
    ev: (Array.isArray(ms.ev) ? ms.ev : []).slice(0, 40).map((x) => {
      const e = o(x);
      return {
        t: e.t === 1 ? 1 : 0,
        ty: txt(e.ty, 4),
        m: int(e.m, 130),
        n: int(e.n, 99),
        nm: txt(e.nm),
        kind: txt(e.kind, 10),
        as: e.as && typeof e.as === 'object' ? { n: int(e.as.n, 99), nm: txt(e.as.nm) } : null,
        hand: !!e.hand,
        dive: !!e.dive,
        dis: e.dis === true ? 'overturned' : txt(e.dis),
        on: int(e.on, 99),
        onNm: txt(e.onNm),
        off: int(e.off, 99),
        offNm: txt(e.offNm),
      };
    }),
  };
}
function applyState(st) {
  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  if (Array.isArray(st.P) && st.P.length === all.length)
    st.P.forEach((a, i) => {
      if (!Array.isArray(a) || a.length < 7) return;
      const p = all[i],
        v = a.map(num);
      if (!p.net || Math.hypot(p.pos.x - v[0], p.pos.z - v[1]) > 4) {
        p.pos.x = v[0];
        p.pos.z = v[1];
        p.facing = v[2];
      }
      p.net = { x: v[0], z: v[1], f: v[2] };
      p.vel.x = v[3];
      p.vel.z = v[4];
      if (v[5] > 0) p.kickAnim = v[5];
      if (v[6] > 0) p.stun = v[6];
      if (v[7] > 0) {
        p.touchAnim = v[7];
        p.touchFoot = v[8] ? 1 : 0;
      }
      if (v[9] > 0) {
        p.stepAnim = v[9];
        p.stepLeg = v[10] < 0 ? -1 : 1;
        const ki = Math.abs(v[10] | 0) - 1;
        p.skK = SK_KEYS[ki] || 'stepover';
        p.skDur = SK[p.skK].dur;
      }
      if (v[11] > 0) p.slide = v[11];
      p.celeb =
        v[12] > 0
          ? { t: v[12], ...celebFrom(v[14]), gk: v[14] === -1 }
          : null;
      if (v[13] > 0) p.header = v[13];
      p.trickT = v[15] > 0 ? Math.min(3, v[15]) : 0;
      p.fallT = v[17] > 0 ? Math.min(1.6, v[17]) : 0;
      p.thr = clamp(v[18] || 0, 0, 1);
      p.trickB = [0, 1, 2, 3, 4].includes(v[16]) ? v[16] : 0;
    });
  if (Array.isArray(st.gp) && st.gp.length === 2)
    st.gp.forEach((a, i) => {
      const p = teams[i].players[0];
      p.gkP = Array.isArray(a) && a.length === 4 ? a.map((v, k) => clamp(num(v), k ? 0 : -1.6, k ? 1 : 1.6)) : null;
      if (p.gkP && state.mode === 'play') p.dive = null;
    });
  if (Array.isArray(st.B) && st.B.length === 6) {
    const v = st.B.map(num);
    if (!ball.net || Math.hypot(ball.pos.x - v[0], ball.pos.z - v[2]) > 4) ball.pos.set(v[0], v[1], v[2]);
    ball.net = { x: v[0], y: v[1], z: v[2] };
    ball.vel.set(v[3], v[4], v[5]);
  }
  const P = (i) => (Number.isInteger(i) && i >= 0 && i < all.length ? all[i] : null);
  ball.owner = P(st.o);
  if (Array.isArray(st.c)) {
    const c0 = P(st.c[0]),
      c1 = P(st.c[1]);
    if (c0 && c0.team === 0) ctrls[0] = c0;
    if (c1 && c1.team === 1 && c1 !== ctrl) {
      ctrls[1] = assignCtrl(c1);
      $('#ctrlNum').textContent = tagOf(c1);
    }
  }
  if (Array.isArray(st.s)) {
    const a = Math.max(0, Math.floor(num(st.s[0]))),
      b = Math.max(0, Math.floor(num(st.s[1])));
    if (a !== state.score[0] || b !== state.score[1]) {
      state.score = [a, b];
      updateBoard();
    }
  }
  state.clock = num(st.t);
  const celebrating = state.goalTimer > 0;
  state.goalTimer = num(st.g);
  state.kickoffNext = st.kn === 0 ? 0 : 1;
  state.lastKicker = P(st.lk);
  if ([60, 120, 240, 420].includes(st.ml)) state.matchLen = st.ml;
  state.et = num(st.et) > 0 ? { len: num(st.et) } : null;
  const cnt = ['kc', 'wc', 'rc'].map((k) => Math.floor(num(st[k])));
  if (!net.seen) net.seen = { kc: cnt[0], wc: cnt[1], rc: cnt[2], bn: st.bn && st.bn.n };
  else {
    if (cnt[0] > net.seen.kc) sfx.kick(0.5);
    if (cnt[1] > net.seen.wc) sfx.whistle(clamp(Math.floor(num(st.wn)) || 1, 1, 3));
    if (cnt[2] > net.seen.rc) sfx.roar();
    net.seen.kc = cnt[0];
    net.seen.wc = cnt[1];
    net.seen.rc = cnt[2];
  }
  const bn = st.bn;
  if (bn && typeof bn === 'object' && bn.n !== net.seen.bn) {
    net.seen.bn = bn.n;
    banner(
      String(bn.b || '').slice(0, 40),
      String(bn.s || '').slice(0, 80),
      ['h', 'a', 'l', 'y', 'r'].includes(bn.c) ? bn.c : '',
      clamp(num(bn.d) || 1.6, 0.5, 4),
    );
  }
  if (Array.isArray(st.sh)) state.shots = [num(st.sh[0]), num(st.sh[1])];
  if (Array.isArray(st.po)) state.poss = [num(st.po[0]), num(st.po[1])];
  if (Array.isArray(st.pe) && st.pe.length === 2) state.pens = [Math.floor(num(st.pe[0])), Math.floor(num(st.pe[1]))];
  // half-time and shootout phases follow the host
  for (const [m, ui] of [
    ['fk', fkShowUI],
    ['sp', spShowUI],
  ])
    if (state.mode === m && st.m !== m && st.m !== 'subc') {
      state.mode = 'play';
      ui(false);
    }
  if (state.mode === 'replay' && st.m !== 'replay' && !(state.replay && state.replay.review)) endReplay();
  if (state.mode === 'var' && st.m !== 'var') state.mode = 'play';
  if (st.m === 'var' && state.mode === 'play') {
    state.mode = 'var';
    if (celebrating) clipNow(); // goal challenged straight away: the host saves its clip now, so keep the lists the same
    state.charge = -1;
    $('#power').hidden = true;
  }
  if (st.m === 'replay' && state.mode === 'play') startReplay(true);
  if (st.m === 'half' && state.mode === 'play') {
    state.mode = 'half';
    state.halfDone = true;
    state.charge = -1;
    $('#power').hidden = true;
    showHalf();
  }
  if (state.mode === 'half') {
    state.halfT = num(st.ht);
    halfMsg();
    if (st.m === 'play') {
      show('#halfOv', false);
      state.mode = 'play';
    }
  }
  if (st.m === 'so' && state.mode !== 'so' && state.mode !== 'end') {
    state.mode = 'so';
    state.so = { k: [[], []], tm: 0, ph: 'setup', n: -1 };
    state.charge = -1;
    $('#power').hidden = true;
    soShowUI(true);
  }
  if (state.mode === 'so' && st.so && typeof st.so === 'object') {
    const so = state.so,
      q = st.so,
      okI = (i) => Number.isInteger(i) && i >= 0 && i < all.length;
    if (q.n !== so.n) {
      so.myDive = null;
      so.pending = false;
      net.shot = null;
      for (const p of all) p.dive = null;
    }
    so.n = q.n;
    so.tm = q.tm === 1 ? 1 : 0;
    so.ph = ['setup', 'aim', 'run', 'flight', 'result', 'done'].includes(q.ph) ? q.ph : 'setup';
    if (Array.isArray(q.k) && q.k.length === 2)
      so.k = q.k.map((a) => (Array.isArray(a) ? a.slice(0, 40).map((x) => (x === 1 ? 1 : 0)) : []));
    if (okI(q.tk)) so.tk = q.tk;
    if (okI(q.kp)) {
      so.kp = q.kp;
      const kp = all[q.kp];
      if (q.dv === -1 || q.dv === 0 || q.dv === 1) {
        if (!kp.dive) kp.dive = { s: q.dv, t: num(q.dt) };
      } else kp.dive = null;
    }
  }
  if (Array.isArray(st.off)) {
    const offs = new Set(st.off.filter((i) => Number.isInteger(i)));
    let ch = false;
    all.forEach((p, i) => {
      const o = offs.has(i);
      if (!!p.off !== o) {
        p.off = o;
        p.mesh.visible = !o;
        ch = true;
      }
    });
    if (ch) updateBoard();
  }
  state.koLock = st.ko === 0 || st.ko === 1 ? { tm: st.ko, tk: null } : null;
  if (Array.isArray(st.fo) && st.fo.length === 2) state.fouls = st.fo.map(num);
  if (Array.isArray(st.cn) && st.cn.length === 2) state.corners = st.cn.map(num);
  if (ball.owner && ball.owner.role === 'GK') ball.owner.feet = st.gf === 1;
  if (Array.isArray(st.bh) && st.bh.length === 2)
    state.bench = st.bh.map((L) =>
      Array.isArray(L)
        ? L.slice(0, 5).map((x) => ({
            num: clamp(num(x && x.num), 12, 16),
            role: ['DEF', 'MID', 'FWD'].includes(x && x.role) ? x.role : 'MID',
            used: !!(x && x.used),
          }))
        : [],
    );
  if (Array.isArray(st.ch) && st.ch.length === 2) state.chal = st.ch.map((v) => clamp(num(v), 0, 9));
  if (Array.isArray(st.sc) && st.sc.length === 5) {
    const p = all[st.sc[0] | 0];
    if (p && (!state.subC || state.subC.p !== p)) {
      subCEnd(true);
      guestSubC(p, st.sc[1] === 1 ? 1 : 0, clamp(st.sc[2] | 0, 12, 16), num(st.sc[4]));
    }
  } else if (state.subC && state.subC.guest) subCEnd(true);
  if (Array.isArray(st.sl)) subApply(st.sl);
  if (Array.isArray(st.sn) && st.sn.length === 2) {
    state.subsLeft = st.sn.map((x) => clamp(num(x), 0, 5));
    subLabel();
  }
  if (Array.isArray(st.sm) && st.sm.length === all.length)
    all.forEach((p, i) => {
      p.stam = clamp(num(st.sm[i]) / 100, 0, 1);
    });
  if (st.ms && typeof st.ms === 'object' && st.ms.pm && !state.summary) {
    state.summary = cleanSummary(st.ms);
    try {
      renderSummary(state.summary);
    } catch (e) {}
  }
  if (Array.isArray(st.cm)) commApply(st.cm);
  if (Array.isArray(st.ofn) && st.ofn.length === 2) state.offN = st.ofn.map(num);
  if (Array.isArray(st.ol) && st.ol.length === 3) {
    if (offVis.t <= 0 || Math.abs(offVis.a - num(st.ol[0])) > 0.01)
      showOffLines(clamp(num(st.ol[0]), -FL, FL), clamp(num(st.ol[1]), -FL, FL), clamp(num(st.ol[2]), 0, 4));
  }
  if (Array.isArray(st.cd) && st.cd.length === 2 && st.cd.every(Array.isArray)) {
    state.yel = st.cd[0].slice(0, 2).map(num);
    state.red = st.cd[1].slice(0, 2).map(num);
  }
  if (st.m === 'fk' && st.fk && typeof st.fk === 'object' && (state.mode === 'play' || state.mode === 'fk')) {
    const q = st.fk;
    if (state.mode !== 'fk') {
      state.mode = 'fk';
      state.charge = -1;
      $('#power').hidden = true;
      state.fk = { n: -1 };
      fkShowUI(true);
    }
    const fk = state.fk;
    if (q.n !== fk.n) {
      fk.myDive = null;
      fk.pending = false;
      fk.shot = null;
      net.shot = null;
      for (const p of all) p.dive = null;
    }
    fk.n = q.n;
    fk.tm = q.tm === 1 ? 1 : 0;
    fk.pen = !!q.pen;
    fk.ph = ['setup', 'aim', 'run', 'flight'].includes(q.ph) ? q.ph : 'setup';
    if (Array.isArray(q.O)) fkGeom(fk, num(q.O[0]), num(q.O[1]));
    if (Number.isInteger(q.kp) && q.kp >= 0 && q.kp < all.length) {
      fk.kp = q.kp;
      const kp = all[q.kp];
      if ((q.dv === -1 || q.dv === 0 || q.dv === 1) && !kp.dive) kp.dive = { s: q.dv, t: num(q.dt) };
    }
  }
  if (st.m === 'sp' && st.sp && typeof st.sp === 'object' && (state.mode === 'play' || state.mode === 'sp')) {
    const q = st.sp;
    if (state.mode !== 'sp') {
      state.mode = 'sp';
      state.charge = -1;
      $('#power').hidden = true;
      state.sp = { n: -1 };
      spShowUI(true);
    }
    const sp = state.sp;
    if (q.n !== sp.n) {
      sp.pending = false;
      sp.shot = null;
      net.shot = null;
    }
    sp.n = q.n;
    sp.tm = q.tm === 1 ? 1 : 0;
    sp.kind = SP_KINDS.includes(q.kind) ? q.kind : 'Free kick';
    sp.ph = ['setup', 'aim', 'run', 'flight'].includes(q.ph) ? q.ph : 'setup';
    if (Array.isArray(q.O) && q.O.length === 3) sp.O = new THREE.Vector3(num(q.O[0]), num(q.O[1]), num(q.O[2]));
    if (Array.isArray(q.L) && q.L.length === 2) {
      sp.L = new THREE.Vector3(num(q.L[0]), 0, num(q.L[1]));
      if (sp.L.lengthSq() < 1e-6) sp.L.set(1, 0, 0);
      sp.L.normalize();
    }
    if (Number.isInteger(q.tk) && q.tk >= 0 && q.tk < all.length) sp.tk = q.tk;
  }
  if (st.m === 'end' && state.mode !== 'end') {
    endMatch();
  }
}

export { netFollow, netReadInput, netSend, r2, sendEv };
