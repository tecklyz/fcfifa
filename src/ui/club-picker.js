import {
  $,
  CLUBS,
  CLUB_N,
  GKM,
  KM,
  clashScore,
  drawFormPrev,
  drawKit,
  fixNums,
  formIdx,
  hexCss,
  net,
  numberTex,
  pickGK,
  shirtN,
  state,
  teams,
  updateCaptains,
} from '../game.js';

function seg(id, keyName, parse) {
  for (const b of document.querySelectorAll(id + ' button'))
    b.addEventListener('click', () => {
      for (const o of document.querySelectorAll(id + ' button')) o.setAttribute('aria-pressed', o === b);
      state[keyName] = parse(b.dataset.v);
    });
}
seg('#diffSeg', 'diff', (v) => v);
seg('#lenSeg', 'matchLen', Number);

/* ---------- Club picker ---------- */
const pickIdx = [0, 1];
try {
  const sv = JSON.parse(localStorage.getItem('f5-clubs') || 'null');
  if (Array.isArray(sv) && sv.every((i) => Number.isInteger(i) && i >= 0 && i < CLUB_N) && sv[0] !== sv[1]) {
    pickIdx[0] = sv[0];
    pickIdx[1] = sv[1];
  }
} catch (e) {}
function drawShirt(cv, k, num) {
  const g = cv.getContext('2d');
  g.setTransform(2, 0, 0, 2, 0, 0);
  g.clearRect(0, 0, 120, 110);
  const body = new Path2D(
    'M40 8 L20 15 L3 38 L18 50 L28 40 L28 102 L92 102 L92 40 L102 50 L117 38 L100 15 L80 8 Q60 24 40 8 Z',
  );
  g.save();
  g.clip(body);
  g.fillStyle = hexCss(k.body);
  g.fillRect(0, 0, 120, 110);
  if (k.stripe !== undefined) {
    g.fillStyle = hexCss(k.stripe);
    const w = 64 / 7;
    for (let i = 1; i < 7; i += 2) g.fillRect(28 + i * w, 0, w, 110);
    for (const x of [3, 102]) g.fillRect(x, 0, 15, 110);
  }
  if (k.sleeve !== undefined) {
    g.fillStyle = hexCss(k.sleeve);
    g.beginPath();
    g.moveTo(20, 15);
    g.lineTo(3, 38);
    g.lineTo(18, 50);
    g.lineTo(31, 36);
    g.lineTo(31, 12);
    g.fill();
    g.beginPath();
    g.moveTo(100, 15);
    g.lineTo(117, 38);
    g.lineTo(102, 50);
    g.lineTo(89, 36);
    g.lineTo(89, 12);
    g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.14)';
  g.fillRect(28, 92, 64, 10);
  g.restore();
  g.strokeStyle = hexCss(k.trim);
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(40, 8);
  g.quadraticCurveTo(60, 24, 80, 8);
  g.stroke();
  g.strokeStyle = 'rgba(238,243,234,.35)';
  g.lineWidth = 1.2;
  g.stroke(body);
  g.font = '800 40px "Saira Condensed","Arial Narrow",Impact,sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (k.numStroke) {
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.strokeStyle = k.numStroke;
    g.strokeText(num, 60, 62);
  }
  g.fillStyle = k.num;
  g.fillText(num, 60, 62);
}
function setC(mat, hex) {
  mat.color.setHex(hex).convertSRGBToLinear();
  mat.userData.lin = true;
}
function setMatchup(save = true) {
  const H = CLUBS[pickIdx[0]],
    A = CLUBS[pickIdx[1]];
  const hk = H.home,
    useAway = clashScore(hk, A.home) < 140 && clashScore(hk, A.away) > clashScore(hk, A.home),
    ak = useAway ? A.away : A.home;
  const gk0 = pickGK([hk, ak]),
    gk1 = pickGK([hk, ak], gk0);
  [
    [H, hk, gk0],
    [A, ak, gk1],
  ].forEach(([C, k, gk], ti) => {
    const T = teams[ti];
    Object.assign(T, { name: C.short, full: C.name, abbr: C.abbr, kitDef: k, gk, css: hexCss(k.body) });
    fixNums(ti);
    drawKit(ti, k);
    const M = KM[ti];
    setC(M.sleeve, k.sleeve ?? k.body);
    setC(M.trim, k.trim);
    setC(M.short, k.shorts);
    setC(M.sock, k.socks);
    setC(M.sole, k.trim);
    setC(GKM[ti].chest, gk);
    setC(GKM[ti].sock, gk);
    for (const p of T.players)
      p.numM.map = p.role === 'GK' ? numberTex(shirtN(p.num), '#14161c') : numberTex(shirtN(p.num), k.num, k.numStroke);
    document.documentElement.style.setProperty(ti ? '--away' : '--home', T.css);
  });
  $('#homeAb').textContent = H.abbr;
  $('#awayAb').textContent = A.abbr;
  $('#endHome').textContent = H.short;
  $('#endAway').textContent = A.short;
  $('#kitNote').textContent = useAway ? `${A.short} wear their change kit to avoid a colour clash.` : '';
  document.querySelectorAll('.side').forEach((el) => {
    const si = +el.dataset.side,
      C = CLUBS[pickIdx[si]];
    el.querySelector('.nm').textContent = C.name;
    drawShirt(el.querySelector('.shirt'), si ? ak : hk, si ? '10' : '9');
    el.querySelector('.dots').innerHTML = CLUBS.slice(0, CLUB_N)
      .map((_, i) => `<i class="${i === pickIdx[si] ? 'on' : ''}"></i>`)
      .join('');
  });
  if (save && !net.on)
    try {
      localStorage.setItem('f5-clubs', JSON.stringify(pickIdx));
      localStorage.setItem('f11-forms', JSON.stringify(formIdx));
    } catch (e) {}
  updateCaptains();
  drawFormPrev();
}

export { drawShirt, pickIdx, setMatchup };
