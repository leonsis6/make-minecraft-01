// GRAVIFALL — screenshot staging: poses the game for a captured frame and freezes input.
import THREE from './three.js';
import { PLAYER, MAX_SHARDS, WORLD_Y } from './config.js';

// A no-op input source so a staged frame can advance the game without a keyboard.
export const STILL_INPUT = {
  move: () => ({ x: 0, z: 0 }),
  jump: () => false,
  sprint: () => false,
  takeSlot: () => -1,
  takeMouseDelta: () => ({ x: 0, y: 0 }),
  takeButtons: () => ({ left: false, right: false }),
  takeToggleGravity: () => false,
  takeRestart: () => false,
  takePause: () => false,
  takeConfirm: () => false,
};

function groundLevel(world, x, z) {
  const top = Math.min(WORLD_Y - 1, world.island.bottom - 6);
  for (let y = top; y >= 0; y--) {
    const t = world.get(x, y, z);
    if (t !== 0) return y;
  }
  return 1;
}

// Point the camera from `from` at `to`, optionally rolled so "up" is gravity-relative.
export function aimCamera(camera, from, to, roll = 0) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.asin(dy / len);
  camera.position.set(from.x, from.y, from.z);
  camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
}

// Dig a shallow pit and stack a few blocks so the frame shows mining and building.
function showDigging(world, x, z) {
  const top = groundLevel(world, x, z);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      world.set(x + dx, top, z + dz, 0);
      if (Math.abs(dx) + Math.abs(dz) < 2) world.set(x + dx, top - 1, z + dz, 0);
    }
  }
  world.set(x + 3, top + 1, z, 3);
  world.set(x + 4, top + 1, z, 3);
  world.set(x + 4, top + 2, z, 4);
}

// Pose the world for one of the four screenshots named in shots.json.
export function stageShot(game, name) {
  const { camera, player, world } = game;

  if (name === 'title') {
    game.state = 'title';
    game.hud.showHud(false);
    return;
  }

  game.state = 'playing';
  game.hud.showHud(true);

  if (name === 'play') {
    // First person on the ground, sky island hanging ahead and above.
    const x = world.island.x + 19;
    const z = world.island.z + 13;
    const y = groundLevel(world, x, z) + 1;
    player.spawn(x + 0.5, y, z + 0.5);
    player.yaw = Math.atan2(19, 13);
    player.pitch = 0.30;
    showDigging(world, world.island.x + 12, world.island.z + 6);
    game.shards = 2;
    game.score = 240;
    game.inventory[3] = 14;
    player.update(1 / 60, STILL_INPUT, { x: 0, y: 0 }, camera);
    return;
  }

  if (name === 'flip') {
    // Standing upside down on the sky island's underside, gem ahead.
    const x = world.island.x + 12;
    const z = world.island.z;
    player.spawn(x + 0.5, world.island.bottom - 0.15, z + 0.5);
    player.gdir = 1;
    player.roll = Math.PI;
    player.targetRoll = Math.PI;
    player.yaw = Math.PI / 2;
    player.pitch = 0.04;
    game.shards = 3;
    game.score = 460;
    player.update(1 / 60, STILL_INPUT, { x: 0, y: 0 }, camera);
    return;
  }

  if (name === 'win') {
    game.shards = MAX_SHARDS;
    game.score = 940;
    for (const pick of game.shardPicks) {
      pick.collected = true;
      pick.mesh.visible = false;
    }
    game.state = 'won';
    const gy = world.island.bottom - 1.4;
    aimCamera(
      camera,
      { x: world.island.x + 4.6, y: gy - 6.2, z: world.island.z + 4.6 },
      { x: world.island.x, y: gy - 4.2, z: world.island.z }
    );
  }
}

export function cameraEye(player) {
  return { x: player.pos.x, y: player.pos.y + player.up * PLAYER.eye, z: player.pos.z };
}