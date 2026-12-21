import {
  $,
  FW,
  SK,
  all,
  ball,
  banner,
  clamp,
  comm,
  commEv,
  ctrls,
  esc,
  evPush,
  fixNums,
  guest,
  human,
  idA,
  idN,
  lerp,
  lookFor,
  luNum,
  makePlayer,
  net,
  netSend,
  nmOf,
  numberTex,
  ovrFor,
  ovrP,
  ovrQ,
  pname,
  roleOfNum,
  scene,
  sendEv,
  setLook,
  sfx,
  shirtN,
  show,
  sigMove,
  srcA,
  srcN,
  state,
  tagOf,
  teams,
  trK,
  updateCaptains,
  varLabel,
} from '../game.js';

/* ---------- Stamina and substitutions ---------- */
// Players tire as they run (sprinting most), and below about half stamina they slow down. Tecklyz tire the slowest.
// Each team has five on the bench (12 to 16) and five changes: you press Sub (B) for your most tired player, the AI makes its own.
const stamMul = (p) =>
  (p.isRef ? 1 : (0.93 + 0.11 * ovrQ(p)) * (1 + 0.07 * trK(p))) *
  (p.role === 'GK' || p.stam == null ? 1 : 0.78 + 0.22 * clamp(p.stam / 0.55, 0, 1));
