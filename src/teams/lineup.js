import {
  FORMATIONS,
  formIdx,
  lookFor,
  luNum,
  numberTex,
  setLook,
  shirtN,
  slotNum,
  teams,
  updateCaptains,
} from '../game.js';

function fixNums(ti) {
  const T = teams[ti],
    F = FORMATIONS[formIdx[ti]];
  T.players.forEach((p) => {
    if (p.f) p.num = luNum(T.abbr, slotNum(T, F, p.f));
  });
}
function applyFormation(ti) {
  const F = FORMATIONS[formIdx[ti]];
  teams[ti].players.forEach((p, i) => {
    const f = F.slots[i];
    if (!f) return;
    p.f = f;
    p.role = f.role;
    p.num = luNum(teams[ti].abbr, slotNum(teams[ti], F, f));
    {
      const K = teams[ti].kitDef;
      if (K && p.numM && typeof numberTex === 'function')
        p.numM.map =
          p.role === 'GK' ? numberTex(shirtN(p.num), '#14161c') : numberTex(shirtN(p.num), K.num, K.numStroke);
    }
    if (typeof setLook === 'function') setLook(p, lookFor(teams[ti], p));
  });
  if (typeof updateCaptains === 'function') updateCaptains();
}
const fwdOrder = (T) =>
  T.players.filter((p) => p.role !== 'GK' && !p.off).sort((a, b) => b.f.a - a.f.a || Math.abs(a.f.z) - Math.abs(b.f.z));
// Designated set-piece takers: shooting free kicks and penalties (and the first kick of a shootout)
const TAKER = { MUN: 7, RMA: 7, NAS: 7, JUV: 7, MCI: 9, MIA: 10, BAR: 10, TEC: 7 };
const setPieceTaker = (T) => {
  const n = TAKER[T.abbr];
  return (n && T.players.find((p) => p.num === n && !p.off && p.role !== 'GK')) || fwdOrder(T)[0];
};
const striker = (T) => fwdOrder(T)[0];

export { applyFormation, fixNums, fwdOrder, setPieceTaker, striker };
