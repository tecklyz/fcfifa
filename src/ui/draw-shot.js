import * as THREE from 'three';
import {
  $,
  BR,
  FL,
  FW,
  SPOT,
  camera,
  canvas,
  chooseDive,
  clamp,
  gkAct,
  gkHolding,
  guest,
  net,
  netSend,
  r2,
  secondHalf,
  sendEv,
  setFkKey,
  setSoKey,
  sfx,
  show,
  spStroke,
  state,
} from '../game.js';

/* ---------- Drag a line to take a penalty ---------- */
const drawCv = $('#drawCv'),
  dctx = drawCv.getContext('2d');
let stroke = null,
  strokeFade = 0,
  lastStroke = null;
function canDrag() {
  if (state.mode === 'sp') {
    const sp = state.sp;
    return !!sp && sp.ph === 'aim' && sp.tm === net.me && !sp.shot && !sp.pending;
  }
  if (state.mode === 'play') return !!gkHolding(net.me);
  const so = state.so,
    fk = state.fk;
  if (state.mode === 'fk') return !!fk && fk.ph === 'aim' && fk.tm === net.me && !fk.shot && !fk.pending;
  return state.mode === 'so' && so && so.ph === 'aim' && so.tm === net.me && !so.shot && !so.pending;
}
function drawStroke(pts, alpha) {
  const dpr = Math.min(devicePixelRatio, 2);
  if (drawCv.width !== Math.round(innerWidth * dpr)) {
    drawCv.width = Math.round(innerWidth * dpr);
    drawCv.height = Math.round(innerHeight * dpr);
  }
  dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dctx.clearRect(0, 0, innerWidth, innerHeight);
  if (!pts || pts.length < 2 || alpha <= 0) return;
  dctx.lineCap = 'round';
  dctx.lineJoin = 'round';
  for (const [w, c] of [
    [14, `rgba(255,224,102,${0.18 * alpha})`],
    [5, `rgba(255,224,102,${0.95 * alpha})`],
  ]) {
    dctx.lineWidth = w;
    dctx.strokeStyle = c;
    dctx.beginPath();
    dctx.moveTo(pts[0].x, pts[0].y);
    for (const q of pts) dctx.lineTo(q.x, q.y);
    dctx.stroke();
  }
  const q = pts[pts.length - 1];
  dctx.fillStyle = `rgba(255,224,102,${alpha})`;
  dctx.beginPath();
  dctx.arc(q.x, q.y, 7, 0, 7);
  dctx.fill();
}
canvas.addEventListener('pointerdown', (e) => {
  if (!canDrag()) return;
  e.preventDefault();
  sfx.init();
  stroke = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (_) {}
  strokeFade = 0;
  drawStroke(stroke, 1);
});
canvas.addEventListener('pointermove', (e) => {
  if (!stroke) return;
  const q = { x: e.clientX, y: e.clientY, t: performance.now() },
    l = stroke[stroke.length - 1];
  if (Math.hypot(q.x - l.x, q.y - l.y) >= 3) {
    stroke.push(q);
    drawStroke(stroke, 1);
  }
});
const endStroke = () => {
  if (!stroke) return;
  const st = stroke;
  stroke = null;
  lastStroke = st;
  strokeFade = 1;
  submitStroke(st);
};
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', () => {
  stroke = null;
  drawStroke(null, 0);
});
function submitStroke(st) {
  if (!canDrag()) return;
  if (state.mode === 'sp') {
    spStroke(st);
    return;
  }
  if (state.mode === 'play') {
    const q = st[st.length - 1],
      v = new THREE.Vector3((q.x / innerWidth) * 2 - 1, -(q.y / innerHeight) * 2 + 1, 0.5)
        .unproject(camera)
        .sub(camera.position)
        .normalize();
    if (v.y >= -1e-3) return;
    const P = camera.position.clone().addScaledVector(v, -camera.position.y / v.y);
    if (guest()) sendEv('d', r2(P.x), r2(P.z));
    else gkAct(net.me, null, P.x, P.z);
    return;
  }
  let len = 0;
  const cum = [0];
  for (let i = 1; i < st.length; i++) {
    len += Math.hypot(st[i].x - st[i - 1].x, st[i].y - st[i - 1].y);
    cum.push(len);
  }
  if (st.length < 3 || len < 40) {
    $('#soMsg').textContent = 'Drag a longer line from the ball toward the goal.';
    show('#soMsg', true);
    return;
  }
  // each point of the line sits on a slice of the run-up between the spot and the goal line, so the 3D path matches what you drew
  const fkm = state.mode === 'fk',
    G0 = fkm ? state.fk.O : new THREE.Vector3(SPOT, BR, 0),
    GA = fkm ? state.fk.A : new THREE.Vector3(1, 0, 0),
    GL = fkm ? state.fk.Lg : FL - SPOT;
  const raw = [],
    cam = camera.position;
  for (let i = 0; i < st.length; i++) {
    const u = cum[i] / len;
    const v = new THREE.Vector3((st[i].x / innerWidth) * 2 - 1, -(st[i].y / innerHeight) * 2 + 1, 0.5).unproject(
        camera,
      ),
      d = v.sub(cam).normalize(),
      den = d.dot(GA);
    if (den <= 1e-3) continue;
    const Q = G0.clone().addScaledVector(GA, u * GL);
    raw.push({ u, P: cam.clone().addScaledVector(d, Q.sub(cam).dot(GA) / den) });
  }
  if (raw.length < 2) return;
  const off = G0.clone().sub(raw[0].P),
    pts = [];
  for (let k = 0; k < 24; k++) {
    const u = k / 23;
    let j = 1;
    while (j < raw.length - 1 && raw[j].u < u) j++;
    const a = raw[j - 1],
      b = raw[j],
      f = b.u > a.u ? clamp((u - a.u) / (b.u - a.u), 0, 1) : 1,
      P = a.P.clone()
        .lerp(b.P, f)
        .addScaledVector(off, 1 - u);
    P.addScaledVector(GA, u * GL - P.clone().sub(G0).dot(GA));
    // a line drawn near the edge of the screen can point almost past the goal, kilometres away: keep it near the pitch
    // (the same limits as shots received online), or the ball would never arrive
    P.x = clamp(P.x, -FL - 2, FL + 2);
    P.y = clamp(P.y, BR, 9);
    P.z = fkm ? clamp(P.z, -FW, FW) : clamp(P.z, -16, 16);
    pts.push(P);
  }
  for (let r = 0; r < 2; r++)
    for (let k = 1; k < 23; k++) {
      pts[k].y = (pts[k - 1].y + pts[k].y * 2 + pts[k + 1].y) / 4;
      pts[k].z = (pts[k - 1].z + pts[k].z * 2 + pts[k + 1].z) / 4;
    }
  const dur = Math.max(0.06, (st[st.length - 1].t - st[0].t) / 1000),
    v = clamp(7 + (len / dur / innerHeight) * 13, 10, 34);
  if (v > 29) {
    const e = (v - 29) / 5,
      E = pts[23];
    E.y += Math.random() * 0.6 * e;
    E.z += (Math.random() - 0.5) * 0.6 * e;
  }
  const so = fkm ? state.fk : state.so;
  if (guest()) {
    setFkKey('');
    net.shotN = (net.shotN || 0) + 1;
    net.shot = { n: net.shotN, p: pts.flatMap((q) => [r2(q.x), r2(q.y), r2(q.z)]), v: r2(v) };
    so.pending = true;
    setSoKey('');
    netSend(true);
  } else so.shot = { pts, v };
}
function fadeStrokeTick(dt) {
  if (strokeFade > 0 && !stroke) {
    strokeFade = Math.max(0, strokeFade - dt * 1.4);
    drawStroke(lastStroke, strokeFade);
  }
}
document.querySelectorAll('#soDive button').forEach((b) => b.addEventListener('click', () => chooseDive(+b.dataset.s)));
$('#secondHalfBtn').onclick = () => secondHalf();

export { canDrag, fadeStrokeTick };
