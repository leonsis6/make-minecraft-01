// GRAVIFALL — the controller that ties world, player, sky, pickups and rules
// together: the Sky Shard / Sky Gem win, the Ember Core side goal, tree growth,
// gravity flips and the lose condition.
import THREE from './three.js';
import {
  CENTER_X, CENTER_Z, CHUNK_SIZE, HOTBAR, MAX_SHARDS, SHARD_SCORE, GEM_SCORE,
  VOID_Y_MIN, VOID_Y_MAX, INVENTORY_START, BLOCK, EMBER_CORE_SCORE,
  EMBER_NEED, AZUR_NEED, WORLD_X, WORLD_Y, WORLD_Z, TREE_STAGE_SECONDS,
  EMBER_BONUS_SECONDS, EMBER_BONUS_SCALE, MAX_SUN_CORES, SUN_CORE_SCORE,
  MASTER_SCORE_BONUS, WISP_SCORE,
} from './config.js';
import { createStage } from './render.js';
import { createAtlas } from './textures.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Interaction } from './interaction.js';
import { Particles } from './particles.js';
import { AudioBus } from './audio.js';
import { HUD } from './hud.js';
import { createSky } from './sky.js';
import { Wisps } from './wisps.js';

const SHARD_COLOR = 0x7cf6d0;
const GEM_COLOR = 0xffd36a;
const CORE_COLOR = 0xff7a3a;
const SUN_CORE_COLOR = 0xffe066;

