// GRAVIFALL — interaction: highlight the targeted block, break it, place a new one.
import THREE from './three.js';
import { PLAYER, BLOCK_DEFS } from './config.js';

export class Interaction {
  constructor(world, scene, particles, audio) {
    this.world = world;
    this.scene = scene;
    this.particles = particles;
    this.audio = audio;
    this.target = null;

    const box = new THREE.BoxGeometry(1.004, 1.004, 1.004);
    const edges = new THREE.EdgesGeometry(box);
    this.highlight = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x7cf6d0, transparent: true, opacity: 0.9 })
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

  breakBlock(player, inventory, addScore) {
    if (!this.target) return false;
    const { x, y, z, type } = this.target;
    const def = BLOCK_DEFS[type];
    if (!def || type === 0 || def.hardness >= 90) return false;
    const dist = Math.hypot(x + 0.5 - player.pos.x, y + 0.5 - player.pos.y, z + 0.5 - player.pos.z);
    if (dist > PLAYER.reach + 1.0) return false;

    this.world.set(x, y, z, 0);
    if (def.drop != null) inventory[def.drop] = (inventory[def.drop] || 0) + 1;
    if (def.score) addScore(def.score);

    this.particles.burst(x + 0.5, y + 0.5, z + 0.5, new THREE.Color(def.color), 18);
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
    const px = x + nx, py = y + ny, pz = z + nz;
    if (!this.world.inBounds(px, py, pz)) return false;
    if (this.world.get(px, py, pz) !== 0) return false;

    const cx = px + 0.5, cy = py + 0.5, cz = pz + 0.5;
    const d = Math.hypot(cx - player.pos.x, cy - player.pos.y, cz - player.pos.z);
    if (d < 1.2) return false;

    this.world.set(px, py, pz, blockType);
    inventory[blockType] -= 1;
    this.particles.burst(cx, cy, cz, new THREE.Color(def.color), 10);
    this.audio.play('place');
    return true;
  }
}