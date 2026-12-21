/* ---------- Accounts: username + password, kept on this device. Each account has its own club, draft, upgrades and tournaments.
   Only the admin account can name players; everyone else gets the names from names.json next to the game. ---------- */
function sha256(str) {
  const ascii = unescape(encodeURIComponent(str));
  const rr = (v, a) => (v >>> a) | (v << (32 - a)),
    mp = Math.pow,
    maxW = mp(2, 32);
  let res = '',
    words = [],
    hash = [],
    k = [],
    pc = 0;
  const isC = {},
    bitLen = ascii.length * 8;
  let m = ascii;
  for (let c = 2; pc < 64; c++) {
    if (!isC[c]) {
      for (let i = 0; i < 313; i += c) isC[i] = c;
      hash[pc] = (mp(c, 0.5) * maxW) | 0;
      k[pc++] = (mp(c, 1 / 3) * maxW) | 0;
    }
  }
  m += '\x80';
  while ((m.length % 64) - 56) m += '\x00';
  for (let i = 0; i < m.length; i++) {
    const j = m.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (bitLen / maxW) | 0;
  words[words.length] = bitLen;
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, (j += 16)),
      old = hash;
    hash = hash.slice(0, 8);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15],
        w2 = w[i - 2],
        a = hash[0],
        e = hash[4];
      const t1 =
        hash[7] +
        (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) |
              0);
      const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(t1 + t2) | 0].concat(hash);
      hash[4] = (hash[4] + t1) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
  }
  for (let i = 0; i < 8; i++)
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      res += (b < 16 ? 0 : '') + b.toString(16);
    }
  return res;
}
const ACC = (() => {
  try {
    return localStorage.getItem('fcfifa-user') || '';
  } catch (e) {
    return '';
  }
})();
const ADMIN_USER = '29.609715',
  ADMIN_HASH = 'aa588241fbcdf0ac8a7cb731023a0e059dbccca3162857b053205fe62811ac73';
const isAdmin = () => ACC === ADMIN_USER;

export { ACC, ADMIN_HASH, ADMIN_USER, isAdmin, sha256 };
