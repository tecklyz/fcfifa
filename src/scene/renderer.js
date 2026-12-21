import * as THREE from 'three';
import { $ } from '../game.js';

/* ---------- Renderer & scene ---------- */
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b14).convertSRGBToLinear();
scene.fog = new THREE.Fog(new THREE.Color(0x070b14).convertSRGBToLinear(), 95, 210);
const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 500);

const hemi = new THREE.HemisphereLight(0xc8d8ff, 0x1c2b14, 0.6);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 0.9);
key.position.set(-30, 70, 45);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -68, right: 68, top: 48, bottom: -48, near: 10, far: 180 });
key.shadow.bias = -0.0006;
scene.add(key);
const fill = new THREE.DirectionalLight(0xfff2d6, 0.35);
fill.position.set(40, 50, -40);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xc4d6ff, 0.45);
rim.position.set(10, 25, -60);
scene.add(rim);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.encoding = THREE.sRGBEncoding;
  return t;
}

export { camera, canvas, canvasTex, fill, hemi, key, renderer, rim, scene };
