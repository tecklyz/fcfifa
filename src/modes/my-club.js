import * as THREE from 'three';
import {
  BDO,
  bdoTag,
  shirtOf,
  FACE_VERSION,
  $,
  CAPT,
  CLUBS,
  CLUB_N,
  FORMATIONS,
  GKM,
  KM,
  ELITE_COST,
  ELITE_STAR,
  RANK_COST,
  RP_VAL,
  SK,
  TRAIN_FIB,
  TRAIN_MAX,
  allRound,
  animatePlayer,
  applyFormation,
  autoSkill,
  cardOf,
  cardBase,
  celebName,
  cardOvr,
  chip2,
  clubIdx,
  clubOf,
  drSave,
  draftInv,
  fmtShards,
  sellBtn,
  sellReset,
  sellWire,
  drawFormPrev,
  dropBody,
  esc,
  formIdx,
  heightOf,
  hexCss,
  lineups,
  lookFor,
  luNum,
  luSave,
  makeGhost,
  namedLook,
  namesClubs,
  nmOf,
  numberTex,
  ovrFor,
  ovrP,
  pickIdx,
  playOf,
  posClose,
  pskills,
  realReady,
  release,
  renderer,
  roleOfNum,
  scene,
  setMatchup,
  sfx,
  shirtN,
  show,
  slotNum,
  srcA,
  srcN,
  starterOvr,
  teams,
  toHome,
  toMenu,
  upg,
  upgKey,
  upgOf,
  upgSave,
  whenReal,
} from '../game.js';

/* ---------- My Club: the squad as player cards on a pitch; tap one card, then another, to swap them ---------- */
function posOf(f) {
  if (!f || f.role === 'GK') return 'GK';
  const z = f.z,
    w = Math.abs(z),
    sd = z < 0 ? 'R' : 'L';
  if (f.role === 'DEF') return w >= 24 ? sd + 'WB' : w >= 17 ? sd + 'B' : 'CB';
  if (f.role === 'MID')
    return w >= 17 ? (f.a > -17 ? sd + 'W' : sd + 'M') : f.a <= -25 ? 'CDM' : f.a >= -16 ? 'CAM' : 'CM';
  return w >= 15 ? sd + 'W' : 'ST';
}
const BENCH_POS = { 12: 'CB', 13: 'LB', 14: 'CM', 15: 'CM', 16: 'ST' };
function natPos(abbr, num, fi) {
  {
    const c = cardOf(num);
    if (c) return c.pos;
  }
  if (num === 1) return 'GK';
  if (num >= 12) return BENCH_POS[num] || 'CM';
  const T = { abbr },
    F = FORMATIONS[fi == null ? formIdx[0] : fi];
  const f = F.slots.find((f) => slotNum(T, F, f) === num);
  return f ? posOf(f) : 'CM';
}
const tierOf = (o) => (o >= 130 ? 'icon' : o >= 125 ? 'elite' : o >= 119 ? 'gold' : o >= 110 ? 'silver' : 'bronze');
function cardStats(abbr, num) {
  const o = ovrFor(abbr, num),
    r = roleOfNum(abbr, num);
  let h = 3;
  for (const ch of abbr + '#' + num) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const nz = (k) => ((h >>> (k * 4)) % 7) - 3;
  const P =
    r === 'GK'
      ? [
          ['DIV', 2],
          ['HAN', 0],
          ['KIC', -6],
          ['REF', 3],
          ['SPD', -10],
          ['POS', 1],
        ]
      : r === 'FWD'
        ? [
            ['PAC', 3],
            ['SHO', 4],
            ['PAS', -3],
            ['DRI', 3],
            ['DEF', -28],
            ['PHY', -2],
          ]
        : r === 'MID'
          ? [
              ['PAC', 0],
              ['SHO', -3],
              ['PAS', 4],
              ['DRI', 2],
              ['DEF', -9],
              ['PHY', -1],
            ]
          : [
              ['PAC', -2],
              ['SHO', -24],
              ['PAS', -5],
              ['DRI', -8],
              ['DEF', 4],
              ['PHY', 3],
            ];
  const u = upgOf(abbr, num),
    t = u ? Math.min(TRAIN_MAX, u.tr || 0) : 0,
    TR = r === 'GK' ? { DIV: 1, HAN: 1, KIC: 1, SPD: 1 } : { PAC: 1, SHO: 1, DEF: 1, PHY: 1 };
  const sty = playOf(srcA(abbr, num), srcN(num)).card;
  return P.map(([k, d], i) => [k, Math.max(40, Math.round(o + d + sty[i] + nz(i) / 3)) + (TR[k] ? t : 0)]);
}
// portraits: the player's own 3D model, rendered once by a small second renderer and kept as an image
let pr = null;
const prCache = new Map();
// the pictures are taken again once the real heads have loaded
whenReal(() => {
  prCache.clear();
  if (!$('#clubOv').hidden && draftInv.myClub) renderClub();
});
const PR_W = 210,
  PR_H = 252;
