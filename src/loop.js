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
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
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
  offVisTick(dt);
  step(dt);
  render(dt);
  fadeStrokeTick(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
