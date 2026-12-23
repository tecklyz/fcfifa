import {
  $,
  FL,
  FW,
  SK,
  SK_KEYS,
  STADIUMS,
  all,
  ball,
  dxz,
  lg,
  lgOrd,
  lgPlaying,
  lgTable,
  matchMinute,
  ment,
  net,
  pname,
  rand,
  sfx,
  shirtN,
  stadium,
  state,
  teams,
  uclPlaying,
  wc,
  wcPlaying,
} from '../game.js';

/* ---------- Commentary ---------- */
// Spoken with the browser's built-in voices (no audio files), with optional subtitles. Two commentators:
// 0 calls the action, 1 adds a comment after the big moments. Every line here is original.
const NW = ['nil', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const nw = (n) => NW[n] || String(n);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pk = (a) => a[Math.floor(Math.random() * a.length)];
function tnm(t) {
  const T = teams[t];
  return T ? T.short || T.name : '';
}
function nmP(p) {
  return pname(p) || `the number ${shirtN(p.num)}`;
} // "Haaland" or "the number 9"
function nmPT(p) {
  return pname(p) || `${tnm(p.team)}'s number ${shirtN(p.num)}`;
} // with the team when there's no name
// a score written with digits for the subtitles and with words for the voice
const scS = (a, b) => `⟨${a}–${b}|${nw(a)}-${nw(b)}⟩`;
function scoreLine() {
  const [a, b] = state.score;
  if (a === b) return a === 0 ? 'Still goalless.' : `All square at ${scS(a, b)}.`;
  const w = a > b ? 0 : 1;
  return `${tnm(w)} lead ${scS(Math.max(a, b), Math.min(a, b))}.`;
}
function compIntro(A, B, stad) {
  try {
    if (wcPlaying) {
      const st = wc.stage || '';
      const lbl =
        st[0] === 'G'
          ? 'group stage'
          : { R32: 'round of 32', R16: 'round of 16', QF: 'quarter-finals', SF: 'semi-finals', F: 'final day' }[st] ||
            'knockouts';
      return pk([
        `Welcome to ${stad} for the World Cup ${lbl}. ${A} against ${B}.`,
        `It's World Cup time at ${stad}. ${A} take on ${B} in the ${lbl}.`,
      ]);
    }
    if (lgPlaying) {
      const f = lgPlaying.f,
        pos = lgTable().findIndex((r) => r.c === lg.me) + 1;
      return (
        `Matchday ${f.md} of the league season, here at ${stad}. ${A} take on ${B}.` +
        (f.md > 1 ? ` ${tnm(0)} start the day ${lgOrd(pos)} in the table.` : '')
      );
    }
    if (uclPlaying) {
      const f = uclPlaying.f,
        lbl =
          {
            L: 'league phase',
            PO: 'knockout play-off',
            R16: 'round of 16',
            QF: 'quarter-final',
            SF: 'semi-final',
            F: 'final',
          }[f.st] || 'Champions League';
      let s =
        f.st === 'F'
          ? `It's the Champions League final, here at ${stad}! ${A} against ${B}.`
          : `Champions League night at ${stad}. ${A} take on ${B} in the ${lbl}${f.leg ? `, ${f.leg === 2 ? 'second' : 'first'} leg` : ''}.`;
      const g = uclPlaying.agg;
      if (g) {
        s +=
          g.me === g.opp
            ? ` It's level at ${scS(g.me, g.opp)} from the first leg.`
            : ` ${g.me > g.opp ? A : B} lead ${scS(Math.max(g.me, g.opp), Math.min(g.me, g.opp))} from the first leg.`;
      }
      return s;
    }
  } catch (e) {}
  return pk([
    `Good evening and welcome to ${stad}, where ${A} take on ${B}.`,
    `Welcome to ${stad}. It's ${A} against ${B}, and the atmosphere is building.`,
    `${A} versus ${B} here at ${stad}. Let's get going.`,
  ]);
}

const comm = {
  cutAt: -1e9,
  wait: 0,
  utt: null,
  gapT: 0,
  mode: 'voice',
  vol: 0.9,
  q: [],
  cur: null,
  curT: 0,
  voices: [null, null],
  chatT: 8,
  late: false,
  log: [],
  n: 0,
  seen: 0,
  unlocked: false,
  subT: 0,
  load() {
    try {
      const s = JSON.parse(localStorage.getItem('fcfifa-comm') || '{}');
      if (['off', 'voice', 'subs'].includes(s.mode)) this.mode = s.mode;
      if (s.vol >= 0 && s.vol <= 1) this.vol = s.vol;
    } catch (e) {}
  },
  save() {
    try {
      localStorage.setItem('fcfifa-comm', JSON.stringify({ mode: this.mode, vol: this.vol }));
    } catch (e) {}
  },
  tts() {
    return this.mode === 'voice' && 'speechSynthesis' in window;
  },
  pickVoices() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
    if (!vs.length) return;
    const by = (re, ex) => vs.find((v) => re.test(v.name + ' ' + v.lang) && v !== ex);
    const a = by(/Google UK English Male|Daniel|Arthur|Ryan|en-GB/i) || vs[0];
    const b = by(/Google US English|Samantha|Aaron|Guy|Alex|en-US|en-AU|en-IE/i, a) || vs.find((v) => v !== a) || a;
    this.voices = [a, b];
  },
  unlock() {
    if (this.unlocked || !('speechSynthesis' in window)) return;
    this.unlocked = true;
    try {
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      speechSynthesis.speak(u);
    } catch (e) {}
  },
  stop() {
    this.q.length = 0;
    this.cur = null;
    clearTimeout(this.wait);
    this.wait = 0;
    this.hush();
    this.hideSub();
  },
  reset() {
    this.stop();
    this.log = [];
    this.n = 0;
    this.chatT = 0.5;
    this.late = false;
  },
  // pri: 1 chatter, 2 normal, 2.5 outcomes, 3 big moments. ex: 0 calm, 1 lively, 2 shouting
  say(text, o = {}) {
    if (this.mode === 'off' || !text) return;
    const it = { text, who: o.who || 0, pri: o.pri || 2, ex: o.ex || 0, gap: o.gap || 0, at: performance.now() };
    if (this.cur && it.pri > this.cur.pri && it.who === 0) {
      this.q = this.q.filter((x) => x.pri >= it.pri);
      this.cut();
    } else if (this.cur || this.q.length || this.wait) {
      if (it.pri <= 1) return;
      if (this.q.length >= 5) this.q.shift();
    }
    if (o.rate) it.rate = o.rate;
    if (o.pitch) it.pitch = o.pitch;
    this.q.push(it);
    if (!this.cur && !this.wait) this.next();
  },
  cut() {
    this.cur = null;
    this.hush();
  },
  hush() {
    try {
      if ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending)) {
        speechSynthesis.cancel();
        this.cutAt = performance.now();
      }
    } catch (e) {}
  },
  next() {
    const now = performance.now();
    // Chrome silently drops a line that starts right after the voice was interrupted, so wait a moment first
    if (this.tts() && now - this.cutAt < 260) {
      this.cur = null;
      clearTimeout(this.wait);
      this.wait = setTimeout(
        () => {
          this.wait = 0;
          if (!this.cur) this.next();
        },
        270 - (now - this.cutAt),
      );
      return;
    }
    let it = this.q.shift();
    while (it && it.pri < 3 && now - it.at > 9000) it = this.q.shift();
    if (!it) {
      this.cur = null;
      return;
    }
    this.cur = it;
    const sub = it.text.replace(/⟨([^|⟩]*)\|([^⟩]*)⟩/g, '$1'),
      sp = it.text.replace(/⟨([^|⟩]*)\|([^⟩]*)⟩/g, '$2');
    const words = sp.split(/\s+/).length,
      rate = it.rate || (it.who ? 1 : 1.04 + it.ex * 0.08);
    it.t0 = performance.now();
    this.curT = (words * 0.36) / rate + 0.8 + it.gap;
    this.showSub(sub, it.who);
    if (this.tts()) {
      try {
        if (!this.voices[0]) this.pickVoices();
        const u = new SpeechSynthesisUtterance(sp),
          v = this.voices[it.who] || this.voices[0];
        if (v) {
          u.voice = v;
          u.lang = v.lang;
        } else u.lang = 'en-GB';
        u.rate = rate;
        u.pitch =
          it.pitch || (it.who ? (this.voices[1] && this.voices[1] !== this.voices[0] ? 1 : 0.78) : 1 + it.ex * 0.07);
        u.volume = this.vol;
        const me = it;
        u.onend = () => {
          if (this.cur === me) this.done();
        };
        u.onerror = u.onend;
        this.utt = u; // keep a reference: Chrome can lose the line (and never say it finished) if nothing holds on to it
        try {
          speechSynthesis.resume();
        } catch (e) {}
        speechSynthesis.speak(u);
      } catch (e) {}
    }
  },
  done() {
    this.cur = null;
    clearTimeout(this.gapT);
    this.gapT = setTimeout(() => {
      if (!this.cur && !this.wait) this.next();
    }, 120);
  },
  showSub(t, who) {
    const el = $('#commSub');
    if (this.mode === 'off') {
      el.hidden = true;
      return;
    }
    el.textContent = '';
    const b = document.createElement('b');
    b.textContent = who ? 'Co-commentator' : 'Commentator';
    el.append(b, document.createTextNode(t));
    el.hidden = false;
    this.subT = 0;
  },
  hideSub() {
    const el = $('#commSub');
    if (el) el.hidden = true;
  },
  tick(dt) {
    const m = state.mode;
    if (m === 'menu' || m === 'pause') {
      if ((this.cur || this.q.length) && performance.now() > (this.demoT || 0)) this.stop();
      return;
    }
    if (this.cur) {
      this.curT -= dt;
      // don't rely on the voice saying it's finished: if nothing is speaking any more, move on
      const quiet =
        this.tts() && performance.now() - this.cur.t0 > 700 && !speechSynthesis.speaking && !speechSynthesis.pending;
      if (quiet || this.curT < -(this.tts() ? 2 : 0) || (!this.tts() && this.curT <= 0)) {
        if (!quiet) this.hush();
        this.cur = null;
        this.next();
      }
    } // timer fallback if the voice never reports it finished
    else {
      this.subT += dt;
      if (this.subT > 1.4) this.hideSub();
    }
    // they never stop talking: as soon as nobody is speaking, someone says something
    if (!this.cur && !this.q.length && !this.wait && this.mode !== 'off') {
      this.chatT -= dt;
      if (this.chatT <= 0) {
        this.chatT = rand(0.25, 0.8);
        this.chatter();
      }
    }
  },
  recent: [],
  // pick a line that hasn't been said lately
  fresh(list) {
    for (let i = 0; i < 8; i++) {
      const l = pk(list);
      if (!this.recent.includes(l)) {
        this.recent.push(l);
        if (this.recent.length > 40) this.recent.shift();
        return l;
      }
    }
    return pk(list);
  },
  talk(list, o = {}) {
    this.say(this.fresh(list), Object.assign({ pri: 1 }, o));
  },
  chatter() {
    const m = state.mode;
    if (m !== this.cm) {
      this.cm = m;
      this.cmN = 0;
    }
    if ((m === 'half' || m === 'end') && ++this.cmN > 7) return;
    if (m === 'var')
      return this.talk(
        [
          'The referee has his finger to his ear.',
          'Everyone waiting on VAR.',
          'This is taking a while.',
          'Tense wait here.',
          'The players are crowding the referee.',
        ],
        { who: Math.random() < 0.5 ? 1 : 0 },
      );
    if (m === 'sp') return this.spTalk();
    if (m === 'fk') return this.fkTalk();
    if (m === 'replay') return this.replayTalk();
    if (m === 'half') return this.halfTalk();
    if (m === 'so') return this.soTalk();
    if (m === 'end') return this.endTalk();
    if (m !== 'play') return;
    if (state.goalTimer > 0)
      return this.talk([
        'Listen to this crowd!',
        'The players are all over him!',
        'What a moment that is!',
        'The bench is on its feet!',
        'You could hear that goal for miles!',
        'Look what it means to them!',
      ]);
    if (!this.late && state.matchLen && !state.et && matchMinute() >= 85) {
      this.late = true;
      const d = Math.abs(state.score[0] - state.score[1]);
      return this.say(
        d <= 1 ? 'We are into the final minutes, and this is still in the balance.' : 'Into the final minutes here.',
        { pri: 1 },
      );
    }
    // two in five lines go to the co-commentator
    if (Math.random() < 0.4) return this.talk(this.punditLines(), { who: 1 });
    this.talk(this.playLines(), { ex: this.danger() ? 1 : 0 });
  },
  danger() {
    const o = ball.owner;
    return !!(o && o.role !== 'GK' && (o.pos.x * o.T.dir) / FL > 0.55);
  },
  playLines() {
    const o = ball.owner;
    if (!o) {
      const sp = Math.hypot(ball.vel.x, ball.vel.z);
      return sp > 14
        ? ['The ball is pinged forward…', 'Long ball over the top…', 'Here it comes…', 'Searching pass…']
        : ['Loose ball…', 'Up for grabs.', 'It breaks free.', 'Who wants it?', 'Fifty-fifty here.', 'Second ball…'];
    }
    const n = nmP(o),
      N = cap(n),
      t = tnm(o.team),
      a = (o.pos.x * o.T.dir) / FL,
      opp = teams[1 - o.team];
    if (o.role === 'GK')
      return [
        'The keeper has it.',
        `${t} keeper looking to start an attack.`,
        'Keeper takes his time.',
        'The keeper scans his options.',
      ];
    let close = 99;
    for (const q of opp.players) if (!q.off) close = Math.min(close, dxz(q.pos, o.pos));
    const sp = Math.hypot(o.vel.x, o.vel.z),
      wide = Math.abs(o.pos.z) > FW * 0.62,
      L = [];
    if (close < 2.2)
      L.push(
        `${N} under pressure…`,
        `${N} is closed down quickly.`,
        `${N} has to be careful here.`,
        `${N} holds him off.`,
      );
    if (sp > 7) L.push(`${N} picks up speed!`, `${N} is away!`, `${N} driving forward!`, `${N} on the charge!`);
    if (wide) L.push(`${N} down the wing…`, `${N} hugging the touchline.`, `${N} out wide, looking for a cross.`);
    if (a > 0.55)
      L.push(
        `${N} in a dangerous position…`,
        `${t} are threatening here.`,
        `${N}, looking for an opening.`,
        `${N} on the edge of the box…`,
        `Can ${n} find a way through?`,
        `${N} into the area…`,
      );
    else if (a < -0.3)
      L.push(
        `${t} building from the back.`,
        `${N} on the ball in his own half.`,
        `Patient from ${t}.`,
        `${N} plays it around the back.`,
        `${t} keeping the ball.`,
      );
    else
      L.push(
        `${N} on the ball.`,
        `${N} looks up…`,
        `${t} knocking it around nicely.`,
        `${N} in the middle of the park.`,
        `Good spell of possession for ${t}.`,
        `${N} takes a touch.`,
        `${N} spots a pass…`,
      );
    return L;
  },
  punditLines() {
    const [a, b] = state.score,
      mn = matchMinute(),
      lead = a === b ? -1 : a > b ? 0 : 1,
      A = tnm(0),
      B = tnm(1),
      L = [];
    const tp = state.poss[0] + state.poss[1] || 1,
      pa = Math.round((state.poss[0] / tp) * 100),
      sh = state.shots || [0, 0],
      fo = state.fouls || [0, 0],
      ye = state.yel || [0, 0],
      of = state.offN || [0, 0];
    const stad = (STADIUMS.find((s) => s.id === stadium) || { name: 'this ground' }).name;
    if (lead < 0)
      L.push(
        a === 0 ? 'Still goalless, but there is plenty going on.' : 'Level, and it could go either way.',
        'Whoever scores next will be in a great position.',
        'Neither side wants to give an inch.',
        'It is finely balanced, this.',
      );
    else {
      const W = tnm(lead),
        Lo = tnm(1 - lead),
        d = Math.abs(a - b);
      L.push(
        d >= 2 ? `${W} are well in control.` : `${W} are just ahead, but it is tight.`,
        `${Lo} need a goal.`,
        `${Lo} have to take a few more risks now.`,
        d >= 3 ? `This is turning into a long night for ${Lo}.` : `${W} cannot afford to sit back.`,
      );
    }
    if (pa >= 58) L.push(`${A} have had ${pa} percent of the ball.`, `${B} are doing a lot of chasing.`);
    else if (pa <= 42) L.push(`${B} have had ${100 - pa} percent of the ball.`, `${A} are doing a lot of chasing.`);
    if (sh[0] + sh[1] > 0) L.push(`${A} have had ${nw(sh[0])} ${sh[0] === 1 ? 'shot' : 'shots'}, ${B} ${nw(sh[1])}.`);
    if (fo[0] + fo[1] >= 3)
      L.push(`${nw(fo[0] + fo[1])} fouls already. The referee is busy.`, 'Some crunching tackles in this game.');
    if (ye[0] + ye[1] > 0) L.push('Players on a yellow will have to be careful now.');
    if (of[0] + of[1] > 0) L.push('They need to time those runs better.', 'The defensive line has been very good.');
    if (mn < 15)
      L.push(
        `Just ${nw(Math.max(1, mn))} ${mn <= 1 ? 'minute' : 'minutes'} gone.`,
        'Both sides still feeling each other out.',
        'A bright start from both teams.',
      );
    else if (mn >= 60 && mn < 85)
      L.push('We are past the hour mark.', 'The legs will start to go soon.', 'Time for a change of approach, maybe.');
    else if (mn >= 40 && mn < 46) L.push('Getting close to half-time.');
    if (state.et) L.push('Extra time, and the legs are really heavy now.', 'Penalties are looming if nobody scores.');
    for (const ti of [0, 1]) {
      if (ment[ti] >= 3) L.push(`${tnm(ti)} have really gone for it with that attacking setup.`);
      if (ment[ti] <= 1) L.push(`${tnm(ti)} are sitting very deep.`);
    }
    const g = state.gls || {};
    for (const [i, c] of Object.entries(g)) {
      const p = all[+i];
      if (p && c >= 1) L.push(`${cap(nmPT(p))} already has ${c > 1 ? nw(c) + ' goals' : 'a goal'} today.`);
    }
    const W = {
      night: 'The floodlights make this place special.',
      rain: 'The rain is making the surface really quick.',
      sun: 'Lovely sunshine for football.',
      indoor: 'Under the roof here, the noise is incredible.',
    }[stadium];
    L.push(
      `Great atmosphere here at ${stad}.`,
      W || 'What a setting.',
      'The midfield battle is fascinating.',
      'You have to be patient against a team like this.',
      'The full-backs are pushing really high.',
      'Lots of space opening up in midfield.',
      'The keepers have hardly been tested.',
      'It is all about that final ball.',
      'The fans are making themselves heard.',
      'One moment of quality could settle this.',
      'Discipline is going to matter today.',
      'Good tempo to this game.',
    );
    try {
      if (uclPlaying && uclPlaying.agg) {
        const g2 = uclPlaying.agg,
          x = a + g2.me,
          y = b + g2.opp;
        L.push(
          x === y
            ? `Level on aggregate at ${scS(x, y)}.`
            : `${tnm(x > y ? 0 : 1)} lead ${scS(Math.max(x, y), Math.min(x, y))} on aggregate.`,
        );
      }
      if ((uclPlaying && uclPlaying.f.st === 'F') || (wcPlaying && wcPlaying.ko))
        L.push('Huge stakes tonight.', 'Nobody wants to be on the wrong end of this one.');
    } catch (e) {}
    return L;
  },
  spTalk() {
    const sp = state.sp;
    if (!sp) return;
    const t = tnm(sp.tm),
      k = sp.kind;
    if (k === 'Corner')
      return this.talk([
        'Everyone up in the box.',
        'Who is going to attack this?',
        'Big bodies in the area.',
        'Lots of pushing and pulling in there.',
        `${t} have a few tall players up.`,
        'Dangerous delivery coming.',
      ]);
    if (k === 'Throw-in')
      return this.talk([
        `Throw-in for ${t}.`,
        'Quick throw on.',
        'Looking for a teammate.',
        `${t} take it from the touchline.`,
      ]);
    if (k === 'Goal kick')
      return this.talk([
        'Goal kick.',
        'The keeper will look to go long.',
        'Short or long here?',
        `${t} restart from the back.`,
      ]);
    this.talk([
      'They will look to work this one.',
      'Free kick, and players getting into position.',
      'A chance to get the ball forward.',
      `${t} take their time over this.`,
    ]);
  },
  fkTalk() {
    const fk = state.fk;
    if (!fk) return;
    if (fk.pen)
      return this.talk([
        'Can he hold his nerve?',
        'The keeper bouncing on his line.',
        'Total silence in the stadium.',
        'He has to pick his spot.',
        'Big moment, this.',
      ]);
    this.talk([
      'The wall is lining up.',
      'The keeper is organising his wall.',
      'Right in the shooting zone.',
      'Over the wall or around it?',
      'This is a real chance.',
      'He has been practising these.',
    ]);
  },
  replayTalk() {
    this.talk(
      [
        'Let us have another look at that.',
        'Watch the run here.',
        'Look at the technique!',
        'The keeper got nowhere near it.',
        'Just watch this again.',
        'Brilliant from start to finish.',
        'Look at the space he found.',
      ],
      { who: Math.random() < 0.6 ? 1 : 0 },
    );
  },
  halfTalk() {
    const [a, b] = state.score,
      sh = state.shots || [0, 0];
    this.talk(
      [
        `At the break it is ${tnm(0)} ${scS(a, b)} ${tnm(1)}.`,
        `${tnm(0)} had ${nw(sh[0])} ${sh[0] === 1 ? 'shot' : 'shots'} in that half, ${tnm(1)} ${nw(sh[1])}.`,
        'Plenty for the managers to think about.',
        'I expect changes at the break.',
        'A lot of running in that first half.',
        'The second half could be very different.',
      ],
      { who: Math.random() < 0.5 ? 1 : 0 },
    );
  },
  soTalk() {
    this.talk(
      [
        'The tension is unbearable.',
        'Who wants to be the hero?',
        'The keeper needs a big save here.',
        'You can barely watch.',
        'Every kick could decide it.',
        'Nerves everywhere.',
        'Pick your spot and hit it.',
      ],
      { who: Math.random() < 0.4 ? 1 : 0 },
    );
  },
  endTalk() {
    const [a, b] = state.score;
    this.talk(
      [
        'What a game that was.',
        'Good performance all round.',
        a === b ? 'Honours even in the end.' : `${tnm(a > b ? 0 : 1)} deserved that.`,
        'Plenty to talk about after this one.',
        'The fans will be talking about this for a while.',
        'Thank you for joining us.',
        'We will see you next time.',
      ],
      { who: Math.random() < 0.5 ? 1 : 0 },
    );
  },
  ev(k, a) {
    if (this.mode === 'off' || !a || typeof a !== 'object') return;
    const P = (i) => (Number.isInteger(i) && i >= 0 && i < all.length ? all[i] : null);
    try {
      (this.E[k] || (() => {})).call(this, a, P);
    } catch (e) {}
  },
  E: {
    intro(a) {
      const stad = (STADIUMS.find((s) => s.id === stadium) || { name: 'the stadium' }).name;
      this.say(compIntro(tnm(0), tnm(1), stad), { pri: 2 });
      this.say(
        pk([
          'Should be a good one.',
          'Both sides will fancy their chances tonight.',
          'I am expecting goals in this one.',
          'Big game. Let us see who wants it more.',
        ]),
        { who: 1, pri: 2 },
      );
    },
    introPens() {
      this.say(`Straight to penalties: ${tnm(0)} against ${tnm(1)}. Best of five.`, { pri: 2 });
      this.say(pk(['Nerves of steel needed now.', 'The loneliest walk in football.']), { who: 1, pri: 2 });
    },
    goal(a, P) {
      const p = P(a.p),
        t = a.t,
        [s0, s1] = state.score,
        mine = t === 0 ? s0 : s1,
        theirs = t === 0 ? s1 : s0,
        late = state.et || matchMinute() >= 85;
      let shout = pk(['Goal!', 'It is in!', 'What a goal!', 'He scores!']),
        body;
      if (a.own || !p)
        body = pk([
          `Oh dear, it is an own goal! ${tnm(t)} are gifted that one.`,
          `Turned into his own net! ${tnm(t)} will take it.`,
        ]);
      else if (a.kind === 'pen')
        body = pk([`${cap(nmP(p))} sends the keeper the wrong way!`, `Coolly put away from the spot by ${nmPT(p)}!`]);
      else if (a.kind === 'fk')
        body = pk([
          `${cap(nmP(p))} curls it in from the free kick! What a strike!`,
          `Over the wall and in! Brilliant from ${nmPT(p)}!`,
        ]);
      else if (a.kind === 'header')
        body = pk([`${cap(nmP(p))} rises highest and heads it home!`, `A towering header from ${nmPT(p)}!`]);
      else
        body = pk([
          `${cap(nmPT(p))} finds the net!`,
          `${cap(nmPT(p))} buries it!`,
          `Clinical from ${nmPT(p)}!`,
          `${cap(nmPT(p))} lashes it in!`,
          `And ${nmPT(p)} makes no mistake!`,
        ]);
      if (a.siu) this.say('⟨SIUUUUU!|See-yooooo!⟩', { pri: 3, ex: 2, rate: 0.8, pitch: 1.4 });
      this.say(`${shout} ${body}`, { pri: 3, ex: 2 });
      if (a.siu) this.say('⟨SIUUUUU!|See-yooooo!⟩', { who: 1, pri: 3, ex: 2, rate: 0.8, pitch: 1.3 });
      let after;
      if (a.g === 3) after = "That's his hat-trick!";
      else if (a.g === 2 && Math.random() < 0.6) after = 'His second of the game!';
      else if (mine === theirs) after = pk([`${tnm(t)} are level!`, `And it is all square again at ${scS(s0, s1)}!`]);
      else if (late && mine === theirs + 1) after = pk(['Surely that is the winner!', 'That could be the winner!']);
      else if (mine === theirs + 1 && mine === 1) after = `${tnm(t)} lead!`;
      else after = scoreLine();
      this.say(after, { pri: 3, ex: 1 });
      this.say(
        a.own
          ? pk(['He will want to forget that one.', 'Cruel luck there.'])
          : a.kind === 'pen'
            ? pk(['Never in doubt.', 'Ice cold.'])
            : a.kind === 'header'
              ? pk(['Great movement to get there first.', 'Unstoppable header.'])
              : a.kind === 'fk'
                ? pk(['The keeper could only watch.', 'Pure technique.'])
                : pk([
                    'What a finish. The keeper had no chance.',
                    'You cannot defend against that.',
                    'Brilliant composure.',
                    'Look at the celebrations!',
                    'The fans are loving this.',
                  ]),
        { who: 1, pri: 3 },
      );
    },
    shot(a, P) {
      const p = P(a.p);
      if (!p) return;
      this.say(
        pk([`${cap(nmP(p))} shoots!`, `${cap(nmP(p))} has a go!`, `${cap(nmP(p))} lets fly!`, `Here is ${nmP(p)}…`]),
        { pri: 2, ex: 1 },
      );
    },
    save(a, P) {
      const k = P(a.p),
        n = k && pname(k);
      if (a.hold)
        this.say(pk(['Comfortable for the keeper.', 'Straight into the arms of the keeper.', 'Gathered safely.']), {
          pri: 2.5,
        });
      else {
        this.say(
          pk([
            `Saved! Great stop from the ${tnm(a.t)} keeper.`,
            'What a save!',
            'The keeper gets down well!',
            n ? `Kept out by ${n}!` : 'Brilliantly kept out!',
          ]),
          { pri: 2.5, ex: 1.5 },
        );
        if (Math.random() < 0.45)
          this.say(pk(['He should have scored there.', 'Superb reflexes.', 'Good positioning from the keeper.']), {
            who: 1,
            pri: 2,
          });
      }
    },
    wood(a) {
      this.say(
        pk([
          `Off the ${a.bar ? 'crossbar' : 'post'}!`,
          `It has hit the ${a.bar ? 'bar' : 'woodwork'}! So close!`,
          `Rattles the ${a.bar ? 'bar' : 'post'}!`,
        ]),
        { pri: 2.5, ex: 1.6 },
      );
      if (Math.random() < 0.5) this.say(pk(['Inches away!', 'Unlucky!', 'The width of the post.']), { who: 1, pri: 2 });
    },
    wall() {
      this.say(pk(['Into the wall.', 'Blocked by the wall.']), { pri: 2.5 });
    },
    miss(a, P) {
      const p = P(a.p);
      this.say(
        a.over
          ? pk(['Over the bar!', 'That is high and wide.'])
          : pk(['Just wide!', 'Not far away.', p ? `${cap(nmP(p))} drags it wide.` : 'Wide of the post.']),
        { pri: 2.5, ex: 1 },
      );
    },
    foul(a, P) {
      const o = P(a.o),
        v = P(a.v);
      if (!o) return;
      const n = nmPT(o);
      if (a.hand)
        this.say(
          pk([
            'Handball! The referee has seen it!',
            'No! He used his hand, and the referee blows!',
            'The referee spotted the hand!',
          ]),
          { pri: 3, ex: 1.5 },
        );
      if (a.card === 'red') {
        this.say(`Straight red! ${cap(n)} is sent off!`, { pri: 3, ex: 2 });
        this.say(pk(['That is a reckless challenge.', 'He can have no complaints.']), { who: 1, pri: 3 });
      } else if (a.card === 'second') this.say(`That is a second yellow for ${n}, and he is off!`, { pri: 3, ex: 1.5 });
      else if (a.card === 'yellow')
        this.say(pk([`The yellow card comes out for ${n}.`, `${cap(n)} goes into the book.`]), { pri: 2.5 });
      if (a.pen)
        this.say(
          pk(['Penalty! The referee points to the spot!', `Penalty! ${cap(nmP(o))} brings him down in the box!`]),
          { pri: 3, ex: 2 },
        );
      else if (!a.card && Math.random() < 0.7)
        this.say(
          pk([
            `Foul by ${n}.`,
            `The referee blows. ${cap(nmP(o))} catches his man.`,
            v ? `Free kick to ${tnm(v.team)}.` : 'Free kick.',
          ]),
          { pri: 2 },
        );
    },
    offside(a, P) {
      const p = P(a.p);
      if (!p) return;
      this.say(
        pk([
          `The flag is up. ${cap(nmPT(p))} is offside.`,
          `Offside. ${cap(nmP(p))} went too early.`,
          `${cap(nmPT(p))} strayed offside there.`,
        ]),
        { pri: 2.5 },
      );
      if (Math.random() < 0.3) this.say(pk(['Mistimed the run.', 'Good line from the defence.']), { who: 1, pri: 2 });
    },
    corner(a) {
      if (Math.random() < 0.65) this.say(pk([`Corner to ${tnm(a.t)}.`, `${tnm(a.t)} win a corner.`]), { pri: 2 });
    },
    fkDirect(a, P) {
      const p = P(a.p);
      if (!p) return;
      this.say(
        pk([`Free kick in a dangerous area. ${cap(nmPT(p))} stands over it.`, `${cap(nmPT(p))} lines this one up…`]),
        { pri: 2 },
      );
    },
    penTake(a, P) {
      const p = P(a.p);
      if (!p) return;
      this.say(pk([`${cap(nmPT(p))} to take it…`, `Up steps ${nmPT(p)}…`]), { pri: 2.5, ex: 1 });
    },
    tackle(a, P) {
      const p = P(a.p);
      if (!p) return;
      this.say(pk([`Good tackle from ${nmP(p)}.`, `${cap(nmP(p))} wins it back.`, `Well won by ${nmP(p)}.`]), {
        pri: 1.2,
      });
    },
    var(a) {
      this.say(
        a.kind === 'goal'
          ? pk([
              `Hold on… VAR is checking this goal. ${a.reason}.`,
              `Wait! The referee is listening to VAR. ${a.reason}.`,
            ])
          : a.kind === 'pen'
            ? pk(['VAR is having a look at this penalty.', 'Hold on, they are checking the penalty.'])
            : a.kind !== 'chk'
              ? pk([`They have challenged it. ${a.reason}`, `VAR will take a look. ${a.reason}`])
              : pk([
                `VAR wants a look at something. ${a.reason}.`,
                'Play has stopped. VAR is checking a possible penalty.',
              ]),
        { pri: 3, ex: 1.2 },
      );
    },
    varRes(a) {
      if (a.kind === 'goal')
        this.say(
          a.ok
            ? a.on
              ? pk(['Not offside! The goal stands!', 'He was onside! The goal stands!'])
              : pk(['The goal stands!', 'It is given! The goal stands!'])
            : pk([`No goal! VAR rules it out. ${a.why}.`, `Disallowed! ${a.why}.`]),
          { pri: 3, ex: 2 },
        );
      else if (a.kind === 'off')
        this.say(a.ok ? 'He was offside. The flag was right.' : 'Not offside! The flag was wrong!', { pri: 3, ex: 1.5 });
      else if (a.kind === 'pen')
        this.say(a.ok ? 'The penalty stands!' : 'VAR overturns it. No penalty!', { pri: 3, ex: 1.5 });
      else
        this.say(a.ok ? 'Nothing there. Play on.' : `Penalty! VAR gives a penalty to ${tnm(a.t)}!`, {
          pri: 3,
          ex: a.ok ? 0.5 : 2,
        });
      if (Math.random() < 0.6)
        this.say(
          a.ok
            ? pk(['Right decision, I think.', 'The fans can breathe again.'])
            : pk(['That is a huge call.', 'They will not be happy with that.', 'VAR strikes again!']),
          { who: 1, pri: 3 },
        );
    },
    sub(a, P) {
      const p = P(a.p);
      if (!p) return;
      const off = a.offName || `the number ${a.off}`;
      this.say(
        pk([
          `A change for ${tnm(a.t)}: ${off} makes way for ${nmP(p)}.`,
          `${tnm(a.t)} make a substitution. ${cap(off)} comes off, ${nmP(p)} comes on.`,
          `Fresh legs for ${tnm(a.t)}: ${nmP(p)} replaces ${off}.`,
        ]),
        { pri: 2 },
      );
      if (Math.random() < 0.5)
        this.say(pk(['He looked tired, that one.', 'Smart change.', 'That should give them a lift.']), {
          who: 1,
          pri: 2,
        });
    },
    trick(a, P) {
      const p = P(a.p);
      if (!p) return;
      const n = cap(nmP(p));
      if (a.volley)
        return this.say(
          pk([
            `${n} flicks it over his own head… and hits it on the volley!`,
            `Rainbow flick from ${nmP(p)}, and he volleys it!`,
            `${n} with the flick… VOLLEY!`,
          ]),
          { pri: 2.6, ex: 2 },
        );
      if (a.hand)
        return this.say(
          pk([
            `${n} flicks it over his head… and he's punched it at goal with his hand!`,
            `Rainbow flick from ${nmP(p)}… he goes up… with the HAND!`,
            `${n} leaps… was that the hand?`,
          ]),
          { pri: 2.6, ex: 2 },
        );
      this.say(
        a.bike
          ? pk([
              `${n} with the rainbow flick… and the bicycle kick!`,
              `Rainbow flick from ${nmP(p)}… he's going overhead!`,
              `${n} flicks it over… OVERHEAD KICK!`,
            ])
          : pk([`A rainbow flick from ${nmP(p)}!`, `${n} with the rainbow flick! Outrageous!`]),
        { pri: 2.6, ex: 2 },
      );
    },
    skill(a, P) {
      const p = P(a.p);
      if (!p) return;
      const mv = (SK[SK_KEYS[a.k]] || SK.stepover).name.toLowerCase();
      this.say(
        pk([
          `Lovely skill from ${nmP(p)}!`,
          `${cap(nmP(p))} with the ${mv}!`,
          `The ${mv} from ${nmP(p)}!`,
          `${cap(nmP(p))} tries the ${mv}…`,
        ]),
        { pri: 1.2, ex: 1 },
      );
    },
    half() {
      this.say(`That is half-time. ${scoreLine()}`, { pri: 3 });
      const [a, b] = state.score;
      this.say(
        a === b
          ? pk(['All to play for in the second half.', 'Tight game, this.'])
          : pk(['Plenty of time for a comeback.', 'A lot to think about at the break.']),
        { who: 1, pri: 3 },
      );
    },
    second() {
      this.say(pk(['We are back under way for the second half.', 'The second half is under way.']), { pri: 2 });
    },
    et() {
      this.say(
        uclPlaying && uclPlaying.agg
          ? 'Level on aggregate, so it is extra time!'
          : 'Still level, so we go to extra time!',
        { pri: 3, ex: 1 },
      );
      this.say('Tired legs out there now.', { who: 1, pri: 3 });
    },
    so() {
      this.say(
        state.pensOnly
          ? 'Here we go.'
          : pk(['And it is going to penalties!', 'Nothing to separate them. It is penalties!']),
        { pri: 3, ex: 1.5 },
      );
    },
    soKick(a, P) {
      const p = P(a.p),
        n = p ? nmPT(p) : 'He';
      if (a.out === 'goal')
        this.say(pk([`${cap(n)} scores!`, `Into the corner. ${cap(n)} makes no mistake.`, 'Buried it!']), {
          pri: 3,
          ex: 1.5,
        });
      else if (a.out === 'save')
        this.say(pk(['Saved! The keeper has guessed right!', 'Brilliant save!']), { pri: 3, ex: 2 });
      else
        this.say(
          a.out === 'post'
            ? 'Off the post!'
            : a.out === 'bar'
              ? 'Off the bar!'
              : pk(['He has missed it!', 'Wide! He has missed!']),
          { pri: 3, ex: 2 },
        );
    },
    ft() {
      const [a, b] = state.score,
        pe = state.pens;
      if (state.pensOnly) {
        if (pe)
          this.say(`${tnm(pe[0] > pe[1] ? 0 : 1)} win the shootout, ${scS(Math.max(...pe), Math.min(...pe))}!`, {
            pri: 3,
            ex: 2,
          });
        return;
      }
      const g = uclPlaying && uclPlaying.agg,
        won = pe ? (pe[0] > pe[1] ? 0 : 1) : a > b ? 0 : a < b ? 1 : -1;
      let s;
      if (won < 0) s = `It is all over, and it finishes ${scS(a, b)}.`;
      else if (pe) s = `${tnm(won)} win it on penalties!`;
      else s = `It is all over! ${tnm(won)} win ${scS(Math.max(a, b), Math.min(a, b))}!`;
      if (won >= 0 && g) s += ' They go through on aggregate!';
      try {
        if (won >= 0 && uclPlaying && uclPlaying.f.st === 'F') s += ` ${tnm(won)} are champions of Europe!`;
      } catch (e) {}
      this.say(s, { pri: 3, ex: won >= 0 ? 1.5 : 0.5 });
      this.say(pk(['What a game that was.', 'Good performance all round.', 'They will be happy with that.']), {
        who: 1,
        pri: 3,
      });
    },
  },
};
comm.load();
if ('speechSynthesis' in window) {
  comm.pickVoices();
  try {
    speechSynthesis.addEventListener('voiceschanged', () => comm.pickVoices());
  } catch (e) {}
}
for (const ev of ['pointerdown', 'keydown', 'touchstart'])
  window.addEventListener(ev, () => comm.unlock(), { capture: true, passive: true });
