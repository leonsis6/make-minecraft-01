// GRAVIFALL — the game controller: world, player, pickups, goal, win and loss.
import THREE from './three.js';
import {
  CENTER_X, CENTER_Z, HOTBAR, MAX_SHARDS, SHARD_SCORE, GEM_SCORE,
  VOID_Y_MIN, VOID_Y_MAX, INVENTORY_START, BLOCK,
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

const SHARD_COLOR = 0x7cf6d0;
const GEM_COLOR = 0xffd36a;

export function buildGame(canvas, seed) {
  const stage = createStage(canvas);
  const { renderer, scene, camera } = stage;

  const atlas = createAtlas();
  const sky = createSky(scene);
  const world = new World(atlas);
  const player = new Player(world);
  const particles = new Particles(scene);
  const audio = new AudioBus();
  const hud = new HUD(atlas);
  const interaction = new Interaction(world, scene, particles, audio);

  const game = {
    canvas, renderer, scene, camera, world, player, particles, audio, hud,
    interaction, sky, atlas,
    seed: seed || 7,
    state: 'title',
    score: 0,
    shards: 0,
    selectedSlot: 0,
    inventory: {},
    shardPicks: [],
    gem: null,
    gemRing: null,
    gemLight: null,
    flipCooldown: 0,
    sealToast: 0,
    time: 0,
  };

  const shardMaterial = new THREE.MeshStandardMaterial({
    color: SHARD_COLOR, emissive: 0x2a8f7a, emissiveIntensity: 1.4,
    metalness: 0.2, roughness: 0.3,
  });
  const gemMaterial = new THREE.MeshStandardMaterial({
    color: GEM_COLOR, emissive: 0xff9a2a, emissiveIntensity: 2.6,
    metalness: 0.4, roughness: 0.25,
  });
  const shardGeometry = new THREE.OctahedronGeometry(0.45, 0);
  const gemGeometry = new THREE.OctahedronGeometry(0.75, 1);
  const ringGeometry = new THREE.TorusGeometry(1.1, 0.06, 8, 32);

  function clearPickups() {
    for (const pick of game.shardPicks) scene.remove(pick.mesh);
    if (game.gem) scene.remove(game.gem);
    if (game.gemRing) scene.remove(game.gemRing);
    if (game.gemLight) scene.remove(game.gemLight);
    game.shardPicks = [];
    game.gem = null;
    game.gemRing = null;
    game.gemLight = null;
  }

  function buildPickups() {
    clearPickups();
    const bottom = world.island.bottom;

    for (let i = 0; i < MAX_SHARDS; i++) {
      const angle = (i / MAX_SHARDS) * Math.PI * 2 + 0.35;
      const radius = 8 + (i % 3) * 2.5;
      const x = CENTER_X + Math.cos(angle) * radius;
      const z = CENTER_Z + Math.sin(angle) * radius;
      const y = bottom - 1.1 + (i % 2) * 0.5;
      const mesh = new THREE.Mesh(shardGeometry, shardMaterial);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      game.shardPicks.push({ mesh, baseY: y, phase: i * 1.1, collected: false });
    }

    const gem = new THREE.Mesh(gemGeometry, gemMaterial);
    gem.position.set(CENTER_X, bottom - 1.4, CENTER_Z);
    scene.add(gem);

    const ring = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({ color: GEM_COLOR, transparent: true, opacity: 0.55 })
    );
    ring.position.copy(gem.position);
    ring.rotation.x = Math.PI / 2;
    scene.add(ring);

    const light = new THREE.PointLight(0xffb347, 1.6, 18);
    light.position.copy(gem.position);
    scene.add(light);

    game.gem = gem;
    game.gemRing = ring;
    game.gemLight = light;
  }

  function resetInventory() {
    game.inventory = {};
    for (const key of Object.keys(INVENTORY_START)) {
      game.inventory[key] = INVENTORY_START[key];
    }
  }

  function generate() {
    world.generate(game.seed);
    world.build(scene);
    player.spawn(world.spawn.x, world.spawn.y, world.spawn.z);
    buildPickups();
    game.score = 0;
    game.shards = 0;
    game.flipCooldown = 0;
    game.selectedSlot = 0;
    game.sealToast = 0;
    resetInventory();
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
    game.seed = Math.floor(Math.random() * 2147483647);
    generate();
    game.state = 'playing';
    audio.stopAmbient();
    audio.startAmbient();
    hud.showHud(true);
    hud.toast('New world. Find the sky island.');
    refreshHud();
  }

  function refreshHud() {
    hud.update({
      score: game.score,
      altitude: player.pos.y,
      gdir: player.gdir,
      shards: game.shards,
      selectedSlot: game.selectedSlot,
      inventory: game.inventory,
      objective: game.shards < MAX_SHARDS ? 'Gather Sky Shards' : 'Claim the Sky Gem',
      sub: `${game.shards} / ${MAX_SHARDS} shards`,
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
      18
    );
  }

  function onFlipPad() {
    const bx = Math.floor(player.pos.x);
    const bz = Math.floor(player.pos.z);
    const by = Math.floor(player.pos.y + player.gdir * 0.15);
    return world.get(bx, by, bz) === BLOCK.FLIPPAD;
  }

  function checkShards(dt) {
    const now = game.time;
    for (const pick of game.shardPicks) {
      if (pick.collected) continue;
      pick.mesh.rotation.y += dt * 1.6;
      pick.mesh.position.y = pick.baseY + Math.sin(now * 2.2 + pick.phase) * 0.18;
      const m = pick.mesh.position;
      const d = Math.hypot(m.x - player.pos.x, m.y - player.pos.y, m.z - player.pos.z);
      if (d < 1.9) {
        pick.collected = true;
        pick.mesh.visible = false;
        game.shards += 1;
        game.score += SHARD_SCORE;
        audio.play('shard');
        particles.burst(m.x, m.y, m.z, new THREE.Color(SHARD_COLOR), 24);
        hud.toast(`Sky Shard ${game.shards} / ${MAX_SHARDS}`);
      }
    }

    if (game.gem) {
      game.gem.rotation.y += dt * 1.2;
      game.gem.rotation.x += dt * 0.4;
      if (game.gemRing) game.gemRing.rotation.z += dt * 0.8;
      const g = game.gem.position;
      const d = Math.hypot(g.x - player.pos.x, g.y - player.pos.y, g.z - player.pos.z);
      if (d < 2.2) {
        if (game.shards < MAX_SHARDS) {
          if (game.sealToast <= 0) {
            hud.toast(`The gem is sealed — ${game.shards} / ${MAX_SHARDS} shards`);
            audio.play('deny');
            game.sealToast = 2.2;
          }
        } else {
          game.state = 'won';
          game.score += GEM_SCORE;
          audio.play('gem');
          audio.stopAmbient();
          document.exitPointerLock();
        }
      }
    }
  }

  function loseRun() {
    game.state = 'lost';
    audio.play('lose');
    audio.stopAmbient();
    document.exitPointerLock();
  }

  function updateTitle(dt) {
    game.time += dt;
    const t = game.time;
    const r = 52;
    camera.position.set(
      CENTER_X + Math.cos(t * 0.12) * r,
      33 + Math.sin(t * 0.1) * 3,
      CENTER_Z + Math.sin(t * 0.12) * r
    );
    camera.lookAt(CENTER_X, 56, CENTER_Z);
    sky.update(dt);
    particles.update(dt);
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
      interaction.breakBlock(player, game.inventory, (v) => { game.score += v; });
    }
    if (buttons.right) {
      interaction.placeBlock(player, HOTBAR[game.selectedSlot].block, game.inventory);
    }

    checkShards(dt);

    if (game.sealToast > 0) game.sealToast -= dt;

    if (player.pos.y < VOID_Y_MIN || player.pos.y > VOID_Y_MAX) {
      loseRun();
      return;
    }

    sky.update(dt);
    particles.update(dt);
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

  game.update = function (dt, input) {
    if (game.state === 'title') updateTitle(dt);
    else if (game.state === 'playing') updatePlaying(dt, input);
    else if (game.state === 'paused') updatePaused(input);
    else updateEnd(input);
  };

  game.render = function () { renderer.render(scene, camera); };
  game.generate = generate;
  game.beginPlay = beginPlay;
  game.restart = restart;
  game.refreshHud = refreshHud;

  generate();
  game.state = 'title';
  hud.showHud(false);

  return game;
}