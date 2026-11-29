// GRAVIFALL — Void Wisps: hostile floaters that drift toward the player.
// Spawn rate and speed rise with Sky Shards collected. Touching one costs a
// shard (or score when none remain) plus knockback and a red flash; mining one
// with the pickaxe grants +50 and a particle burst.
//
// They spawn only in open air (never inside the island), steer around solid
// blocks instead of burrowing through them, keep a little distance from each
// other, and are culled once they fall far behind the player.
import THREE from './three.js';
import { WISP_SCORE, WISP_HIT_SCORE, WISP_THREAT_WARN, WORLD_Y } from './config.js';

const WISP_COLOR = 0xb04aff;
const WISP_CORE = 0xff3a6a;
const MAX_WISPS = 18;
const DESPAWN_DISTANCE = 64;

export class Wisps {
  constructor(scene, particles, audio) {
    this.scene = scene;
    this.particles = particles;
    this.audio = audio;
    this.list = [];
    this.spawnTimer = 1.6;
    this.clock = 0;
    this.warned = false;
    // One geometry and one material for every wisp: the old per-wisp material
    // clone was never disposed, so long runs leaked a material per spawn.
    this.geometry = new THREE.OctahedronGeometry(0.42, 0);
    this.material = new THREE.MeshStandardMaterial({
      color: WISP_COLOR, emissive: WISP_CORE, emissiveIntensity: 2.6,
      metalness: 0.1, roughness: 0.3, toneMapped: false,
    });
    this.coreGeo = new THREE.SphereGeometry(0.18, 8, 6);
    this.coreMat = new THREE.MeshBasicMaterial({ color: WISP_CORE, toneMapped: false });
  }

  clear() {
    for (const w of this.list) {
      this.scene.remove(w.mesh);
      if (w.light) this.scene.remove(w.light);
    }
    this.list = [];
    this.spawnTimer = 1.6;
    this.warned = false;
    this.clock = 0;
  }

  // Open air, clear of the island roof and belly, with a little headroom.
  openSpot(game, x, y, z) {
    const world = game && game.world;
    if (!world) return true;
    if (y < 2 || y > WORLD_Y - 3) return false;
    if (world.isSolid(x, y, z) || world.isSolid(x, y + 1.1, z)) return false;
    return true;
  }

  // Try a ring around the player, preferring the side nearest the shard sockets
  // under the island; fall back to a plain orbit if every ray is blocked.
  pickSpawn(player, game) {
    const world = game && game.world;
    const under = world && world.island && player.pos.y > world.island.bottom + 2;
    for (let attempt = 0; attempt < 16; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 9 + Math.random() * 6;
      const x = player.pos.x + Math.cos(angle) * dist;
      const z = player.pos.z + Math.sin(angle) * dist;
      let y = player.pos.y + (Math.random() - 0.5) * 5;
      if (under) y -= 1.5;
      if (this.openSpot(game, x, y, z)) return { x, y, z };
    }
    return null;
  }

  spawnOne(player, speedMul, game) {
    const spot = this.pickSpawn(player, game);
    if (!spot) return;

    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.position.set(spot.x, spot.y, spot.z);
    this.scene.add(mesh);

    const core = new THREE.Mesh(this.coreGeo, this.coreMat);
    mesh.add(core);

    const light = new THREE.PointLight(WISP_CORE, 1.1, 9);
    light.position.set(spot.x, spot.y, spot.z);
    this.scene.add(light);

    this.list.push({
      mesh, light, phase: Math.random() * Math.PI * 2,
      speed: (1.6 + Math.random() * 0.6) * speedMul,
      bobPhase: Math.random() * Math.PI * 2,
      weave: 0.5 + Math.random() * 0.9,
    });
  }

  update(dt, player, game) {
    this.clock += dt;
    const shards = game.shards || 0;
    const speedMul = 1 + shards * 0.12;
    const interval = Math.max(0.55, 2.0 - shards * 0.22);
    const waveSize = 1 + Math.floor(shards / 2);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = interval;
      for (let i = 0; i < waveSize && this.list.length < MAX_WISPS; i++) {
        this.spawnOne(player, speedMul, game);
      }
    }