function stamTick(dt) {
  if (!state.matchLen || state.pensOnly) return;
  const len = state.matchLen;
  for (const p of all) {
    if (p.off || p.role === 'GK') continue;
    if (p.stam == null) p.stam = 1;
    const fr = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 9.5),
      mult = (p.T.abbr === 'TEC' ? 0.45 : 1) * (1 - 0.45 * trK(p));
    p.stam = Math.max(0.05, p.stam - ((0.4 + 1.45 * fr * fr) * mult * dt) / len);
  }
  // the AI's own changes, from the second half on
  state.subT = (state.subT || 0) - dt;
  if (state.subT > 0) return;
  state.subT = 1;
  for (const ti of [0, 1]) {
    if (human[ti] || !state.subsLeft || state.subsLeft[ti] <= 0) continue;
    if (state.clock < len * 0.5 && !state.et) continue;
    if (state.clock - (state.lastSub[ti] ?? -99) < len * 0.07) continue;
    const c = teams[ti].players
      .filter((q) => !q.off && q.role !== 'GK' && q.stam < 0.6 && ball.owner !== q && !q.trick)
      .sort((a, b) => a.stam - b.stam)[0];
    if (c && Math.random() < 0.5) doSub(ti, c);
  }
}
function makeBench(ti) {
  const T = teams[ti || 0];
  return [12, 13, 14, 15, 16].map((d) => {
    const num = luNum(T.abbr, d),
      r0 = roleOfNum(T.abbr, num),
      role = r0 === 'GK' ? 'MID' : r0;
    return { num, role, used: false, look: lookFor(T, { num, role, T }) };
  });
}
function restoreSquads() {
  for (const ti of [0, 1]) {
    const T = teams[ti];
    if (!T.kitDef) continue;
    fixNums(ti);
    for (const p of T.players) {
      p.stam = 1;
      p.numM.map =
        p.role === 'GK'
          ? numberTex(shirtN(p.num), '#14161c')
          : numberTex(shirtN(p.num), T.kitDef.num, T.kitDef.numStroke);
    }
  }
  updateCaptains();
}
function subLabel() {
  const b = $('#subBtn');
  if (!b) return;
  const n = state.subsLeft ? state.subsLeft[net.me] : 5;
  b.textContent = `Sub (B) · ${n}`;
  b.disabled = n <= 0;
  b.hidden = !!state.pensOnly;
}
function swapIn(p, num, look) {
  const T = p.T;
  p.num = num;
  p.stam = 1;
  p.yc = 0;
  p.feet = false;
  p.trick = null;
  p.trickT = 0;
  p.numM.map = numberTex(shirtN(num), T.kitDef.num, T.kitDef.numStroke);
  setLook(p, look);
  if (ctrls[p.team] === p && p.team === net.me) $('#ctrlNum').textContent = tagOf(p);
}
function doSub(ti, out, pickK, now) {
  const B = state.bench && state.bench[ti];
  if (!B || !out || out.off || out.role === 'GK' || out.team !== ti || state.subsLeft[ti] <= 0) return false;
  if ((state.subQ || []).some((q) => q.out === out) || (state.subC && state.subC.p === out)) return false;
  let k =
    Number.isInteger(pickK) && B[pickK] && !B[pickK].used ? pickK : B.findIndex((b) => !b.used && b.role === out.role);
  if (k < 0) k = B.findIndex((b) => !b.used);
  if (k < 0) return false;
  const b = B[k];
  b.used = true;
  state.subsLeft[ti]--;
  state.lastSub[ti] = state.clock;
  if (now || state.mode === 'half' || state.mode === 'end') {
    performSub(ti, out, b);
    return true;
  }
  state.subQ = state.subQ || [];
  state.subQ.push({ ti, out, b });
  banner(
    'Substitution ready',
    `${teams[ti].name}: #${shirtN(out.num)} off · #${shirtN(b.num)} on at the next stoppage`,
    ti === 0 ? 'h' : 'a',
    2,
  );
  subLabel();
  if (net.on && net.host) netSend(true);
  return true;
}
function performSub(ti, out, b, quiet) {
  const offNum = shirtN(out.num),
    offName = pname(out);
  try {
    state.retired.push({
      t: ti,
      abbr: idA(out),
      n: idN(out),
      nm: offName,
      role: out.role,
      st: Object.assign({}, out.st),
    });
  } catch (e) {}
  swapIn(out, b.num, b.look);
  state.subLog.push([all.indexOf(out), b.num, b.look]);
  out.st = { g: 0, a: 0, sh: 0, tk: 0, sv: 0, sk: 0, fo: 0, y: 0, r: 0 };
  evPush({ ty: 'sub', t: ti, off: offNum, offNm: offName, on: shirtN(b.num), onNm: pname(out) });
  if (!quiet)
    banner(
      'Substitution',
      `${teams[ti].name}: #${offNum}${offName ? ' ' + offName : ''} off · ${tagOf(out)} on`,
      ti === 0 ? 'h' : 'a',
      2.2,
    );
  commEv('sub', { t: ti, off: offNum, offName, p: all.indexOf(out) });
  subLabel();
  if (net.on && net.host) netSend(true);
  return true;
}
/* The change happens at the next dead ball (set piece, free kick, penalty or kick-off):
   play stops, the player coming off walks to the touchline, the two share a high five and swap. */
