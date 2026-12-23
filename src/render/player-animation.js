import * as THREE from 'three';
import { BR, SL, all, ball, celebPose, pointHands, clamp, dxz, inHands, isSiu, kf, lerp, rand, sideOf, smooth, state, teams, troph } from '../game.js';

/* ---------- Rendering ---------- */
function animatePlayer(p, dt, celeb, scorer, t) {
  const m = p.mesh,
    P = p.parts,
    L = P.legs,
    Ar = P.arms;
  for (const a of Ar) if (a.fing && a.fing.visible) a.fing.visible = false;
  pointHands(p, 0);
  if (p.lk && p.lk.ponyMesh && p.lk.ponyMesh.visible) {
    const sp = Math.hypot(p.vel.x, p.vel.z);
    p.lk.ponyMesh.rotation.x = p.lk.ponyMesh.userData.mullet
      ? -0.06 + Math.min(0.18, sp * 0.02) + Math.sin(p.phase * 2) * 0.03 * Math.min(1, sp / 6)
      : 0.35 + Math.min(0.8, sp * 0.08) + Math.sin(p.phase * 2) * 0.12 * Math.min(1, sp / 6);
  }
  m.position.set(p.pos.x, 0, p.pos.z);
  m.rotation.order = 'YXZ';
  m.rotation.x = 0;
  m.rotation.y = Math.PI / 2 - p.facing;
  const s = Math.hypot(p.vel.x, p.vel.z),
    idt = 1 / Math.max(dt, 1e-3);
  // turning and acceleration drive body lean
  let df = p.facing - (p.prevF ?? p.facing);
  df = Math.atan2(Math.sin(df), Math.cos(df));
  p.prevF = p.facing;
  p.turn = (p.turn || 0) + (df * idt - (p.turn || 0)) * Math.min(1, dt * 6);
  p.acc = (p.acc || 0) + ((s - (p.prevS ?? s)) * idt - (p.acc || 0)) * Math.min(1, dt * 5);
  p.prevS = s;
  p.amp += (Math.min(1, s / 8.6) - p.amp) * Math.min(1, dt * 7);
  const A = p.amp,
    k = Math.min(1, A * 1.8),
    idle = 1 - Math.min(1, A * 2.5);
  if (s > 0.2) p.phase += dt * (3.6 + s * 0.92);
  const ph = p.phase,
    sn = Math.sin(ph),
    cs = Math.cos(ph),
    br = Math.sin(t * 1.7 + p.num * 1.3),
    ws = Math.sin(t * 0.55 + p.num) * idle;
  // legs: stride, knee drive, planted feet
  for (const l of L) {
    const q = l.s < 0 ? 0 : Math.PI,
      a = Math.sin(ph + q),
      c = Math.cos(ph + q);
    const thigh = -a * (0.5 + 0.42 * A) * k - 0.07 * A - (0.12 + 0.05 * ws * l.s) * idle;
    const knee = k * (0.18 + (0.85 + 0.55 * A) * Math.max(0, c)) + (0.24 + 0.08 * ws * l.s) * idle + 0.04;
    const stance = clamp(smooth(-0.1, 0.5, -c) * Math.min(1, A * 3) + idle, 0, 1);
    l.hp.rotation.set(thigh, 0, 0);
    l.kn.rotation.x = knee;
    l.an.rotation.x = lerp(0.15 * A + Math.max(0, -a) * 0.55 * A, -(thigh + knee), stance);
    l.a = a;
  }
  P.hips.position.set(
    Math.sin(t * 0.55 + p.num) * 0.015 * idle,
    0.97 - 0.045 * A + Math.abs(sn) * 0.05 * A - 0.035 * idle + br * 0.002,
    0,
  );
  P.hips.rotation.set(0, sn * 0.14 * A, cs * 0.045 * A);
  const lean = clamp(0.08 * A + 0.12 * A * A + clamp(p.acc * 0.025, -0.18, 0.16), -0.2, 0.35);
  P.torso.rotation.set(lean + 0.03 * idle + br * 0.01 * idle, -sn * 0.26 * A, -cs * 0.035 * A);
  m.rotation.z = clamp(p.turn * s * 0.013, -0.3, 0.3);
  // arms swing against the legs, elbows bend as the arm comes forward
  for (const a of Ar) {
    const same = L[a.s < 0 ? 0 : 1].a;
    a.sh.rotation.set(
      same * (0.45 + 0.5 * A) * k + 0.06 + 0.04 * idle,
      -a.s * 0.12 * A,
      a.s * (0.09 + 0.08 * A + 0.04 * idle),
    );
    a.el.rotation.x = -(0.3 + 1.05 * A) - Math.max(0, -same) * 0.35 * A - 0.1 * idle;
  }
  // head tracks the ball and stays level
  let rel = Math.atan2(ball.pos.z - p.pos.z, ball.pos.x - p.pos.x) - p.facing;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  p.look = (p.look || 0) + (clamp(-rel, -1.25, 1.25) * 0.75 - (p.look || 0)) * Math.min(1, dt * 5);
  P.torso.rotation.y += p.look * 0.25 * idle;
  P.head.rotation.set(
    clamp(0.3 - dxz(p.pos, ball.pos) * 0.03, 0, 0.3) + (ball.owner === p ? 0.22 : 0) - lean * 0.85,
    p.look - P.torso.rotation.y - P.hips.rotation.y,
    -m.rotation.z * 0.5,
  );
  // blink
  p.blink = (p.blink ?? rand(1, 4)) - dt;
  if (p.blink < 0) p.blink = rand(2, 5);
  for (const lid of P.lids) lid.rotation.x = p.blink < 0.12 ? 0.6 : 0;
  // goalkeeper set position
  if (p.role === 'GK' && A < 0.45 && (!ball.owner || ball.owner.team !== p.team)) {
    const g = 1 - A / 0.45;
    P.hips.position.y -= 0.08 * g;
    for (const l of L) {
      l.hp.rotation.x -= 0.3 * g;
      l.hp.rotation.z = l.s * 0.12 * g;
      l.kn.rotation.x += 0.5 * g;
      l.an.rotation.x = -(l.hp.rotation.x + l.kn.rotation.x);
    }
    P.torso.rotation.x += 0.28 * g;
    P.head.rotation.x -= 0.25 * g;
    for (const a of Ar) {
      a.sh.rotation.x -= 0.7 * g;
      a.sh.rotation.z += a.s * 0.45 * g;
      a.el.rotation.x -= 0.3 * g;
    }
  }
  // keeper going sideways: quick side steps instead of a run
  if (p.role === 'GK' && !p.isRef && s > 0.5) {
    const lat = (p.vel.x * Math.sin(p.facing) - p.vel.z * Math.cos(p.facing)) / s,
      w = smooth(0.45, 0.8, Math.abs(lat)) * Math.min(1, s / 1.5);
    if (w > 0) {
      const u = Math.sin(ph * 1.25),
        open = 0.2 + 0.2 * u;
      for (const l of L) {
        const lead = l.s === Math.sign(lat);
        l.hp.rotation.x = lerp(l.hp.rotation.x, -0.42, w);
        l.hp.rotation.z = lerp(l.hp.rotation.z, l.s * open, w);
        l.kn.rotation.x = lerp(l.kn.rotation.x, 0.72 + 0.3 * Math.max(0, lead ? u : -u), w);
        l.an.rotation.x = -(l.hp.rotation.x + l.kn.rotation.x);
      }
      P.hips.position.y = lerp(P.hips.position.y, 0.87 + 0.025 * u, w);
      P.hips.rotation.y *= 1 - w;
      P.torso.rotation.y *= 1 - w;
      m.rotation.z = lerp(m.rotation.z, -lat * 0.07, w);
      for (const a of Ar) {
        a.sh.rotation.x = lerp(a.sh.rotation.x, -0.7, w);
        a.sh.rotation.z = lerp(a.sh.rotation.z, a.s * 0.5, w);
        a.el.rotation.x = lerp(a.el.rotation.x, -0.95, w);
      }
    }
  }
  // keeper holds the ball at his chest
  if (inHands(p) && ball.owner === p && p.kickAnim <= 0 && !p.gkP && p.role === 'GK') handsToBall(p, P, Ar, 1, 0);
  // high five on the touchline (substitution)
  if (p.hi5 > 0) {
    const h = p.hi5;
    for (const a of Ar)
      if (a.s < 0) {
        a.sh.rotation.set(-2.3 * h, 0, 0.12 * h);
        a.el.rotation.x = -0.12 * h;
      }
  }
  // dribble touch: a short forward flick of the swinging foot
  if (p.touchAnim > 0 && p.kickAnim <= 0) {
    const u = 1 - p.touchAnim / 0.22,
      w = Math.sin(u * Math.PI),
      Lg = L[p.touchFoot || 0];
    Lg.hp.rotation.x = lerp(Lg.hp.rotation.x, -0.55 - 0.25 * A, w);
    Lg.kn.rotation.x = lerp(Lg.kn.rotation.x, 0.25, w);
    Lg.an.rotation.x = lerp(Lg.an.rotation.x, 0.3, w);
    P.torso.rotation.y += (p.touchFoot ? -1 : 1) * 0.08 * w;
  }
  // stepover: the foot circles round the front of the ball while the body dips to that side
  for (const l of L) l.an.rotation.z = 0;
  if (p.stepAnim > 0 && p.kickAnim <= 0) {
    const K = p.skK || 'stepover',
      u = clamp(1 - p.stepAnim / (p.skDur || 0.7), 0, 1),
      s = p.stepLeg < 0 ? -1 : 1,
      Lg = L[s < 0 ? 0 : 1],
      St = L[s < 0 ? 1 : 0],
      A = Ar[0].s === s ? Ar[0] : Ar[1],
      B = A === Ar[0] ? Ar[1] : Ar[0];
    // Lg: the foot doing the trick (on side s); St: the standing leg. Hip x: - forward / + back; hip z: s*+ = outward for Lg; knee x: bend
    const leg = (l, hx, hz, kn, an, anz) => {
      l.hp.rotation.x = hx;
      l.hp.rotation.z = hz;
      l.kn.rotation.x = kn;
      l.an.rotation.x = an;
      l.an.rotation.z = anz || 0;
    };
    const crouch = (v) => {
      P.hips.position.y -= v;
      St.kn.rotation.x = Math.max(St.kn.rotation.x, v * 5);
      St.hp.rotation.x = Math.min(St.hp.rotation.x, -v * 2.5);
    };
    if (K === 'elastico') {
      leg(
        Lg,
        kf(u, [
          [0, -0.1],
          [0.2, -0.38],
          [0.55, -0.42],
          [0.62, -0.5],
          [0.8, -0.45],
          [1, -0.1],
        ]),
        s *
          kf(u, [
            [0, 0.05],
            [0.2, 0.12],
            [0.55, 0.55],
            [0.62, 0.62],
            [0.8, -0.38],
            [1, -0.05],
          ]),
        kf(u, [
          [0, 0.2],
          [0.2, 0.5],
          [0.55, 0.38],
          [0.62, 0.72],
          [0.8, 0.42],
          [1, 0.2],
        ]),
        kf(u, [
          [0, 0],
          [0.2, -0.2],
          [0.8, -0.25],
          [1, 0],
        ]),
        s *
          kf(u, [
            [0, 0],
            [0.2, 0.35],
            [0.55, 0.4],
            [0.62, 0.1],
            [0.8, -0.35],
            [1, 0],
          ]),
      );
      crouch(0.08);
      const lean = kf(u, [
        [0, 0],
        [0.55, 1],
        [0.62, 1],
        [0.8, -1.1],
        [1, -0.4],
      ]);
      P.torso.rotation.z = -s * 0.24 * lean;
      P.torso.rotation.y = s * 0.15 * lean;
      P.torso.rotation.x = 0.14;
      P.head.rotation.x = 0.32;
      P.head.rotation.y = -s * 0.1 * lean;
      A.sh.rotation.set(-0.15, 0, s * (0.55 + 0.35 * Math.max(0, lean)));
      B.sh.rotation.set(-0.45, 0, -s * (0.65 + 0.3 * Math.max(0, -lean)));
      A.el.rotation.x = -0.35;
      B.el.rotation.x = -0.5;
    } else if (K === 'ballroll') {
      leg(
        Lg,
        kf(u, [
          [0, -0.15],
          [0.2, -0.6],
          [0.45, -0.72],
          [0.6, -0.55],
          [1, -0.1],
        ]),
        s * 0.08,
        kf(u, [
          [0, 0.2],
          [0.2, 0.75],
          [0.45, 0.35],
          [0.6, 0.25],
          [1, 0.2],
        ]),
        kf(u, [
          [0, 0],
          [0.2, -0.55],
          [0.6, -0.45],
          [1, 0],
        ]),
      );
      crouch(0.05);
      P.torso.rotation.x = 0.18;
      P.head.rotation.x = 0.3;
      for (const a of Ar) {
        a.sh.rotation.set(-0.15 * a.s * s, 0, a.s * 0.45);
        a.el.rotation.x = -0.4;
      }
    } else if (K === 'heel') {
      leg(
        Lg,
        kf(u, [
          [0, -0.2],
          [0.15, -0.45],
          [0.3, -0.05],
          [0.38, 0.4],
          [0.45, 0.3],
          [0.6, 0.05],
          [1, 0],
        ]),
        s * 0.05,
        kf(u, [
          [0, 0.25],
          [0.15, 0.55],
          [0.3, 0.35],
          [0.38, 1.35],
          [0.45, 1.1],
          [0.6, 0.35],
          [1, 0.2],
        ]),
        kf(u, [
          [0, 0],
          [0.15, -0.5],
          [0.3, -0.3],
          [0.4, 0.35],
          [1, 0],
        ]),
      );
      leg(
        St,
        kf(u, [
          [0, 0],
          [0.45, -0.1],
          [0.55, 0.45],
          [0.62, 0.55],
          [0.72, 0.05],
          [1, 0],
        ]),
        -s * 0.05,
        kf(u, [
          [0, 0.2],
          [0.45, 0.3],
          [0.55, 1.3],
          [0.62, 1.45],
          [0.72, 0.35],
          [1, 0.2],
        ]),
        kf(u, [
          [0, 0],
          [0.55, 0.3],
          [0.72, 0],
        ]),
      );
      P.hips.position.y += 0.05 * Math.sin(clamp((u - 0.45) / 0.3, 0, 1) * Math.PI);
      P.torso.rotation.x = 0.2;
      P.head.rotation.x = 0.4;
      for (const a of Ar) {
        a.sh.rotation.set(-0.2, 0, a.s * 0.5);
        a.el.rotation.x = -0.45;
      }
    } else if (K === 'fake') {
      const wind = kf(u, [
        [0, 0],
        [0.42, 1],
        [0.5, 1],
        [0.58, -0.25],
        [0.62, -0.3],
        [0.8, 0],
        [1, 0],
      ]);
      leg(
        Lg,
        wind > 0 ? 0.95 * wind : -1.6 * -wind,
        s *
          kf(u, [
            [0, 0],
            [0.6, 0.05],
            [0.62, 0.3],
            [0.8, -0.32],
            [1, 0],
          ]),
        wind > 0
          ? 1.45 * wind
          : kf(u, [
              [0.58, 0.25],
              [0.62, 0.3],
              [0.8, 0.4],
              [1, 0.2],
            ]),
        wind > 0 ? 0.5 * wind : -0.15,
        s *
          kf(u, [
            [0, 0],
            [0.62, 0],
            [0.8, -0.3],
            [1, 0],
          ]),
      );
      crouch(0.04 + 0.05 * Math.max(0, wind));
      P.torso.rotation.x = -0.18 * Math.max(0, wind) + 0.12 * Math.max(0, -wind) * 3;
      P.torso.rotation.y =
        s * 0.32 * Math.max(0, wind) -
        s *
          0.25 *
          kf(u, [
            [0, 0],
            [0.62, 0],
            [0.8, 1],
            [1, 0.3],
          ]);
      P.head.rotation.x = 0.25;
      A.sh.rotation.set(-0.25, 0, s * (0.35 + 0.5 * Math.max(0, wind)));
      B.sh.rotation.set(-1.25 * Math.max(0, wind) - 0.2, 0, -s * 0.45);
      A.el.rotation.x = -0.3;
      B.el.rotation.x = -0.6;
    } else if (K === 'roulette') {
      m.rotation.y += -s * Math.PI * 2 * smooth(0.08, 0.85, u);
      const first = u < 0.42,
        sw = kf(u, [
          [0, 0],
          [0.08, 1],
          [0.4, 1],
          [0.48, 0],
          [0.52, 0],
          [0.6, 1],
          [0.8, 1],
          [0.88, 0],
          [1, 0],
        ]),
        Ft = first ? Lg : St,
        Ot = first ? St : Lg;
      leg(Ft, -0.4 * sw, (first ? s : -s) * 0.06, 0.15 + 0.5 * sw, -0.5 * sw);
      Ot.kn.rotation.x = Math.max(Ot.kn.rotation.x, 0.32);
      Ot.hp.rotation.x = Math.min(Ot.hp.rotation.x, -0.12);
      P.hips.position.y -= 0.07;
      P.torso.rotation.x = 0.16;
      P.head.rotation.x = 0.35;
      for (const a of Ar) {
        a.sh.rotation.set(-0.25, 0, a.s * (0.75 + 0.25 * Math.sin(u * Math.PI)));
        a.el.rotation.x = -0.35;
      }
    } else {
      // stepover: the foot circles over the ball from inside to outside
      const w = Math.sin(u * Math.PI);
      leg(Lg, -0.55 * w, s * (0.85 * u - 0.25) * w, 0.25 + 0.6 * w, 0.2);
      St.kn.rotation.x = Math.max(St.kn.rotation.x, 0.35 * w);
      P.hips.position.y -= 0.07 * w;
      P.torso.rotation.z = -s * 0.3 * w;
      P.torso.rotation.y += s * 0.22 * w;
      P.head.rotation.x = 0.25;
      for (const a of Ar) a.sh.rotation.z = a.s * (0.35 + 0.4 * w);
    }
  }
  // kick / tackle: wind-up, strike, follow-through with the plant foot flat
  if (p.kickAnim > 0) {
    const u = 1 - p.kickAnim / 0.28,
      K = L[1],
      o = L[0],
      back = u < 0.35,
      w = back ? u / 0.35 : (u - 0.35) / 0.65;
    K.hp.rotation.x = back ? 0.65 * w : 0.65 - 1.95 * Math.sin((w * Math.PI) / 2);
    K.kn.rotation.x = back ? 1.4 * w : 1.4 * (1 - w) + 0.08;
    K.an.rotation.x = 0.45;
    o.hp.rotation.x = -0.15;
    o.kn.rotation.x = 0.4;
    o.an.rotation.x = -0.25;
    P.hips.position.y -= 0.05;
    m.rotation.z = 0.12;
    P.torso.rotation.x = back ? 0.12 : 0.12 - 0.3 * w;
    P.torso.rotation.y = back ? -0.25 : -0.25 + 0.45 * w;
    for (const a of Ar) {
      a.sh.rotation.z = a.s * 0.75;
      a.sh.rotation.x = a.s > 0 ? -0.6 : 0.5;
      a.el.rotation.x = -0.45;
    }
  }
  // stumble after a tackle
  if (p.stun > 0) {
    P.torso.rotation.z = Math.sin(t * 14) * 0.1;
    P.torso.rotation.x += 0.2;
    for (const a of Ar) {
      a.sh.rotation.z = a.s * (0.9 + Math.sin(t * 12 + a.s) * 0.3);
      a.sh.rotation.x = -0.6;
    }
  }
  // slide tackle: hips drop and lean back, lead leg out straight along the ground, the other tucked under
  if (p.slide > 0) {
    const w = Math.min(1, (SL - p.slide) / 0.1, p.slide / 0.14),
      lead = L[1],
      tuck = L[0];
    P.hips.position.y = lerp(P.hips.position.y, 0.3, w);
    P.hips.rotation.x = lerp(P.hips.rotation.x, -0.95, w);
    P.hips.rotation.y *= 1 - w;
    P.hips.rotation.z *= 1 - w;
    lead.hp.rotation.x = lerp(lead.hp.rotation.x, -0.55, w);
    lead.hp.rotation.z *= 1 - w;
    lead.kn.rotation.x = lerp(lead.kn.rotation.x, 0.05, w);
    lead.an.rotation.x = lerp(lead.an.rotation.x, 0.2, w);
    tuck.hp.rotation.x = lerp(tuck.hp.rotation.x, 0.25, w);
    tuck.kn.rotation.x = lerp(tuck.kn.rotation.x, 1.6, w);
    tuck.an.rotation.x = lerp(tuck.an.rotation.x, 0.3, w);
    P.torso.rotation.x = lerp(P.torso.rotation.x, 0.35, w);
    P.torso.rotation.y *= 1 - w;
    P.torso.rotation.z *= 1 - w;
    P.head.rotation.x = lerp(P.head.rotation.x, 0.55, w);
    for (const a of Ar) {
      a.sh.rotation.x = lerp(a.sh.rotation.x, a.s < 0 ? 0.9 : -0.3, w);
      a.sh.rotation.z = lerp(a.sh.rotation.z, a.s * 0.6, w);
      a.el.rotation.x = lerp(a.el.rotation.x, -0.2, w);
    }
    m.rotation.z *= 1 - w;
  }
  // goal reactions
  m.position.y = 0;
  const brDance =
    celeb &&
    !p.isRef &&
    p.role !== 'GK' &&
    p.team === scorer &&
    teams[p.team].abbr === 'BRA' &&
    !p.celeb &&
    Math.hypot(p.vel.x, p.vel.z) < 1.5;
  if (brDance) {
    const b = Math.sin(t * 9 + p.num),
      up = Math.abs(b);
    // samba: hips sway side to side, knees pump in turn, arms roll up and down out of time with each other
    m.position.y = 0;
    m.rotation.z = 0;
    P.hips.position.set(0.06 * b, 0.95 - 0.04 * up, 0);
    P.hips.rotation.set(0, 0.25 * b, 0.15 * b);
    L[0].hp.rotation.set(-0.12, 0, 0);
    L[1].hp.rotation.set(-0.12, 0, 0);
    L[0].kn.rotation.x = 0.3 + 0.35 * Math.max(0, b);
    L[1].kn.rotation.x = 0.3 + 0.35 * Math.max(0, -b);
    for (const l of L) l.an.rotation.x = -(l.hp.rotation.x + l.kn.rotation.x) * 0.6;
    for (const a of Ar) {
      a.sh.rotation.set(-1.25 + 0.9 * Math.sin(t * 9 + (a.s > 0 ? Math.PI : 0)), 0, a.s * 0.6);
      a.el.rotation.x = -1.05;
    }
    P.torso.rotation.set(-0.05, -0.2 * b, -0.12 * b);
    P.head.rotation.set(-0.1, 0.2 * b, 0.1 * b);
  } else if (celeb && !p.celeb && !p.isRef && p.role === 'GK' && p.team === scorer) {
    const j = Math.abs(Math.sin(t * 5.2)),
      land = 1 - j;
    // his team scored: faces up the pitch and jumps on the spot punching the air
    m.rotation.y = Math.PI / 2 - (p.T.dir > 0 ? 0 : Math.PI);
    m.rotation.z = 0;
    m.position.y = 0.42 * j;
    P.hips.rotation.set(0, 0, 0);
    for (const l of L) {
      l.hp.rotation.set(-0.25 * land, 0, l.s * 0.08);
      l.kn.rotation.x = 0.15 + 0.75 * land;
      l.an.rotation.x = 0.25 * land;
    }
    for (const a of Ar) {
      const ph = Math.sin(t * 10.4 + (a.s > 0 ? 0 : Math.PI));
      a.sh.rotation.set(-2.55 + 0.45 * ph, 0, a.s * 0.22);
      a.el.rotation.x = -0.55 - 0.35 * Math.max(0, ph);
    }
    P.torso.rotation.set(-0.1, 0, 0);
    P.head.rotation.set(-0.35, 0, 0);
  } else if (celeb && p.celeb && p.celeb.gk) {
    const ct = p.celeb.t;
    if (ct < 1.7) {
      const w = clamp(ct / 0.25, 0, 1);
      m.rotation.z = Math.sin(ct * 3.2 + 1.2) * 0.25 * w; // aeroplane: arms straight out, banking into the turns
      for (const a of Ar) {
        a.sh.rotation.set(lerp(a.sh.rotation.x, 0, w), 0, lerp(a.sh.rotation.z, a.s * 1.5, w));
        a.el.rotation.x = lerp(a.el.rotation.x, -0.05, w);
      }
    } else {
      const w = clamp((ct - 1.7) / 0.25, 0, 1),
        pump = Math.sin((ct - 1.7) * 9) * 0.18;
      m.rotation.z = 0;
      m.position.y = 0;
      P.hips.position.y = lerp(P.hips.position.y, 0.52, w);
      P.hips.rotation.set(-0.2 * w, 0, 0);
      for (const l of L) {
        l.hp.rotation.set(lerp(l.hp.rotation.x, 0.3, w), 0, l.s * 0.14 * w);
        l.kn.rotation.x = lerp(l.kn.rotation.x, 1.95, w);
        l.an.rotation.x = lerp(l.an.rotation.x, 0.45, w);
      }
      P.torso.rotation.set(-0.3 * w, 0, 0);
      P.head.rotation.set(-0.55 * w, 0, 0);
      for (const a of Ar) {
        a.sh.rotation.set(lerp(a.sh.rotation.x, -2.85 + pump * a.s, w), 0, lerp(a.sh.rotation.z, a.s * 0.25, w));
        a.el.rotation.x = lerp(a.el.rotation.x, -0.3, w);
      }
    }
  } else if (celeb && p.celeb && isSiu(p.celeb)) {
    const ct = p.celeb.t;
    // run, leap with a half turn, then land feet apart with both arms thrust down and out
    if (ct > 1.1) {
      m.rotation.z = 0;
      if (ct < 1.55) {
        const u = (ct - 1.1) / 0.45,
          j = Math.sin(u * Math.PI);
        m.position.y = 0.75 * j;
        for (const a of Ar) {
          a.sh.rotation.set(-2.7, 0, a.s * 0.35);
          a.el.rotation.x = -0.2;
        }
        for (const l of L) {
          l.kn.rotation.x = 0.5 * j;
          l.hp.rotation.x = -0.3 * j;
        }
      } else {
        const w = clamp((ct - 1.55) / 0.12, 0, 1);
        m.position.y = 0;
        P.hips.position.y = lerp(P.hips.position.y, 0.86, w);
        P.hips.rotation.set(0, 0, 0);
        for (const l of L) {
          l.hp.rotation.set(lerp(l.hp.rotation.x, -0.15, w), 0, l.s * 0.38 * w);
          l.kn.rotation.x = lerp(l.kn.rotation.x, 0.4, w);
          l.an.rotation.x = lerp(l.an.rotation.x, -0.25, w);
        }
        P.torso.rotation.set(-0.12 * w, 0, 0);
        P.head.rotation.set(-0.25 * w, 0, 0);
        for (const a of Ar) {
          a.sh.rotation.set(0.35 * w, 0, a.s * 0.85 * w);
          a.el.rotation.x = -0.1;
        }
      }
    }
  } else if (celeb && p.celeb) {
    celebPose(p);
  } else if (
    !p.isRef &&
    !(celeb && p.team === scorer && teams[p.team].abbr === 'BRA' && p.role !== 'GK') &&
    ((celeb && p.role !== 'GK') || (celeb && p.team !== scorer))
  ) {
    if (p.team === scorer) {
      const j = Math.max(0, Math.sin(t * 7 + p.num));
      m.position.y = j * 0.28;
      for (const l of L) {
        l.kn.rotation.x += 0.5 * (1 - j);
        l.hp.rotation.x -= 0.25 * (1 - j);
      }
      for (const a of Ar) {
        a.sh.rotation.x = -2.75 + Math.sin(t * 9 + p.num + a.s) * 0.15;
        a.sh.rotation.z = a.s * 0.35;
        a.el.rotation.x = -0.15;
      }
      P.head.rotation.x = -0.35;
    } else {
      P.torso.rotation.x = 0.38;
      P.head.rotation.x = 0.55;
      for (const a of Ar) {
        a.sh.rotation.set(0.1, 0, a.s * 0.06);
        a.el.rotation.x = -0.12;
      }
    }
  }
  // header: jump and nod it on
  if (p.header > 0) {
    const u = 1 - p.header / 0.45,
      j = Math.sin(u * Math.PI);
    m.position.y = 0.38 * j;
    for (const a of Ar) {
      a.sh.rotation.set(-0.9, 0, a.s * 0.5);
      a.el.rotation.x = -0.6;
    }
    P.torso.rotation.x = 0.25 * j;
    P.head.rotation.x = -0.35 + 0.7 * u;
    for (const l of L) l.kn.rotation.x = 0.6 * j + 0.2;
  }
  // throw-in: both hands on the ball, his back arches as it goes behind his head and he bends into the throw
  if (p.thr > 0) {
    const f = (ball.pos.x - p.pos.x) * Math.cos(p.facing) + (ball.pos.z - p.pos.z) * Math.sin(p.facing),
      up = smooth(1.3, 1.9, ball.pos.y);
    P.torso.rotation.set(p.thr * (p.thr < 1 ? 0.3 : clamp((f - 0.12) * 1.3, -0.28, 0.24) * up), 0, 0);
    P.head.rotation.x = -0.05;
    handsToBall(p, P, Ar, p.thr, 0, true);
  }
  if (p.gkP) savePose(p, m, P, L, Ar);
  // goalkeeper dive at penalties and free kicks; in open play he gets up again
  if (p.dive) {
    const k = clamp(p.dive.t / 0.3, 0, 1) * (state.mode === 'play' ? 1 - smooth(0.75, 1.25, p.dive.t) : 1),
      s = p.dive.s;
    for (const a of Ar) {
      a.sh.rotation.set(-2.7, 0, a.s * 0.25);
      a.el.rotation.x = -0.1;
    }
    for (const l of L) {
      l.hp.rotation.set(-0.15, 0, l.s * 0.15 * k);
      l.kn.rotation.x = 0.15;
      l.an.rotation.x = 0;
    }
    P.torso.rotation.set(0, 0, 0);
    P.head.rotation.set(0, 0, 0);
    if (s) {
      m.rotation.z = -s * 1.3 * k;
      m.position.y = 0.32 * Math.sin(Math.min(1, p.dive.t / 0.45) * Math.PI * 0.9);
    } else {
      m.rotation.z = 0;
      m.position.y = 0.45 * Math.sin(Math.min(1, p.dive.t / 0.5) * Math.PI);
    }
  }
  if (p.trickT > 0) trickPose(p, m, P, L, Ar);
  // trophy celebration
  if (p.lift > 0 || (state.mode === 'trophy' && p === (troph && troph.cap))) {
    const e = p.lift || 0;
    for (const a of Ar) {
      a.sh.rotation.set(-0.9 - 2.2 * e, 0, -a.s * (0.32 - 0.22 * e));
      a.el.rotation.x = -1.1 * (1 - e) - 0.15 * e;
    }
    P.head.rotation.x = -0.25 * e;
  }
  if (p.cheer > 0) {
    const e = p.cheer,
      w = Math.sin((p.cheerT || 0) * 7 + (p.cheerPh || 0)),
      j = Math.max(0, w);
    m.position.y = 0.28 * j * e;
    for (const a of Ar) {
      a.sh.rotation.set(-2.9 * e + 0.25 * w * e, 0, -a.s * 0.35 * e);
      a.el.rotation.x = -0.2 * e;
    }
    for (const l of L) {
      l.kn.rotation.x = 0.35 * (1 - j) * e;
      l.hp.rotation.x = -0.15 * (1 - j) * e;
      l.an.rotation.x = 0.2 * (1 - j) * e;
    }
  }
  // a dive: throws himself forward, lies there, then gets up
  if (p.fallT > 0) {
    p.fallT -= dt;
    const u = clamp(1 - p.fallT / 1.6, 0, 1),
      k = u < 0.22 ? u / 0.22 : u > 0.78 ? 1 - (u - 0.78) / 0.22 : 1,
      e = k * k * (3 - 2 * k);
    m.rotation.x = 1.42 * e;
    m.position.y = 0.13 * e;
    P.hips.rotation.x *= 1 - e;
    P.torso.rotation.x *= 1 - e;
    for (const a of Ar) {
      a.sh.rotation.set(-2.7 * e, 0, -a.s * 0.35 * e);
      a.el.rotation.x = -0.25 * e;
    }
    for (const l of L) {
      l.hp.rotation.x = -0.12 * e + l.hp.rotation.x * (1 - e);
      l.kn.rotation.x = 0.55 * e + l.kn.rotation.x * (1 - e);
      l.an.rotation.x = 0.5 * e;
    }
    if (u < 0.3) P.head.rotation.x = -0.5 * e;
  }
}
/* A save in open play (match/keeper.js): his body tips over beside his hips, his hands go to the ball.
   gkP = [tilt, feet height, kneel, how much the arms follow the ball] */
