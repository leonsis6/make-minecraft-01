// GRAVIFALL — one pooled Points cloud for every block burst and pickup spark.
import THREE from './three.js';

const MAX = 720;
const PARTICLE_GRAVITY = 8;

export class Particles {
  constructor(scene) {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.cursor = 0;
    this.live = 0;

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geometry.setDrawRange(0, MAX);
    this.points = new THREE.Points(this.geometry, new THREE.PointsMaterial({
      size: 0.17, vertexColors: true, transparent: true, opacity: 0.92,
      depthWrite: false, sizeAttenuation: true, toneMapped: false,
    }));
    this.points.frustumCulled = false;
    // Park every slot far below the world until it is used.
    for (let i = 0; i < MAX; i++) this.pos[i * 3 + 1] = -9999;
    scene.add(this.points);
  }

  // `spread` is horizontal speed, `lift` the vertical kick (sign of gravity).
  burst(x, y, z, color, n = 16, spread = 1.7, lift = 2.2) {
    for (let i = 0; i < n; i++) {
      const id = this.cursor;
      this.cursor = (this.cursor + 1) % MAX;
      this.pos[id * 3] = x;
      this.pos[id * 3 + 1] = y;
      this.pos[id * 3 + 2] = z;
      const bright = 0.7 + Math.random() * 0.3;
      this.col[id * 3] = color.r * bright;
      this.col[id * 3 + 1] = color.g * bright;
      this.col[id * 3 + 2] = color.b * bright;
      const a = Math.random() * Math.PI * 2;
      const s = 0.4 + Math.random() * spread;
      this.vel[id * 3] = Math.cos(a) * s;
      this.vel[id * 3 + 1] = 0.6 + Math.random() * lift;
      this.vel[id * 3 + 2] = Math.sin(a) * s;
      this.life[id] = 0.55 + Math.random() * 0.6;
      this.maxLife[id] = this.life[id];
      this.live = Math.min(MAX, this.live + 1);
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  update(dt) {
    let active = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[i * 3 + 1] = -9999;
        continue;
      }
      active++;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3 + 1] -= PARTICLE_GRAVITY * dt;
      this.vel[i * 3] *= 0.985;
      this.vel[i * 3 + 2] *= 0.985;
      // Fade by dimming the colour toward the end of the particle's life.
      const k = this.life[i] / this.maxLife[i];
      if (k < 0.35) {
        this.col[i * 3] *= 0.96;
        this.col[i * 3 + 1] *= 0.96;
        this.col[i * 3 + 2] *= 0.96;
      }
    }
    this.live = active;
    if (active > 0) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.color.needsUpdate = true;
    }
  }

  clear() {
    for (let i = 0; i < MAX; i++) {
      this.life[i] = 0;
      this.pos[i * 3 + 1] = -9999;
    }
    this.live = 0;
    this.cursor = 0;
    this.geometry.attributes.position.needsUpdate = true;
  }
}