const SUBC_T = 3.4;
function deadBallNow() {
  const m = state.mode;
  if (m === 'sp') return !!state.sp && (state.sp.ph === 'setup' || state.sp.ph === 'aim');
  if (m === 'fk') return !!state.fk && (state.fk.ph === 'setup' || state.fk.ph === 'aim');
  return (
    m === 'play' &&
    state.goalTimer <= 0 &&
    !!state.koLock &&
    Math.hypot(ball.pos.x, ball.pos.z) < 1.5 &&
    ball.vel.lengthSq() < 0.5
  );
}
function subRefund(q) {
  if (q && q.b) {
    q.b.used = false;
    state.subsLeft[q.ti]++;
    subLabel();
  }
}
function flushSubs() {
  for (const q of state.subQ || []) {
    if (q.out && !q.out.off) performSub(q.ti, q.out, q.b);
    else subRefund(q);
  }
  state.subQ = [];
}
function subQTick() {
  if (guest() || state.subC || !state.subQ || !state.subQ.length || !deadBallNow()) return;
  const q = state.subQ.shift();
  if (!q.out || q.out.off) {
    subRefund(q);
    return;
  }
  startSubC(q);
}
function makeGhost(ti, role, num, look) {
  const T = teams[ti],
    g = makePlayer(ti, { role, a: 0, z: 0, num });
  T.players.pop();
  all.pop();
  g.numM.map = numberTex(shirtN(num), T.kitDef.num, T.kitDef.numStroke);
  setLook(g, look);
  return g;
}
function startSubC(q) {
  const p = q.out,
    x = 0;
  const g = makeGhost(q.ti, p.role, q.b.num, q.b.look);
  state.subC = { q, p, g, t: 0, prev: state.mode, x, ti: q.ti, home: p.pos.clone(), homeF: p.facing, slap: false };
  state.mode = 'subc';
  state.charge = -1;
  $('#power').hidden = true;
  for (const o of all) o.vel.set(0, 0, 0);
  ball.vel.set(0, 0, 0);
  subcPose(state.subC, 0, true);
  banner(
    'Substitution',
    `${teams[q.ti].name}: #${shirtN(p.num)} off · #${shirtN(q.b.num)} on`,
    q.ti === 0 ? 'h' : 'a',
    1,
  );
  commEv('sub', { t: q.ti, off: shirtN(p.num), offName: pname(p), p: all.indexOf(p) });
  if (net.on && net.host) netSend(true);
}
function subcPose(S, dt, host) {
  S.t += dt;
  const t = S.t,
    p = S.p,
    g = S.g,
    x = S.x,
    ease = (u) => u * u * (3 - 2 * u);
  let pz, gz, mv;
  if (t < 1.1) {
    const u = ease(clamp(t / 1.1, 0, 1));
    pz = lerp(FW - 4.2, FW - 0.42, u);
    gz = lerp(FW + 2.8, FW + 0.42, u);
    mv = 3.2 * (1 - u * 0.6);
  } else if (t < 1.9) {
    pz = FW - 0.42;
    gz = FW + 0.42;
    mv = 0;
  } else {
    const u = clamp((t - 1.9) / 1.4, 0, 1);
    pz = lerp(FW - 0.42, FW + 3.6, u);
    gz = lerp(FW + 0.42, FW - 3.6, u);
    mv = 2.9;
  }
  const h = t < 1.12 ? 0 : t < 1.38 ? (t - 1.12) / 0.26 : t < 1.66 ? 1 : t < 1.9 ? 1 - (t - 1.66) / 0.24 : 0;
  p.hi5 = h;
  g.hi5 = h;
  if (!S.slap && t >= 1.42) {
    S.slap = true;
    try {
      sfx.kick(0.45);
    } catch (e) {}
  }
  if (host) {
    p.pos.set(x + 0.3, 0, pz);
    p.facing = Math.PI / 2;
    p.vel.set(0, 0, mv);
  }
  g.pos.set(x - 0.3, 0, gz);
  g.facing = -Math.PI / 2;
  g.vel.set(0, 0, -mv);
}
function subcStep(dt) {
  const S = state.subC;
  if (!S) {
    state.mode = 'play';
    return;
  }
  subcPose(S, dt, true);
  if (S.t >= SUBC_T) subCEnd(false);
}
function subCEnd(abort) {
  const S = state.subC;
  if (!S) return;
  state.subC = null;
  scene.remove(S.g.mesh);
  S.p.hi5 = 0;
  if (abort || guest()) return;
  performSub(S.ti, S.p, S.q.b, true);
  S.p.pos.copy(S.home);
  S.p.vel.set(0, 0, 0);
  S.p.facing = S.homeF;
  state.mode = S.prev;
  if (net.on && net.host) netSend(true);
}
function guestSubC(p, ti, num, look, t) {
  const g = makeGhost(ti, p.role, num, look);
  state.subC = { p, g, t, x: 0, ti, slap: t > 1.42, guest: true };
}