const HAND = 0.35, // elbow to palm
  UPPER = 0.29,
  tgt = new THREE.Vector3(),
  dirV = new THREE.Vector3(),
  handV = new THREE.Vector3(),
  armQ = new THREE.Quaternion();
function savePose(p, m, P, L, Ar) {
  const [th, y, kn, ar] = p.gkP,
    side = sideOf(p.facing),
    s = Math.sign(th) || 1,
    w = Math.min(1, Math.abs(th) / 0.9),
    off = 0.93 * Math.sin(th);
  m.position.set(p.pos.x - side.x * off, y, p.pos.z - side.z * off);
  m.rotation.z = -th;
  P.hips.rotation.set(0, 0, 0);
  P.hips.position.x *= 1 - w;
  P.hips.position.y = lerp(lerp(P.hips.position.y, 0.95, w), 0.5, kn);
  P.torso.rotation.set(lerp(0.12, 0.05, w) + 0.45 * kn, 0, -s * 0.12 * w * (1 - kn));
  // the leg underneath stays long, the one on top bends at the knee
  for (const l of L) {
    const under = l.s === s,
      push = Math.max(w, y > 0.05 ? Math.min(1, y * 3) : 0);
    l.hp.rotation.set(lerp(l.hp.rotation.x, under ? 0.08 : -0.55, push), 0, l.s * lerp(0.1, under ? 0.04 : 0.22, w));
    l.kn.rotation.x = lerp(l.kn.rotation.x, under ? 0.2 : 0.95, push);
    l.an.rotation.x = lerp(l.an.rotation.x, 0.45, push);
    if (kn > 0) {
      const front = l.s < 0;
      l.hp.rotation.x = lerp(l.hp.rotation.x, front ? -1.4 : 0.12, kn);
      l.kn.rotation.x = lerp(l.kn.rotation.x, front ? 1.45 : 1.75, kn);
      l.an.rotation.x = lerp(l.an.rotation.x, front ? -0.05 : 0.6, kn);
    }
  }
  P.head.rotation.x = -0.1;
  P.head.rotation.z = s * 0.35 * w;
  handsToBall(p, P, Ar, ar, w);
}
// bends both arms so the palms are on the sides of the ball. ar: how much, w: how far he's stretched out in a dive
function handsToBall(p, P, Ar, ar, w, hold) {
  P.torso.updateWorldMatrix(true, false);
  tgt.copy(ball.pos);
  P.torso.worldToLocal(tgt);
  const held = hold || ball.owner === p;
  for (const a of Ar) {
    // stretched out along the dive until the ball is near, then hands to the ball
    if (w > 0) {
      a.sh.rotation.set(lerp(a.sh.rotation.x, -2.85, w * Math.min(1, ar + 0.25)), 0, lerp(a.sh.rotation.z, a.s * 0.16, w));
      a.el.rotation.x = lerp(a.el.rotation.x, -0.2, w);
    }
    dirV.copy(tgt).sub(a.sh.position);
    dirV.x += a.s * (BR + 0.015);
    if (!held) dirV.z -= 0.1;
    const d = dirV.length(),
      k = ar * (held ? 1 : 1 - smooth(1.1, 2.6, d));
    if (k <= 0 || d < 0.01) continue;
    const r = clamp(d - 0.02, 0.2, UPPER + HAND - 0.01),
      bend = Math.acos(clamp((r * r - UPPER * UPPER - HAND * HAND) / (2 * UPPER * HAND), -1, 1));
    handV.set(0, -(UPPER + HAND * Math.cos(bend)), HAND * Math.sin(bend)).normalize();
    armQ.setFromUnitVectors(handV, dirV.normalize());
    a.sh.quaternion.slerp(armQ, k);
    a.el.rotation.x = lerp(a.el.rotation.x, -bend, k);
  }
}
// rainbow flick: the heel rolls the ball up the back of the leg and over the head; bicycle: leap, fall back, legs scissor over the head
function trickPose(p, m, P, L, Ar) {
  const t = p.trickT;
  if (t < 0.34) {
    const w = Math.sin((t / 0.34) * Math.PI),
      K = L[1],
      o = L[0];
    K.hp.rotation.set(0.85 * w, 0, 0);
    K.kn.rotation.x = 2.1 * w;
    K.an.rotation.x = 0.5 * w;
    o.kn.rotation.x = Math.max(o.kn.rotation.x, 0.3 * w);
    m.position.y += 0.14 * w;
    P.torso.rotation.x = 0.3 * w;
    for (const a of Ar) {
      a.sh.rotation.z = a.s * 0.7 * w;
      a.sh.rotation.x = -0.2 * w;
    }
  }
  if (p.trickB === 2) {
    // hand: leap with the right arm stretched up, then punch it forward
    if (t < 0.55) return;
    const j = Math.sin(clamp((t - 0.6) / 0.55, 0, 1) * Math.PI),
      up = smooth(0.55, 0.75, t) * (1 - smooth(1.15, 1.4, t)),
      hit = smooth(0.88, 1.0, t);
    m.position.y += 0.55 * j;
    for (const l of L) {
      l.kn.rotation.x = Math.max(l.kn.rotation.x, 0.7 * j);
      l.hp.rotation.x = lerp(l.hp.rotation.x, -0.35 * j, j);
    }
    const A = Ar[0],
      B = Ar[1];
    A.sh.rotation.set(lerp(A.sh.rotation.x, -2.95 + 0.75 * hit, up), 0, lerp(A.sh.rotation.z, A.s * 0.12, up));
    A.el.rotation.x = lerp(A.el.rotation.x, -0.1, up);
    B.sh.rotation.set(-0.4 * up, 0, B.s * 0.5 * up);
    B.el.rotation.x = -0.6 * up;
    P.torso.rotation.x = -0.12 * up + 0.15 * hit * up;
    P.head.rotation.x = -0.4 * up;
    return;
  }
  if (p.trickB !== 1 || t < 0.78) return;
  let th, H;
  if (t < 1.05) {
    const u = smooth(0.78, 1.05, t);
    th = -2.5 * u;
    H = 1 + 0.95 * Math.sin(u * Math.PI * 0.85);
  } else if (t < 1.3) {
    const u = smooth(1.05, 1.3, t);
    th = lerp(-2.5, -1.57, u);
    H = lerp(1 + 0.95 * Math.sin(Math.PI * 0.85), 0.32, u);
  } else if (t < 1.65) {
    th = -1.57;
    H = 0.32;
  } else {
    const u = smooth(1.65, 2.1, t);
    th = lerp(-1.57, 0, u);
    H = lerp(0.32, 1, u);
  }
  const fx = Math.cos(p.facing),
    fz = Math.sin(p.facing),
    sn = Math.sin(th),
    cs = Math.cos(th);
  m.rotation.x = th;
  m.rotation.z = 0;
  m.position.set(p.pos.x - fx * sn, H - cs, p.pos.z - fz * sn);
  const kickT = smooth(0.82, 1.0, t) * (1 - smooth(1.15, 1.4, t)),
    K = L[1],
    o = L[0];
  K.hp.rotation.set(lerp(0.35, -2.1, kickT), 0, 0);
  K.kn.rotation.x = lerp(0.9, 0.1, kickT);
  K.an.rotation.x = 0.3;
  o.hp.rotation.set(lerp(-1.3, 0.2, kickT), 0, 0);
  o.kn.rotation.x = lerp(0.25, 1.1, kickT);
  o.an.rotation.x = 0.2;
  P.hips.rotation.set(0, 0, 0);
  P.torso.rotation.set(-0.15, 0, 0);
  P.head.rotation.set(0.35, 0, 0);
  for (const a of Ar) {
    a.sh.rotation.set(-0.3, 0, a.s * (t < 1.3 ? 1.35 : 0.9));
    a.el.rotation.x = -0.25;
  }
}
const camPos = new THREE.Vector3(0, 30, 46),
  camLook = new THREE.Vector3();

export { animatePlayer, camLook, camPos };
