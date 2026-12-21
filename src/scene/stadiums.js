import * as THREE from 'three';
import {
  FL,
  FLOOD,
  FW,
  camLook,
  canvasTex,
  endMat,
  fill,
  glowTex,
  hemi,
  key,
  longMat,
  matchMinute,
  pitch,
  rand,
  renderer,
  rim,
  scene,
  state,
  teams,
} from '../game.js';

/* ---------- Stadiums: night, rainy morning, sunny day, indoor ---------- */
const STADIUMS = [
  { id: 'night', desc: 'Upgraded big stadium at night', name: 'Old Trafford' },
  { id: 'rain', desc: 'Rainy day in the morning', name: 'Etihad Stadium' },
  { id: 'sun', desc: 'Sunny day', name: 'Bernabéu' },
  { id: 'indoor', desc: 'Indoor field', name: 'Camp Nou' },
];
let stadium = 'night';
try {
  const sv = localStorage.getItem('fcfifa-stadium');
  if (STADIUMS.some((s) => s.id === sv)) stadium = sv;
} catch (e) {}
const darkM = new THREE.MeshLambertMaterial({ color: 0x23262d, side: THREE.DoubleSide });
// roof ring over the stands with a lit inner edge (outdoor grounds)
const roofRing = new THREE.Group(),
  ringStrip = [];
{
  const stripM = new THREE.MeshBasicMaterial({ color: 0xfff2c8 });
  for (const s of [-1, 1]) {
    const L = new THREE.Mesh(new THREE.BoxGeometry(FL * 2 + 44, 1, 7), darkM);
    L.position.set(0, 12.6, s * (FW + 19));
    roofRing.add(L);
    const E = new THREE.Mesh(new THREE.BoxGeometry(7, 1, FW * 2 + 44), darkM);
    E.position.set(s * (FL + 21), 12.6, 0);
    roofRing.add(E);
    const ls = new THREE.Mesh(new THREE.BoxGeometry(FL * 2 + 40, 0.25, 0.4), stripM);
    ls.position.set(0, 12, s * (FW + 15.6));
    roofRing.add(ls);
    ringStrip.push(ls);
    const es = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, FW * 2 + 40), stripM);
    es.position.set(s * (FL + 17.6), 12, 0);
    roofRing.add(es);
    ringStrip.push(es);
  }
  scene.add(roofRing);
}
// full roof and walls with rows of light panels (indoor)
const indoorRoof = new THREE.Group();
{
  const panelTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#14161b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff8e6';
    for (let y = 18; y < h; y += 40) for (let x = 14; x < w; x += 50) g.fillRect(x, y, 30, 9);
  });
  const roof = new THREE.Mesh(
    new THREE.PlaneGeometry(170, 124),
    new THREE.MeshBasicMaterial({ map: panelTex, side: THREE.DoubleSide }),
  );
  roof.rotation.x = Math.PI / 2;
  roof.position.y = 32;
  indoorRoof.add(roof);
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.PlaneGeometry(170, 34), darkM);
    a.position.set(0, 17, s * 60);
    indoorRoof.add(a);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(124, 34), darkM);
    b.rotation.y = Math.PI / 2;
    b.position.set(s * 83, 17, 0);
    indoorRoof.add(b);
  }
  indoorRoof.visible = false;
  scene.add(indoorRoof);
}
// giant screen behind the left goal showing the score
const scrCv = document.createElement('canvas');
scrCv.width = 512;
scrCv.height = 192;
const scrTex = new THREE.CanvasTexture(scrCv);
scrTex.encoding = THREE.sRGBEncoding;
const bigScreen = new THREE.Group();
{
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 6.75),
    new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false }),
  );
  const frame = new THREE.Mesh(new THREE.BoxGeometry(19, 7.6, 0.6), new THREE.MeshLambertMaterial({ color: 0x1a1d24 }));
  frame.position.z = -0.35;
  bigScreen.add(frame, face);
  bigScreen.position.set(-(FL + 13), 14.5, 0);
  bigScreen.rotation.y = Math.PI / 2;
  scene.add(bigScreen);
}
let scrKey = '';
function drawScreen() {
  if (typeof state === 'undefined' || !teams[0].abbr) return;
  const min = state.mode === 'so' ? 'PENS' : matchMinute() + "'",
    k = [teams[0].abbr, teams[1].abbr, state.score[0], state.score[1], min].join('|');
  if (k === scrKey) return;
  scrKey = k;
  const g = scrCv.getContext('2d'),
    W = 512,
    H = 192;
  g.fillStyle = '#0b1222';
  g.fillRect(0, 0, W, H);
  g.fillStyle = teams[0].css || '#fff';
  g.fillRect(0, 0, W / 2, 10);
  g.fillStyle = teams[1].css || '#fff';
  g.fillRect(W / 2, 0, W / 2, 10);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#eef3ea';
  g.font = '800 64px "Saira Condensed","Arial Narrow",Impact,sans-serif';
  g.fillText(`${teams[0].abbr}  ${state.score[0]} – ${state.score[1]}  ${teams[1].abbr}`, W / 2, 92);
  g.fillStyle = '#ffe066';
  g.font = '700 34px "Saira Condensed","Arial Narrow",sans-serif';
  g.fillText(min, W / 2, 156);
  scrTex.needsUpdate = true;
}
// stars (night)
const stars = new THREE.Points(
  (() => {
    const n = 500,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2,
        ph = Math.random() * 1.2;
      a[i * 3] = Math.cos(th) * Math.sin(ph) * 190;
      a[i * 3 + 1] = Math.cos(ph) * 190 + 20;
      a[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * 190;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    return g;
  })(),
  new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.6,
    sizeAttenuation: false,
    fog: false,
    transparent: true,
    opacity: 0.8,
  }),
);
scene.add(stars);
// sun disc and haze (sunny day)
const sunSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTex,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    fog: false,
  }),
);
sunSprite.scale.set(80, 80, 1);
sunSprite.position.set(-170, 95, 100);
scene.add(sunSprite);
// rain (rainy morning): streaks that follow the camera
const RAIN_N = 1400,
  rainPos = new Float32Array(RAIN_N * 6),
  rainGeo = new THREE.BufferGeometry();
