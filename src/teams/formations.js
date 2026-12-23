import { FL } from '../game.js';

// Formations: a = distance along your attacking axis (own half is negative), z = across the pitch (negative = the team's right side)
const mkF = (name, lines) => {
  const slots = [{ role: 'GK', a: -FL + 2, z: 0, num: 1 }];
  for (const [role, a, zs, nums] of lines)
    zs.forEach((z, i) => slots.push({ role, a: Array.isArray(a) ? a[i] : a, z, num: nums[i] }));
  return { name, slots };
};
const FORMATIONS = [
  mkF('4-4-2', [
    ['DEF', -36, [-21, -7, 7, 21], [2, 5, 4, 3]],
    ['MID', [-19, -22, -22, -19], [-22, -7, 7, 22], [7, 8, 6, 11]],
    ['FWD', -6, [-6, 6], [9, 10]],
  ]),
  mkF('4-3-3', [
    ['DEF', -36, [-21, -7, 7, 21], [2, 5, 4, 3]],
    ['MID', [-21, -25, -21], [-12, 0, 12], [8, 6, 10]],
    ['FWD', [-9, -6, -9], [-20, 0, 20], [7, 9, 11]],
  ]),
  mkF('4-2-3-1', [
    ['DEF', -36, [-21, -7, 7, 21], [2, 5, 4, 3]],
    ['MID', -27, [-8, 8], [6, 8]],
    ['MID', [-15, -13, -15], [-19, 0, 19], [7, 10, 11]],
    ['FWD', -5, [0], [9]],
  ]),
  mkF('3-5-2', [
    ['DEF', -36, [-13, 0, 13], [4, 5, 6]],
    ['MID', [-18, -22, -26, -22, -18], [-25, -11, 0, 11, 25], [2, 8, 7, 11, 3]],
    ['FWD', -6, [-6, 6], [9, 10]],
  ]),
  mkF('5-3-2', [
    ['DEF', [-31, -37, -38, -37, -31], [-25, -12, 0, 12, 25], [2, 5, 4, 6, 3]],
    ['MID', -22, [-12, 0, 12], [7, 8, 11]],
    ['FWD', -6, [-6, 6], [9, 10]],
  ]),
  mkF('3-4-3', [
    ['DEF', -36, [-14, 0, 14], [4, 5, 6]],
    ['MID', [-20, -23, -23, -20], [-23, -7, 7, 23], [2, 8, 10, 3]],
    ['FWD', [-9, -6, -9], [-19, 0, 19], [7, 9, 11]],
  ]),
];
// where that is on the pitch: the two teams face each other, so one team's right is the other team's left
const slotZ = (f, dir) => -f.z * dir;
const formIdx = [0, 1];
// Mentality: 0 ultra defensive … 2 balanced … 4 ultra attacking. Moves the whole shape up or down the pitch and changes how hard the team presses.
const MENTS = ['Ultra defensive', 'Defensive', 'Balanced', 'Attacking', 'Ultra attacking'],
  MENT_SHORT = ['Ultra def', 'Defensive', 'Balanced', 'Attacking', 'Ultra att'],
  MENT_PUSH = [-12, -6, 0, 6, 12];
const ment = [2, 2];
try {
  const sv = JSON.parse(localStorage.getItem('fcfifa-ment') || 'null');
  if (Array.isArray(sv) && sv.length === 2 && sv.every((i) => Number.isInteger(i) && i >= 0 && i < 5)) {
    ment[0] = sv[0];
    ment[1] = sv[1];
  }
} catch (e) {}
const mentWeight = (ti, role, z) =>
  role === 'GK' ? 0 : role === 'DEF' ? (ment[ti] >= 3 && Math.abs(z) > 15 ? 1 : 0.6) : 1;
try {
  const sv = JSON.parse(localStorage.getItem('f11-forms') || 'null');
  if (Array.isArray(sv) && sv.length === 2 && sv.every((i) => Number.isInteger(i) && i >= 0 && i < FORMATIONS.length)) {
    formIdx[0] = sv[0];
    formIdx[1] = sv[1];
  }
} catch (e) {}
// Man City: #4 plays the central midfield role (CDM/CAM); the player in that slot swaps numbers with him
// Shirt-number swaps so a chosen number plays a chosen role: 'cm' = the most central midfield slot, 'st' = the central striker slot
const ROLE_SWAP = {
  MCI: [4, 'cm'],
  SWE: [10, 'st'],
  POR: [7, 'st'],
  ARG: [10, 'st'],
  MUN: [7, 'st'],
  RMA: [7, 'st'],
  NAS: [7, 'st'],
  JUV: [7, 'st'],
  BAR: [10, 'st'],
  MIA: [10, 'st'],
};
// Tecklyz: 7 up front, 10 right wing, 9 left wing, 6 at CAM, 4 and 8 holding, 5 and 3 centre-backs, 2 and 11 full-backs
const TEC_NUMS = { 1: 1, 2: 2, 3: 11, 4: 3, 5: 5, 6: 4, 7: 10, 8: 8, 9: 7, 10: 6, 11: 9 };
function slotNum(T, F, f) {
  if (T && T.abbr === 'TEC') return TEC_NUMS[f.num] || f.num;
  const r = T && ROLE_SWAP[T.abbr];
  if (r) {
    const [num, kind] = r,
      tgt = F.slots
        .filter((s) => s.role === (kind === 'cm' ? 'MID' : 'FWD'))
        .sort((a, b) => Math.abs(a.z) - Math.abs(b.z) || (kind === 'cm' ? a.a - b.a : b.a - a.a))[0];
    const own = F.slots.find((s) => s.num === num),
      already = own && tgt && own.role === tgt.role && Math.abs(Math.abs(own.z) - Math.abs(tgt.z)) < 0.01; // e.g. already one of a front two
    if (tgt && tgt.num !== num && !already) {
      if (f === tgt) return num;
      if (f.num === num) return tgt.num;
    }
  }
  return f.num;
}

export { FORMATIONS, MENTS, MENT_PUSH, MENT_SHORT, formIdx, ment, mentWeight, slotNum, slotZ };
