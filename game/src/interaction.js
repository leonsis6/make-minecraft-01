// GRAVIFALL — what the cursor does: highlight, mine, place.
import THREE from './three.js';
import { PLAYER, BLOCK, BLOCK_DEFS } from './config.js';

export class Interaction {
  constructor(world, scene, particles, audio) {
    this.world = world;
    this.scene = scene;
    this.particles = particles;
    this.audio = audio;
    this.target = null;
    this.lastPlaced = null;

    const box = new THREE.BoxGeometry(1.006, 1.006, 1.006);
    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color: 0x7cf6d0, transparent: true, opacity: 0.95 }),
    );
    this.highlight.visible = false;
    scene.add(this.highlight);
    box.dispose();
  }

  update(player, camera) {
    const origin = camera.position.clone();
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const hit = this.world.raycast(origin, dir, PLAYER.reach);
    if (hit) {
      this.target = hit;
      this.highlight.visible = true;
      this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      this.target = null;
      this.highlight.visible = false;
    }
  }

  // Mine the highlighted block. `addScore(type, points)` lets the game react
  // to what was actually broken (ores move the Ember Core goal).
  breakBlock(player, inventory, addScore) {
    if (!this.target) return false;
    const { x, y, z, type } = this.target;
    const def = BLOCK_DEFS[type];
    if (!def || type === BLOCK.AIR || def.hardness >= 90) return false;

    const dist = Math.hypot(
      x + 0.5 - player.pos.x,
      y + 0.5 - player.pos.y,
      z + 0.5 - player.pos.z,
    );
    if (dist > PLAYER.reach + 1.0) return false;

    this.world.set(x, y, z, BLOCK.AIR);
    if (def.drop != null) inventory[def.drop] = (inventory[def.drop] || 0) + 1;
    // Cutting a canopy sometimes shakes a sapling loose.
    if (type === BLOCK.LEAVES && Math.random() < 0.35) {
      inventory[BLOCK.SAPLING] = (inventory[BLOCK.SAPLING] || 0) + 1;
    }
    if (addScore) addScore(type, def.score || 0);

    this.particles.burst(x + 0.5, y + 0.5, z + 0.5, new THREE.Color(def.color), 16);
    this.audio.play('break');
    this.target = null;
    this.highlight.visible = false;
    return true;
  }

  placeBlock(player, blockType, inventory) {
    if (!this.target) return false;
    const def = BLOCK_DEFS[blockType];
    if (!def || !def.placeable) return false;
    if ((inventory[blockType] || 0) <= 0) return false;

    const { x, y, z, nx, ny, nz } = this.target;
    const px = x + nx;
    const py = y + ny;
    const pz = z + nz;
    if (!this.world.inBounds(px, py, pz)) return false;
    if (this.world.get(px, py, pz) !== BLOCK.AIR) return false;

    const cx = px + 0.5;
    const cy = py + 0.5;
    const cz = pz + 0.5;
    if (Math.hypot(cx - player.pos.x, cy - player.pos.y, cz - player.pos.z) < 1.2) return false;

    // Plants want soil/turf/sand under them.
    if (def.plant) {
      const under = this.world.get(px, py - 1, pz);
      if (under !== BLOCK.TURF && under !== BLOCK.SOIL && under !== BLOCK.SAND) return false;
    }

    this.world.set(px, py, pz, blockType);
    inventory[blockType] -= 1;
    this.lastPlaced = { x: px, y: py, z: pz, type: blockType };
    this.particles.burst(cx, cy, cz, new THREE.Color(def.color), 9);
    this.audio.play('place');
    return true;
  }
}