function prInit() {
  if (pr) return pr;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(PR_W * 2, PR_H * 2, false); // twice the size, then shrunk, for smooth hair edges
  r.outputEncoding = renderer.outputEncoding;
  r.toneMapping = renderer.toneMapping;
  r.toneMappingExposure = 1.15;
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0x3a4450, 0.65));
  const d = new THREE.DirectionalLight(0xffffff, 1.1);
  d.position.set(1.6, 3, 4);
  sc.add(d);
  const d2 = new THREE.DirectionalLight(0xcfe0ff, 0.6);
  d2.position.set(-3, 2, -2);
  sc.add(d2);
  const out = document.createElement('canvas');
  out.width = PR_W;
  out.height = PR_H;
  pr = { out, r, sc, cam: new THREE.PerspectiveCamera(26, PR_W / PR_H, 0.1, 20) };
  return pr;
}
function portrait(p, key) {
  if (prCache.has(key)) return prCache.get(key);
  const { out, r, sc, cam } = prInit(),
    m = p.mesh,
    par = m.parent,
    op = p.pos.clone(),
    of = p.facing,
    ov = p.vel.clone(),
    vis = m.visible;
  p.pos.set(0, 0, 0);
  p.facing = Math.PI / 2 - 0.28;
  p.vel.set(0, 0, 0);
  m.visible = true;
  const kA = p.kickAnim,
    cel = p.celeb,
    role = p.role;
  p.role = 'MID'; // keepers stand up straight too
  p.kickAnim = 0;
  p.celeb = null;
  try {
    animatePlayer(p, 1 / 60, false, null, 0);
  } catch (e) {}
  p.parts.head.rotation.set(-0.04, 0.06, 0); // look at the camera, not at the ball
  if (par) par.remove(m);
  sc.add(m);
  const h = heightOf(p);
  cam.position.set(0.2, 1.7 * h, 1.22);
  cam.lookAt(0, 1.61 * h, 0);
  r.render(sc, cam);
  // keep the compiled shaders when a stand-in's materials are freed, or every picture compiles them again
  for (const q of r.info.programs)
    if (!q.kept) {
      q.kept = true;
      q.usedTimes++;
    }
  const g = out.getContext('2d');
  g.clearRect(0, 0, PR_W, PR_H);
  g.imageSmoothingQuality = 'high';
  g.drawImage(r.domElement, 0, 0, PR_W, PR_H);
  const url = out.toDataURL('image/webp', 0.9);
  sc.remove(m);
  if (par) par.add(m);
  p.pos.copy(op);
  p.facing = of;
  p.vel.copy(ov);
  m.visible = vis;
  p.kickAnim = kA;
  p.celeb = cel;
  p.role = role;
  prCache.set(key, url);
  return url;
}
let clubAb = null,
  clubSel = null,
  clubSaved = null,
  clubMsg = '',
  clubChg = false;
function clubLoad() {
  const i = clubIdx(clubAb);
  pickIdx[0] = i;
  if (pickIdx[1] === i) pickIdx[1] = i ? 0 : 1;
  setMatchup(false);
  applyFormation(0);
}
function openClub() {
  toMenu();
  show('#menu', false);
  if (!clubSaved) clubSaved = [pickIdx[0], pickIdx[1]];
  clubSel = null;
  clubMsg = '';
  trPick = null;
  show('#clubOv', true);
  if (!draftInv.myClub) {
    renderStarter();
    $('#clubOv').scrollTop = 0;
    return;
  }
  clubAb = draftInv.myClub;
  clubLoad();
  renderClub();
  $('#clubOv').scrollTop = 0;
}
// first visit: pick one of the 13 clubs as your starter club (its 16 players and kit); drafted players then join it
function renderStarter() {
  const el = $('#clubBody'),
    L = CLUBS.slice(0, CLUB_N);
  const tOvr = (a) => {
    let t = 0;
    for (let n = 1; n <= 11; n++) t += starterOvr(a, n);
    return Math.round(t / 11);
  };
  el.innerHTML = `<div class="kick">My Club</div><h2 class="wcH">Pick your starter club</h2>
    <p class="sub">This becomes your own club: you start with its 16 players (rated 92–100) and its kit. Every player you pull in the Draft joins your club, and you build your lineup from all of them.</p>
    <div class="stGrid">${L.map((c) => {
      const o = tOvr(c.abbr);
      return `<button type="button" class="stPick" data-a="${c.abbr}"><span class="tOvr t-${tierOf(o)}"><small>OVR</small><b>${o}</b></span><span class="stNm">${chip2(c.abbr)}${esc(c.name)}</span></button>`;
    }).join('')}</div>
    <div class="wcBtns"><button class="ibtn" id="stBack" type="button">Back to menu</button></div>`;
  el.querySelectorAll('.stPick').forEach(
    (b) =>
      (b.onclick = () => {
        draftInv.myClub = b.dataset.a;
        drSave();
        clubAb = draftInv.myClub;
        clubSel = null;
        clubMsg = `Welcome to your club! You start with ${clubOf(clubAb).name}'s squad.`;
        clubLoad();
        renderClub();
        $('#clubOv').scrollTop = 0;
      }),
  );
  $('#stBack').onclick = () => {
    closeClub(false);
    toHome('');
  };
}
function closeClub(keep) {
  show('#clubOv', false);
  if (clubSaved) {
    if (!keep) {
      pickIdx[0] = clubSaved[0];
      pickIdx[1] = clubSaved[1];
    }
    clubSaved = null;
    setMatchup(!!keep);
    applyFormation(0);
    applyFormation(1);
  }
  clubSel = null;
}
function clubXI() {
  return teams[0].players.slice();
}
function clubBench() {
  return [12, 13, 14, 15, 16].map((d) => luNum(clubAb, d));
}
function clubPortrait(num) {
  const key = clubAb + '#' + num;
  if (prCache.has(key)) return prCache.get(key);
  const p = teams[0].players.find((q) => q.num === num);
  if (p) return portrait(p, key);
  const role = roleOfNum(clubAb, num) === 'GK' ? 'MID' : roleOfNum(clubAb, num),
    g = makeGhost(0, role, num, lookFor(teams[0], { num, role, T: teams[0] }));
  const u = portrait(g, key);
  scene.remove(g.mesh);
  release(g.lk);
  dropBody(g);
  return u;
}
/* 3D pictures for the Draft, shop and reward cards: a stand-in of the player in his own club's kit, drawn one at a time.
   A card shows the shirt until its picture is ready. */
