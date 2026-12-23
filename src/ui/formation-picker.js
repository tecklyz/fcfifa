import {
  $,
  CLUB_N,
  FL,
  FORMATIONS,
  FW,
  MENT_PUSH,
  applyFormation,
  buildStadSeg,
  formIdx,
  hexCss,
  homeMode,
  ment,
  mentWeight,
  offsideOn,
  pickIdx,
  placeFormation,
  setMatchup,
  setOffsideOn,
  slotNum,
  state,
  teams,
  slotZ,
} from '../game.js';

/* ---------- Formation picker ---------- */
function buildFormSeg(si) {
  const el = $('#formSeg' + si);
  el.innerHTML = FORMATIONS.map(
    (F, i) => `<button type="button" data-i="${i}" aria-pressed="${i === formIdx[si]}">${F.name}</button>`,
  ).join('');
  el.querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => {
      formIdx[si] = +b.dataset.i;
      applyFormation(si);
      setMatchup();
      if (state.mode === 'menu') placeFormation();
    }),
  );
}
function drawFormPrev() {
  const cv = $('#formPrev');
  if (!cv) return;
  for (const si of [0, 1])
    document
      .querySelectorAll('#formSeg' + si + ' button')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.i === formIdx[si])));
  const g = cv.getContext('2d'),
    w = cv.width,
    h = cv.height,
    pad = 12,
    X = (x) => pad + ((x + FL) / (2 * FL)) * (w - 2 * pad),
    Z = (z) => pad + ((z + FW) / (2 * FW)) * (h - 2 * pad);
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#1f5a29';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.4)';
  g.lineWidth = 2;
  g.strokeRect(X(-FL), Z(-FW), X(FL) - X(-FL), Z(FW) - Z(-FW));
  g.beginPath();
  g.moveTo(X(0), Z(-FW));
  g.lineTo(X(0), Z(FW));
  g.stroke();
  g.beginPath();
  g.arc(X(0), Z(0), X(7) - X(0), 0, 7);
  g.stroke();
  g.strokeRect(X(-FL), Z(-15), X(-FL + 13) - X(-FL), Z(15) - Z(-15));
  g.strokeRect(X(FL - 13), Z(-15), X(FL) - X(FL - 13), Z(15) - Z(-15));
  const solo = homeMode === 'pvp';
  g.font = '700 14px "Saira Condensed","Arial Narrow",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [0, 1].forEach((ti) => {
    if (ti === 1 && solo) return;
    const T = teams[ti],
      k = T.kitDef,
      dir = ti ? -1 : 1;
    if (!k) return;
    for (const f of FORMATIONS[formIdx[ti]].slots) {
      const x = X((f.a + MENT_PUSH[ment[ti]] * mentWeight(ti, f.role, f.z) * 0.8) * dir),
        y = Z(slotZ(f, dir)),
        gk = f.role === 'GK';
      g.fillStyle = hexCss(gk ? T.gk : k.body);
      g.beginPath();
      g.arc(x, y, 12, 0, 7);
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(7,11,20,.75)';
      g.stroke();
      g.fillStyle = gk ? '#14161c' : k.num;
      g.fillText(String(slotNum(T, FORMATIONS[formIdx[ti]], f)), x, y + 1);
    }
    g.fillStyle = 'rgba(238,243,234,.85)';
    g.font = '700 15px "Saira Condensed","Arial Narrow",sans-serif';
    g.fillText(`${T.abbr} · ${FORMATIONS[formIdx[ti]].name}`, ti ? X(FL / 2) : X(-FL / 2), Z(-FW) + 12);
    g.font = '700 14px "Saira Condensed","Arial Narrow",sans-serif';
  });
}
document.querySelectorAll('.side').forEach((el) => {
  const si = +el.dataset.side;
  el.querySelectorAll('.arw').forEach((b) =>
    b.addEventListener('click', () => {
      let i = pickIdx[si];
      do {
        i = (i + +b.dataset.d + CLUB_N) % CLUB_N;
      } while (i === pickIdx[1 - si]);
      pickIdx[si] = i;
      setMatchup();
    }),
  );
});
buildFormSeg(0);
buildFormSeg(1);
buildStadSeg();
function syncOffSeg() {
  document
    .querySelectorAll('#offSeg button')
    .forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'on') === offsideOn)));
}
document.querySelectorAll('#offSeg button').forEach((b) =>
  b.addEventListener('click', () => {
    setOffsideOn(b.dataset.v === 'on');
    try {
      localStorage.setItem('fcfifa-offside', offsideOn ? 'on' : 'off');
    } catch (e) {}
    syncOffSeg();
  }),
);
syncOffSeg();

export { drawFormPrev };
