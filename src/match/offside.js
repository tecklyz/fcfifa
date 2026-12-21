import * as THREE from 'three';
import { FL, FW, all, ball, banner, clamp, commEv, dxz, restart, scene, state, tagOf, teams } from '../game.js';

/* ---------- Offside ---------- */
// Judged when a teammate plays the ball; called only if a player who was offside then gets involved (touches it or plays it).
let offsideOn = true;
try {
  offsideOn = localStorage.getItem('fcfifa-offside') !== 'off';
} catch (e) {}
const offVis = { t: 0, a: 0, b: 0, lines: [] };
for (const c of [0x5fd3ff, 0xff4a3d]) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, FW * 2),
    new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  m.visible = false;
  scene.add(m);
  offVis.lines.push(m);
}
function showOffLines(a, b, t = 3.2) {
  offVis.t = t;
  offVis.a = a;
  offVis.b = b;
  offVis.lines[0].position.x = a;
  offVis.lines[1].position.x = b;
  for (const m of offVis.lines) m.visible = true;
}
function offVisTick(dt) {
  if (offVis.t > 0) {
    offVis.t -= dt;
    if (offVis.t <= 0) for (const m of offVis.lines) m.visible = false;
  }
}
// position (along team ti's attacking direction) of the second-last opponent
function offLineA(ti) {
  const dir = teams[ti].dir,
    as = teams[1 - ti].players
      .filter((o) => !o.off)
      .map((o) => o.pos.x * dir)
      .sort((a, b) => b - a);
  return as.length > 1 ? as[1] : 0;
}
function offsideSnap(p) {
  state.offs = null;
  if (!offsideOn || state.pensOnly || (state.mode !== 'play' && state.mode !== 'sp') || !p) return;
  const ti = p.team,
    dir = teams[ti].dir,
    line = Math.max(offLineA(ti), ball.pos.x * dir, 0),
    set = new Map();
  for (const q of teams[ti].players) {
    if (q === p || q.off || q.role === 'GK') continue;
    if (q.pos.x * dir > line + 0.35) set.set(q, { x: q.pos.x, z: q.pos.z });
  }
  if (set.size) state.offs = { ti, set, line: line * dir };
}
function offsideHit(p) {
  const o = state.offs;
  if (!o || !o.set.has(p) || state.mode !== 'play' || state.goalTimer > 0) return false;
  const at = o.set.get(p);
  state.offs = null;
  state.offN = state.offN || [0, 0];
  state.offN[p.team]++;
  state.lastOff = {
    att: p.team,
    x: clamp(at.x, -FL + 1, FL - 1),
    z: clamp(at.z, -FW + 1, FW - 1),
    time: state.time,
    done: false,
  };
  ball.owner = null;
  ball.vel.set(0, 0, 0);
  showOffLines(o.line, at.x);
  restart(1 - p.team, clamp(at.x, -FL + 1, FL - 1), clamp(at.z, -FW + 1, FW - 1), 'Free kick');
  commEv('offside', { p: all.indexOf(p) });
  banner('Offside', `${tagOf(p)} · ${teams[p.team].name} · free kick to ${teams[1 - p.team].name}`, 'l', 2.4);
  return true;
}
function offsideWatch() {
  const o = state.offs;
  if (!o) return;
  if (state.lastTouch !== o.ti || state.goalTimer > 0) {
    state.offs = null;
    return;
  }
  for (const [q] of o.set) {
    if (q.off) continue;
    if (ball.owner === q || (dxz(q.pos, ball.pos) < 1.1 && ball.pos.y < 2.2)) {
      offsideHit(q);
      return;
    }
  }
}

// setters: other modules can read these variables but only this module can assign them
export function setOffsideOn(v) {
  return (offsideOn = v);
}

export { offLineA, offVis, offVisTick, offsideHit, offsideOn, offsideSnap, offsideWatch, showOffLines };