// a change chosen on the Substitutions screen (the guest's goes to the host)
function chosenSub(ti, outIdx, k) {
  if (state.pensOnly) return false;
  if (guest() && ti === net.me) {
    sendEv('sub', outIdx, k);
    return true;
  }
  const out = all[outIdx];
  return doSub(ti, out, k);
}
/* Substitutions screen: pick who comes off and who comes on. Pauses the game when playing on your own. */
const subSel = { out: -1, k: -1 };
function openSubs() {
  if (state.pensOnly || !['play', 'sp', 'fk', 'half'].includes(state.mode) || !state.bench) return;
  if (!net.on && state.mode !== 'half') {
    state.subPrev = state.mode;
    state.mode = 'pause';
    state.charge = -1;
    $('#power').hidden = true;
    comm.stop();
  }
  const ti = net.me,
    mine = teams[ti].players.filter((q) => !q.off && q.role !== 'GK').sort((a, b) => a.stam - b.stam);
  subSel.out = mine[0] ? all.indexOf(mine[0]) : -1;
  subSel.k = -1;
  $('#subMsg').textContent = '';
  renderSubs();
  show('#subOv', true);
}
function closeSubs() {
  show('#subOv', false);
  if (state.mode === 'pause' && state.subPrev) {
    state.mode = state.subPrev;
  }
  state.subPrev = null;
}
function renderSubs() {
  const ti = net.me,
    T = teams[ti],
    B = (state.bench && state.bench[ti]) || [],
    left = state.subsLeft ? state.subsLeft[ti] : 0;
  $('#subLeft').textContent = `${left} left`;
  const out = all[subSel.out];
  if (subSel.k < 0 || !B[subSel.k] || B[subSel.k].used) {
    subSel.k = out ? B.findIndex((b) => !b.used && b.role === out.role) : -1;
    if (subSel.k < 0) subSel.k = B.findIndex((b) => !b.used);
  }
  const col = (v) => (v < 0.35 ? '#ff6b5b' : v < 0.6 ? '#ffd36b' : '#3ddc84');
  const pitch = $('#subPitch');
  pitch.textContent = '';
  for (const q of T.players.filter((q) => q.role !== 'GK').sort((a, b) => a.num - b.num)) {
    const b = document.createElement('button'),
      i = all.indexOf(q),
      v = clamp(q.stam ?? 1, 0, 1),
      n = pname(q);
    const qd = (state.subQ || []).some((z) => z.out === q);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(i === subSel.out));
    b.disabled = !!q.off || left <= 0 || qd;
    b.innerHTML = `<b>#${shirtN(q.num)}</b><span>${n ? esc(n) + ' ' : ''}<small>${q.role === 'DEF' ? 'Defender' : q.role === 'MID' ? 'Midfielder' : 'Forward'} · ${ovrP(q)}${q.off ? ' · sent off' : qd ? ' · coming off at the next stoppage' : ''}</small></span><span class="sb" title="Stamina ${Math.round(v * 100)}%"><i style="width:${Math.round(v * 100)}%;background:${col(v)}"></i></span>`;
    b.onclick = () => {
      subSel.out = i;
      renderSubs();
    };
    pitch.append(b);
  }
  const bench = $('#subBench');
  bench.textContent = '';
  B.forEach((x, k) => {
    const b = document.createElement('button'),
      n = nmOf(srcA(T.abbr, x.num), srcN(x.num));
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(k === subSel.k));
    b.disabled = x.used || left <= 0;
    b.innerHTML = `<b>#${shirtN(x.num)}</b><span>${n ? esc(n) + ' ' : ''}<small>${x.role === 'DEF' ? 'Defender' : x.role === 'MID' ? 'Midfielder' : 'Forward'} · ${ovrFor(T.abbr, x.num, x.role)}${(state.subQ || []).some((z) => z.b === x) ? ' · warming up' : x.used ? ' · already on' : ''}</small></span><small>${x.used ? '' : 'Fresh'}</small>`;
    b.onclick = () => {
      subSel.k = k;
      renderSubs();
    };
    bench.append(b);
  });
  const ok = left > 0 && out && !out.off && subSel.k >= 0 && B[subSel.k] && !B[subSel.k].used;
  $('#subGo').disabled = !ok;
  $('#subGo').textContent = ok ? `#${shirtN(out.num)} off, #${shirtN(B[subSel.k].num)} on` : 'Make the change';
  if (left <= 0) $('#subMsg').textContent = 'All five substitutions used.';
}
$('#subGo').onclick = () => {
  const ti = net.me,
    out = all[subSel.out],
    B = state.bench[ti],
    x = B[subSel.k];
  if (!out || !x) return;
  const offNum = shirtN(out.num),
    onNum = shirtN(x.num);
  if (guest()) {
    chosenSub(ti, subSel.out, subSel.k);
    x.used = true;
    state.subsLeft[ti] = Math.max(0, state.subsLeft[ti] - 1);
  } else if (!doSub(ti, out, subSel.k)) return;
  $('#subMsg').textContent =
    state.mode === 'half' || (state.subPrev == null && state.mode === 'half')
      ? `Done: #${offNum} off, #${onNum} on.`
      : `#${onNum} is ready. #${offNum} comes off at the next stoppage.`;
  const mine = teams[ti].players.filter((q) => !q.off && q.role !== 'GK' && q.num < 12).sort((a, b) => a.stam - b.stam);
  subSel.out = mine[0] ? all.indexOf(mine[0]) : -1;
  subSel.k = -1;
  renderSubs();
  subLabel();
};
$('#subDone').onclick = closeSubs;
$('#halfSubBtn').onclick = () => openSubs();
// online: the guest copies the host's changes
function subApply(list) {
  state.subApplied = state.subApplied || 0;
  if (list.length < state.subApplied) state.subApplied = 0;
  for (let i = state.subApplied; i < list.length; i++) {
    const e = list[i];
    if (!Array.isArray(e)) continue;
    const p = all[e[0]],
      n = +e[1],
      L = e[2] || {};
    if (!p || !(n >= 12 && n <= 16) || p.role === 'GK') continue;
    const look = {
      style: ['short', 'buzz', 'full'].includes(L.style) ? L.style : 'short',
      hair: Number.isFinite(L.hair) ? L.hair : 0x222222,
      skin: Number.isFinite(L.skin) ? L.skin : 0xc08a5c,
      noBeard: true,
    };
    swapIn(p, n, look);
  }
  state.subApplied = list.length;
}
function skillLabel() {
  const c = ctrls[net.me],
    b = $('#skillBtn');
  if (!b || !c) return;
  const n = SK[sigMove(c)].name,
    bb = b.querySelector('b');
  if (bb.textContent !== n) bb.textContent = n;
}
function stamHud() {
  try {
    varLabel();
  } catch (e) {}
  try {
    skillLabel();
    const c = ctrls[net.me],
      o = $('#ctrlOvr'),
      v = c ? String(ovrP(c)) : '';
    if (o.textContent !== v) o.textContent = v;
  } catch (e) {}
  const c = ctrls[net.me],
    el = $('#stam');
  if (!el || !c) return;
  const v = c.role === 'GK' ? 1 : clamp(c.stam ?? 1, 0, 1),
    i = el.firstChild;
  const w = Math.round(v * 100) + '%';
  if (i.style.width !== w) {
    i.style.width = w;
    i.style.background = v < 0.35 ? '#ff6b5b' : v < 0.6 ? '#ffd36b' : '#3ddc84';
  }
}

export {
  chosenSub,
  closeSubs,
  flushSubs,
  guestSubC,
  makeBench,
  makeGhost,
  openSubs,
  restoreSquads,
  stamHud,
  stamMul,
  stamTick,
  subApply,
  subCEnd,
  subLabel,
  subQTick,
  subcPose,
  subcStep,
};
