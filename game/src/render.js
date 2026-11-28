// GRAVIFALL — renderer, scene, camera and lighting.
import THREE from './three.js';

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f1a2e);
  scene.fog = new THREE.Fog(0x0f1a2e, 55, 210);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 320);

  scene.add(new THREE.HemisphereLight(0x9ecbff, 0x1a1230, 0.9));

  const key = new THREE.DirectionalLight(0xfff0d0, 1.25);
  key.position.set(60, 90, 40);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x7cf6d0, 0.35);
  rim.position.set(-40, 30, -60);
  scene.add(rim);

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  window.addEventListener('resize', resize);

  return { renderer, scene, camera, resize };
}