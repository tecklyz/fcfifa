import * as THREE from 'three';
import {
  DEFAULT_NAMES,
  banner,
  clamp,
  lerp,
  namedLook,
  nmOf,
  pointHands,
  sfx,
  shirtN,
  smooth,
  teams,
} from '../game.js';

/* ---------- Goal celebrations: every player has his own, and the stars do their real ones ----------
   A celebration is one or two moves from MOVES. Each move says where the body is t seconds after it starts:
     R, L   where the hands go: out to that side, up and forward from the bottom of the ribs, in metres
            (shoulders: 0.2, 0.47, 0; mouth: 0, 0.62, 0.12), then how far the elbow turns out
     bend   how much the knees bend (0–1)      legs   [hip forward, hip out, knee] for the right and the left leg
     hip, torso, head   how they turn          y      height of a jump       turn   turning on the spot
     flip   turning over forwards (+) or backwards (−)   low   height of the hips when he isn't standing
     kneel, sit, eyes (shut), fr/fl (finger out on the right/left hand)
   go: 'run' keeps running, 'slide' slides on his knees, 'dive' slides on his belly. Otherwise he stops first. */
const { sin, abs, PI, min, max } = Math;
const beat = (t, v = 8) => sin(t * v),
  hop = (t, v = 7) => max(0, sin(t * v)),
  UP = [0.12, 1.08, 0.06],
  OUT = [0.64, 0.44, 0.04],
  HIP = [0.27, 0.02, 0.05, 0.9],
  DOWN = [0.26, -0.12, 0.04],
  FIST = [0.24, 0.52, 0.3];
