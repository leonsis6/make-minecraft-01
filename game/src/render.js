// GRAVIFALL — renderer, camera and the light rig.
//
// Lighting notes (this is what keeps the island's underside readable): the
// world is lit by a bright hemisphere plus a warm key, and a second warm
// directional light sits BELOW the world pointing UP, so every downward-facing
// face — the whole sky island belly, overhangs, the bottom of a built floor —
// receives bounce light instead of falling to black. A small ambient term is
// kept as a floor so no face can ever render as pure black.
import THREE from './three.js';

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd8ff);
  scene.fog = new THREE.Fog(0xbfe4ff, 70, 240);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 340);

  // Sky bounce: cool from above, warm sand from below.
  const hemi = new THREE.HemisphereLight(0xbfe0ff, 0xe8c79a, 1.55);
  scene.add(hemi);

  // Sun / moon key light.
  const key = new THREE.DirectionalLight(0xfff4d6, 1.7);
  key.position.set(60, 90, 40);
  scene.add(key);

  // The important one: an upward fill from under the world.
  const fill = new THREE.DirectionalLight(0xffd9a0, 1.15);
  fill.position.set(0, -80, 0);
  scene.add(fill);

  // Cool rim from the far side so silhouettes read against the sky.
  const rim = new THREE.DirectionalLight(0xa8d4ff, 0.42);
  rim.position.set(-50, 30, -70);
  scene.add(rim);

  // Absolute floor: guarantees a readable darkest face.
  const ambient = new THREE.AmbientLight(0xdce8ff, 0.22);
  scene.add(ambient);

  const lights = { hemi, key, fill, rim, ambient };

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  window.addEventListener('resize', resize);

  return { renderer, scene, camera, resize, lights };
}
