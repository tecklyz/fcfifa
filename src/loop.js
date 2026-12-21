import {
  BR,
  ball,
  camera,
  comm,
  fadeStrokeTick,
  offVisTick,
  placeFormation,
  render,
  renderer,
  scene,
  setHud,
  sfx,
  stamHud,
  step,
} from './game.js';

function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

scene.traverse((o) => {
  const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
  for (const mt of ms) {
    if (mt.userData.lin) continue;
    mt.userData.lin = true;
    if (mt.color) mt.color.convertSRGBToLinear();
  }
});
placeFormation(0);
ball.pos.set(0, BR, 0);
setHud(false);
let last = performance.now();
// an error in one frame is logged once and the game carries on
const seenErrors = new Set();
function safely(fn, dt) {
  try {
    fn(dt);
  } catch (e) {
    const k = String(e && e.stack);
    if (seenErrors.has(k)) return;
    seenErrors.add(k);
    console.error(e);
  }
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // the first frame's time can be earlier than `last`
  last = now;
  try {
    sfx.crowdTick(dt);
  } catch (e) {}
  try {
    comm.tick(dt);
  } catch (e) {}
  try {
    stamHud();
  } catch (e) {}
  safely(offVisTick, dt);
  safely(step, dt);
  safely(render, dt);
  safely(fadeStrokeTick, dt);
}
requestAnimationFrame(loop);
