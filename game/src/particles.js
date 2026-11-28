// GRAVIFALL — particle bursts when blocks break or shards are claimed.
import THREE from './three.js';

const MAX = 700;

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.count = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setDrawRange(0, 0);
    const mat = new THREE.PointsMaterial({
      size: 0.16, vertexColors: true, transparent: true, opacity: 0.92,
      depthWrite: false, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  burst(x, y, z, color, n = 16) {
    for (let i = 0; i < n; i++) {
      if (this.count >= MAX) break;
      const id = this.count++;
      this.pos[id * 3] = x;
      this.pos[id * 3 + 1] = y;
      this.pos[id * 3 + 2] = z;
      const bright = 0.65 + Math.random() * 0.35;
      this.col[id * 3] = color.r * bright;
      this.col[id * 3 + 1] = color.g * bright;
      this.col[id * 3 + 2] = color.b * bright;
      const a = Math.random() * Math.PI * 2;
      const e = 0.5 + Math.random() * 1.4;
      this.vel[id * 3] = Math.cos(a) * e;
      this.vel[id * 3 + 1] = 1.0 + Math.random() * 2.0;
      this.vel[id * 3 + 2] = Math.sin(a) * e;
      this.life[id] = 0.6 + Math.random() * 0.6;
    }
    this.points.geometry.setDrawRange(0, this.count);
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  update(dt) {
    if (this.count === 0) return;
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[i * 3 + 1] = -9999;
        continue;
      }
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3 + 1] -= 7 * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  clear() {
    this.count = 0;
    this.life.fill(0);
    this.points.geometry.setDrawRange(0, 0);
  }
}