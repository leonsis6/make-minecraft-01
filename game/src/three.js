// GRAVIFALL — the vendored Three.js build, loaded from index.html.
//
// Every module imports the engine through this one file, so a missing or
// broken vendor script surfaces as a single readable error instead of a stack
// of "cannot read property of undefined" deep inside worldgen.
const THREE = typeof window !== 'undefined' ? window.THREE : undefined;

if (!THREE || !THREE.WebGLRenderer) {
  throw new Error(
    'GRAVIFALL: the vendored Three.js build did not load. ' +
    'Check that game/vendor/three.min.js is present and loaded before game/src/main.js.',
  );
}

// Small capability probe: used to give a plain message on WebGL-less devices.
export function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch (err) {
    return false;
  }
}

// Math the game reaches for constantly.
export const { Vector3, Quaternion, Euler, Color, Box3, MathUtils } = THREE;

export default THREE;
