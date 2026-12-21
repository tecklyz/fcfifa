import { $, lgPlaying, mtof, sfx, state, uclPlaying, wcPlaying } from '../game.js';

/* ---------- Menu music ---------- */
// Original music made in the browser: a house-style main theme and an orchestral + beat tournament theme.
const MCH = [
    [57, 60, 64],
    [57, 60, 65],
    [55, 60, 64],
    [55, 59, 62],
  ],
  MBASS = [45, 41, 48, 43];
const MLEAD = [
  [0, 76, 3],
  [3, 76, 1],
  [4, 74, 2],
  [6, 72, 2],
  [8, 71, 2],
  [10, 72, 4],
  [14, 69, 2],
  [16, 69, 3],
  [19, 72, 1],
  [20, 77, 4],
  [24, 76, 2],
  [26, 74, 2],
  [28, 72, 4],
  [32, 72, 3],
  [35, 76, 1],
  [36, 79, 4],
  [40, 76, 2],
  [42, 74, 2],
  [44, 72, 4],
  [48, 71, 3],
  [51, 74, 1],
  [52, 74, 2],
  [54, 71, 2],
  [56, 74, 4],
  [60, 76, 4],
];
const CCH = [
    [62, 66, 69],
    [61, 64, 69],
    [62, 66, 71],
    [62, 67, 71],
    [62, 66, 69],
    [61, 64, 69],
    [59, 62, 67],
    [57, 61, 64],
  ],
  CROOT = [38, 45, 47, 43, 38, 45, 43, 45];
const CLEAD = [
  [0, 74, 6],
  [6, 76, 2],
  [8, 78, 8],
  [16, 76, 4],
  [20, 73, 4],
  [24, 69, 8],
  [32, 71, 6],
  [38, 73, 2],
  [40, 74, 4],
  [44, 78, 4],
  [48, 79, 8],
  [56, 78, 4],
  [60, 76, 4],
  [64, 74, 6],
  [70, 76, 2],
  [72, 78, 8],
  [80, 81, 8],
  [88, 79, 4],
  [92, 78, 4],
  [96, 79, 6],
  [102, 78, 2],
  [104, 76, 8],
  [112, 73, 8],
  [120, 76, 8],
];
const lead2map = (a) => {
  const m = new Map();
  for (const x of a) m.set(x[0], x);
  return m;
};
const MLEADM = lead2map(MLEAD),
  CLEADM = lead2map(CLEAD);
