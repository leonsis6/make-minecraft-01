// GRAVIFALL — sky dome, stars, a ringed planet and drifting dust motes.
import THREE from './three.js';
import { createSkyTexture } from './textures.js';

export function createSky(scene) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(220, 32, 16),
    new THREE.MeshBasicMaterial({ map: createSkyTexture(), side: THREE.BackSide, fog: false })
  );
  scene.add(dome);

  const starCount = 900;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const r = 200;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 1, sizeAttenuation: false, transparent: true, opacity: 0.85,
  }));
  scene.add(stars);

  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(14, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x7cf6d0, transparent: true, opacity: 0.35 })
  );
  planet.position.set(-120, 60, -150);
  scene.add(planet);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(22, 1.2, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0xc56bff, transparent: true, opacity: 0.4 })
  );
  ring.position.copy(planet.position);
  ring.rotation.x = Math.PI / 3;
  scene.add(ring);

  const dustCount = 300;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 120;
    dustPos[i * 3 + 1] = Math.random() * 60 + 5;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0x9ecbff, size: 0.09, transparent: true, opacity: 0.5,
  }));
  scene.add(dust);

  return {
    dome, stars, planet, ring, dust,
    update(dt) {
      stars.rotation.y += dt * 0.004;
      dust.rotation.y += dt * 0.002;
      planet.rotation.y += dt * 0.02;
    },
  };
}