// star: only for the players in STARS
const MOVES = {
  slide: { n: 'Knee slide', go: 'slide', f: () => ({ kneel: 1, R: [0.6, 0.62, 0.12], L: [0.6, 0.62, 0.12], torso: [-0.4], head: [-0.45] }) },
  siu: { n: 'SIU', star: 1, go: 'siu', f: () => ({}) },
  sky: { n: 'Points to the sky', star: 1, f: () => ({ R: UP, L: UP, fr: 1, fl: 1, torso: [-0.12], head: [-0.6] }) },
  messi: { n: 'Points to the sky', star: 1, f: (t) => ({ R: [0.37, 0.94 + 0.02 * beat(t, 3), 0.12, 1.2], L: [0.37, 0.94 + 0.02 * beat(t, 3), 0.12, 1.2], fr: 1, fl: 1, torso: [-0.1], head: [-0.5] }) },
  folded: { n: 'Arms crossed', star: 1, f: () => ({ R: [-0.17, 0.32, 0.17, 0.35], L: [-0.15, 0.25, 0.2, 0.35], legs: [[0, 0.14, 0], [0, 0.14, 0]], torso: [-0.08], head: [-0.14] }) },
  foldedSlide: { n: 'Knee slide with crossed arms', star: 1, go: 'slide', f: () => ({ kneel: 1, R: [-0.17, 0.32, 0.17, 0.35], L: [-0.15, 0.25, 0.2, 0.35], torso: [-0.3], head: [-0.25] }) },
  zen: { n: 'Meditation', star: 1, f: (t) => ({ sit: 1, eyes: t > 0.5, R: [0.4, 0.06, 0.3], L: [0.4, 0.06, 0.3], torso: [0.02], head: [0.02] }) },
  n304: { n: '304', star: 1, f: (t) => ({ R: [-0.1, 0.5, 0.33], L: [-0.1, 0.43, 0.27], fr: 1, fl: 1, torso: [-0.06], head: [-0.1, 0, 0.08 * beat(t, 3)] }) },
  takeL: { n: 'Take the L', star: 1, f: (t) => ({ R: [0.03, 0.8, 0.17, 0.5], L: [0.42, 0.3, 0.1], fr: 1, y: 0.1 * abs(beat(t, 6)), legs: [[-0.7 * max(0, beat(t, 6)), 0.25 * max(0, beat(t, 6)), 0.5], [-0.7 * max(0, -beat(t, 6)), 0.25 * max(0, -beat(t, 6)), 0.5]], head: [0, 0, 0.1 * beat(t, 6)] }) },
  mask: { n: 'The mask', star: 1, f: () => ({ R: [-0.03, 0.62, 0.15, 1.1], L: DOWN, head: [-0.05] }) },
  bane: { n: 'Both hands over his mouth', star: 1, f: () => ({ R: [0.02, 0.63, 0.17, 0.9], L: [0.02, 0.6, 0.18, 0.9], head: [0.04] }) },
  camera: { n: 'Camera', star: 1, f: (t) => ({ R: [0.09, 0.72, 0.25, 0.7], L: [0.09, 0.72, 0.25, 0.7], fr: 1, fl: 1, bend: 0.25, torso: [0.05, 0.25 * beat(t, 2)], head: [0, 0, 0.12] }) },
  chestX: { n: 'Fists crossed on his chest', star: 1, f: () => ({ R: [-0.12, 0.46, 0.2], L: [-0.12, 0.4, 0.18], legs: [[0, 0.12, 0], [0, 0.12, 0]], head: [-0.15] }) },
  shaka: { n: 'Shaka dance', star: 1, f: (t) => ({ R: [0.3, 0.78 + 0.05 * beat(t, 16), 0.28], L: [0.3, 0.78 - 0.05 * beat(t, 16), 0.28], bend: 0.25 + 0.15 * abs(beat(t)), hip: [0, 0.2 * beat(t), 0.12 * beat(t)], torso: [0, 0, -0.1 * beat(t)], head: [-0.1, 0, 0.12 * beat(t)] }) },
  wag: { n: 'Runs wagging his finger', star: 1, go: 'run', f: (t) => ({ R: [0.22 + 0.13 * beat(t, 9), 0.98, 0.25], L: OUT, fr: 1, head: [-0.15] }) },
  plane: { n: 'Aeroplane', star: 1, go: 'run', f: (t) => ({ R: OUT, L: OUT, roll: 0.22 * beat(t, 3) }) },
  oneArm: { n: 'Runs with one arm up', star: 1, go: 'run', f: () => ({ R: [0.17, 1.09, 0.08], head: [-0.15] }) },
  crazy: { n: 'Runs shaking his fists', star: 1, go: 'run', f: (t) => ({ R: [0.32, 0.55 + 0.1 * beat(t, 15), 0.3], L: [0.32, 0.55 + 0.1 * beat(t, 15), 0.3], head: [-0.3, 0, 0.18 * beat(t, 11)] }) },
  shirt: { n: 'Runs whirling one arm', star: 1, go: 'run', f: (t) => ({ R: [0.2 + 0.24 * beat(t, 12), 1, 0.2 * beat(t + 0.13, 12)], head: [-0.15] }) },
  belly: { n: 'Belly slide', star: 1, go: 'dive', f: () => ({ flip: 1.45, low: 0.16, R: [0.2, 1.08, 0.05], L: [0.2, 1.08, 0.05], head: [-0.6] }) },
  lie: { n: 'Lies on his back', star: 1, f: (t) => ({ flip: -1.55 * smooth(0, 0.45, t), low: lerp(0.95, 0.15, smooth(0, 0.45, t)), R: [0.55, 0.75, 0], L: [0.55, 0.75, 0] }) },
  coverFace: { n: 'Covers his face', star: 1, f: (t) => ({ flip: -1.55 * smooth(0.9, 1.35, t), low: lerp(0.95, 0.15, smooth(0.9, 1.35, t)), R: t < 1 ? [0.05, 0.68, 0.15] : [0.55, 0.75, 0], L: t < 1 ? [0.05, 0.68, 0.15] : [0.55, 0.75, 0], torso: [-0.1] }) },
  frontFlip: { n: 'Front flip', star: 1, f: (t) => FLIP(t, 1) },
  backFlip: { n: 'Backflip', star: 1, f: (t) => FLIP(t, -1) },
  yoga: { n: 'Tree pose', star: 1, f: () => ({ R: [0.02, 0.4, 0.27, 0.5], L: [0.02, 0.4, 0.27, 0.5], legs: [[-0.75, 0.85, 1.9], [0, 0, 0]], eyes: 1 }) },
  surf: { n: 'Surfing', star: 1, f: (t) => ({ turn: 1.2, R: [0.6, 0.5 + 0.12 * beat(t, 4), 0.1], L: [0.6, 0.5 - 0.12 * beat(t, 4), 0.1], bend: 0.55, legs: [[-0.5, 0.35, 0.95], [-0.5, 0.35, 0.95]], roll: 0.12 * beat(t, 4), head: [0, -0.9] }) },
  wand: { n: 'Magic wand', star: 1, f: (t) => ({ R: t % 1.4 < 0.9 ? [0.2 + 0.16 * beat(t, 7), 0.62 + 0.16 * beat(t + 0.22, 7), 0.4] : [0.15, 0.5, 0.62], L: DOWN, fr: 1, bend: 0.15 }) },
  think: { n: 'The thinker', star: 1, go: 'slide', f: () => ({ kneel: 1, R: [0.02, 0.56, 0.15], L: [-0.1, 0.25, 0.2, 0.5], fr: 1, head: [0.05, 0.15, 0.1] }) },
  cane: { n: 'Old man with a cane', star: 1, f: (t) => ({ torso: [0.75], head: [-0.4], bend: 0.3, R: [0.22, 0.02 + 0.03 * beat(t, 5), 0.5], L: [0.02, 0.12, -0.17], hip: [0, 0.08 * beat(t, 5), 0.05 * beat(t, 5)] }) },
  milla: { n: 'Corner flag dance', star: 1, f: (t) => ({ L: [-0.02, 0.18, 0.19], R: [0.3, 0.95, 0.12], bend: 0.35, hip: [0.12 * beat(t + 0.2), 0.2 * beat(t), 0.2 * beat(t)], torso: [-0.05, 0, -0.18 * beat(t)] }) },
  penguin: { n: 'Penguin walk', star: 1, f: (t) => ({ R: [0.36, -0.1, 0.02], L: [0.36, -0.1, 0.02], roll: 0.16 * beat(t, 7), legs: [[0, 0.06, 0.25 * max(0, beat(t, 7))], [0, 0.06, 0.25 * max(0, -beat(t, 7))]], turn: 0.25 * beat(t, 3.5) }) },
  deaf: { n: 'Fingers in his ears', star: 1, f: () => ({ R: [0.15, 0.7, 0.03, 1], L: [0.15, 0.7, 0.03, 1], eyes: 1, legs: [[0, 0.08, 0], [0, 0.08, 0]], head: [-0.05] }) },
  temple: { n: 'Points to his head', star: 1, f: () => ({ R: [0.12, 0.76, 0.1, 0.9], L: DOWN, fr: 1, head: [-0.05, 0, -0.1] }) },
  box: { n: 'Boxing', star: 1, f: (t) => ({ R: [0.08, 0.5, 0.27 + 0.33 * hop(t, 11)], L: [0.08, 0.5, 0.27 + 0.33 * hop(t + PI / 11, 11)], bend: 0.3, torso: [0.12, 0.25 * beat(t, 11)], head: [0.05] }) },
  thumb: { n: 'Sucks his thumb', star: 1, f: (t) => ({ R: [0, 0.61, 0.16], L: DOWN, head: [0.02, 0.1 * beat(t, 3)] }) },
  rub: { n: 'Rubs his hands', star: 1, f: (t) => ({ R: [0.02, 0.4, 0.3 + 0.05 * beat(t, 18)], L: [0.02, 0.4, 0.3 - 0.05 * beat(t, 18)], bend: 0.15, head: [0.05] }) },
  // from here on: for everyone
  wide: { n: 'Arms wide', f: () => ({ R: [0.6, 0.36, 0.1], L: [0.6, 0.36, 0.1], legs: [[0, 0.13, 0], [0, 0.13, 0]], torso: [-0.12], head: [-0.25] }) },
  samba: { n: 'Samba', f: (t) => ({ R: [0.3, 0.42 + 0.22 * beat(t, 9), 0.36], L: [0.3, 0.42 - 0.22 * beat(t, 9), 0.36], legs: [[-0.12, 0, 0.3 + 0.35 * max(0, beat(t, 9))], [-0.12, 0, 0.3 + 0.35 * max(0, -beat(t, 9))]], hip: [0, 0.25 * beat(t, 9), 0.15 * beat(t, 9)], torso: [-0.05, -0.2 * beat(t, 9), -0.12 * beat(t, 9)], head: [-0.1, 0.2 * beat(t, 9), 0.1 * beat(t, 9)] }) },
  punch: { n: 'Jumps and punches the air', f: (t) => ({ y: 0.42 * hop(t, 5.5), R: [0.17, 0.62 + 0.47 * hop(t, 5.5), 0.2 - 0.12 * hop(t, 5.5)], L: FIST, bend: 0.5 * (1 - hop(t, 5.5)), head: [-0.3] }) },
  armsUp: { n: 'Jumps with his arms up', f: (t) => ({ y: 0.3 * hop(t), R: [0.36, 1, 0.05], L: [0.36, 1, 0.05], bend: 0.4 * (1 - hop(t)), head: [-0.35] }) },
  ears: { n: 'Hands behind his ears', f: (t) => ({ R: [0.17, 0.74, 0.02, 1], L: [0.17, 0.74, 0.02, 1], torso: [0.1, 0.25 * beat(t, 2)] }) },
  oneEar: { n: 'Hand to his ear', f: () => ({ R: [0.18, 0.74, 0.04, 1], L: HIP, torso: [0.12, -0.3, -0.1], head: [0, -0.3, -0.12] }) },
  shush: { n: 'Shh!', f: () => ({ R: [0, 0.6, 0.18], L: DOWN, fr: 1, torso: [0.06], head: [0.02] }) },
  archer: { n: 'Bow and arrow', f: (t) => ({ turn: 0.7, L: [0.55, 0.62, 0.42], R: t % 1.3 < 0.8 ? [lerp(-0.2, 0.2, (t % 1.3) / 0.8), 0.6, lerp(0.35, 0.15, (t % 1.3) / 0.8), 1] : [0.45, 0.68, 0, 1], fl: 1, legs: [[0, 0.16, 0], [0, 0.16, 0]], head: [0, 0.6] }) },
  heart: { n: 'Heart with his hands', f: () => ({ R: [0.05, 0.5, 0.33, 0.7], L: [0.05, 0.5, 0.33, 0.7], head: [0.02] }) },
  bigHeart: { n: 'Big heart over his head', f: (t) => ({ R: [0.03, 0.96, 0.03, 1.2], L: [0.03, 0.96, 0.03, 1.2], torso: [0, 0, 0.1 * beat(t, 4)] }) },
  kiss: { n: 'Blows kisses', f: (t) => ({ R: t % 1.1 < 0.5 ? [0, 0.61, 0.17] : [0.35, 0.72, 0.42], L: DOWN, head: [-0.05] }) },
  badge: { n: 'Thumps the badge', f: (t) => ({ R: [-0.08, 0.34, 0.18 + 0.12 * hop(t, 10)], L: [0.3, 0.98, 0.1], torso: [-0.08], head: [-0.2] }) },
  flex: { n: 'Shows his muscles', f: (t) => ({ R: [0.4, 0.73, 0.06, 1.3], L: [0.4, 0.73, 0.06, 1.3], bend: 0.15, torso: [0, 0.2 * beat(t, 3)], head: [0, 0.4 * beat(t, 3)] }) },
  dab: { n: 'Dab', f: () => ({ R: [-0.12, 0.7, 0.22, 0.8], L: [0.55, 0.78, 0.05], bend: 0.2, torso: [0.15, 0.2, 0.12], head: [0.4, 0.25] }) },
  shuffle: { n: 'Shuffle dance', f: (t) => ({ R: [0.26, 0.3 + 0.08 * beat(t, 10), 0.32], L: [0.26, 0.3 - 0.08 * beat(t, 10), 0.32], legs: [[-0.45 * max(0, beat(t, 10)), 0.05, 0.75 * max(0, beat(t, 10)) + 0.15], [-0.45 * max(0, -beat(t, 10)), 0.05, 0.75 * max(0, -beat(t, 10)) + 0.15]], torso: [0.08, 0.15 * beat(t, 5)] }) },
  robot: { n: 'Robot', f: (t) => { const k = Math.sign(beat(t, 5)); return { R: k > 0 ? [0.25, 0.68, 0.3] : [0.25, 0.12, 0.3], L: k > 0 ? [0.25, 0.12, 0.3] : [0.25, 0.68, 0.3], torso: [0, 0.3 * k], head: [0, -0.4 * k], bend: 0.12 }; } },
  salute: { n: 'Salute', f: () => ({ R: [0.12, 0.79, 0.11, 1.2], L: [0.21, -0.13, 0], head: [-0.05] }) },
  bow: { n: 'Takes a bow', f: (t) => { const b = smooth(0.2, 0.6, t) * (1 - smooth(1.1, 1.45, t)); return { R: [-0.06, 0.2, 0.2], L: [0.5, 0.3, -0.12], torso: [0.85 * b], head: [0.3 * b] }; } },
  clap: { n: 'Claps over his head', f: (t) => ({ R: [0.04 + 0.2 * abs(beat(t, 7)), 0.98, 0.1], L: [0.04 + 0.2 * abs(beat(t, 7)), 0.98, 0.1], head: [-0.2] }) },
  guitar: { n: 'Air guitar', f: (t) => ({ R: [0.05, 0.12 + 0.09 * beat(t, 14), 0.24], L: [0.42, 0.38, 0.3], bend: 0.3, torso: [-0.15, 0.1], head: [0.2 * abs(beat(t, 7)), 0.2] }) },
  drums: { n: 'Air drums', f: (t) => ({ R: [0.16, 0.24 + 0.15 * abs(beat(t, 9)), 0.38], L: [0.16, 0.24 + 0.15 * abs(beat(t + 0.17, 9)), 0.38], bend: 0.35, torso: [0.12], head: [0.2 * beat(t, 9)] }) },
  conduct: { n: 'Conducts the crowd', f: (t) => ({ R: [0.32 + 0.12 * beat(t, 4), 0.62 + 0.16 * beat(t, 8), 0.34], L: [0.32 + 0.12 * beat(t, 4), 0.62 + 0.16 * beat(t, 8), 0.34], fr: 1, head: [-0.1] }) },
  raise: { n: 'More noise!', f: (t) => ({ R: [0.45, 0.5 + 0.3 * beat(t, 6), 0.25], L: [0.45, 0.5 + 0.3 * beat(t, 6), 0.25], torso: [-0.08], head: [-0.15] }) },
  spin: { n: 'Spins round', f: (t) => ({ turn: 2 * PI * smooth(0, 0.9, t), R: [0.5, 0.6, 0.12], L: [0.5, 0.6, 0.12], bend: 0.1 }) },
  fistUp: { n: 'One fist in the air', f: () => ({ R: [0.18, 1.06, 0.05], L: HIP, head: [-0.12] }) },
  sleep: { n: 'Goes to sleep', f: () => ({ R: [0.13, 0.62, 0.09], L: [-0.1, 0.6, 0.11], eyes: 1, torso: [0, 0, -0.1], head: [0, 0, -0.45] }) },
  cradle: { n: 'Rocks the baby', f: (t) => ({ R: [-0.14, 0.2, 0.25, 0.4], L: [-0.1, 0.17, 0.27, 0.4], torso: [0.05, 0, 0.16 * beat(t, 5)], hip: [0, 0, -0.08 * beat(t, 5)], head: [0.3] }) },
  roar: { n: 'Clenches his fists and roars', f: (t) => ({ R: [0.34, 0.2 + 0.03 * beat(t, 20), 0.28], L: [0.34, 0.2 + 0.03 * beat(t, 20), 0.28], bend: 0.35, torso: [-0.22], head: [-0.4] }) },
  shrug: { n: 'Shrugs', f: (t) => ({ R: [0.42, 0.32 + 0.05 * beat(t, 5), 0.24], L: [0.42, 0.32 + 0.05 * beat(t, 5), 0.24], head: [0, 0.35 * beat(t, 2.5), 0.12] }) },
  crown: { n: 'Puts on his crown', f: (t) => ({ R: [0.12, lerp(1.08, 0.84, smooth(0.1, 0.6, t)), 0.03, 0.9], L: [0.12, lerp(1.08, 0.84, smooth(0.1, 0.6, t)), 0.03, 0.9], head: [-0.08] }) },
  watch: { n: 'Checks the time', f: (t) => ({ L: [-0.02, 0.4, 0.3, 0.6], R: [-0.04, 0.45 + 0.03 * beat(t, 12), 0.32], fr: 1, head: [0.3] }) },
  cold: { n: 'Ice cold', f: (t) => ({ R: [-0.2, 0.43, 0.13, 0.3], L: [-0.2, 0.37, 0.16, 0.3], roll: 0.02 * beat(t, 40), bend: 0.15, head: [0.05] }) },
  phone: { n: 'Phone call', f: () => ({ R: [0.15, 0.66, 0.09], L: HIP, torso: [0, 0, 0.06], head: [0, 0, -0.18] }) },
  specs: { n: 'Looks for the ball', f: (t) => ({ R: [0.06, 0.79, 0.16, 1.1], L: HIP, torso: [0.08, 0.35 * beat(t, 2.5)], head: [0, 0.35 * beat(t, 2.5)] }) },
  dust: { n: 'Dusts his shoulder', f: (t) => ({ R: [-0.17 - 0.05 * beat(t, 12), 0.52, 0.12, 0.6], L: DOWN, head: [0.05, 0.4] }) },
  bigPoint: { n: 'Points to the fans', f: (t) => ({ R: [0.35, 0.68 + 0.04 * beat(t, 8), 0.52], L: HIP, fr: 1, torso: [-0.05], head: [-0.05, -0.2] }) },
  swim: { n: 'Swims', f: (t) => ({ R: [0.2, 0.55 + 0.4 * sin(t * 7), 0.35 + 0.2 * sin(t * 7 + 1.6)], L: [0.2, 0.55 - 0.4 * sin(t * 7), 0.35 - 0.2 * sin(t * 7 + 1.6)], bend: 0.3, torso: [0.35, 0.25 * beat(t, 7)], head: [-0.3] }) },
};
// a flip takes 0.75 s, then he lands with his arms out
function FLIP(t, dir) {
  const u = clamp((t - 0.15) / 0.7, 0, 1),
    j = sin(u * PI);
  return {
    flip: u < 1 ? dir * 2 * PI * u : 0,
    low: 0.95 + 0.75 * j,
    bend: max(0.9 * j, 0.5 * (1 - smooth(0.85, 1.1, t))) * (t > 0.05 ? 1 : 0),
    R: j > 0.2 ? [0.2, 0.05, 0.35] : [0.5, 0.75, 0.05],
    L: j > 0.2 ? [0.2, 0.05, 0.35] : [0.5, 0.75, 0.05],
  };
}
// what his arms do while he runs to the crowd
const RUNS = [
  () => ({}),
  () => ({ R: OUT, L: OUT }),
  () => ({ R: [0.17, 1.08, 0.08], fr: 1 }),
  (t) => ({ R: [0.28, 0.55 + 0.12 * beat(t, 14), 0.3], L: [0.28, 0.55 - 0.12 * beat(t, 14), 0.3] }),
  () => ({ R: [0.36, 1, 0.05], L: [0.36, 1, 0.05] }),
  () => ({ R: [0.17, 0.74, 0.03, 1] }),
  () => ({ R: [-0.08, 0.34, 0.18] }),
  (t) => ({ R: [0.22 + 0.13 * beat(t, 9), 0.98, 0.22], fr: 1 }),
];
// the stars' own celebrations: move: players
const STAR_LIST = {
  siu: 'C. Ronaldo',
  messi: 'Messi',
  sky: 'Kaká, Lampard, Falcao, Chicharito',
  folded: 'Mbappé',
  foldedSlide: 'Henry',
  zen: 'Haaland',
  n304: 'Lamine Yamal',
  takeL: 'Griezmann',
  mask: 'Dybala',
  bane: 'Gyökeres',
  camera: 'Son Heung-min',
  chestX: 'Lewandowski',
  shaka: 'Ronaldinho',
  wag: 'Ronaldo',
  plane: 'Robben, Romário, Del Piero, Van Persie',
  oneArm: 'Alan Shearer, Denis Law, Cruyff, George Best',
  crazy: 'Marco Tardelli, Inzaghi, Stoichkov',
  shirt: 'Giggs, Rivaldo, Agüero, Forlán',
  belly: 'Klinsmann',
  lie: 'Gascoigne',
  coverFace: 'Bergkamp',
  frontFlip: 'Klose',
  backFlip: 'Nani, Hugo Sánchez',
  yoga: 'Mohamed Salah',
  surf: 'Rafael Leão',
  wand: 'Kerem Aktürkoğlu, McKennie',
  think: 'Thuram',
  cane: "Eto'o",
  milla: 'Roger Milla',
  penguin: 'Hakimi',
  deaf: 'Depay',
  temple: 'Lukaku',
  box: 'Tim Cahill',
  thumb: 'Totti, Tevez, Robinho',
  rub: 'Michael Owen',
  slide: 'Gerrard, Solskjær, Modrić, Drogba, Torres, Giroud, Beckham, Rooney',
  wide: 'Bellingham, Ibrahimović, Weah, Zidane',
  samba: 'Neymar, Vinícius Jr., Okocha, Roberto Carlos, Marcelo',
  punch: 'Pelé, Harry Kane, Gerd Müller, Keegan, Benzema, Maradona',
  armsUp: 'Paolo Rossi, Van Basten, Zico, Eusébio, Rummenigge',
  ears: 'Icardi, Riquelme, Darwin Núñez',
  shush: 'Raúl, Ousmane Dembélé',
  archer: 'Cavani',
  heart: 'Bale, Di María',
  kiss: 'Suárez, Sergio Ramos',
  flex: 'Gabriel Barbosa',
  dab: 'Pogba',
  shuffle: 'James Rodríguez, Cuadrado, Gullit, Yerry Mina',
  fistUp: 'Sócrates',
};
const KEYS = Object.keys(MOVES), // online play sends the place in this list
  STARS = {},
  FOR_ALL = KEYS.map((k, i) => i).filter((i) => !MOVES[KEYS[i]].star && !MOVES[KEYS[i]].go);
