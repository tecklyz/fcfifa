import {
  $,
  actionLob,
  actionPass,
  chalTeam,
  challenge,
  chooseDive,
  doDive,
  doSlide,
  doStepover,
  doTrick,
  endReplay,
  endTrophy,
  gkRush,
  guest,
  homeMode,
  joy,
  keys,
  keysOn,
  manualSwitch,
  net,
  openSubs,
  padLight,
  pause,
  releaseCharge,
  secondHalf,
  setKeysOn,
  setKnobKey,
  setTouchSprint,
  sfx,
  show,
  spKeyAct,
  startCharge,
  startMatch,
  state,
  troph,
} from '../game.js';

/* ---------- Input wiring ---------- */
const GAME_KEYS = new Set([
  'KeyF',
  'KeyB',
  'Digit1',
  'Numpad1',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyJ',
  'KeyK',
  'KeyL',
  'KeyQ',
  'KeyZ',
  'KeyE',
  'KeyR',
]);
const typing = (e) =>
  !!(
    e.target &&
    e.target.closest &&
    e.target.closest('input:not([type=range]):not([type=checkbox]), textarea, select')
  );
addEventListener('keydown', (e) => {
  if (typing(e)) return;
  if (GAME_KEYS.has(e.code) && state.mode === 'play') e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  padLight(e.code, true);
  if (state.mode === 'trophy') {
    if (troph && troph.t > 1.5) endTrophy();
    return;
  }
  if (
    e.code === 'KeyC' &&
    ['play', 'replay', 'sp', 'fk'].includes(state.mode) &&
    !(state.replay && state.replay.review)
  ) {
    challenge(chalTeam());
    return;
  }
  if (state.mode === 'replay') {
    if (!guest() || (state.replay && state.replay.review)) endReplay();
    return;
  }
  if (state.mode === 'sp') {
    if (e.code === 'KeyJ' || e.code === 'Space') {
      e.preventDefault();
      spKeyAct('near');
    } else if (e.code === 'KeyE' || e.code === 'KeyK') spKeyAct('far');
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    pause(state.mode === 'play');
    return;
  }
  if (e.code === 'KeyH') {
    setKeysOn(!keysOn);
    try {
      localStorage.setItem('fcfifa-keys', keysOn ? 'on' : 'off');
    } catch (_) {}
    return;
  }
  if (state.mode === 'half' && !net.on && $('#subOv').hidden && (e.code === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    secondHalf();
    return;
  }
  if (state.mode === 'so' || state.mode === 'fk') {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') chooseDive(-1);
    else if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'KeyW' || e.code === 'ArrowUp') chooseDive(0);
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') chooseDive(1);
    return;
  }
  if (
    state.mode === 'menu' &&
    e.code === 'Enter' &&
    (homeMode === 'ai' || homeMode === 'pens') &&
    !net.searching &&
    document.activeElement === document.body
  ) {
    startMatch(homeMode === 'pens');
    return;
  }
  if (e.code === 'KeyJ' || e.code === 'Space') actionPass();
  else if (e.code === 'KeyK') startCharge();
  else if (e.code === 'KeyQ') doStepover();
  else if (e.code === 'KeyB') openSubs();
  else if (e.code === 'Digit1' || e.code === 'Numpad1') doTrick();
  else if (e.code === 'KeyF') doDive();
  else if (e.code === 'KeyR') gkRush();
  else if (e.code === 'KeyE') actionLob();
  else if (e.code === 'KeyZ') doSlide();
  else if (e.code === 'KeyL') manualSwitch();
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  padLight(e.code, false);
  if (e.code === 'KeyK') releaseCharge();
});
addEventListener('blur', () => {
  for (const k in keys) {
    keys[k] = false;
    padLight(k, false);
  }
});

const coarse = matchMedia('(pointer:coarse)').matches;
let touchOn = false;
function enableTouch() {
  touchOn = true;
  document.body.classList.add('touchUI');
  if (state.mode === 'so') return;
  show('#touch', true);
  document.querySelector('.keys').hidden = true;
}
if (coarse) enableTouch();
addEventListener(
  'touchstart',
  () => {
    if ($('#touch').hidden) enableTouch();
  },
  { once: true, passive: true },
);
const zone = $('#joyZone'),
  joyEl = $('#joy'),
  knob = $('#knob');
let joyId = null,
  jx = 0,
  jy = 0;
zone.addEventListener('pointerdown', (e) => {
  if ($('#touch').classList.contains('drawing')) return;
  joyId = e.pointerId;
  zone.setPointerCapture(e.pointerId);
  const r = zone.getBoundingClientRect();
  jx = e.clientX;
  jy = e.clientY;
  joyEl.style.left = e.clientX - r.left + 'px';
  joyEl.style.top = e.clientY - r.top + 'px';
  knob.style.transform = '';
});
zone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyId) return;
  let dx = e.clientX - jx,
    dy = e.clientY - jy;
  const m = Math.hypot(dx, dy),
    R = 50;
  if (m > R) {
    dx *= R / m;
    dy *= R / m;
  }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  joy.x = dx / R;
  joy.y = -dy / R;
});
const joyEnd = (e) => {
  if (e.pointerId !== joyId) return;
  joyId = null;
  joy.x = joy.y = 0;
  knob.style.transform = '';
  setKnobKey('');
};
zone.addEventListener('pointerup', joyEnd);
zone.addEventListener('pointercancel', joyEnd);
for (const b of document.querySelectorAll('#pads .pb')) {
  const act = b.dataset.act;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.classList.add('held');
    b.setPointerCapture(e.pointerId);
    sfx.init();
    if (act === 'pass') actionPass();
    else if (act === 'shoot') startCharge();
    else if (act === 'switch') manualSwitch();
    else if (act === 'skill') doStepover();
    else if (act === 'trick') doTrick();
    else if (act === 'slide') doSlide();
    else if (act === 'lob') actionLob();
    else if (act === 'rush') gkRush();
    else if (act === 'sprint') setTouchSprint(true);
  });
  const up = () => {
    b.classList.remove('held');
    if (act === 'shoot') releaseCharge();
    if (act === 'sprint') setTouchSprint(false);
  };
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
}

// setters: other modules can read these variables but only this module can assign them
export function setJoyId(v) {
  return (joyId = v);
}

export { joyId, knob, touchOn };
