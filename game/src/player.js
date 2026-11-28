// GRAVIFALL — player body, collision and gravity-aware controls.
import THREE from './three.js';
import { PLAYER, BLOCK_DEFS } from './config.js';

const PH = PLAYER.height;
const R = PLAYER.radius;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.targetRoll = 0;
    this.gdir = -1; // -1 gravity down, +1 gravity up
    this.grounded = false;
    this.coyote = 0;
  }

  spawn(x, y, z) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.gdir = -1;
    this.roll = 0;
    this.targetRoll = 0;
    this.grounded = false;
    this.coyote = 0;
  }

  get up() { return -this.gdir; }

  flip() {
    const oldG = this.gdir;
    this.gdir = -this.gdir;
    this.pos.y -= oldG * PH;
    this.vel.y = this.gdir * 2;
    this.targetRoll = this.gdir > 0 ? Math.PI : 0;
  }

  collides(px, py, pz) {
    const w = this.world;
    const minY = this.gdir < 0 ? py : py - PH;
    const maxY = this.gdir < 0 ? py + PH : py;
    const minX = px - R, maxX = px + R;
    const minZ = pz - R, maxZ = pz + R;
    for (let x = Math.floor(minX); x <= Math.floor(maxX); x++)
      for (let y = Math.floor(minY); y <= Math.floor(maxY); y++)
        for (let z = Math.floor(minZ); z <= Math.floor(maxZ); z++) {
          const t = w.get(x, y, z);
          if (t !== 0 && BLOCK_DEFS[t] && BLOCK_DEFS[t].solid) return true;
        }
    return false;
  }

  update(dt, input, lookDelta, camera) {
    this.yaw -= lookDelta.x * 0.0022;
    this.pitch -= lookDelta.y * 0.0022;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));

    const rollDiff = this.targetRoll - this.roll;
    this.roll += rollDiff * Math.min(1, dt * 8);

    const mv = input.move ? input.move() : { x: 0, z: 0 };
    const sprint = input.sprint ? input.sprint() : false;
    const speed = PLAYER.walkSpeed * (sprint ? 1.5 : 1);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = mv.x * cos + mv.z * sin;
    const wz = -mv.x * sin + mv.z * cos;
    const wishX = wx * speed;
    const wishZ = wz * speed;

    const accel = this.grounded ? PLAYER.groundAccel : PLAYER.airAccel;
    this.vel.x += (wishX - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wishZ - this.vel.z) * Math.min(1, accel * dt);

    if (this.grounded && mv.x === 0 && mv.z === 0) {
      const f = Math.max(0, 1 - PLAYER.friction * dt);
      this.vel.x *= f;
      this.vel.z *= f;
    }

    this.vel.y += this.gdir * PLAYER.gravity * dt;
    this.vel.y = Math.max(-PLAYER.terminal, Math.min(PLAYER.terminal, this.vel.y));

    if (this.coyote > 0) this.coyote -= dt;
    if (input.jump && input.jump() && (this.grounded || this.coyote > 0)) {
      this.vel.y = this.up * PLAYER.jump;
      this.grounded = false;
      this.coyote = 0;
    }

    const tryMove = (axis, delta) => {
      if (delta === 0) return false;
      const nx = this.pos.x + (axis === 'x' ? delta : 0);
      const ny = this.pos.y + (axis === 'y' ? delta : 0);
      const nz = this.pos.z + (axis === 'z' ? delta : 0);
      if (!this.collides(nx, ny, nz)) {
        if (axis === 'x') this.pos.x = nx;
        if (axis === 'y') this.pos.y = ny;
        if (axis === 'z') this.pos.z = nz;
        return true;
      }
      if (axis === 'x' || axis === 'z') {
        const step = this.up * PLAYER.stepUp;
        if (this.grounded && !this.collides(nx, this.pos.y + step, nz)) {
          this.pos.y += step;
          if (axis === 'x') this.pos.x = nx;
          else this.pos.z = nz;
          return true;
        }
      }
      return false;
    };

    tryMove('x', this.vel.x * dt);
    tryMove('z', this.vel.z * dt);

    const vy = this.vel.y * dt;
    if (!tryMove('y', vy)) {
      if (this.vel.y * this.gdir > 0) {
        this.grounded = true;
        this.coyote = 0.1;
      }
      this.vel.y = 0;
    } else {
      this.grounded = false;
    }

    const probe = this.pos.y + this.gdir * 0.05;
    if (this.collides(this.pos.x, probe, this.pos.z)) {
      this.grounded = true;
      this.coyote = 0.1;
    }

    if (camera) {
      const eyeY = this.pos.y + this.up * PLAYER.eye;
      camera.position.set(this.pos.x, eyeY, this.pos.z);
      const e = new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ');
      camera.quaternion.setFromEuler(e);
    }
  }
}