const faceKey = (a, n) => 'card ' + a + '#' + n;
/* Ready-made pictures in public/cards, so a whole page of cards loads at once. Made by face-model/scripts/card-pictures.mjs.
   They are used only for the face version they were made with, and only while the player still has the same name. */
const CARDS = import.meta.env.BASE_URL + 'cards/',
  cardFile = (a, n) => a + '-' + n + '.webp';
let ready = {}; // 'club#number': name
const cardsLoaded = fetch(CARDS + 'index.json?v=' + FACE_VERSION)
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => {
    if (j && j.version === FACE_VERSION) ready = j.players;
  })
  .catch(() => {}); // no ready-made pictures: they are drawn here instead
const readyFace = (a, n) => (ready[a + '#' + n] === (nmOf(a, n) || '') ? CARDS + cardFile(a, n) + '?v=' + FACE_VERSION : '');
const cardFace = (a, n) => prCache.get(faceKey(a, n)) || readyFace(a, n);
// a ready-made picture that can't load is drawn here instead
addEventListener(
  'error',
  (e) => {
    const im = e.target,
      k = im && im.dataset && im.dataset.ready;
    if (!k) return;
    delete ready[k];
    delete im.dataset.ready;
    im.dataset.face = k;
    fillFaces();
  },
  true,
);
const kitOf = {};
function clubKit(a, gk) {
  const k = a + gk;
  if (kitOf[k]) return kitOf[k];
  const C = clubOf(a),
    h = C.home,
    src = gk ? GKM[0] : KM[0],
    c = document.createElement('canvas'),
    out = new Map();
  c.width = 256;
  c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = hexCss(h.body);
  g.fillRect(0, 0, 256, 32);
  if (h.stripe !== undefined) {
    g.fillStyle = hexCss(h.stripe);
    for (let i = 1; i < 10; i += 2) g.fillRect(i * 25.6, 0, 25.6, 32);
  }
  const col = gk
    ? { chest: C.gk || 0xd8f34a, sleeve: C.gk || 0xd8f34a, trim: 0x22252e }
    : { sleeve: h.sleeve ?? h.body, trim: h.trim };
  for (const part of ['chest', 'sleeve', 'trim']) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.72 });
    if (part === 'chest' && !gk) {
      m.map = new THREE.CanvasTexture(c);
      m.map.encoding = THREE.sRGBEncoding;
    } else m.color.setHex(col[part]).convertSRGBToLinear();
    m.userData.lin = true;
    m.skinning = true;
    if (!out.has(src[part])) out.set(src[part], m);
  }
  return (kitOf[k] = out);
}
function drawCardFace(a, n) {
  const role = n === 1 ? 'GK' : roleOfNum(a, n),
    T = { abbr: a, players: teams[0].players },
    C = clubOf(a),
    g = makeGhost(0, role, n, lookFor(T, { num: n, role, T })),
    kit = clubKit(a, role === 'GK');
  try {
    g.numM.map = role === 'GK' ? numberTex(shirtOf(a, n), a === BDO.abbr ? '#e8b93f' : '#14161c') : numberTex(shirtOf(a, n), C.home.num, C.home.numStroke);
    g.mesh.traverse((o) => {
      if (o.isMesh && kit.has(o.material)) o.material = kit.get(o.material);
    });
    g.T = T;
    g.mesh.scale.setScalar(heightOf(g));
    return portrait(g, faceKey(a, n));
  } finally {
    scene.remove(g.mesh);
    release(g.lk);
    dropBody(g);
    for (const m of new Set([g.lk.skinM, g.lk.faceM, g.lk.eyeM, g.lk.hairMesh.material])) m.dispose();
  }
}
let faceT = null;
const FACE_WORK = 45, // draw for about this long (ms), then let the screen update
  FACE_WAIT = 500; // show what is ready at least this often (ms)
