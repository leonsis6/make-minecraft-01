// GRAVIFALL — the sky: gradient dome, travelling sun, moon, stars, a ringed
// planet, drifting clouds and the day/night cycle that drives the light rig.
//
// Default state is NOON (bright day). The cycle is DAY_CYCLE seconds long; the
// dome gradient, fog colour and every light are repainted from the sun's
// elevation each frame, so dusk and night are real states, not a filter.
import THREE from './three.js';
import { DAY_CYCLE } from './config.js';

// Skies: all three bands per phase, so the dome can gradient smoothly.
const SKY = {
  day: { top: 0x3f9bff, mid: 0x9fd8ff, low: 0xe4f5ff },
  dusk: { top: 0x4a3f8a, mid: 0xff9a6a, low: 0xffd2a8 },
  night: { top: 0x0d1638, mid: 0x17224d, low: 0x2c3a6b },
};

const scratch = new THREE.Color();
const scratchB = new THREE.Color();

function mixHex(out, from, to, t) {
  scratch.setHex(from);
  scratchB.setHex(to);
  return out.copy(scratch).lerp(scratchB, t);
}

export function createSky(scene, lights) {
  lights = lights || {};

  // ---------- dome ----------
  const DOME_R = 205;
  const domeGeo = new THREE.SphereGeometry(DOME_R, 32, 20);
  const bandColor = new Float32Array(domeGeo.attributes.position.count * 3);
  domeGeo.setAttribute('color', new THREE.BufferAttribute(bandColor, 3));
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  }));
  dome.renderOrder = -20;
  scene.add(dome);

  // ---------- soft discs for sun and moon ----------
  function disc(core, glow) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, core);
    g.addColorStop(0.44, core);
    g.addColorStop(0.56, glow);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const sun = new THREE.Sprite(new THREE.SpriteMaterial({
    map: disc('rgba(255,253,235,1)', 'rgba(255,226,150,0.55)'),
    transparent: true, depthWrite: false, fog: false, toneMapped: false,
  }));
  sun.scale.set(52, 52, 1);
  sun.renderOrder = -18;
  scene.add(sun);

  const moon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: disc('rgba(244,249,255,1)', 'rgba(170,205,255,0.42)'),
    transparent: true, depthWrite: false, fog: false, toneMapped: false,
  }));
  moon.scale.set(34, 34, 1);
  moon.renderOrder = -18;
  scene.add(moon);

  // ---------- stars (night only) ----------
  const STAR_COUNT = 1200;
  const starPos = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = DOME_R - 14;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) * 0.92 + 8;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true,
    opacity: 0, fog: false, depthWrite: false, toneMapped: false,
  }));
  stars.renderOrder = -16;
  scene.add(stars);

  // ---------- ringed planet (night only) ----------
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(12, 22, 16),
    new THREE.MeshBasicMaterial({ color: 0x8ce8d0, transparent: true, opacity: 0, fog: false, depthWrite: false }),
  );
  planet.position.set(-118, 74, -146);
  planet.renderOrder = -15;
  scene.add(planet);

  const planetRing = new THREE.Mesh(
    new THREE.TorusGeometry(20, 1.1, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xc56bff, transparent: true, opacity: 0, fog: false, depthWrite: false }),
  );
  planetRing.position.copy(planet.position);
  planetRing.rotation.set(Math.PI / 3, 0.2, 0);
  planetRing.renderOrder = -15;
  scene.add(planetRing);

  // ---------- clouds ----------
  const cloudGroup = new THREE.Group();
  cloudGroup.renderOrder = -14;
  scene.add(cloudGroup);
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.94, fog: false, depthWrite: false, toneMapped: false,
  });
  const cloudGeo = new THREE.SphereGeometry(1, 9, 6);
  const CLOUDS = [
    [-70, 96, -120], [-18, 114, -152], [34, 90, -128], [92, 106, -108],
    [132, 88, -40], [-132, 94, -58], [-58, 122, -28], [22, 134, -68],
    [70, 118, 32], [-112, 108, 42], [152, 98, -150], [-158, 102, -128],
    [42, 80, 118], [-42, 88, 138], [112, 126, 92], [-92, 130, 112],
  ];
  for (const [cx, cy, cz] of CLOUDS) {
    const puff = new THREE.Group();
    const blobs = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < blobs; i++) {
      const blob = new THREE.Mesh(cloudGeo, cloudMat);
      const r = 5 + Math.random() * 5;
      blob.scale.set(r * 1.18, r * 0.54, r);
      blob.position.set((i - blobs / 2) * 6 + Math.random() * 3, Math.random() * 1.6, Math.random() * 5 - 2.5);
      puff.add(blob);
    }
    puff.position.set(cx, cy, cz);
    puff.userData.drift = 1.1 + Math.random() * 1.2;
    cloudGroup.add(puff);
  }

  // ---------- pollen motes near the play area ----------
  const MOTE_COUNT = 240;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 130;
    motePos[i * 3 + 1] = 4 + Math.random() * 62;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 130;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    color: 0xfff8d8, size: 0.1, transparent: true, opacity: 0.32, fog: false, depthWrite: false,
  }));
  scene.add(motes);

  // ---------- cycle state ----------
  const state = { seconds: DAY_CYCLE * 0.5 };
  const top = new THREE.Color();
  const mid = new THREE.Color();
  const low = new THREE.Color();
  const vertex = new THREE.Color();
  const fogColor = new THREE.Color();
  const sunDir = new THREE.Vector3();

  const sky = {
    dome, sun, moon, stars, planet, planetRing, clouds: cloudGroup, motes,
    isDay: true,
    isNight: false,
    label: 'DAY',
    icon: '\u2600',
    time: state.seconds,
    phase() { return (((state.seconds % DAY_CYCLE) + DAY_CYCLE) % DAY_CYCLE) / DAY_CYCLE; },
    // Sun height: -1 (midnight) .. +1 (noon).
    elevation() { return Math.sin((this.phase() - 0.25) * Math.PI * 2); },
    setTime(fraction) {
      state.seconds = ((fraction % 1) + 1) % 1 * DAY_CYCLE;
      this.time = state.seconds;
      paint();
    },
    noon() { this.setTime(0.5); },
    update(dt) {
      state.seconds += dt;
      this.time = state.seconds;
      paint(dt);
    },
  };

  function paint(dt = 0) {
    const e = sky.elevation();
    // day 1 at noon, 0 at night; dusk peaks where the sun crosses the horizon.
    const day = Math.max(0, Math.min(1, (e + 0.18) / 0.7));
    const dusk = Math.max(0, 1 - Math.abs(e) / 0.32);
    const night = Math.max(0, Math.min(1, -e * 1.7));

    mixHex(top, SKY.night.top, SKY.day.top, day);
    mixHex(mid, SKY.night.mid, SKY.day.mid, day);
    mixHex(low, SKY.night.low, SKY.day.low, day);
    if (dusk > 0) {
      top.lerp(mixHex(scratch, 0x000000, SKY.dusk.top, dusk), 0.55 * dusk);
      mid.lerp(mixHex(scratch, 0x000000, SKY.dusk.mid, dusk), 0.7 * dusk);
      low.lerp(mixHex(scratch, 0x000000, SKY.dusk.low, dusk), 0.5 * dusk);
    }

    // Per-vertex gradient: 0.5 is the horizon.
    const pos = domeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const yn = (pos.getY(i) / DOME_R + 1) * 0.5;
      if (yn > 0.5) vertex.copy(mid).lerp(top, Math.min(1, (yn - 0.5) * 2.1));
      else vertex.copy(low).lerp(mid, Math.min(1, yn * 2.0));
      vertex.convertSRGBToLinear();
      bandColor[i * 3] = vertex.r;
      bandColor[i * 3 + 1] = vertex.g;
      bandColor[i * 3 + 2] = vertex.b;
    }
    domeGeo.attributes.color.needsUpdate = true;

    // Fog and clear colour track the low band, never darker than readable.
    fogColor.copy(low).lerp(mid, 0.35);
    scene.background = fogColor.clone();
    if (scene.fog) scene.fog.color.copy(fogColor);

    // ---- light rig ----
    const key = lights.key;
    if (key) {
      key.intensity = 0.3 + Math.max(0, e) * 1.65;
      key.color.setHex(0xfff3d6);
      if (dusk > 0.2) key.color.lerp(scratch.setHex(0xffa765), Math.min(1, dusk * 0.85));
    }
    if (lights.hemi) {
      lights.hemi.intensity = 1.15 + day * 0.55;
      lights.hemi.color.setHex(0xbfe0ff);
      lights.hemi.groundColor.setHex(0xe8c79a);
      if (night > 0.05) {
        lights.hemi.color.lerp(scratch.setHex(0x5b6ea8), night * 0.65);
        lights.hemi.groundColor.lerp(scratch.setHex(0x7a6f86), night * 0.5);
      }
    }
    // The upward fill never dims below 0.75: the island belly stays lit at night too.
    if (lights.fill) lights.fill.intensity = 0.75 + day * 0.4;
    if (lights.rim) lights.rim.intensity = 0.3 + day * 0.2;
    if (lights.ambient) lights.ambient.intensity = 0.16 + day * 0.1;

    // ---- sun and moon paths ----
    const a = (sky.phase() - 0.25) * Math.PI * 2;
    const sx = Math.cos(a) * 118 - 24;
    const sy = Math.sin(a) * 140;
    const sz = Math.cos(a) * 78 - 48;
    sun.position.set(sx, sy, sz);
    sun.visible = e > -0.16;
    moon.position.set(-sx * 0.92, -sy * 0.92, -sz * 0.85);
    moon.visible = e < 0.16;
    if (key) {
      sunDir.set(sx, Math.max(28, sy), sz).normalize();
      key.position.copy(sunDir).multiplyScalar(120);
    }

    stars.material.opacity = 0.95 * night;
    planet.material.opacity = 0.42 * night;
    planetRing.material.opacity = 0.5 * night;
    cloudMat.opacity = 0.58 + day * 0.34;
    cloudMat.color.setHex(0xffffff).lerp(scratch.setHex(0x3a466e), night * 0.75);
    motes.material.opacity = 0.12 + day * 0.24;

    sky.isDay = e > -0.02;
    sky.isNight = !sky.isDay;
    sky.label = sky.isDay ? 'DAY' : 'NIGHT';
    sky.icon = sky.isDay ? '\u2600' : '\u263E';

    // ---- motion ----
    if (dt > 0) {
      stars.rotation.y += dt * 0.004;
      motes.rotation.y += dt * 0.003;
      planet.rotation.y += dt * 0.02;
      planetRing.rotation.z += dt * 0.05;
      for (const puff of cloudGroup.children) {
        puff.position.x += dt * puff.userData.drift;
        if (puff.position.x > 182) puff.position.x = -182;
      }
    }
  }

  sky.noon();
  return sky;
}