const music = {
  src: 'built',
  lastSrc: 'built',
  vol: 0.6,
  crowd: 1,
  ctx: null,
  bus: null,
  dry: null,
  rev: null,
  nb: null,
  theme: null,
  fadeAt: 0,
  next: 0,
  step: 0,
  mine: [],
  repo: [],
  el: null,
  cur: -1,
  nowName: '',
  nowTxt: '',
  bad: 0,
  load() {
    try {
      const s = JSON.parse(localStorage.getItem('fcfifa-audio') || '{}');
      if (['off', 'built', 'mine'].includes(s.src)) this.src = s.src;
      if (['built', 'mine'].includes(s.last)) this.lastSrc = s.last;
      if (s.vol >= 0 && s.vol <= 1) this.vol = s.vol;
      if (s.crowd >= 0 && s.crowd <= 1) this.crowd = s.crowd;
    } catch (e) {}
  },
  save() {
    try {
      localStorage.setItem(
        'fcfifa-audio',
        JSON.stringify({ src: this.src, last: this.lastSrc, vol: this.vol, crowd: this.crowd }),
      );
    } catch (e) {}
  },
  ensure() {
    const c = sfx.ctx;
    if (!c) return false;
    if (this.ctx === c) return true;
    this.ctx = c;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(c.destination);
    this.bus = c.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(comp);
    this.dry = c.createGain();
    this.dry.connect(this.bus);
    this.rev = c.createConvolver();
    const L = Math.floor(c.sampleRate * 2.4),
      ir = c.createBuffer(2, L, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3);
    }
    this.rev.buffer = ir;
    const rg = c.createGain();
    rg.gain.value = 0.28;
    this.rev.connect(rg).connect(this.bus);
    this.nb = sfx.noise(1);
    return true;
  },
  route(node, send) {
    node.connect(this.dry);
    if (send > 0) {
      const g = this.ctx.createGain();
      g.gain.value = send;
      node.connect(g).connect(this.rev);
    }
  },
  /* instruments */
  kick(t, v = 1) {
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.8 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    o.connect(g);
    this.route(g, 0);
    o.start(t);
    o.stop(t + 0.4);
  },
  hit(t, type, f, q, v, dec, send = 0) {
    const c = this.ctx,
      s = c.createBufferSource();
    s.buffer = this.nb;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dec);
    s.connect(fl).connect(g);
    this.route(g, send);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dec + 0.02);
  },
  clap(t, v = 1, send = 0.25) {
    for (let k = 0; k < 3; k++) this.hit(t + k * 0.012, 'bandpass', 1600, 1.1, 0.3 * v, 0.13, send);
  },
  hat(t, v = 1, open = false) {
    this.hit(t, 'highpass', 8000, 0.7, 0.11 * v, open ? 0.22 : 0.045);
  },
  tone(t, m, dur, o = {}) {
    const {
      type = 'sawtooth',
      v = 0.1,
      a = 0.01,
      r = 0.08,
      cut = 2000,
      cutEnv = 0,
      q = 1,
      det = 0,
      voices = 1,
      send = 0.15,
    } = o;
    const c = this.ctx,
      g = c.createGain(),
      fl = c.createBiquadFilter(),
      hold = Math.max(a, dur);
    fl.type = 'lowpass';
    fl.Q.value = q;
    fl.frequency.setValueAtTime(cut + cutEnv, t);
    if (cutEnv) fl.frequency.exponentialRampToValueAtTime(Math.max(80, cut), t + Math.min(hold, 0.25) + 0.01);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setValueAtTime(v, t + hold);
    g.gain.linearRampToValueAtTime(0, t + hold + r);
    fl.connect(g);
    this.route(g, send);
    for (let i = 0; i < voices; i++) {
      const os = c.createOscillator();
      os.type = type;
      os.frequency.value = mtof(m);
      if (voices > 1) os.detune.value = (i - (voices - 1) / 2) * det;
      os.connect(fl);
      os.start(t);
      os.stop(t + hold + r + 0.02);
    }
  },
  timp(t, m, v = 1) {
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(mtof(m) * 1.05, t);
    o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.08);
    g.gain.setValueAtTime(0.5 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    o.connect(g);
    this.route(g, 0.35);
    o.start(t);
    o.stop(t + 1.15);
    this.hit(t, 'lowpass', 300, 0.7, 0.22 * v, 0.12, 0.3);
  },
  /* main theme: house, 124 bpm, A minor */
  mainStep(t, n, sd) {
    const bar = Math.floor(n / 16),
      s = n % 16,
      cb = bar < 24 ? bar : 4 + ((bar - 4) % 20),
      ci = cb % 4,
      ch = MCH[ci],
      root = MBASS[ci];
    const intro = cb < 4,
      groove = cb >= 4 && cb < 20,
      full = cb >= 12 && cb < 20,
      brk = cb >= 20;
    if (!brk && s % 4 === 0) this.kick(t);
    if (groove && (s === 4 || s === 12)) this.clap(t);
    if (!brk) {
      if (s % 4 === 2) this.hat(t, 1, true);
      else if (s % 2 === 1) this.hat(t, 0.5);
    }
    if (!brk && (s % 4 === 2 || s === 15))
      this.tone(t, root + (s === 15 ? 12 : 0), sd * 0.9, {
        v: 0.2,
        cut: intro ? 300 + cb * 120 : 700,
        cutEnv: 600,
        q: 4,
        r: 0.04,
        send: 0,
      });
    if (groove && [0, 3, 6, 10, 13].includes(s) && !(s === 0 && ci % 2))
      for (const m of ch)
        this.tone(t, m, sd * 1.2, { v: 0.035, voices: 3, det: 14, cut: 900, cutEnv: 2400, q: 2, r: 0.12, send: 0.3 });
    if ((full || brk) && s % 2 === 0) {
      const arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24][(s / 2) % 4];
      this.tone(t, arp, sd * 0.8, { type: 'square', v: 0.025, cut: 2200, cutEnv: 1500, r: 0.06, send: 0.35 });
    }
    if (brk && s === 0)
      for (const m of ch)
        this.tone(t, m, sd * 15, { v: 0.035, voices: 2, det: 10, a: 0.5, r: 0.8, cut: 1400, send: 0.6 });
    if (brk && cb === 23 && s >= 8) this.clap(t, 0.3 + (s - 8) * 0.08, 0.1);
    if (full) {
      const L = MLEADM.get(ci * 16 + s);
      if (L) this.tone(t, L[1], L[2] * sd * 0.95, { v: 0.055, voices: 2, det: 8, cut: 2600, r: 0.1, send: 0.35 });
    }
  },
  /* tournament theme: orchestral with a beat, 92 bpm, D major */
  cupStep(t, n, sd) {
    const bar = Math.floor(n / 16),
      s = n % 16,
      cb = bar < 24 ? bar : 8 + ((bar - 8) % 16),
      ci = cb % 8,
      ch = CCH[ci],
      root = CROOT[ci];
    const beat = cb >= 8,
      full = cb >= 16;
    if (s === 0)
      for (const m of ch)
        this.tone(t, m - 12, sd * 16, { v: 0.03, voices: 2, det: 12, a: 0.35, r: 0.6, cut: 1500, send: 0.55 });
    if ([0, 6, 7, 8].includes(s) && (cb % 2 === 0 || full)) {
      const l = s === 0 ? 5 : s === 8 ? 6 : 1;
      for (const m of [ch[0] - 12, ch[2] - 12])
        this.tone(t, m, l * sd, {
          v: 0.04,
          voices: 2,
          det: 6,
          a: 0.03,
          r: 0.15,
          cut: 500,
          cutEnv: 2200,
          q: 1.5,
          send: 0.45,
        });
    }
    if (s === 0) this.timp(t, root, 0.9);
    if (ci % 2 === 1 && s >= 12) this.timp(t, root, 0.25 + (s - 12) * 0.12);
    if (beat) {
      if (s === 0 || s === 10) this.kick(t, 0.9);
      if (s === 8) this.clap(t, 1, 0.5);
      if (s % 2 === 0) this.hat(t, 0.6);
      if (full && s % 4 === 2) this.hat(t, 0.8, true);
      if (s === 0) this.tone(t, root - 12, sd * 14, { type: 'sine', v: 0.22, cut: 400, r: 0.2, send: 0 });
      const L = CLEADM.get(ci * 16 + s);
      if (L) {
        this.tone(t, L[1] - 12, L[2] * sd * 0.95, {
          v: 0.05,
          voices: 3,
          det: 7,
          a: 0.04,
          cut: 900,
          cutEnv: 2500,
          r: 0.2,
          send: 0.5,
        });
        if (full)
          this.tone(t, L[1], L[2] * sd * 0.95, { type: 'triangle', v: 0.04, a: 0.06, cut: 4000, r: 0.3, send: 0.5 });
      }
    }
    if (full && s % 2 === 0)
      this.tone(t, ch[(s / 2) % 3] + 24, sd * 0.6, { type: 'sine', v: 0.03, cut: 6000, r: 0.3, send: 0.5 });
  },
  wantTheme() {
    if (this.src === 'off' || document.hidden) return null;
    const m = state.mode;
    if (m !== 'menu' && m !== 'end') return null;
    let tour = !$('#wcOv').hidden || !$('#uclOv').hidden || !$('#lgOv').hidden;
    try {
      if (m === 'end' && (wcPlaying || uclPlaying || lgPlaying)) tour = true;
    } catch (e) {}
    return tour ? 'cup' : 'main';
  },
  tracks() {
    return this.mine.concat(this.repo);
  },
  tick() {
    const want = this.wantTheme(),
      fab = $('#musFab'),
      m = state.mode,
      showFab = m === 'menu' || m === 'end';
    if (fab.hidden === showFab) fab.hidden = !showFab;
    this.mp3Tick(want);
    this.showNow(want);
    if (!this.ensure()) return;
    const c = this.ctx,
      now = c.currentTime;
    const tw = want && (this.src === 'built' || (this.src === 'mine' && !this.tracks().length)) ? want : null;
    if (tw === this.theme && this.fadeAt) {
      this.fadeAt = 0;
      this.next = Math.max(this.next, now + 0.05);
    }
    if (tw !== this.theme) {
      if (this.theme && !this.fadeAt) {
        this.bus.gain.cancelScheduledValues(now);
        this.bus.gain.setTargetAtTime(0, now, 0.15);
        this.fadeAt = now + 0.7;
      }
      if (!this.theme || now >= this.fadeAt) {
        this.theme = tw;
        this.fadeAt = 0;
        if (tw) {
          this.step = 0;
          this.next = now + 0.08;
          this.bus.gain.cancelScheduledValues(now);
          this.bus.gain.setValueAtTime(0, now);
          this.bus.gain.setTargetAtTime(this.vol * 0.9, now, 0.3);
        }
      }
    }
    if (this.theme && !this.fadeAt) {
      this.bus.gain.setTargetAtTime(this.vol * 0.9, now, 0.1);
      if (this.next < now - 0.3) this.next = now + 0.05;
      const sd = 60 / (this.theme === 'cup' ? 92 : 124) / 4;
      while (this.next < now + 0.25) {
        try {
          this.theme === 'cup' ? this.cupStep(this.next, this.step, sd) : this.mainStep(this.next, this.step, sd);
        } catch (e) {}
        this.next += sd;
        this.step++;
      }
    }
  },
  mp3Tick(want) {
    const list = this.tracks(),
      on = !!(want && this.src === 'mine' && list.length && sfx.ctx);
    if (on) {
      if (!this.el) {
        this.el = new Audio();
        this.el.preload = 'auto';
        this.el.addEventListener('ended', () => this.skip());
        this.el.addEventListener('playing', () => (this.bad = 0));
        this.el.addEventListener('error', () => {
          if (++this.bad < this.tracks().length) this.skip();
        });
      }
      if (this.cur < 0 || this.cur >= list.length) this.skip();
      if (this.el.paused && !this.el.ended && !this.playing) {
        this.playing = true;
        this.el.play().then(
          () => {
            this.playing = false;
          },
          () => {
            this.playing = false;
          },
        );
      }
      this.el.volume = Math.min(this.vol, this.el.volume + 0.04);
    } else if (this.el && !this.el.paused) {
      this.el.volume = Math.max(0, this.el.volume - 0.08);
      if (this.el.volume <= 0.001) this.el.pause();
    }
  },
  skip() {
    const list = this.tracks();
    if (!list.length || !this.el) return;
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === this.cur) i = (i + 1) % list.length;
    this.cur = i;
    const tr = list[i];
    this.el.src = tr.url;
    this.el.volume = 0;
    this.nowName = tr.name;
    if (this.wantTheme() && this.src === 'mine') {
      this.el.play().catch(() => {});
    }
  },
  showNow(want) {
    let t;
    if (this.src === 'off') t = 'Music is off.';
    else if (!sfx.ctx) t = 'Music starts when you tap or press a key.';
    else if (this.src === 'mine' && this.tracks().length)
      t = want ? `Now playing: ${this.nowName}` : 'Your songs play in the menus.';
    else if (this.src === 'mine') t = 'Add some songs. Until then, the FC Fifa themes play.';
    else t = want ? `Now playing: ${want === 'cup' ? 'Tournament theme' : 'Main theme'}` : 'Music plays in the menus.';
    if (t !== this.nowTxt) {
      this.nowTxt = t;
      $('#nowPlaying').textContent = t;
    }
  },
  /* saved songs (IndexedDB) */
  db() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('no idb'));
      const r = indexedDB.open('fcfifa-music', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  async loadMine() {
    try {
      const d = await this.db();
      const all = await new Promise((res, rej) => {
        const q = d.transaction('songs').objectStore('songs').getAll();
        q.onsuccess = () => res(q.result);
        q.onerror = () => rej(q.error);
      });
      for (const x of this.mine) URL.revokeObjectURL(x.url);
      this.mine = all.map((x) => ({ id: x.id, name: x.name, url: URL.createObjectURL(x.blob) }));
    } catch (e) {}
    this.renderList();
  },
  async addFiles(files) {
    const add = [...files].filter((f) => /^audio\//.test(f.type) || /\.(mp3|m4a|ogg|wav|aac)$/i.test(f.name));
    if (!add.length) return;
    try {
      const d = await this.db();
      await new Promise((res, rej) => {
        const tx = d.transaction('songs', 'readwrite'),
          os = tx.objectStore('songs');
        for (const f of add) os.add({ name: f.name.replace(/\.[^.]+$/, ''), blob: f });
        tx.oncomplete = res;
        tx.onerror = () => rej(tx.error);
      });
      await this.loadMine();
    } catch (e) {
      for (const f of add)
        this.mine.push({ id: null, name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) });
      this.renderList();
    }
    if (this.cur < 0 && this.el) this.skip();
  },
  async remove(i) {
    const x = this.mine[i];
    if (!x) return;
    const playing = this.el && this.el.src === x.url;
    try {
      if (x.id != null) {
        const d = await this.db();
        await new Promise((res) => {
          const tx = d.transaction('songs', 'readwrite');
          tx.objectStore('songs').delete(x.id);
          tx.oncomplete = res;
          tx.onerror = res;
        });
      }
    } catch (e) {}
    URL.revokeObjectURL(x.url);
    this.mine.splice(i, 1);
    this.cur = -1;
    if (playing) {
      this.el.pause();
      this.el.removeAttribute('src');
    }
    this.renderList();
  },
  loadRepo() {
    if (location.protocol === 'file:') return;
    fetch('music/playlist.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((a) => {
        if (!Array.isArray(a)) return;
        const url = (f) => (/^https?:/.test(f) ? f : 'music/' + encodeURI(f)),
          nm = (f) =>
            decodeURIComponent(f.split('/').pop())
              .replace(/\.[^.]+$/, '')
              .replace(/[-_]+/g, ' ');
        this.repo = a
          .map((x) =>
            typeof x === 'string'
              ? { name: nm(x), url: url(x) }
              : x && x.file
                ? { name: x.name || nm(x.file), url: url(x.file) }
                : null,
          )
          .filter(Boolean)
          .slice(0, 100);
        this.renderList();
      })
      .catch(() => {});
  },
  renderList() {
    const ul = $('#musList');
    if (!ul) return;
    ul.textContent = '';
    this.mine.forEach((x, i) => {
      const li = document.createElement('li'),
        sp = document.createElement('span'),
        b = document.createElement('button');
      sp.textContent = x.name;
      b.type = 'button';
      b.textContent = 'Remove';
      b.setAttribute('aria-label', `Remove ${x.name}`);
      b.onclick = () => this.remove(i);
      li.append(sp, b);
      ul.append(li);
    });
    for (const x of this.repo) {
      const li = document.createElement('li'),
        sp = document.createElement('span'),
        em = document.createElement('small');
      sp.textContent = x.name;
      em.textContent = 'from your site';
      em.style.opacity = '.6';
      li.append(sp, em);
      ul.append(li);
    }
    if (!this.mine.length && !this.repo.length) {
      const li = document.createElement('li');
      li.textContent = 'No songs yet. Tap Add MP3s to pick some.';
      ul.append(li);
    }
    $('#musSkip').disabled = this.tracks().length < 2;
  },
  setSrc(v) {
    this.src = v;
    if (v !== 'off') this.lastSrc = v;
    this.save();
    this.syncUI();
  },
  syncUI() {
    document
      .querySelectorAll('#musSrc button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === this.src)));
    $('#mineBox').hidden = this.src !== 'mine';
    $('#musVol').value = Math.round(this.vol * 100);
    $('#crowdVol').value = Math.round(this.crowd * 100);
    $('#musFab').textContent = this.src === 'off' ? '♪ Music off' : '♪ Music on';
    $('#musFab').setAttribute('aria-pressed', String(this.src !== 'off'));
  },
};
music.load();
document.querySelectorAll('#musSrc button').forEach((b) =>
  b.addEventListener('click', () => {
    sfx.init();
    music.setSrc(b.dataset.v);
  }),
);
$('#musVol').addEventListener('input', (e) => {
  sfx.init();
  music.vol = e.target.value / 100;
  music.save();
});
$('#crowdVol').addEventListener('input', (e) => {
  music.crowd = e.target.value / 100;
  music.save();
});
$('#musAdd').addEventListener('click', () => {
  sfx.init();
  $('#musFile').click();
});
$('#musFile').addEventListener('change', (e) => {
  music.addFiles(e.target.files);
  e.target.value = '';
});
$('#musSkip').addEventListener('click', () => {
  sfx.init();
  music.skip();
});
$('#musFab').addEventListener('click', () => {
  sfx.init();
  music.setSrc(music.src === 'off' ? music.lastSrc : 'off');
});
for (const ev of ['pointerdown', 'keydown', 'touchstart'])
  window.addEventListener(
    ev,
    () => {
      sfx.init();
    },
    { capture: true, passive: true },
  );
music.syncUI();
music.renderList();
music.loadMine();
music.loadRepo();
setInterval(() => {
  try {
    music.tick();
  } catch (e) {}
}, 60);

export { music };