// host or single player: say it here, and send it to the online opponent
function commEv(k, a = {}) {
  if (net.on && !net.host) return;
  comm.ev(k, a);
  if (net.on && net.host) {
    comm.log.push([++comm.n, k, a]);
    if (comm.log.length > 6) comm.log.shift();
  }
}
function commApply(list) {
  if (!Array.isArray(list)) return;
  for (const e of list) {
    if (!Array.isArray(e) || !Number.isInteger(e[0]) || typeof e[1] !== 'string') continue;
    if (e[0] < comm.seen - 50) comm.seen = 0;
    if (e[0] > comm.seen) {
      comm.seen = e[0];
      if (e[1] === 'goal' && e[2] && e[2].siu) sfx.siuCrowd(0.3);
      comm.ev(e[1], e[2]);
    }
  }
}

/* commentary settings */
function syncCommUI() {
  document
    .querySelectorAll('#commSeg button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === comm.mode)));
  $('#commVol').value = Math.round(comm.vol * 100);
  $('#commNote').hidden = !(comm.mode === 'voice' && !('speechSynthesis' in window));
}
document.querySelectorAll('#commSeg button').forEach((b) =>
  b.addEventListener('click', () => {
    comm.mode = b.dataset.v;
    comm.save();
    syncCommUI();
    comm.stop();
    if (comm.mode !== 'off') {
      comm.unlock();
      comm.demoT = performance.now() + 3200; // let the sample play in the menu
      comm.say(comm.mode === 'voice' ? 'Commentary is on. Enjoy the game.' : 'Subtitles are on.', { pri: 2 });
      setTimeout(() => {
        if (state.mode === 'menu') comm.hideSub();
      }, 3200);
    }
  }),
);
$('#commVol').addEventListener('input', (e) => {
  comm.vol = e.target.value / 100;
  comm.save();
});
syncCommUI();

export { comm, commApply, commEv };