function fillFaces() {
  if (faceT) return;
  let since = 0; // when the group being drawn was started
  const step = () => {
    faceT = null;
    const L = [...document.querySelectorAll('img[data-face]')];
    if (!L.length || !realReady()) return;
    const t0 = performance.now(),
      near = L.filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width && r.bottom > -200 && r.top < innerHeight + 300;
      }),
      faceNow = (e) => cardFace(...e.dataset.face.split('#')),
      isDone = (e) => prCache.has('card ' + e.dataset.face) || !!faceNow(e);
    since = since || t0;
    for (const e of near) {
      if (isDone(e)) continue;
      const [a, n] = e.dataset.face.split('#');
      try {
        drawCardFace(a, +n);
      } catch (err) {
        console.warn('Card picture failed for ' + e.dataset.face, err);
        prCache.set(faceKey(a, +n), '');
      }
      if (performance.now() - t0 > FACE_WORK) break;
    }
    // the cards on screen change together, not one by one
    if (near.every(isDone) || performance.now() - since > FACE_WAIT) {
      since = 0;
      for (const e of L.filter(isDone)) {
        const u = faceNow(e);
        delete e.dataset.face;
        if (u) {
          e.src = u;
          e.parentElement.classList.remove('shirt');
        }
      }
    }
    faceT = setTimeout(step, near.length ? 0 : 250); // cards further down wait until they are scrolled to
  };
  faceT = setTimeout(step, 0);
}
cardsLoaded.then(() => whenReal(fillFaces));
const nameOfN = (abbr, num) => nmOf(srcA(abbr, num), srcN(num));
function cardHTML(num, slotPos, k, extra = '') {
  const o = ovrFor(clubAb, num),
    np = natPos(clubAb, num),
    nm = nameOfN(clubAb, num),
    url = prCache.get(clubAb + '#' + num) || '',
    cd = cardOf(num);
  const off = !!slotPos && slotPos !== 'SUB' && !posClose(np, slotPos, o),
    oR = off ? Math.round(o * 0.8) : o;
  return `<button type="button" class="pc t-${tierOf(o)}${cd && cd.a === BDO.abbr ? ' bdo' : ''}${clubSel === k ? ' sel' : ''}" data-k="${k}" data-n="${num}" ${extra}>
    <span class="ovr${off ? ' oop' : ''}"${off ? ` title="Out of position: ${o} → ${oR}"` : ''}>${oR}</span><span class="pos">${np}</span>${chip2(srcA(clubAb, num))}${(() => {
      const u = upgOf(clubAb, num);
      return (
        (o >= 130 && u.el ? '<span class="rkP el">★</span>' : u.rk ? `<span class="rkP r${u.rk}">★${u.rk}</span>` : '') +
        (u.tr ? `<span class="trP2">T${Math.min(TRAIN_MAX, u.tr)}</span>` : '')
      );
    })()}
    <span class="ph">${url ? `<img alt="" src="${url}">` : '<i class="spin"></i>'}</span>
    <span class="nm${cd && cd.a === BDO.abbr && nm.length > 9 ? ' long' : ''}">${esc(nm || 'Number ' + shirtN(num))}</span><span class="no">${cd ? esc(bdoTag(cd.a, cd.n) || clubOf(cd.a).short || clubOf(cd.a).name) + ' · ' : ''}#${shirtN(num)}</span></button>${slotPos ? `<em class="slot${off ? ' off' : ''}">${slotPos}</em>` : ''}`;
}
function renderClub() {
  const el = $('#clubBody'),
    T = teams[0],
    F = FORMATIONS[formIdx[0]],
    xi = clubXI(),
    bench = clubBench(),
    C = clubOf(clubAb);
  const tOvr = Math.round(xi.reduce((s, p) => s + ovrP(p), 0) / xi.length);
  // lay the formation out in evenly spaced rows (one per line of the team) so cards never sit on top of each other
  const rowsA = [];
  for (const a of xi.map((p) => p.f.a).sort((u, v) => u - v))
    if (!rowsA.length || a - rowsA[rowsA.length - 1] > 3.5) rowsA.push(a);
  const rowOf = (a) => {
    let best = 0;
    rowsA.forEach((r, i) => {
      if (Math.abs(r - a) < Math.abs(rowsA[best] - a)) best = i;
    });
    return best;
  };
  const pitch = xi
    .map((p, i) => {
      const f = p.f,
        x = 50 - (f.z / 25) * 40,
        R = rowsA.length,
        y = 100 - ((rowOf(f.a) + 0.5) / R) * 100;
      return `<div class="slotW" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%">${cardHTML(p.num, posOf(f), 'xi:' + i)}</div>`;
    })
    .join('');
  const benchH = bench.map((n, k) => `<div class="benchW">${cardHTML(n, 'SUB', 'b:' + k)}</div>`).join('');
  const used = new Set([...xi.map((p) => p.num), ...bench]),
    res = clubReserves(used);
  const resH = res.length
    ? res.map((n) => `<div class="benchW">${cardHTML(n, '', 'r:' + n)}</div>`).join('')
    : '<p class="sub" style="margin:0">Players you pull in the Draft land here. Swap them into your lineup.</p>';
  let det =
    '<p class="sub">Tap a player to see his card. Tap a second player to swap them. Bench players can be swapped in too.</p>';
  const selNum = clubSel
    ? clubSel[0] === 'x'
      ? xi[+clubSel.split(':')[1]].num
      : clubSel[0] === 'r'
        ? +clubSel.split(':')[1]
        : bench[+clubSel.split(':')[1]]
    : null;
  if (selNum != null) {
    const st = cardStats(clubAb, selNum),
      r = roleOfNum(clubAb, selNum),
      sA = srcA(clubAb, selNum),
      sN = srcN(selNum),
      play = playOf(sA, sN),
      lk = namedLook(sA, sN),
      sk = r === 'GK' ? '—' : (SK[(pskills[sA] || {})[sN]] || SK[autoSkill(sA, sN, r)] || { name: '—' }).name,
      cd = cardOf(selNum);
    det = `<div class="pcBig">${cardHTML(selNum, '', 'big')}</div>
      <div class="pcInfo"><h3>${esc(nameOfN(clubAb, selNum) || 'Number ' + sN)}</h3><p class="sub">${esc(clubOf(sA).name)}${cd ? ' · Draft card' : ''} · #${shirtN(selNum)} · ${natPos(clubAb, selNum)} · OVR ${ovrFor(clubAb, selNum)}</p>
      <div class="pcStats">${st.map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
      <p class="sub" style="margin:8px 0 0">${play.name ? `Playstyle: <b>${play.name}</b> · ` : ''}${lk ? `Height: <b>${lk.cm} cm</b> · ` : ''}Skill move: <b>${esc(sk)}</b>${r === 'GK' ? '' : ` · Celebration: <b>${esc(celebName(sA, sN))}</b>`}${CAPT[clubAb] === selNum ? ' · <b>Captain</b>' : ''}</p>
      ${(() => {
        const line = allRound(natPos(clubAb, selNum), ovrFor(clubAb, selNum));
        return line
          ? `<p class="sub" style="margin:4px 0 0">Full OVR: he can play every <b>${line}</b> position.</p>`
          : '';
      })()}
      ${upgPanel(sA, sN, selNum)}
      ${(() => {
        if (clubSel[0] !== 'x') return '';
        const p = xi[+clubSel.split(':')[1]],
          sp = posOf(p.f),
          np = natPos(clubAb, selNum);
        return posClose(np, sp, ovrFor(clubAb, selNum))
          ? ''
          : `<p class="oopMsg">Out of position: he's a ${np} playing ${sp}, so he plays at 80% (${ovrFor(clubAb, selNum)} → ${Math.round(ovrFor(clubAb, selNum) * 0.8)}).</p>`;
      })()}
      <p class="sub" style="margin:4px 0 0">${r === 'GK' ? 'Keepers can only swap with keepers.' : 'Now tap another player to swap him in.'}</p></div>`;
  }
  const opts = namesClubs()
    .map(
      ([lbl, list]) =>
        `<optgroup label="${esc(lbl)}">${list.map((c) => `<option value="${c.abbr}"${c.abbr === clubAb ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`,
    )
    .join('');
  el.innerHTML = `<div class="clubHead"><div><div class="kick">My Club</div><h2 class="wcH">${chip2(clubAb)}Your club</h2></div>
      <div class="clubCur"><span title="Spare draft players for training">🏋️ <b>${trSpare(-1).reduce((s2, x) => s2 + (x.c.cnt || 1), 0)}</b> spare</span><span title="Rank-up points">⭐ <b>${draftInv.rp || 0}</b></span><span class="elite" title="Elite rank-up points: win a World Cup, Champions League or League">${ELITE_STAR} <b>${draftInv.erp || 0}</b></span></div>
      <div class="tOvr t-${tierOf(tOvr)}"><small>Team OVR</small><b>${tOvr}</b></div></div>
    <div class="clubBar"><span class="lbl">Starter club: <b>${esc(C.name)}</b></span><button type="button" class="ibtn" id="clubChange">${clubChg ? 'Tap again: your lineup resets' : 'Change starter club'}</button>
      <div class="seg" id="clubForm">${FORMATIONS.map((F2, i) => `<button type="button" data-i="${i}" aria-pressed="${i === formIdx[0]}">${F2.name}</button>`).join('')}</div></div>
    ${clubMsg ? `<p class="clubMsg">${esc(clubMsg)}</p>` : ''}
    <div class="clubCols"><div><div class="clubPitch" style="height:calc(${rowsA.length} * (var(--cw) * 1.383 + 30px))">${pitch}</div><div class="kick" style="margin:12px 0 4px">Bench</div><div class="clubBench">${benchH}</div>
      <div class="kick" style="margin:14px 0 4px">Reserves${draftInv.cards.length ? ` · ${draftInv.cards.length} draft card${draftInv.cards.length === 1 ? '' : 's'}` : ''}</div><div class="clubBench res">${resH}</div></div>
      <div class="clubDet">${det}</div></div>
    <div class="wcBtns"><button class="btn" id="clubPlay" type="button">Play with ${esc(C.short || C.name)}</button><button class="ibtn" id="clubReset" type="button">Reset lineup</button><button class="ibtn" id="clubBack" type="button">Back to menu</button></div>`;
  el.querySelectorAll('.pc[data-k]').forEach((b) => (b.onclick = () => clubTap(b.dataset.k)));
  if ($('#upTrain'))
    $('#upTrain').onclick = () => {
      const b = $('#upTrain');
      trPick = { k: b.dataset.k, num: +b.dataset.n, sel: {} };
      renderClub();
    };
  el.querySelectorAll('.trP').forEach(
    (b) =>
      (b.onclick = () => {
        const i = +b.dataset.i;
        trPick.sel[i] = (trPick.sel[i] || 0) + 1;
        renderClub();
      }),
  );
  el.querySelectorAll('.trM').forEach(
    (b) =>
      (b.onclick = () => {
        const i = +b.dataset.i;
        trPick.sel[i] = Math.max(0, (trPick.sel[i] || 0) - 1);
        renderClub();
      }),
  );
  if ($('#trCancel'))
    $('#trCancel').onclick = () => {
      trPick = null;
      renderClub();
    };
  if ($('#trGo')) $('#trGo').onclick = trConfirm;
  if ($('#trAuto'))
    $('#trAuto').onclick = () => {
      const u = upgOf(clubAb, trPick.num),
        need = TRAIN_FIB[Math.min(TRAIN_MAX, u.tr || 0)];
      let left = need;
      trPick.sel = {};
      for (const x of trSpare(trPick.num).sort((x, y) => cardOvr(x.num) - cardOvr(y.num))) {
        if (left <= 0) break;
        const t = Math.min(left, x.c.cnt || 1);
        trPick.sel[x.i] = t;
        left -= t;
      }
      renderClub();
    };
  if ($('#upRank')) $('#upRank').onclick = () => upgDo('rk', +$('#upRank').dataset.n);
  sellWire(el, renderClub, (v, nm) => {
    clubSel = null;
    clubMsg = `Sold ${nm} for 💠 ${fmtShards(v)}.`;
    renderClub();
  });
  if ($('#upFeed'))
    $('#upFeed').onclick = () => {
      const n = +$('#upFeed').dataset.n,
        c = cardOf(n);
      if (!c) return;
      const v = RP_VAL[cardBase(c)] || 20;
      if ((c.cnt || 1) > 1) c.cnt--;
      else c.gone = true;
      draftInv.rp = (draftInv.rp || 0) + v;
      drSave();
      clubSel = null;
      clubMsg = `Converted into ${v} rank-up points.`;
      renderClub();
    };
  $('#clubChange').onclick = () => {
    if (!clubChg) {
      clubChg = true;
      renderClub();
      return;
    }
    clubChg = false;
    delete lineups[clubAb];
    luSave();
    draftInv.myClub = null;
    drSave();
    clubSel = null;
    renderStarter();
  };
  el.querySelectorAll('#clubForm button').forEach(
    (b) =>
      (b.onclick = () => {
        formIdx[0] = +b.dataset.i;
        try {
          localStorage.setItem('f11-forms', JSON.stringify(formIdx));
        } catch (e) {}
        applyFormation(0);
        drawFormPrev();
        clubSel = null;
        renderClub();
      }),
  );
  $('#clubReset').onclick = () => {
    delete lineups[clubAb];
    luSave();
    clubSel = null;
    clubMsg = 'Lineup reset to the default.';
    applyFormation(0);
    renderClub();
  };
  $('#clubBack').onclick = () => {
    closeClub(false);
    toHome('');
  };
  $('#clubPlay').onclick = () => {
    closeClub(true);
    toHome('');
    const b = document.querySelector('.mode[data-mode=ai]');
    if (b) b.click();
  };
  clubFill();
}
// draw any missing portraits a few at a time so the screen opens straight away
let clubFillT = null;
function clubFill() {
  clearTimeout(clubFillT);
  const used = new Set([...clubXI().map((p) => p.num), ...clubBench()]),
    want = [...used, ...clubReserves(used)].filter((n) => !prCache.has(clubAb + '#' + n));
  if (!want.length || $('#clubOv').hidden) return;
  clubFillT = setTimeout(() => {
    if ($('#clubOv').hidden) return;
    const n = want[0];
    try {
      clubPortrait(n);
    } catch (e) {
      prCache.set(clubAb + '#' + n, '');
    }
    document.querySelectorAll(`#clubBody .pc[data-n="${n}"] .ph`).forEach((ph) => {
      const u = prCache.get(clubAb + '#' + n);
      ph.innerHTML = u ? `<img alt="" src="${u}">` : '';
    });
    clubFill();
  }, 20);
}
let trPick = null; // {k, need, sel:{cardIndex:count}}
const trSpare = (exNum) =>
  draftInv.cards
    .map((c, i) => ({ c, i, num: 100 + i }))
    .filter(
      (x) => !x.c.gone && x.num !== exNum && !Object.values(lineups).some((L) => Object.values(L).includes(x.num)),
    );
