// GRAVIFALL — screenshot staging. ?shot=title|play|flip|win poses the world for
// one captured frame and freezes input; the sky is pinned to NOON so every
// capture is the bright daylight look.
import THREE from './three.js';
import { PLAYER, MAX_SHARDS, WORLD_Y, BLOCK } from './config.js';

// A no-op input source so a staged frame can advance the game without a keyboard.
export const STILL_INPUT = {
  move: () => ({ x: 0, z: 0 }),
  jump: () => false,
  sprint: () => false,
  takeSlot: () => -1,
  takeSlotDelta: () => 0,
  takeMouseDelta: () => ({ x: 0, y: 0 }),
  takeButtons: () => ({ left: false, right: false }),
  takeToggleGravity: () => false,
  takeRestart: () => false,
  takePause: () => false,
  takeConfirm: () => false,
  isLocked: () => false,
  requestLock: () => {},
  exitLock: () => {},
};

function groundLevel(world, x, z) {
  const top = Math.min(WORLD_Y - 1, world.island.bottom - 6);
  for (let y = top; y >= 0; y--) {
    if (world.get(x, y, z) !== BLOCK.AIR) return y;
  }
  return 1;
}

// Point a camera from `from` at `to`, optionally rolled so "up" is gravity-relative.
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
      world.setRaw(x + dx, top, z + dz, BLOCK.AIR);
      if (Math.abs(dx) + Math.abs(dz) < 2) world.setRaw(x + dx, top - 1, z + dz, BLOCK.AIR);
    }
  }
  world.setRaw(x + 3, top + 1, z, BLOCK.STONE);
  world.setRaw(x + 4, top + 1, z, BLOCK.STONE);
  world.setRaw(x + 4, top + 2, z, BLOCK.BASALT);
  world.setRaw(x + 3, top + 2, z, BLOCK.LANTERN);
}

function scatterFlowers(world, x, z, fx, fz) {
  const kinds = [BLOCK.FLOWER, BLOCK.FLOWER_B, BLOCK.FLOWER_C];
  for (let i = 0; i < 26; i++) {
    const ang = i * 2.3;
    const dist = 6 + (i % 8);
    const px = Math.round(x + fx * dist + Math.cos(ang) * (2 + (i % 4)));
    const pz = Math.round(z + fz * dist + Math.sin(ang) * (2 + (i % 4)));
    const g = world.surfaceY(px, pz);
    if (g > 0 && world.get(px, g, pz) === BLOCK.TURF && world.get(px, g + 1, pz) === BLOCK.AIR) {
      world.setRaw(px, g + 1, pz, kinds[i % kinds.length]);
    }
  }
}

export function stageShot(game, name) {
  const { camera, player, world } = game;
  // Every capture is at midday: brightest sky, strongest key light.
  if (game.sky && typeof game.sky.setTime === 'function') game.sky.setTime(0.5);
  if (game.hud.hideToast) game.hud.hideToast();

  if (name === 'title') {
    game.state = 'title';
    game.hud.showHud(false);
    aimCamera(camera, { x: 30, y: 34, z: 84 }, { x: world.island.x, y: 50, z: world.island.z });
    return;
  }

  game.state = 'playing';
  game.hud.showHud(true);

  if (name === 'play') {
    // First person on the ground: a mined pit underfoot, water and trees ahead,
    // the sky island overhead.
    const x = world.island.x + 19;
    const z = world.island.z + 13;
    const yaw = Math.atan2(19, 13);
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);

    const groundY = groundLevel(world, x, z);
    world.plateau(x + fx * 4, z + fz * 4, 14, groundY);
    // Water ahead and a little left, so the pool reads in the middle of the frame.
    world.carvePool(Math.round(x + fx * 10 - fz * 4), Math.round(z + fz * 10 + fx * 4), 3.4, 1);
    // Trees well off the view axis: canopy in frame, never across the lens.
    world.plantTree(Math.round(x + fx * 10 - fz * 10), Math.round(z + fz * 10 + fx * 10), 4);
    world.plantTree(Math.round(x + fx * 7 + fz * 11), Math.round(z + fz * 7 - fx * 11), 4);
    world.plantTree(Math.round(x + fx * 16 + fz * 2), Math.round(z + fz * 16 - fx * 2), 3);
    scatterFlowers(world, x, z, fx, fz);
    showDigging(world, Math.round(x + fx * 3 - fz * 2), Math.round(z + fz * 3 + fx * 2));
    world.rebuildAll();

    const y = groundLevel(world, x, z) + 1;
    player.spawn(x + 0.5, y, z + 0.5);
    player.yaw = yaw;
    player.pitch = 0.05;
    game.shards = 2;
    game.score = 240;
    game.ember = { azur: 2, ember: 1, claimed: false };
    game.inventory[BLOCK.STONE] = 14;
    game.selectedSlot = 2;
    player.update(1 / 60, STILL_INPUT, { x: 0, y: 0 }, camera);
    return;
  }

  if (name === 'flip') {
    // Upside down on the island's belly, the gem and shards dead ahead.
    const x = world.island.x + 13;
    const z = world.island.z;
    player.spawn(x + 0.5, world.island.bottom - 0.15, z + 0.5);
    player.gdir = 1;
    player.roll = Math.PI;
    player.targetRoll = Math.PI;
    player.yaw = Math.PI / 2;
    player.pitch = 0.06;
    game.shards = 3;
    game.score = 460;
    game.ember = { azur: 3, ember: 2, claimed: false };
    player.update(1 / 60, STILL_INPUT, { x: 0, y: 0 }, camera);
    return;
  }

  if (name === 'win') {
    game.shards = MAX_SHARDS;
    game.score = 1440;
    game.ember = { azur: 4, ember: 4, claimed: true };
    game.bonusTimer = 8;
    for (const pick of game.shardPicks) {
      pick.collected = true;
      pick.mesh.visible = false;
    }
    game.state = 'won';
    const gy = world.island.bottom - 1.4;
    aimCamera(
      camera,
      { x: world.island.x + 6.4, y: gy - 6.2, z: world.island.z + 6.4 },
      { x: world.island.x, y: gy - 0.6, z: world.island.z },
    );
  }
}

export function cameraEye(player) {
  return { x: player.pos.x, y: player.pos.y + player.up * PLAYER.eye, z: player.pos.z };
}

// The four captured frames, in the order the README and the store page show
// them. Kept here so the capture script and the staging code cannot drift.
export const SHOT_NAMES = ['title', 'play', 'flip', 'win'];
export const SHOT_FILES = {
  title: '1-title.jpg',
  play: '2-mining.jpg',
  flip: '3-flip.jpg',
  win: '4-win.jpg',
};

// Pose + freeze in one call: stage the frame, settle the sky, then let a couple
// of fixed steps run so particles and billboards land in a stable place.
export function captureShot(game, name, steps = 2) {
  stageShot(game, name);
  if (game.sky && typeof game.sky.update === 'function') {
    for (let i = 0; i < steps; i++) game.sky.update(1 / 60);
  }
  if (name !== 'title' && name !== 'win' && game.player) {
    for (let i = 0; i < steps; i++) {
      game.player.update(1 / 60, STILL_INPUT, { x: 0, y: 0 }, game.camera);
    }
  }
  return name;
}