for (let i = 0; i < RAIN_N; i++) {
  const x = rand(-42, 42),
    y = rand(0, 30),
    z = rand(-42, 42),
    o = i * 6;
  rainPos.set([x, y, z, x + 0.12, y - 0.9, z], o);
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(
  rainGeo,
  new THREE.LineBasicMaterial({ color: 0xcfd8e3, transparent: true, opacity: 0.45 }),
);
rain.frustumCulled = false;
scene.add(rain);
// phone lights twinkling across the stands after a goal (night and indoor)
const flashes = new THREE.Points(
  (() => {
    const n = 700,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const row = (Math.random() * 7) | 0,
        y = 1.6 + row * 1.4,
        off = row * 1.8;
      if (Math.random() < 0.6) {
        a.set([rand(-FL - 12, FL + 12), y, (Math.random() < 0.5 ? -1 : 1) * (FW + 8.2 + off)], i * 3);
      } else {
        a.set([(Math.random() < 0.5 ? -1 : 1) * (FL + 10.2 + off), y, rand(-FW - 8, FW + 8)], i * 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    return g;
  })(),
  new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2.4,
    sizeAttenuation: false,
    fog: false,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
scene.add(flashes);
let flashT = 0,
  flashArmed = false;
const SKY = {
  night: {
    bg: 0x070b14,
    fog: [95, 210],
    hemi: [0xb8c8ff, 0x1c2b14, 0.5],
    key: [0xf4f7ff, 0.95, -30, 70, 45],
    fill: 0.3,
    rim: 0.5,
    exp: 1.2,
    tint: [0.84, 0.9, 1],
    stand: 0.5,
  },
  rain: {
    bg: 0x99a4b0,
    fog: [40, 150],
    hemi: [0xdfe8f2, 0x3b4a3a, 1.05],
    key: [0xdfe6ee, 0.35, -20, 80, 30],
    fill: 0.3,
    rim: 0.15,
    exp: 1.05,
    tint: [0.7, 0.78, 0.76],
    stand: 0.7,
  },
  sun: {
    bg: 0x6fb8ee,
    fog: [130, 270],
    fogCol: 0xbfe0f7,
    hemi: [0xd8ecff, 0x4a6b3a, 0.7],
    key: [0xffe9c4, 1.55, -60, 48, 35],
    fill: 0.2,
    rim: 0.25,
    exp: 1.12,
    tint: [1.12, 1.08, 0.86],
    stand: 1.2,
  },
  indoor: {
    bg: 0x1a1d24,
    fog: [90, 200],
    hemi: [0xf2f4ff, 0x30343a, 0.95],
    key: [0xffffff, 0.7, 4, 90, 2],
    fill: 0.3,
    rim: 0.2,
    exp: 1.2,
    tint: [0.92, 1, 1.06],
    stand: 0.85,
  },
};
function applyStadium(id) {
  if (!SKY[id]) id = 'night';
  stadium = id;
  const S = SKY[id];
  scene.background = new THREE.Color(S.bg).convertSRGBToLinear();
  scene.fog.color = new THREE.Color(S.fogCol || S.bg).convertSRGBToLinear();
  scene.fog.near = S.fog[0];
  scene.fog.far = S.fog[1];
  hemi.color.setHex(S.hemi[0]);
  hemi.groundColor.setHex(S.hemi[1]);
  hemi.intensity = S.hemi[2];
  key.color.setHex(S.key[0]);
  key.intensity = S.key[1];
  key.position.set(S.key[2], S.key[3], S.key[4]);
  fill.intensity = S.fill;
  rim.intensity = S.rim;
  renderer.toneMappingExposure = S.exp;
  pitch.material.color.setRGB(...S.tint);
  pitch.material.userData.lin = true;
  for (const m of [longMat, endMat]) {
    m.color.setScalar(S.stand);
    m.userData.lin = true;
  }
  const indoor = id === 'indoor';
  for (const f of FLOOD) {
    f.pole.visible = f.head.visible = !indoor;
    f.glow.visible = id === 'night' || id === 'rain';
    f.glow.material.opacity = id === 'rain' ? 0.35 : 1;
  }
  roofRing.visible = !indoor;
  for (const s of ringStrip) s.visible = id === 'night' || id === 'rain';
  indoorRoof.visible = indoor;
  bigScreen.visible = id === 'night' || indoor;
  stars.visible = id === 'night';
  sunSprite.visible = id === 'sun';
  rain.visible = id === 'rain';
  if (!(id === 'night' || indoor)) {
    flashT = 0;
    flashes.material.opacity = 0;
  }
  document
    .querySelectorAll('#stadSeg button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
}
function stadiumTick(dt) {
  if (rain.visible) {
    for (let i = 0; i < RAIN_N; i++) {
      const o = i * 6;
      let y = rainPos[o + 1] - dt * 26;
      if (y < 0) y += 30;
      rainPos[o + 1] = y;
      rainPos[o + 4] = y - 0.9;
    }
    rainGeo.attributes.position.needsUpdate = true;
    rain.position.set(camLook.x, 0, camLook.z);
  }
  if (state.goalTimer > 2.5 && !flashArmed) {
    flashArmed = true;
    if (stadium === 'night' || stadium === 'indoor') flashT = 4.5;
  }
  if (!(state.goalTimer > 0)) flashArmed = false;
  if (flashT > 0) {
    flashT -= dt;
    flashes.material.opacity = Math.max(0, Math.min(1, flashT)) * (0.55 + 0.45 * Math.sin(state.time * 14));
  } else flashes.material.opacity = 0;
  if (bigScreen.visible) drawScreen();
}
applyStadium(stadium);

export { STADIUMS, applyStadium, stadium, stadiumTick };