export function buildGame(canvas, seed) {
  const stage = createStage(canvas);
  const { renderer, scene, camera } = stage;
  const lights = stage.lights;

  const atlas = createAtlas();
  const sky = createSky(scene, lights);
  const world = new World(atlas);
  const player = new Player(world);
  const particles = new Particles(scene);
  const audio = new AudioBus();
  const wisps = new Wisps(scene, particles, audio);
  const hud = new HUD(atlas);
  const interaction = new Interaction(world, scene, particles, audio);

  const game = {
    canvas, renderer, scene, camera, world, player, particles, audio, hud,
    interaction, sky, atlas, lights, wisps,
    seed: seed || 7,
    state: 'title',
    score: 0,
    shards: 0,
    ember: { azur: 0, ember: 0, claimed: false },
    bonusTimer: 0,
    time: 0,
    saplings: new Map(),
    selectedSlot: 0,
    inventory: {},
    shardPicks: [],
    sunCorePicks: [],
    gem: null,
    gemRing: null,
    gemLight: null,
    flipCooldown: 0,
    sealToast: 0,
    sunCores: 0,
    redFlash: 0,
    wispHit: 0,
  };

  // ---- pickup meshes ----
  const shardMaterial = new THREE.MeshStandardMaterial({
    color: SHARD_COLOR, emissive: 0x2a8f7a, emissiveIntensity: 1.5,
    metalness: 0.25, roughness: 0.28,
  });
  const gemMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd766, emissive: 0xffa526, emissiveIntensity: 3.4,
    metalness: 0.3, roughness: 0.2, toneMapped: false,
  });
  const shardGeometry = new THREE.OctahedronGeometry(0.45, 0);
  const gemGeometry = new THREE.OctahedronGeometry(0.78, 1);
  const ringGeometry = new THREE.TorusGeometry(1.15, 0.06, 8, 32);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: GEM_COLOR, transparent: true, opacity: 0.55, toneMapped: false,
  });
  const sunCoreMaterial = new THREE.MeshStandardMaterial({
    color: SUN_CORE_COLOR, emissive: 0xffa526, emissiveIntensity: 2.2,
    metalness: 0.3, roughness: 0.25, toneMapped: false,
  });
  const sunCoreGeometry = new THREE.OctahedronGeometry(0.52, 0);

  function clearPickups() {
    for (const pick of game.shardPicks) scene.remove(pick.mesh);
    for (const pick of game.sunCorePicks) scene.remove(pick.mesh);
    if (game.gem) scene.remove(game.gem);
    if (game.gemRing) scene.remove(game.gemRing);
    if (game.gemLight) scene.remove(game.gemLight);
    game.shardPicks = [];
    game.sunCorePicks = [];
    game.gem = null;
    game.gemRing = null;
    game.gemLight = null;
  }

  // Six shards ring the island's underside; the gem floats at its centre.
  function buildPickups() {
    clearPickups();
    const bottom = world.island.bottom;
    for (let i = 0; i < MAX_SHARDS; i++) {
      const angle = (i / MAX_SHARDS) * Math.PI * 2 + 0.35;
      const radius = 8 + (i % 3) * 2.5;
      const x = CENTER_X + Math.cos(angle) * radius;
      const z = CENTER_Z + Math.sin(angle) * radius;
      const y = bottom - 1.15 + (i % 2) * 0.5;
      const mesh = new THREE.Mesh(shardGeometry, shardMaterial);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      game.shardPicks.push({ mesh, baseY: y, phase: i * 1.1, collected: false });
    }

    // Three Sun Cores rest in the Sky Temple on the island's roof.
    const templeTop = (world.island && world.island.top) ? world.island.top : 58;
    const coreSpots = [
      [CENTER_X, templeTop + 3.0, CENTER_Z],
      [CENTER_X - 3.2, templeTop + 2.4, CENTER_Z + 0.6],
      [CENTER_X + 3.2, templeTop + 2.4, CENTER_Z - 0.6],
    ];
    for (let i = 0; i < MAX_SUN_CORES; i++) {
      const spot = coreSpots[i];
      const mesh = new THREE.Mesh(sunCoreGeometry, sunCoreMaterial);
      mesh.position.set(spot[0], spot[1], spot[2]);
      scene.add(mesh);
      game.sunCorePicks.push({ mesh, baseY: spot[1], phase: i * 1.3, collected: false });
    }

    const gem = new THREE.Mesh(gemGeometry, gemMaterial);
    gem.position.set(CENTER_X, bottom - 1.4, CENTER_Z);
    scene.add(gem);

    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.position.copy(gem.position);
    ring.rotation.x = Math.PI / 2;
    scene.add(ring);

    const light = new THREE.PointLight(0xffb347, 1.7, 20);
    light.position.copy(gem.position);
    scene.add(light);

    game.gem = gem;
    game.gemRing = ring;
    game.gemLight = light;
  }

  function resetInventory() {
    game.inventory = {};
    for (const [block, count] of Object.entries(INVENTORY_START)) {
      game.inventory[block] = count;
    }
  }

  // Note every sapling already in the ground so they can grow during the run.
  function registerSaplings() {
    game.saplings = new Map();
    for (let y = 0; y < WORLD_Y; y++) {
      for (let z = 0; z < WORLD_Z; z++) {
        for (let x = 0; x < WORLD_X; x++) {
          if (world.get(x, y, z) === BLOCK.SAPLING) {
            game.saplings.set(`${x},${y},${z}`, { stage: 0, age: 0 });
          }
        }
      }
    }
  }

  function generate() {
    world.generate(game.seed);
    world.build(scene);
    player.spawn(world.spawn.x, world.spawn.y, world.spawn.z);
    game.wisps.clear();
    buildPickups();
    game.score = 0;
    game.shards = 0;
    game.sunCores = 0;
    game.redFlash = 0;
    game.wispHit = 0;
    game.ember = { azur: 0, ember: 0, claimed: false };
    game.bonusTimer = 0;
    game.flipCooldown = 0;
    game.selectedSlot = 0;
    game.sealToast = 0;
    resetInventory();
    registerSaplings();
  }

  function beginPlay() {
    game.state = 'playing';
    audio.startAmbient();
    hud.showHud(true);
    hud.toast('Mine. Build. Flip gravity with G.');
    refreshHud();
  }

  function restart() {
    world.dispose();
    clearPickups();
    particles.clear();
    game.wisps.clear();
    game.seed = Math.floor(Math.random() * 2147483647);
    generate();
    game.state = 'playing';
    audio.stopAmbient();
    audio.startAmbient();
    hud.showHud(true);
    hud.toast('New world. Find the sky island.');
    refreshHud();
  }

  function emberProgress() {
    return Math.min(AZUR_NEED, game.ember.azur) + Math.min(EMBER_NEED, game.ember.ember);
  }

  function refreshHud() {
    hud.update({
      score: game.score,
      altitude: player.pos.y,
      gdir: player.gdir,
      shards: game.shards,
      sunCores: game.sunCores,
      threat: game.wisps.threatCount(),
      selectedSlot: game.selectedSlot,
      inventory: game.inventory,
      objective: game.shards < MAX_SHARDS ? 'Gather Sky Shards'
        : (game.sunCores < MAX_SUN_CORES ? 'Claim Sun Cores' : 'Claim the Sky Gem'),
      sub: `${game.shards} / ${MAX_SHARDS} shards  ·  ${game.sunCores} / ${MAX_SUN_CORES} cores`,
      ember: {
        azur: game.ember.azur,
        ember: game.ember.ember,
        claimed: game.ember.claimed,
        progress: emberProgress(),
      },
      bonus: game.bonusTimer,
      timeIcon: sky.icon,
      timeLabel: sky.label,
    });
  }

  function flipGravity(reason) {
    player.flip();
    audio.play('flip');
    hud.toast(reason);
    game.flipCooldown = 1.1;
    particles.burst(
      player.pos.x,
      player.pos.y + player.up * 0.2,
      player.pos.z,
      new THREE.Color(0xc56bff),
      18,
      1.2,
      1.2,
    );
  }

  // Standing on a Flip Pad flips gravity, so a pad is a buildable launch.
  function onFlipPad() {
    const bx = Math.floor(player.pos.x);
    const bz = Math.floor(player.pos.z);
    const by = Math.floor(player.pos.y + player.gdir * 0.15);
    return world.get(bx, by, bz) === BLOCK.FLIPPAD;
  }

  function checkPickups(dt) {
    for (const pick of game.shardPicks) {
      if (pick.collected) continue;
      pick.mesh.rotation.y += dt * 1.6;
      pick.mesh.position.y = pick.baseY + Math.sin(game.time * 2.2 + pick.phase) * 0.18;
      const m = pick.mesh.position;
      const d = Math.hypot(m.x - player.pos.x, m.y - player.pos.y, m.z - player.pos.z);
      if (d < 1.9) {
        pick.collected = true;
        pick.mesh.visible = false;
        game.shards += 1;
        game.score += SHARD_SCORE;
        audio.play('shard');
        particles.burst(m.x, m.y, m.z, new THREE.Color(SHARD_COLOR), 26, 2.2, 1.4);
        hud.toast(`Sky Shard ${game.shards} / ${MAX_SHARDS}`);
      }
    }

    for (const pick of game.sunCorePicks) {
      if (pick.collected) continue;
      pick.mesh.rotation.y += dt * 1.8;
      pick.mesh.position.y = pick.baseY + Math.sin(game.time * 2.4 + pick.phase) * 0.2;
      const m = pick.mesh.position;
      const d = Math.hypot(m.x - player.pos.x, m.y - player.pos.y, m.z - player.pos.z);
      if (d < 1.9) {
        pick.collected = true;
        pick.mesh.visible = false;
        game.sunCores += 1;
        game.score += SUN_CORE_SCORE;
        audio.play('core');
        particles.burst(m.x, m.y, m.z, new THREE.Color(SUN_CORE_COLOR), 28, 2.4, 1.6);
        hud.toast(`Sun Core ${game.sunCores} / ${MAX_SUN_CORES}`);
      }
    }

    const gem = game.gem;
    if (!gem) return;
    gem.rotation.y += dt * 1.2;
    gem.rotation.x += dt * 0.4;
    if (game.gemRing) game.gemRing.rotation.z += dt * 0.8;
    const g = gem.position;
    const d = Math.hypot(g.x - player.pos.x, g.y - player.pos.y, g.z - player.pos.z);
    if (d >= 2.2) return;

    if (game.shards < MAX_SHARDS) {
      if (game.sealToast <= 0) {
        hud.toast(`The gem is sealed — ${game.shards} / ${MAX_SHARDS} shards`);
        audio.play('deny');
        game.sealToast = 2.2;
      }
      return;
    }
    if (game.sunCores < MAX_SUN_CORES) {
      if (game.sealToast <= 0) {
        hud.toast(`The gem is sealed — ${game.sunCores} / ${MAX_SUN_CORES} Sun Cores`);
        audio.play('deny');
        game.sealToast = 2.2;
      }
      return;
    }
    game.state = 'won';
    game.score += GEM_SCORE;
    game.score += MASTER_SCORE_BONUS;
    audio.play('gem');
    audio.stopAmbient();
    document.exitPointerLock();
  }

  // Second goal: 4 Azurite + 4 Emberite forges the Ember Core.
  function tryForgeEmberCore() {
    if (game.ember.claimed) return;
    if (game.ember.azur < AZUR_NEED || game.ember.ember < EMBER_NEED) return;
    game.ember.claimed = true;
    game.score += EMBER_CORE_SCORE;
    game.bonusTimer = EMBER_BONUS_SECONDS;
    hud.toast('EMBER CORE forged! +500  ·  12s speed boost');
    audio.play('core');
    particles.burst(player.pos.x, player.pos.y + player.up * 1.1, player.pos.z, new THREE.Color(CORE_COLOR), 34, 2.6, 2.0);
    particles.burst(player.pos.x, player.pos.y + player.up * 1.1, player.pos.z, new THREE.Color(0xffd36a), 16, 1.4, 1.2);
  }

  // ------------------------------------------------------------- tree growth
  // stage 0 sapling -> young tree -> mature tree, each step TREE_STAGE_SECONDS.
  function growSaplings(dt) {
    for (const [key, info] of [...game.saplings.entries()]) {
      const [x, y, z] = key.split(',').map(Number);
      const expected = info.stage === 0 ? BLOCK.SAPLING : BLOCK.WOOD;
      if (world.get(x, y, z) !== expected) {
        game.saplings.delete(key);
        continue;
      }
      info.age += dt;
      if (info.age < TREE_STAGE_SECONDS) continue;
      info.age = 0;

      if (info.stage === 0) {
        // young: 2-block trunk and a tight 3x3 canopy
        world.setRaw(x, y, z, BLOCK.WOOD);
        world.setRaw(x, y + 1, z, BLOCK.WOOD);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            for (let dy = 0; dy <= 1; dy++) {
              const xx = x + dx, yy = y + 2 + dy, zz = z + dz;
              if (world.get(xx, yy, zz) === BLOCK.AIR) world.setRaw(xx, yy, zz, BLOCK.LEAVES);
            }
          }
        }
        info.stage = 1;
      } else {
        // mature: taller trunk, broad crown
        for (let i = 1; i <= 3; i++) {
          if (world.get(x, y + i, z) === BLOCK.AIR) world.setRaw(x, y + i, z, BLOCK.WOOD);
        }
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            for (let dy = 0; dy <= 2; dy++) {
              if (Math.hypot(dx, dz) > 2.35) continue;
              const xx = x + dx, yy = y + 4 + dy, zz = z + dz;
              if (world.get(xx, yy, zz) === BLOCK.AIR) world.setRaw(xx, yy, zz, BLOCK.LEAVES);
            }
          }
        }
        game.saplings.delete(key);
      }
      // One remesh per grown tree instead of one per block.
      world.rebuildChunk(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE));
      audio.play('place');
    }
  }

  function loseRun() {
    game.state = 'lost';
    audio.play('lose');
    audio.stopAmbient();
    document.exitPointerLock();
  }

  // ------------------------------------------------------------ update phases
  function updateTitle(dt) {
    game.time += dt;
    const t = game.time;
    const r = 46;
    camera.position.set(
      CENTER_X + Math.cos(t * 0.12) * r,
      38 + Math.sin(t * 0.1) * 2,
      CENTER_Z + Math.sin(t * 0.12) * r,
    );
    camera.lookAt(CENTER_X, 50, CENTER_Z);
    camera.rotation.z += Math.sin(t * 0.2) * 0.01;
    sky.update(dt);
    particles.update(dt);
    world.updateWater(t);
  }

  function updatePlaying(dt, input) {
    game.time += dt;

    if (input.takePause()) {
      game.state = 'paused';
      return;
    }
    if (input.takeRestart()) {
      restart();
      return;
    }

    const slot = input.takeSlot();
    if (slot >= 0 && slot < HOTBAR.length) game.selectedSlot = slot;
    const wheel = input.takeSlotDelta ? input.takeSlotDelta() : 0;
    if (wheel !== 0) {
      game.selectedSlot = (game.selectedSlot + wheel % HOTBAR.length + HOTBAR.length) % HOTBAR.length;
      audio.play('ui');
    }

    if (input.takeToggleGravity() && game.flipCooldown <= 0) {
      flipGravity('Gravity flipped — fall up');
    }

    if (game.flipCooldown > 0) game.flipCooldown -= dt;
    if (game.flipCooldown <= 0 && onFlipPad()) {
      flipGravity('Flip Pad — gravity reversed');
    }

    player.update(dt, input, input.takeMouseDelta(), camera);
    interaction.update(player, camera);

    const buttons = input.takeButtons();
    if (buttons.left) {
      const mined = interaction.breakBlock(player, game.inventory, (type, value) => {
        game.score += value;
        if (type === BLOCK.AZUR) game.ember.azur += 1;
        if (type === BLOCK.EMBER) game.ember.ember += 1;
        tryForgeEmberCore();
      });
      if (!mined) game.wisps.breakWisp(player, camera, game);
    }
    if (buttons.right) {
      const blockType = HOTBAR[game.selectedSlot].block;
      const placed = interaction.placeBlock(player, blockType, game.inventory);
      if (placed && blockType === BLOCK.SAPLING && interaction.lastPlaced) {
        const p = interaction.lastPlaced;
        game.saplings.set(`${p.x},${p.y},${p.z}`, { stage: 0, age: 0 });
      }
    }

    checkPickups(dt);
    game.wisps.update(dt, player, game);

    if (game.sealToast > 0) game.sealToast -= dt;
    if (game.bonusTimer > 0) game.bonusTimer = Math.max(0, game.bonusTimer - dt);
    player.speedBoost = game.bonusTimer > 0 ? EMBER_BONUS_SCALE : 1;

    growSaplings(dt);

    if (player.pos.y < VOID_Y_MIN || player.pos.y > VOID_Y_MAX) {
      loseRun();
      return;
    }

    sky.update(dt);
    particles.update(dt);
    world.updateWater(game.time);
    refreshHud();
  }

  function updatePaused(input) {
    if (input.takePause() || input.takeConfirm()) {
      game.state = 'playing';
      input.requestLock?.();
    }
    if (input.takeRestart()) restart();
  }

  function updateEnd(input) {
    if (input.takeRestart() || input.takeConfirm()) restart();
  }

  game.update = function update(dt, input) {
    if (game.state === 'title') updateTitle(dt);
    else if (game.state === 'playing') updatePlaying(dt, input);
    else if (game.state === 'paused') updatePaused(input);
    else updateEnd(input);
  };

  game.render = function render() { renderer.render(scene, camera); };
  game.generate = generate;
  game.beginPlay = beginPlay;
  game.restart = restart;
  game.refreshHud = refreshHud;
  game.tryForgeEmberCore = tryForgeEmberCore;

  generate();
  game.state = 'title';
  hud.showHud(false);
  window.__game = game;

  return game;
}
