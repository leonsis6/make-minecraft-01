// GRAVIFALL — the player body: axis-aligned collision, gravity-relative
// controls, wading, and the flip itself.
import THREE from './three.js';
import { PLAYER, BLOCK_DEFS } from './config.js';

const HEIGHT = PLAYER.height;
const RADIUS = PLAYER.radius;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.targetRoll = 0;
    this.gdir = -1; // -1 = gravity down, +1 = gravity up
    this.grounded = false;
    this.coyote = 0;
    this.speedBoost = 1;
    this.bobPhase = 0;
    this.wading = false;
  }

  // "up" is relative to gravity: the eye sits this way from the feet.
  get up() { return -this.gdir; }

  spawn(x, y, z) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.targetRoll = 0;
    this.gdir = -1;
    this.grounded = false;
    this.coyote = 0;
    this.speedBoost = 1;
    this.bobPhase = 0;
  }

  // Flip gravity and stand back up on the other face. The body's height is
  // re-anchored to the feet so the flip does not sink it into the ceiling.
  flip() {
    const oldG = this.gdir;
    this.gdir = -this.gdir;
    this.pos.y -= oldG * HEIGHT;
    this.vel.y = this.gdir * 2;
    this.targetRoll = this.gdir > 0 ? Math.PI : 0;
    this.grounded = false;
    this.coyote = 0;
  }

  // Does a capsule-ish AABB at (px, py, pz) intersect solid blocks?
  collides(px, py, pz) {
    const minY = this.gdir < 0 ? py : py - HEIGHT;
    const maxY = this.gdir < 0 ? py + HEIGHT : py;
    const minX = px - RADIUS;
    const maxX = px + RADIUS;
    const minZ = pz - RADIUS;
    const maxZ = pz + RADIUS;
    for (let x = Math.floor(minX); x <= Math.floor(maxX); x++) {
      for (let y = Math.floor(minY); y <= Math.floor(maxY); y++) {
        for (let z = Math.floor(minZ); z <= Math.floor(maxZ); z++) {
          const def = BLOCK_DEFS[this.world.get(x, y, z)];
          if (def && def.solid) return true;
        }
      }
    }
    return false;
  }

  // One axis at a time, with a step-up assist on the horizontal axes.
  move(axis, delta) {
    if (delta === 0) return false;
    const nx = this.pos.x + (axis === 'x' ? delta : 0);
    const ny = this.pos.y + (axis === 'y' ? delta : 0);
    const nz = this.pos.z + (axis === 'z' ? delta : 0);
    if (!this.collides(nx, ny, nz)) {
      if (axis === 'x') this.pos.x = nx;
      else if (axis === 'y') this.pos.y = ny;
      else this.pos.z = nz;
      return true;
    }
    if (axis !== 'y' && this.grounded) {
      const lift = this.up * PLAYER.stepUp;
      if (!this.collides(nx, this.pos.y + lift, nz)) {
        this.pos.y += lift;
        if (axis === 'x') this.pos.x = nx;
        else this.pos.z = nz;
        return true;
      }
    }
    return false;
  }

  update(dt, input, lookDelta, camera) {
    this.yaw -= lookDelta.x * 0.0022;
    this.pitch -= lookDelta.y * 0.0022;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
    this.roll += (this.targetRoll - this.roll) * Math.min(1, dt * 8);

    const mv = input.move ? input.move() : { x: 0, z: 0 };
    const sprinting = input.sprint ? input.sprint() : false;
    const moving = mv.x !== 0 || mv.z !== 0;

    this.wading = this.world.inWater(this.pos.x, this.pos.z, this.pos.y);
    let speed = PLAYER.walkSpeed * (sprinting ? PLAYER.sprintScale : 1) * this.speedBoost;
    if (this.wading) speed *= PLAYER.wadeScale;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wishX = (mv.x * cos + mv.z * sin) * speed;
    const wishZ = (-mv.x * sin + mv.z * cos) * speed;

    const accel = this.grounded ? PLAYER.groundAccel : PLAYER.airAccel;
    const blend = Math.min(1, accel * dt);
    this.vel.x += (wishX - this.vel.x) * blend;
    this.vel.z += (wishZ - this.vel.z) * blend;

    if (this.grounded && !moving) {
      const damp = Math.max(0, 1 - PLAYER.friction * dt);
      this.vel.x *= damp;
      this.vel.z *= damp;
    }

    this.vel.y += this.gdir * PLAYER.gravity * dt;
    this.vel.y = Math.max(-PLAYER.terminal, Math.min(PLAYER.terminal, this.vel.y));

    if (this.coyote > 0) this.coyote -= dt;
    if (input.jump && input.jump() && (this.grounded || this.coyote > 0)) {
      this.vel.y = this.up * PLAYER.jump;
      this.grounded = false;
      this.coyote = 0;
    }

    this.move('x', this.vel.x * dt);
    this.move('z', this.vel.z * dt);

    if (!this.move('y', this.vel.y * dt)) {
      // Blocked vertically: landing if we were travelling into gravity.
      if (this.vel.y * this.gdir > 0) {
        this.grounded = true;
        this.coyote = 0.1;
      }
      this.vel.y = 0;
    } else {
      this.grounded = false;
    }

    // A short probe under the feet keeps grounded stable on slopes/edges.
    if (this.collides(this.pos.x, this.pos.y + this.gdir * 0.05, this.pos.z)) {
      this.grounded = true;
      this.coyote = 0.1;
    }

    // Head bob: tiny, visual only, never fed back into collisions.
    const planar = Math.hypot(this.vel.x, this.vel.z);
    this.bobPhase += dt * (4 + planar * 1.6);
    const bob = this.grounded ? Math.sin(this.bobPhase) * Math.min(0.05, planar * 0.008) : 0;

    if (camera) {
      camera.position.set(this.pos.x, this.pos.y + this.up * PLAYER.eye + bob * this.up, this.pos.z);
      camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ'));
    }
  }

  // Convenience vectors for callers (shots, interaction) that need facing.
  getForward() {
    const v = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ')));
    return v;
  }
  getRight() {
    return new THREE.Vector3(1, 0, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.yaw, 0, 'YXZ')));
  }
}