    const world = game && game.world;
    const solid = (x, y, z) => !!(world && world.isSolid(x, y, z));

    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i];
      const m = w.mesh.position;
      const dx = player.pos.x - m.x;
      const dy = player.pos.y - m.y;
      const dz = player.pos.z - m.z;
      const len = Math.hypot(dx, dy, dz) || 1;

      if (len > DESPAWN_DISTANCE) {
        this.removeAt(i);
        continue;
      }

      // Chase vector plus a sideways weave so they arc in rather than slide.
      const inv = 1 / len;
      let vx = dx * inv;
      let vy = dy * inv * 0.85;
      let vz = dz * inv;
      const weave = Math.sin(this.clock * 2.1 + w.phase) * w.weave;
      vx += -vz * weave * 0.35;
      vz += vx * weave * 0.35;

      // Keep a little personal space: nearby wisps push each other apart.
      for (const other of this.list) {
        if (other === w) continue;
        const ox = m.x - other.mesh.position.x;
        const oy = m.y - other.mesh.position.y;
        const oz = m.z - other.mesh.position.z;
        const d = Math.hypot(ox, oy, oz);
        if (d > 0.001 && d < 2.0) {
          const push = (2.0 - d) / (d * 2.0);
          vx += ox * push;
          vy += oy * push;
          vz += oz * push;
        }
      }

      const step = w.speed * dt;
      const nx = m.x + vx * step;
      const ny = m.y + vy * step;
      const nz = m.z + vz * step;
      // Slide along whichever axes are open instead of entering the island.
      if (!solid(nx, ny, nz)) {
        m.set(nx, ny, nz);
      } else {
        if (!solid(nx, m.y, m.z)) m.x = nx;
        if (!solid(m.x, ny, m.z)) m.y = ny;
        if (!solid(m.x, m.y, nz)) m.z = nz;
        // Fully boxed in: hop vertically toward the player and try again next tick.
        if (!solid(m.x, ny, m.z)) m.y = ny;
      }

      w.mesh.rotation.y += dt * 2.4;
      w.mesh.rotation.x += dt * 1.1;
      w.bobPhase += dt * 3.2;
      m.y += Math.sin(w.bobPhase) * 0.006;
      const pulse = 1 + Math.sin(this.clock * 4.5 + w.phase) * 0.22;
      w.mesh.scale.setScalar(pulse);
      if (w.light) {
        w.light.position.copy(m);
        w.light.intensity = 0.9 + pulse * 0.4;
      }

      // Occasional trail particles, budgeted by time rather than per frame.
      if (Math.random() < dt * 4) {
        this.particles.burst(m.x, m.y, m.z, new THREE.Color(WISP_COLOR), 2, 0.6, 0.4);
      }

      // Collision with player.
      if (len < 1.25) {
        this.onHit(player, game, w);
        this.removeAt(i);
      }
    }

    // One warning when the swarm crosses the threat threshold, re-armed once
    // the player thins it back out.
    if (!this.warned && this.list.length >= WISP_THREAT_WARN) {
      this.warned = true;
      if (game.hud && typeof game.hud.toast === 'function') {
        game.hud.toast('Void Wisps gather — flip or fight');
      }
    } else if (this.warned && this.list.length < WISP_THREAT_WARN - 1) {
      this.warned = false;
    }
  }

  onHit(player, game, w) {
    const m = w.mesh.position;
    const dx = player.pos.x - m.x;
    const dy = player.pos.y - m.y;
    const dz = player.pos.z - m.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    player.vel.x += (dx / len) * 7;
    player.vel.y += (dy / len) * 5;
    player.vel.z += (dz / len) * 7;

    if ((game.shards || 0) > 0) {
      game.shards -= 1;
    } else {
      game.score = Math.max(0, game.score + WISP_HIT_SCORE);
    }
    game.redFlash = 1;
    game.wispHit = 1.6;
    this.audio.play('deny');
    this.particles.burst(m.x, m.y, m.z, new THREE.Color(0xff3a3a), 22, 2.4, 2.0);
    if (game.hud && typeof game.hud.toast === 'function') game.hud.toast('Void Wisp struck you!');
  }

  removeAt(i) {
    const w = this.list[i];
    this.scene.remove(w.mesh);
    if (w.light) this.scene.remove(w.light);
    this.list.splice(i, 1);
  }

  // Returns true if a wisp was broken by the player's pickaxe.
  breakWisp(player, camera, game) {
    const origin = camera.position.clone();
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const reach = 6.5;
    let best = null;
    let bestT = reach;
    for (const w of this.list) {
      const m = w.mesh.position;
      const to = m.clone().sub(origin);
      const t = to.dot(dir);
      if (t < 0.5 || t > reach) continue;
      const closest = origin.clone().addScaledVector(dir, t);
      const dist = closest.distanceTo(m);
      if (dist < 0.7 && t < bestT) {
        best = w;
        bestT = t;
      }
    }
    if (!best) return false;
    const at = best.mesh.position.clone();
    const idx = this.list.indexOf(best);
    if (idx >= 0) this.removeAt(idx);
    game.score += WISP_SCORE;
    this.audio.play('break');
    this.particles.burst(at.x, at.y, at.z, new THREE.Color(WISP_COLOR), 24, 2.6, 2.0);
    if (game.hud && typeof game.hud.toast === 'function') game.hud.toast('Void Wisp shattered  +50');
    return true;
  }

  threatCount() { return this.list.length; }
}
