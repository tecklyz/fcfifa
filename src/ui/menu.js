import {
  $,
  MENTS,
  MENT_SHORT,
  chalTeam,
  challenge,
  closeSubs,
  drawFormPrev,
  findMatch,
  h2hFinish,
  h2hPlaying,
  h2hQuit,
  homeMode,
  lgCancel,
  lgFinish,
  lgPlaying,
  ment,
  net,
  netAbort,
  numTexCache,
  openSubs,
  pause,
  setHomeView,
  setMatchup,
  sfx,
  startMatch,
  state,
  toHome,
  toMenu,
  uclCancel,
  uclFinish,
  uclPlaying,
  wcCancel,
  wcFinish,
  wcPlaying,
} from '../game.js';

function buildMentSeg(id, si) {
  const el = $(id);
  el.innerHTML = MENT_SHORT.map(
    (t, i) =>
      `<button type="button" data-i="${i}" title="${MENTS[i]}" aria-label="${MENTS[i]}" aria-pressed="${i === ment[si]}">${t}</button>`,
  ).join('');
  el.querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => {
      ment[si] = +b.dataset.i;
      syncMent();
      try {
        if (!net.on) localStorage.setItem('fcfifa-ment', JSON.stringify(ment));
      } catch (e) {}
      drawFormPrev();
    }),
  );
}
function syncMent() {
  for (const [id, si] of [
    ['#mentSeg0', 0],
    ['#mentSeg1', 1],
    ['#mentSegP', net.me],
  ])
    document
      .querySelectorAll(id + ' button')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.i === ment[si])));
}
buildMentSeg('#mentSeg0', 0);
buildMentSeg('#mentSeg1', 1);
buildMentSeg('#mentSegP', 0);
setMatchup();
if (document.fonts && document.fonts.ready)
  document.fonts.ready
    .then(() => {
      for (const k in numTexCache) delete numTexCache[k];
      setMatchup();
    })
    .catch(() => {});
$('#startBtn').onclick = () => {
  if (homeMode === 'pvp') findMatch();
  else startMatch(homeMode === 'pens');
};
$('#againBtn').onclick = () => {
  if (h2hPlaying) {
    h2hFinish(false);
    return;
  }
  if (lgPlaying) {
    lgFinish(false);
    return;
  }
  if (wcPlaying) {
    wcFinish(false);
    return;
  }
  if (uclPlaying) {
    uclFinish(false);
    return;
  }
  if (net.on) {
    netAbort('');
    setHomeView('pvp');
  } else startMatch(!!state.pensOnly);
};
$('#menuBtn').onclick = () => {
  if (h2hPlaying) {
    h2hFinish(true);
    return;
  }
  if (lgPlaying) {
    lgFinish(true);
    return;
  }
  if (wcPlaying) {
    wcFinish(true);
    return;
  }
  if (uclPlaying) {
    uclFinish(true);
    return;
  }
  if (net.on) netAbort('');
  else {
    toMenu();
    setHomeView(state.pensOnly ? 'pens' : 'ai');
  }
};
addEventListener(
  'keydown',
  (e) => {
    if ($('#subOv').hidden) return;
    if (e.code === 'Escape' || e.code === 'KeyB') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeSubs();
    }
  },
  true,
);
$('#subBtn').onclick = (e) => {
  e.currentTarget.blur();
  openSubs();
};
$('#varBtn').onclick = (e) => {
  e.currentTarget.blur();
  challenge(chalTeam());
};
$('#resumeBtn').onclick = () => pause(false);
$('#quitBtn').onclick = () => {
  if (h2hPlaying) h2hQuit();
  if (lgPlaying) lgCancel();
  if (wcPlaying) wcCancel();
  if (uclPlaying) uclCancel();
  toHome('');
};
$('#pauseBtn').onclick = () => pause(state.mode === 'play');
$('#muteBtn').onclick = () => {
  sfx.init();
  sfx.setMuted(!sfx.muted);
  $('#muteBtn').textContent = sfx.muted ? 'Sound off' : 'Sound on';
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(true);
});

export { syncMent };
