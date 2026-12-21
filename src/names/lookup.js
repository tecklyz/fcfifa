import { DEFAULT_NAMES, idA, idN, pnames, shirtN } from '../game.js';

// a few players appear for two teams (Bayern's and Germany's keeper): naming either one names both
const NAME_LINK = { 'BAY#1': ['GER', 1], 'GER#1': ['BAY', 1] };
// the name typed in the names editor, or the built-in one
function nmOf(a, n) {
  const v = (pnames[a] || {})[n];
  if (v) return v;
  const L = NAME_LINK[a + '#' + n];
  return (L && (pnames[L[0]] || {})[L[1]]) || (DEFAULT_NAMES[a] || {})[n] || '';
}
function pname(p) {
  if (!p || !p.T) return '';
  return nmOf(idA(p), idN(p));
}
function tagOf(p) {
  if (!p) return '';
  const n = pname(p);
  return `#${shirtN(p.num)}` + (n ? ` ${n}` : '');
}

export { nmOf, pname, tagOf };