function upgPanel(a, n, num) {
  const u = upgOf(clubAb, num),
    o = ovrFor(clubAb, num),
    rc = RANK_COST[u.rk || 0],
    rp = draftInv.rp || 0,
    k = upgKey(clubAb, num),
    tl = Math.min(TRAIN_MAX, u.tr || 0),
    need = TRAIN_FIB[tl],
    gk = roleOfNum(a, n) === 'GK';
  const stars = [0, 1, 2, 3, 4].map((i) => `<i class="${i < (u.rk || 0) ? 'on' : ''}">★</i>`).join('') + (o >= 130 ? '<i class="el">★</i>' : '');
  const rank = u.rk || 0,
    erp = draftInv.erp || 0,
    elite = o === 129 && rank >= 5; // only the elite rank is left
  const spare = trSpare(num),
    have = spare.reduce((s2, x) => s2 + (x.c.cnt || 1), 0);
  const cd = cardOf(num),
    inLine = cd && Object.values(lineups).some((L) => Object.values(L).includes(num));
  const boosts = gk
    ? ['Diving', 'Rush', 'High balls', 'Throws']
    : ['Stamina', 'Speed', 'Shooting', 'Physical', 'Defending'];
  let pick = '';
  if (trPick && trPick.k === k) {
    const tot = Object.values(trPick.sel).reduce((s2, v) => s2 + v, 0);
    pick = `<div class="trPick"><p class="sub" style="margin:0 0 6px">Pick <b>${need}</b> spare player${need === 1 ? '' : 's'} to use up. They leave your club for good. <b>${tot}/${need}</b> picked.</p>
      <div class="trList">${spare
        .sort((x, y) => cardOvr(x.num) - cardOvr(y.num))
        .map((x) => {
          const v = trPick.sel[x.i] || 0,
            nm = nmOf(x.c.a, x.c.n);
          return `<div class="trItem${v ? ' on' : ''}"><span class="o">${cardOvr(x.num)}</span><span class="t">${esc(nm || '#' + x.c.n)} <small>${esc(bdoTag(x.c.a, x.c.n) || clubOf(x.c.a).short || clubOf(x.c.a).name)} · ${x.c.pos}${(x.c.cnt || 1) > 1 ? ` · you have ${x.c.cnt}` : ''}</small></span>
          <button type="button" class="ibtn trM" data-i="${x.i}"${v ? '' : ' disabled'}>−</button><b>${v}</b><button type="button" class="ibtn trP" data-i="${x.i}"${v >= (x.c.cnt || 1) || tot >= need ? ' disabled' : ''}>+</button></div>`;
        })
        .join('')}</div>
      <div class="trBtns"><button type="button" class="ibtn" id="trAuto">Pick the lowest</button><button type="button" class="ibtn" id="trCancel">Cancel</button><button type="button" class="btn" id="trGo"${tot === need ? '' : ' disabled'}>Train to level ${tl + 1}</button></div></div>`;
  }
  return `<div class="upg"><div class="upRow tr"><div><b>Training</b> <span class="sub">level ${tl}/${TRAIN_MAX}</span>
        <div class="trBar"><i style="width:${((tl / TRAIN_MAX) * 100).toFixed(1)}%"></i></div>
        <div class="sub trBoost">${tl ? `+${tl} ${boosts.join(', ')}` : `Boosts ${boosts.join(', ').toLowerCase()} (not OVR)`}</div></div>
      <button type="button" class="ibtn" id="upTrain" data-k="${k}" data-n="${num}"${tl >= TRAIN_MAX || have < need ? ' disabled' : ''}>${tl >= TRAIN_MAX ? 'Fully trained' : `Train · uses ${need} player${need === 1 ? '' : 's'}`}</button></div>
    ${tl < TRAIN_MAX && have < need && !pick ? `<p class="sub" style="margin:-2px 0 0;font-size:12px">You have ${have} spare draft player${have === 1 ? '' : 's'}; level ${tl + 1} needs ${need}.</p>` : ''}${pick}
    <div class="upRow"><div><b>Rank</b> <span class="sub">${u.rk || 0}/5</span><div class="upStars">${stars}</div></div>
      <button type="button" class="ibtn${elite ? ' elite' : ''}" id="upRank" data-n="${num}"${o >= 130 || (elite ? erp < ELITE_COST : rank >= 5 || rp < rc) ? ' disabled' : ''}>${o >= 130 ? 'Max OVR' : elite ? `Elite rank up to 130 · ${ELITE_STAR} ${ELITE_COST}` : rank >= 5 ? 'Max rank' : `Rank up +1 OVR · ⭐ ${rc}`}</button></div>
    ${elite && erp < ELITE_COST ? `<p class="sub" style="margin:-2px 0 0;font-size:12px">You have ${erp} ${ELITE_STAR} elite points. Win a World Cup, Champions League or League to get 100.</p>` : ''}
    ${cd && !inLine ? `<button type="button" class="ibtn" id="upFeed" data-n="${num}">Convert this card into ⭐ ${RP_VAL[cardBase(cd)] || 20} rank-up points${(cd.cnt || 1) > 1 ? ` (you have ${cd.cnt})` : ''}</button>` : ''}${cd ? sellBtn(num - 100) : ''}</div>`;
}
function upgDo(kind, num) {
  const k = upgKey(clubAb, num),
    u = (upg[k] = upg[k] || { tr: 0, rk: 0 }),
    o = ovrFor(clubAb, num);
  if (kind === 'rk') {
    if (o >= 130) return;
    if ((u.rk || 0) >= 5) {
      if (o !== 129 || (draftInv.erp || 0) < ELITE_COST) return;
      draftInv.erp -= ELITE_COST;
      u.el = 1;
      clubMsg = `Elite rank up: OVR ${o} → ${ovrFor(clubAb, num)}!`;
    } else {
      const c = RANK_COST[u.rk || 0];
      if ((draftInv.rp || 0) < c) return;
      draftInv.rp -= c;
      u.rk = (u.rk || 0) + 1;
      clubMsg = `Ranked up to rank ${u.rk}: OVR ${o} → ${ovrFor(clubAb, num)}.`;
    }
  }
  upgSave();
  drSave();
  try {
    sfx.init();
    sfx.kick(0.4);
  } catch (e) {}
  renderClub();
}
function trConfirm() {
  const P = trPick;
  if (!P) return;
  const u = (upg[P.k] = upg[P.k] || { tr: 0, rk: 0 }),
    tl = Math.min(TRAIN_MAX, u.tr || 0),
    need = TRAIN_FIB[tl];
  const tot = Object.values(P.sel).reduce((s2, v) => s2 + v, 0);
  if (tot !== need || tl >= TRAIN_MAX) return;
  for (const [i, v] of Object.entries(P.sel)) {
    const c = draftInv.cards[+i];
    if (!c || !v) continue;
    c.cnt = (c.cnt || 1) - v;
    if (c.cnt <= 0) {
      c.cnt = 1;
      c.gone = true;
    }
  }
  u.tr = tl + 1;
  upgSave();
  drSave();
  trPick = null;
  clubMsg = `Training level ${u.tr}: +${u.tr} to every trained stat.`;
  try {
    sfx.init();
    sfx.kick(0.4);
  } catch (e) {}
  renderClub();
}
function clubReserves(used) {
  const own = [];
  for (let n = 1; n <= 16; n++) if (!used.has(n)) own.push(n);
  const cards = draftInv.cards
    .map((c, i) => 100 + i)
    .filter((n) => !used.has(n) && !cardOf(n).gone)
    .sort((x, y) => ovrFor(clubAb, y) - ovrFor(clubAb, x));
  return [...own, ...cards];
}
function clubTap(k) {
  if (k === 'big') return;
  sellReset();
  clubChg = false;
  trPick = null;
  if (!clubSel || clubSel === k) {
    clubSel = clubSel === k ? null : k;
    clubMsg = '';
    renderClub();
    return;
  }
  const T = teams[0],
    F = FORMATIONS[formIdx[0]],
    xi = clubXI();
  if (clubSel[0] === 'r' && k[0] === 'r') {
    clubSel = k;
    clubMsg = '';
    renderClub();
    return;
  }
  const dOf = (key) => (key[0] === 'x' ? slotNum(T, F, xi[+key.split(':')[1]].f) : 12 + +key.split(':')[1]);
  let d1, d2, n1, n2;
  if (clubSel[0] === 'r' || k[0] === 'r') {
    const rk = clubSel[0] === 'r' ? clubSel : k,
      sk = rk === clubSel ? k : clubSel;
    n1 = +rk.split(':')[1];
    d2 = dOf(sk);
    n2 = luNum(clubAb, d2);
    d1 = null;
  } else {
    d1 = dOf(clubSel);
    d2 = dOf(k);
    n1 = luNum(clubAb, d1);
    n2 = luNum(clubAb, d2);
  }
  const gk1 = roleOfNum(clubAb, n1) === 'GK' || d1 === 1,
    gk2 = roleOfNum(clubAb, n2) === 'GK' || d2 === 1;
  if (gk1 !== gk2 || (d1 == null && (d2 === 1) !== (roleOfNum(clubAb, n1) === 'GK'))) {
    clubMsg = 'Keepers can only swap with keepers.';
    clubSel = k;
    renderClub();
    return;
  }
  const L = (lineups[clubAb] = lineups[clubAb] || {});
  if (d1 != null) L[d1] = n2;
  L[d2] = n1;
  for (const key of Object.keys(L)) if (+key === L[key]) delete L[key];
  if (!Object.keys(L).length) delete lineups[clubAb];
  luSave();
  clubSel = null;
  const lab = (n) => {
    const nm = nameOfN(clubAb, n);
    return nm || '#' + shirtN(n) + (cardOf(n) ? ' ' + (clubOf(cardOf(n).a).short || '') : '');
  };
  clubMsg = `Swapped ${lab(n1)} and ${lab(n2)}.`;
  applyFormation(0);
  renderClub();
}

export { cardFace, cardFile, drawCardFace, fillFaces, BENCH_POS, natPos, openClub, posOf, renderClub, tierOf };