for (const k in STAR_LIST) for (const nm of STAR_LIST[k].split(', ')) STARS[nm] = KEYS.indexOf(k);
const moveOf = (i) => MOVES[KEYS[i]] || MOVES.slide;

/* a celebration as one number: first move, second move, run, side (which hand), on his knees or standing */
const celebCode = (c) => c.a + 100 * (c.b + 100 * (c.r + 10 * ((c.s < 0 ? 1 : 0) + 2 * (c.low ? 1 : 0))));
function celebFrom(n) {
  n = Number.isFinite(n) ? max(0, Math.floor(n)) : 0;
  const a = n % 100,
    b = Math.floor(n / 100) % 100,
    x = Math.floor(n / 1e5);
  return {
    a: a < KEYS.length ? a : 0,
    b: b < KEYS.length ? b : 0,
    r: min(RUNS.length - 1, Math.floor(n / 1e4) % 10),
    s: x & 1 ? -1 : 1,
    low: !!(x & 2),
  };
}
// everyone who isn't in the list gets two moves from his name. Nobody with a built-in name has the same as someone else
let taken = null;
function pickCeleb(id) {
  let h = 2166136261;
  for (const ch of 'goal#' + id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  for (let i = 0; ; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ i;
    const v = h >>> 0,
      a = FOR_ALL[v % FOR_ALL.length],
      b = FOR_ALL[(v >>> 7) % FOR_ALL.length];
    if (a === b) continue;
    return { a, b, r: (v >>> 13) % RUNS.length, s: (v >>> 17) % 4 ? 1 : -1, low: (v >>> 20) % 5 === 0 };
  }
}
function autoCeleb(id) {
  if (!taken) {
    taken = new Map();
    const used = new Set();
    for (const a in DEFAULT_NAMES)
      for (const nm of Object.values(DEFAULT_NAMES[a])) {
        if (taken.has(nm) || nm in STARS) continue;
        let c,
          i = 0;
        do c = pickCeleb(nm + (i ? '+' + i : ''));
        while (used.has(celebCode(c)) && ++i < 50);
        used.add(celebCode(c));
        taken.set(nm, c);
      }
  }
  if (!taken.has(id)) taken.set(id, pickCeleb(id));
  return taken.get(id);
}
function celebFor(a, n) {
  const id = namedLook(a, n)?.id || nmOf(a, n) || a + '#' + n;
  if (!Object.hasOwn(STARS, id)) return { ...autoCeleb(id) };
  const k = STARS[id];
  return { a: k, b: k, r: 0, s: 1, low: false };
}
const celebName = (a, n) => {
  const c = celebFor(a, n);
  return c.a === c.b ? moveOf(c.a).n : `${moveOf(c.a).n}, then ${moveOf(c.b).n.replace(/^[A-Z](?![A-Z])/, (v) => v.toLowerCase())}${c.low ? ' (on his knees)' : ''}`;
};
const isSiu = (c) => KEYS[c.a] === 'siu';
const SPLIT = 1.6; // how long the first of two moves lasts
const goOf = (c) => (c.low ? 'slide' : moveOf(c.a).go || '');
const startOf = (c) => (goOf(c) === 'slide' ? 0.85 : goOf(c) === 'run' ? 0.25 : goOf(c) === 'dive' ? 0.8 : 1.05);

// the scorer runs to the crowd and stops, slides or keeps running
function celebStep(p, dt) {
  const c = p.celeb,
    go = c.gk ? '' : goOf(c),
    ang = Math.atan2(c.dz, c.dx);
  c.t += dt;
  const move = (v, a = ang) => {
    p.vel.x = Math.cos(a) * v;
    p.vel.z = sin(a) * v;
  };
  if (c.gk) {
    const a = ang + sin(c.t * 3.2) * 0.45 * (c.t < 1.45 ? 1 : 0);
    move(c.t < 1.45 ? 7 : c.t < 1.7 ? 7 * (1 - (c.t - 1.45) / 0.25) : 0, a);
    if (c.t < 1.7) p.facing = a;
    return;
  }
  if (go === 'run') {
    // round in a wide circle, so he stays on the pitch
    const a = ang + (c.turn || 1) * 1.15 * max(0, c.t - 0.7);
    move(6.4, a);
    p.facing = a;
    return;
  }
  if (go === 'slide' || go === 'dive') {
    move(c.t < 0.85 ? 7.6 : 7.6 * max(0, 1 - (c.t - 0.85) / 1.15));
    p.facing = ang;
    return;
  }
  move(c.t < 0.9 ? 7.2 : c.t < 1.1 ? 7.2 * (1 - (c.t - 0.9) / 0.2) : 0);
  if (c.t < 1.1) p.facing = ang;
  else if (go === 'siu') {
    if (c.f0 === undefined) c.f0 = p.facing;
    p.facing = c.f0 + PI * smooth(1.1, 1.55, c.t);
    if (!c.said && c.t >= 1.55) {
      c.said = true;
      sfx.roar();
      banner('SIUUU!', `#${shirtN(p.num)} ${teams[p.team].name}`, p.team === 0 ? 'h' : 'a', 2.2);
    }
  }
}

/* ---------- drawing it ---------- */
function full(o) {
  const v = (a) => [a?.[0] || 0, a?.[1] || 0, a?.[2] || 0];
  return {
    ...o,
    hip: v(o.hip),
    torso: v(o.torso),
    head: v(o.head),
    bend: o.bend || 0,
    y: o.y || 0,
    turn: o.turn || 0,
    roll: o.roll || 0,
  };
}
const mixA = (a, b, w) => a.map((v, i) => lerp(v, b[i] || 0, w));
// the move he's doing; while he goes from the first to the second, a bit of both
function moveNow(c, t) {
  if (c.a === c.b || t < SPLIT) return full(moveOf(c.a).f(t));
  const B = full(moveOf(c.b).f(t - SPLIT)),
    w = smooth(0, 0.22, t - SPLIT);
  if (w >= 1) return B;
  const A = full(moveOf(c.a).f(t)),
    M = { ...B };
  for (const k of ['hip', 'torso', 'head']) M[k] = mixA(A[k], B[k], w);
  for (const k of ['bend', 'y', 'roll']) M[k] = lerp(A[k], B[k], w);
  // a full spin ends where it began
  M.turn = lerp(Math.atan2(sin(A.turn), Math.cos(A.turn)), B.turn, w);
  for (const k of ['R', 'L']) if (A[k] && B[k]) M[k] = mixA([...A[k], 0].slice(0, 4), [...B[k], 0].slice(0, 4), w);
  if (A.legs || B.legs) {
    const st = (q) => q.legs || [0, 1].map(() => [-0.6 * q.bend, 0.05, 1.2 * q.bend]);
    M.legs = st(A).map((l, i) => mixA(l, st(B)[i], w));
  }
  return M;
}
const UPPER = 0.29,
  HAND = 0.35,
  dir = new THREE.Vector3(),
  hand = new THREE.Vector3(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion();
// bends an arm so the palm is at a place next to the body
function reach(a, to, w) {
  dir.set(a.s * to[0], to[1], to[2]).sub(a.sh.position);
  const r = clamp(dir.length(), 0.16, UPPER + HAND - 0.005),
    bend = Math.acos(clamp((r * r - UPPER * UPPER - HAND * HAND) / (2 * UPPER * HAND), -1, 1));
  dir.normalize();
  hand.set(0, -(UPPER + HAND * Math.cos(bend)), HAND * sin(bend)).normalize();
  q1.setFromUnitVectors(hand, dir);
  if (to[3]) q1.premultiply(q2.setFromAxisAngle(dir, a.s * to[3]));
  a.sh.quaternion.slerp(q1, w);
  a.el.rotation.x = lerp(a.el.rotation.x, -bend, w);
}
const mixR = (o, x, y, z, w) => o.rotation.set(lerp(o.rotation.x, x, w), lerp(o.rotation.y, y, w), lerp(o.rotation.z, z, w));
function celebPose(p) {
  const c = p.celeb,
    m = p.mesh,
    { hips, torso, head, arms, legs, lids } = p.parts,
    t0 = startOf(c),
    go = goOf(c),
    sd = c.s < 0 ? -1 : 1;
  // Ar[0] is the right arm; left-handed players do everything the other way round
  const armsTo = (o, w) => {
    let point = 0;
    for (const a of arms) {
      const right = a.s < 0 === sd > 0,
        to = right ? o.R : o.L;
      if (to) reach(a, to, w);
      if (w > 0.6 && (right ? o.fr : o.fl)) {
        if (p.hands) point |= a.s > 0 ? 1 : 2;
        else if (a.fing) a.fing.visible = true;
      }
    }
    pointHands(p, point);
  };
  if (c.t < t0) {
    if (go !== 'run') armsTo(RUNS[c.r](c.t), smooth(0.1, 0.35, c.t));
    return;
  }
  const t = c.t - t0,
    w = smooth(0, 0.2, t),
    o = moveNow(c, t);
  m.position.y = 0;
  if (go === 'run') {
    armsTo(o, w);
    m.rotation.z = lerp(m.rotation.z, o.roll, w);
    torso.rotation.y *= 1 - w;
    mixR(head, o.head[0], o.head[1] * sd, o.head[2] * sd, w);
    return;
  }
  const kneel = c.low || o.kneel;
  m.rotation.z = lerp(m.rotation.z, kneel ? 0 : o.roll * sd, w);
  mixR(torso, o.torso[0] - (c.low ? 0.15 : 0), o.torso[1] * sd, o.torso[2] * sd, w);
  mixR(head, o.head[0], o.head[1] * sd, o.head[2] * sd, w);
  if (kneel) {
    hips.position.y = lerp(hips.position.y, 0.52, w);
    mixR(hips, -0.25, 0, 0, w);
    for (const l of legs) {
      mixR(l.hp, 0.3, 0, l.s * 0.14, w);
      l.kn.rotation.x = lerp(l.kn.rotation.x, 1.95, w);
      l.an.rotation.x = lerp(l.an.rotation.x, 0.45, w);
    }
  } else if (o.sit) {
    hips.position.y = lerp(hips.position.y, 0.15, w);
    mixR(hips, 0, 0, 0, w);
    for (const l of legs) {
      l.hp.rotation.order = 'YXZ';
      mixR(l.hp, -1.42, l.s * 0.95, 0, w);
      l.kn.rotation.x = lerp(l.kn.rotation.x, 2.3, w);
      l.an.rotation.x = lerp(l.an.rotation.x, 0.3, w);
    }
  } else {
    let up = 9;
    for (const l of legs) {
      const q = o.legs ? o.legs[(l.s < 0) === (sd > 0) ? 0 : 1] : [-0.6 * o.bend, 0.05, 1.2 * o.bend];
      up = min(up, 0.93 - 0.44 * Math.cos(q[0]) * Math.cos(q[1]) - 0.43 * Math.cos(q[0] + q[2]) * Math.cos(q[1]) - 0.06);
      mixR(l.hp, q[0], 0, l.s * q[1], w);
      l.kn.rotation.x = lerp(l.kn.rotation.x, q[2] + 0.04, w);
      l.an.rotation.x = lerp(l.an.rotation.x, o.flip ? 0.4 : -(q[0] + q[2]), w);
    }
    // the hips come down as far as the straighter leg allows
    hips.position.set(hips.position.x * (1 - w), lerp(hips.position.y, 0.965 - max(0, up), w), 0);
    mixR(hips, o.hip[0], o.hip[1] * sd, o.hip[2] * sd, w);
    m.position.y = o.y * w;
    if (o.flip) {
      const k = go === 'dive' ? w : 1,
        th = o.flip * k;
      m.rotation.x = th;
      m.position.set(p.pos.x - Math.cos(p.facing) * sin(th) * 0.95, lerp(0.95, o.low, k) - 0.95 * Math.cos(th), p.pos.z - sin(p.facing) * sin(th) * 0.95);
    }
  }
  m.rotation.y += o.turn * sd * w;
  armsTo(o, w);
  if (o.eyes) for (const l of lids) l.rotation.x = 0.6;
}

export { MOVES, celebCode, celebFor, celebFrom, celebName, celebPose, celebStep, isSiu };
