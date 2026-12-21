import {
  $,
  ACC,
  ADMIN_HASH,
  ADMIN_USER,
  applyNames,
  cleanShared,
  cleanSkills,
  esc,
  ghStatus,
  isAdmin,
  namesCount,
  pnames,
  pskills,
  pwHash,
  remoteNames,
  setNamesFile,
  setRemoteNames,
  show,
  state,
} from '../game.js';

/* ---------- Login ---------- */
const ACC_KEY = 'fcfifa-accounts',
  DATA_KEYS = ['fcfifa-lineup', 'fcfifa-draft', 'fcfifa-upg', 'fcfifa-wc', 'fcfifa-ucl', 'fcfifa-league', 'fcfifa-h2h'];
const accts = () => {
  try {
    const v = JSON.parse(localStorage.getItem(ACC_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch (e) {
    return {};
  }
};
function claimGuest(u) {
  try {
    if (localStorage.getItem('fcfifa-guestClaimed')) return;
    let any = false;
    for (const k of DATA_KEYS) {
      const v = localStorage.getItem(k);
      if (v != null && localStorage.getItem(k + '@' + u) == null) {
        localStorage.setItem(k + '@' + u, v);
        any = true;
      }
    }
    if (any) localStorage.setItem('fcfifa-guestClaimed', '1');
  } catch (e) {}
}
function loginAs(u) {
  claimGuest(u);
  try {
    localStorage.setItem('fcfifa-user', u);
    localStorage.removeItem('fcfifa-guest');
  } catch (e) {}
  location.reload();
}
const isGuest = () => {
  try {
    return !ACC && localStorage.getItem('fcfifa-guest') === '1';
  } catch (e) {
    return false;
  }
};
function loginLocal(create, u, pw, note) {
  const msg = $('#lgMsg'),
    A = accts();
  if (u === ADMIN_USER) {
    if (create) {
      msg.textContent = 'That username is taken.';
      return;
    }
    if (pwHash(u, pw) === ADMIN_HASH) loginAs(u);
    else msg.textContent = 'Wrong username or password.';
    return;
  }
  if (create) {
    if (A[u]) {
      msg.textContent = 'That username is taken on this device.';
      return;
    }
    A[u] = pwHash(u, pw);
    try {
      localStorage.setItem(ACC_KEY, JSON.stringify(A));
    } catch (e) {}
    loginAs(u);
    return;
  }
  if (!A[u]) {
    msg.textContent =
      (note ? note + ' ' : '') + 'No account with that username on this device. Tap Create account to make one.';
    return;
  }
  if (A[u] !== pwHash(u, pw)) {
    msg.textContent = 'Wrong username or password.';
    return;
  }
  loginAs(u);
}
/* ---------- Online accounts (Firebase): log in on any device, progress saved online ---------- */
const FB_CFG = {
  apiKey: 'AIzaSyA3O5ntajFI00Sw13a3uBD1hoE5JCN5TgY',
  authDomain: 'fc-fifa-81759.firebaseapp.com',
  projectId: 'fc-fifa-81759',
  storageBucket: 'fc-fifa-81759.firebasestorage.app',
  messagingSenderId: '26044382865',
  appId: '1:26044382865:web:375fef8922f10472f30930',
};
const FB_VER = '10.12.2',
  FB_DOMAIN = 'fcfifa.game';
const userEmail = (u) => String(u).trim().toLowerCase() + '@' + FB_DOMAIN; // usernames become a hidden email; players never see it
const okUser = (u) => /^[A-Za-z0-9._-]{3,24}$/.test(u);
function loadScript(src) {
  return new Promise((res, rej) => {
    const el = document.createElement('script');
    el.src = src;
    el.async = false;
    el.onload = res;
    el.onerror = rej;
    document.head.append(el);
    setTimeout(() => rej('timeout'), 10000);
  });
}
let fb = null,
  fbUser = null,
  cloudOn = false,
  cloudTimer = null;
const fbReady = (async () => {
  try {
    if (!/^https?:$/.test(location.protocol)) return null;
    if (!(window.firebase && window.firebase.firestore)) {
      for (const f of ['app', 'auth', 'firestore'])
        await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-${f}-compat.js`);
    }
    if (!firebase.apps.length) firebase.initializeApp(FB_CFG);
    fb = { auth: firebase.auth(), db: firebase.firestore() };
    return fb;
  } catch (e) {
    return null;
  }
})();
const CLOUD_KEYS = {
  'fcfifa-lineup': 'lineup',
  'fcfifa-draft': 'draft',
  'fcfifa-upg': 'upg',
  'fcfifa-wc': 'wc',
  'fcfifa-ucl': 'ucl',
  'fcfifa-league': 'league',
  'fcfifa-h2h': 'h2h',
};
const _setItem = Storage.prototype.setItem;
const lsGet = (k) => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  lsSet = (k, v) => {
    try {
      _setItem.call(localStorage, k, v);
    } catch (e) {}
  };
// every save of this account's progress is stamped and sent online a moment later
if (ACC)
  Storage.prototype.setItem = function (k, v) {
    _setItem.call(this, k, v);
    try {
      if (
        this === window.localStorage &&
        typeof k === 'string' &&
        k.endsWith('@' + ACC) &&
        CLOUD_KEYS[k.slice(0, k.length - ACC.length - 1)]
      ) {
        _setItem.call(this, 'fcfifa-localT@' + ACC, String(Date.now()));
        if (cloudOn) {
          clearTimeout(cloudTimer);
          syncStatus('saving');
          cloudTimer = setTimeout(cloudPush, 2500);
        }
      }
    } catch (e) {}
  };
let syncState = '';
function syncStatus(st) {
  syncState = st;
  const el = $('#syncTag');
  if (!el) return;
  el.textContent =
    st === 'saved'
      ? '☁️ Saved online'
      : st === 'saving'
        ? '☁️ Saving…'
        : st === 'loading'
          ? '☁️ Loading your progress…'
          : st === 'error'
            ? '⚠️ Couldn\u2019t reach the server'
            : st === 'signedout'
              ? '⚠️ Log in again to save online'
              : st === 'local'
                ? 'This device only'
                : '';
}
// Firestore keeps waiting when it can't reach the database, so give up after a few seconds instead of blocking the game
const timeLimit = (promise, ms = 4000) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
async function cloudPush() {
  if (!fb || !fbUser || !ACC) return;
  const data = {};
  for (const [k, n] of Object.entries(CLOUD_KEYS)) {
    const v = lsGet(k + '@' + ACC);
    if (v != null) data[n] = v;
  }
  const t = Math.max(Date.now(), +lsGet('fcfifa-localT@' + ACC) || 0);
  try {
    await timeLimit(fb.db.collection('users').doc(fbUser.uid).set({ u: ACC, t, data }));
    lsSet('fcfifa-cloudT@' + ACC, String(t));
    if ((+lsGet('fcfifa-localT@' + ACC) || 0) <= t) lsSet('fcfifa-localT@' + ACC, String(t)); // else something was saved during the upload
    syncStatus('saved');
  } catch (e) {
    syncStatus('error');
  }
}
// newest progress wins: if another device saved later, load that; if this device has newer progress, send it
// returns true when other progress was loaded, false when this device was up to date, null when it couldn't check
async function cloudPull() {
  if (!fb || !fbUser || !ACC) return false;
  syncStatus('loading');
  let doc;
  try {
    doc = await timeLimit(fb.db.collection('users').doc(fbUser.uid).get(), 8000);
  } catch (e) {
    syncStatus('error');
    return null;
  }
  // a match started while waiting: loading other progress now would mix the two, so try again back at the menu
  if (!fbUser || state.mode !== 'menu') return null;
  const d = doc.exists ? doc.data() : null,
    ct = d ? +d.t || 0 : 0,
    lt = +lsGet('fcfifa-localT@' + ACC) || 0,
    known = +lsGet('fcfifa-cloudT@' + ACC) || 0;
  if (d && ct > Math.max(lt, known)) {
    for (const [k, n] of Object.entries(CLOUD_KEYS)) {
      if (d.data && typeof d.data[n] === 'string') lsSet(k + '@' + ACC, d.data[n]);
      else {
        try {
          localStorage.removeItem(k + '@' + ACC);
        } catch (e) {}
      }
    }
    lsSet('fcfifa-cloudT@' + ACC, String(ct));
    lsSet('fcfifa-localT@' + ACC, String(ct));
    syncStatus('saved');
    return true;
  }
  if (!d || lt > ct) await cloudPush();
  else syncStatus('saved');
  return false;
}
// nothing is sent online until the online save has been checked, so an out-of-date device can't overwrite newer progress
async function cloudStart() {
  if (!fbUser) return;
  const user = fbUser,
    changed = await cloudPull();
  if (fbUser !== user) return;
  if (changed === null) {
    setTimeout(() => whenMenu(cloudStart), 15000);
    return;
  }
  cloudOn = true;
  const ct = lsGet('fcfifa-cloudT@' + ACC);
  if (changed && sessionStorage.getItem('fcfifa-pulled') !== ct) {
    sessionStorage.setItem('fcfifa-pulled', ct);
    location.reload();
  } else if ((+lsGet('fcfifa-localT@' + ACC) || 0) > (+ct || 0)) cloudPush();
}
function whenMenu(fn) {
  if (state.mode === 'menu' && $('#loginOv').hidden) fn();
  else setTimeout(() => whenMenu(fn), 1500);
}
if (ACC)
  fbReady.then((f) => {
    if (!f) {
      syncStatus('local');
      return;
    }
    f.auth.onAuthStateChanged((user) => {
      if (user && user.email === userEmail(ACC)) {
        const first = !fbUser;
        fbUser = user;
        if (first) whenMenu(cloudStart);
      } else {
        fbUser = null;
        cloudOn = false;
        syncStatus(isLocalOnly() ? 'local' : 'signedout');
      }
    });
  });
const isLocalOnly = () => !!accts()[ACC] && lsGet('fcfifa-online@' + ACC) !== '1';
function fbErr(e) {
  const c = (e && e.code) || '';
  if (/email-already-in-use/.test(c)) return 'That username is taken.';
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'Wrong username or password.';
  if (/weak-password/.test(c)) return 'Passwords need at least 6 characters.';
  if (/too-many-requests/.test(c)) return 'Too many tries. Wait a minute and try again.';
  if (/network/.test(c)) return 'Couldn\u2019t reach the server. Check your internet.';
  return 'Something went wrong (' + (c || 'unknown') + '). Try again.';
}
async function loginTry(create) {
  const u = $('#lgUser').value.trim(),
    pw = $('#lgPass').value,
    msg = $('#lgMsg');
  if (u.length < 3) {
    msg.textContent = 'Usernames need at least 3 characters.';
    return;
  }
  if (pw.length < 4) {
    msg.textContent = 'Passwords need at least 4 characters.';
    return;
  }
  msg.textContent = 'Connecting…';
  const f = await fbReady;
  if (!f) {
    loginLocal(create, u, pw);
    return;
  }
  // accounts made on this device before online accounts existed can have shorter passwords or other letters
  if (!create && (pw.length < 6 || !okUser(u)) && accts()[u] === pwHash(u, pw)) {
    loginLocal(false, u, pw);
    return;
  }
  if (!okUser(u)) {
    msg.textContent = 'Usernames can use letters, numbers, dots, dashes and underscores (3 to 24).';
    return;
  }
  if (pw.length < 6) {
    msg.textContent = 'Passwords need at least 6 characters.';
    return;
  }
  if (u === ADMIN_USER && pwHash(u, pw) !== ADMIN_HASH) {
    msg.textContent = 'Wrong username or password.';
    return;
  }
  try {
    if (create) await f.auth.createUserWithEmailAndPassword(userEmail(u), pw);
    else {
      try {
        await f.auth.signInWithEmailAndPassword(userEmail(u), pw);
      } catch (e) {
        // an account made on this device before online accounts existed: put it online with the same password
        const A = accts(),
          mine = u === ADMIN_USER || (A[u] && A[u] === pwHash(u, pw));
        if (mine && /user-not-found|invalid-credential|invalid-login/.test(e.code || '')) {
          try {
            await f.auth.createUserWithEmailAndPassword(userEmail(u), pw);
          } catch (e2) {
            throw /email-already-in-use/.test(e2.code || '') ? e : e2;
          }
        } else throw e;
      }
    }
    lsSet('fcfifa-online@' + u, '1');
    loginAs(u);
  } catch (e) {
    const c = (e && e.code) || '';
    if (/unauthorized-domain|operation-not-allowed|configuration-not-found|internal-error/.test(c)) {
      loginLocal(create, u, pw, 'Online accounts don\u2019t work on this page, so this account stays on this device.');
      return;
    }
    msg.textContent = fbErr(e);
  }
}
$('#loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  loginTry(false);
});
$('#lgNew').onclick = () => loginTry(true);
$('#lgGuest').onclick = () => {
  try {
    localStorage.setItem('fcfifa-guest', '1');
  } catch (e) {}
  show('#loginOv', false);
  setAcctBar();
};
$('#loginForm').addEventListener('keydown', (e) => e.stopPropagation());
if (!ACC && !isGuest()) {
  show('#loginOv', true);
  setTimeout(() => {
    try {
      $('#lgUser').focus();
    } catch (e) {}
  }, 50);
}
function setAcctBar() {
  const bar = $('#acctBar');
  if (ACC) {
    bar.innerHTML = `<span>👤 <b>${esc(ACC)}</b>${isAdmin() ? ' <em>Admin</em>' : ''} <small id="syncTag"></small></span><button class="ibtn" type="button" id="logoutBtn">Log out</button>`;
    syncStatus(syncState);
    $('#logoutBtn').onclick = async () => {
      const b = $('#logoutBtn');
      b.disabled = true;
      b.textContent = 'Logging out…';
      clearTimeout(cloudTimer);
      try {
        // only send when something here is newer, so logging out can't replace progress made on another device
        if (cloudOn && (+lsGet('fcfifa-localT@' + ACC) || 0) > (+lsGet('fcfifa-cloudT@' + ACC) || 0)) await cloudPush();
      } catch (e) {}
      try {
        if (fb) await fb.auth.signOut();
      } catch (e) {}
      try {
        localStorage.removeItem('fcfifa-user');
      } catch (e) {}
      location.reload();
    };
  } else if (isGuest()) {
    bar.innerHTML = `<span>👤 <b>Guest</b></span><button class="ibtn" type="button" id="logoutBtn">Log in</button>`;
    $('#logoutBtn').onclick = () => {
      try {
        localStorage.removeItem('fcfifa-guest');
      } catch (e) {}
      location.reload();
    };
  } else bar.innerHTML = '';
}
setAcctBar();
$('#namesBtn').hidden = !isAdmin();
// names live in Firebase: everyone gets the admin's changes within seconds
async function fbNamesPush() {
  if (!fb || !fbUser || !isAdmin()) return;
  const t = Math.max(Date.now(), +lsGet('fcfifa-names-t') || 0);
  try {
    await timeLimit(fb.db.collection('shared').doc('names').set({ names: pnames, skills: pskills, t }), 8000);
    lsSet('fcfifa-names-t', String(t));
    setRemoteNames({ n: JSON.parse(JSON.stringify(pnames)), s: JSON.parse(JSON.stringify(pskills)), t });
    setNamesFile({ t, n: namesCount(pnames) });
    ghStatus(`Sent to everyone at ${new Date().toLocaleTimeString()}.`, true);
  } catch (e) {
    ghStatus(
      /permission/.test((e && e.code) || '')
        ? 'Firebase said no: paste the security rules into Firestore (see the instructions).'
        : 'Couldn\u2019t reach Firebase. Try again.',
      false,
    );
  }
}
fbReady.then((f) => {
  if (!f) return;
  try {
    f.db
      .collection('shared')
      .doc('names')
      .onSnapshot(
        (snap) => {
          const d = snap.exists ? snap.data() : null;
          if (d && d.names) {
            const R = { n: cleanShared(d.names), s: cleanSkills(d.skills), t: +d.t || 0 };
            if (!(remoteNames && remoteNames.t > R.t)) {
              setRemoteNames(R);
              setNamesFile({ t: R.t, n: namesCount(R.n) });
              applyNames();
            }
          }
          // the admin's names are newer than what's online (or nothing is online yet): send them
          if (isAdmin() && fbUser) {
            const lt = +lsGet('fcfifa-names-t') || 0;
            if ((!d && namesCount(pnames)) || (d && lt > (+d.t || 0))) fbNamesPush();
          }
        },
        () => {},
      );
  } catch (e) {}
});
fbReady.then((f) => {
  if (!f) return;
  f.auth.onAuthStateChanged((u) => {
    if (isAdmin() && u && u.email === userEmail(ACC)) {
      const box = $('#ghBox');
      if (box) box.hidden = true;
      const o = $('#fbNamesNote');
      if (o) o.hidden = false;
    }
  });
});
// inside Claude the page saves through the downloads capability; on your own website a normal download link works
let dlCap = null;
try {
  if (window.claude && window.claude.use)
    window.claude
      .use('downloads')
      .then((d) => {
        dlCap = d;
      })
      .catch(() => {});
} catch (e) {}
$('#namesExport').onclick = async () => {
  let t0 = Date.now();
  try {
    t0 = Math.max(t0, +localStorage.getItem('fcfifa-names-t') || 0);
  } catch (e) {}
  const json = JSON.stringify({ v: 1, t: t0, names: pnames, skills: pskills }, null, 1),
    b = $('#namesExport');
  if (dlCap) {
    try {
      await dlCap.save({ filename: 'names.json', data: new Blob([json], { type: 'application/json' }) });
      b.textContent = 'Saved names.json';
    } catch (e) {
      b.textContent = 'Download cancelled';
    }
    setTimeout(() => {
      b.textContent = 'Download names.json';
    }, 2500);
    return;
  }
  const blob = new Blob([json], { type: 'application/json' }),
    a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'names.json';
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
};

export { fb, fbNamesPush, fbUser };
