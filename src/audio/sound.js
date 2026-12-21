import { FL, ball, clamp, music, net, rand, state } from '../game.js';

/* ---------- Sound ---------- */
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const sfx = {
  ctx: null,
  muted: false,
  crowdG: null,
  roarT: 0,
  crowdLv: 0,
  chantT: 25,
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.startCrowd();
    } catch (e) {
      this.ctx = null;
    }
  },
  noise(len) {
    const c = this.ctx,
      b = c.createBuffer(1, c.sampleRate * len, c.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  },
  out() {
    return this.ctx.destination;
  },
  kick(p) {
    net.kc++;
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.12);
    g.gain.setValueAtTime(0.35 + p * 0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g).connect(this.out());
    o.start(t);
    o.stop(t + 0.16);
  },
  whistle(n = 1) {
    net.wc++;
    net.wn = n;
    if (!this.ctx || this.muted) return;
    const c = this.ctx;
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + i * 0.42,
        o = c.createOscillator(),
        l = c.createOscillator(),
        lg = c.createGain(),
        g = c.createGain();
      o.type = 'square';
      o.frequency.value = 2900;
      l.frequency.value = 38;
      lg.gain.value = 120;
      l.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.02);
      g.gain.setValueAtTime(0.05, t + 0.3);
      g.gain.linearRampToValueAtTime(0, t + 0.36);
      o.connect(g).connect(this.out());
      o.start(t);
      l.start(t);
      o.stop(t + 0.38);
      l.stop(t + 0.38);
    }
  },
  cv() {
    return this.muted ? 0 : music.crowd;
  },
  startCrowd() {
    const c = this.ctx;
    this.crowdG = c.createGain();
    this.crowdG.gain.value = 0;
    this.crowdG.connect(this.out());
    const nb = this.noise(4);
    const mk = (type, f, q, g) => {
      const s = c.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const gg = c.createGain();
      gg.gain.value = g;
      s.connect(fl).connect(gg).connect(this.crowdG);
      s.start(0, Math.random() * 3);
      return gg;
    };
    mk('lowpass', 420, 0.5, 1);
    const mid = mk('bandpass', 950, 0.7, 0.75);
    mk('bandpass', 2400, 1.2, 0.16);
    const l = c.createOscillator(),
      lg = c.createGain();
    l.frequency.value = 0.13;
    lg.gain.value = 0.3;
    l.connect(lg).connect(mid.gain);
    l.start();
  },
  crowdTick(dt) {
    if (!this.crowdG) return;
    const m = state.mode,
      live = m !== 'menu' && m !== 'end';
    let e = 0;
    if (m === 'play') {
      const ax = Math.abs(ball.pos.x);
      e = clamp((ax - FL * 0.42) / (FL * 0.5), 0, 1);
      if (ax > FL * 0.6 && Math.hypot(ball.vel.x, ball.vel.z) > 16) e = Math.min(1, e + 0.5);
    } else if (m === 'so' || m === 'fk') e = 0.4;
    else if (m === 'sp') e = 0.25;
    this.crowdLv += (e - this.crowdLv) * Math.min(1, dt * (e > this.crowdLv ? 3 : 0.8));
    if (this.roarT > 0) this.roarT = Math.max(0, this.roarT - dt);
    const r = this.roarT <= 0 ? 0 : this.roarT > 3.1 ? (3.4 - this.roarT) / 0.3 : this.roarT / 3.1;
    const tgt = (live ? 0.034 + 0.07 * this.crowdLv : m === 'end' ? 0.01 : 0) + 0.3 * r;
    this.crowdG.gain.setTargetAtTime(tgt * this.cv(), this.ctx.currentTime, 0.08);
    if (m === 'play') {
      this.chantT -= dt;
      if (this.chantT <= 0) {
        this.chantT = rand(28, 50);
        if (this.roarT <= 0) this.chant();
      }
    }
  },
  roar() {
    net.rc++;
    this.roarT = 3.4;
  },
  ooh() {
    const c = this.ctx,
      v = this.cv();
    if (!c || v <= 0) return;
    const t = c.currentTime;
    const f1 = c.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 430;
    f1.Q.value = 1.3;
    const f2 = c.createBiquadFilter();
    f2.type = 'lowpass';
    f2.frequency.value = 1100;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.03 * v, t + 0.32);
    g.gain.exponentialRampToValueAtTime(0.0003, t + 1.9);
    f1.connect(f2).connect(g).connect(this.out());
    for (let i = 0; i < 14; i++) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      const b = rand(140, 330);
      o.frequency.setValueAtTime(b * 0.94, t);
      o.frequency.linearRampToValueAtTime(b * 1.04, t + 0.35);
      o.frequency.linearRampToValueAtTime(b * 0.86, t + 1.9);
      o.connect(f1);
      o.start(t + rand(0, 0.08));
      o.stop(t + 2);
    }
    const n = c.createBufferSource(),
      ng = c.createGain();
    ng.gain.value = 3;
    n.buffer = this.noise(2);
    n.connect(ng).connect(f1);
    n.start(t);
    n.stop(t + 2);
  },
  chant() {
    const c = this.ctx,
      v = this.cv();
    if (!c || v <= 0) return;
    const t0 = c.currentTime + 0.05,
      bt = 0.42;
    const out = c.createGain();
    out.gain.value = v;
    out.connect(this.out());
    const nb = this.noise(0.3);
    for (const b of [0, 1, 2, 2.5, 3, 4, 5, 6, 6.5, 7, 8, 10, 12, 14])
      for (let k = 0; k < 6; k++) {
        const t = t0 + b * bt + rand(-0.02, 0.02),
          s = c.createBufferSource();
        s.buffer = nb;
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = rand(1300, 2200);
        f.Q.value = 1.2;
        const g = c.createGain();
        g.gain.setValueAtTime(b >= 8 ? 0.05 : 0.08, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        s.connect(f).connect(g).connect(out);
        s.start(t);
        s.stop(t + 0.14);
      }
    const f1 = c.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 500;
    f1.Q.value = 1.1;
    const f2 = c.createBiquadFilter();
    f2.type = 'lowpass';
    f2.frequency.value = 1400;
    f1.connect(f2).connect(out);
    for (const [b, m, d] of [
      [8, 55, 1],
      [9, 55, 1],
      [10, 59, 0.5],
      [10.5, 57, 0.5],
      [11, 62, 2],
      [13, 59, 1],
      [14, 57, 1],
      [15, 55, 2],
    ]) {
      const t = t0 + b * bt,
        dur = d * bt,
        g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.02, t + 0.06);
      g.gain.setValueAtTime(0.02, t + dur * 0.8);
      g.gain.linearRampToValueAtTime(0, t + dur);
      g.connect(f1);
      for (let k = 0; k < 8; k++) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(m + (k % 3 === 0 ? -12 : 0)) * (1 + rand(-0.012, 0.012));
        o.connect(g);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    }
  },
  siuCrowd(delay = 0.5) {
    const c = this.ctx,
      v = this.cv();
    if (!c || v <= 0) return;
    const t = c.currentTime + delay;
    const out = c.createGain();
    out.gain.value = v;
    out.connect(this.out());
    const s = c.createBufferSource();
    s.buffer = this.noise(0.5);
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4500;
    const sg = c.createGain();
    sg.gain.setValueAtTime(0, t);
    sg.gain.linearRampToValueAtTime(0.05, t + 0.06);
    sg.gain.linearRampToValueAtTime(0, t + 0.2);
    s.connect(hp).connect(sg).connect(out);
    s.start(t);
    s.stop(t + 0.25);
    const src = c.createGain();
    const f1 = c.createBiquadFilter(),
      f2 = c.createBiquadFilter();
    f1.type = f2.type = 'bandpass';
    f1.Q.value = 5;
    f2.Q.value = 7;
    const v0 = t + 0.16;
    f1.frequency.setValueAtTime(280, v0);
    f1.frequency.linearRampToValueAtTime(320, v0 + 0.6);
    f2.frequency.setValueAtTime(2250, v0);
    f2.frequency.setValueAtTime(2250, v0 + 0.12);
    f2.frequency.exponentialRampToValueAtTime(850, v0 + 0.6);
    const g = c.createGain();
    g.gain.setValueAtTime(0, v0);
    g.gain.linearRampToValueAtTime(0.07, v0 + 0.08);
    g.gain.setValueAtTime(0.07, v0 + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0005, v0 + 1.9);
    const g2 = c.createGain();
    g2.gain.value = 0.55;
    src.connect(f1).connect(g);
    src.connect(f2).connect(g2).connect(g);
    g.connect(out);
    for (let i = 0; i < 18; i++) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      const b = rand(110, 250);
      o.frequency.setValueAtTime(b, v0);
      o.frequency.linearRampToValueAtTime(b * 1.12, v0 + 0.35);
      o.frequency.linearRampToValueAtTime(b * 1.08, v0 + 1.9);
      o.connect(src);
      o.start(v0 + rand(0, 0.06));
      o.stop(v0 + 2);
    }
  },
  setMuted(m) {
    this.muted = m;
  },
};

export { mtof, sfx };
