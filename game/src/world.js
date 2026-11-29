// GRAVIFALL — the world: procedural terrain, chunk meshing, plant life, water
// and block raycasting. All state is plain typed arrays; three.js only ever
// sees the merged chunk meshes this module builds.
import THREE from './three.js';
import {
  WORLD_X, WORLD_Y, WORLD_Z, CHUNK_SIZE, CENTER_X, CENTER_Z, BLOCK, BLOCK_DEFS,
} from './config.js';
import { mulberry32, hash2, fbm2, hash3, fbm3, smoothstep } from './random.js';

const {
  TURF, SOIL, STONE, BASALT, AZUR, EMBER, FLIPPAD, SUNSTONE, CLOUDSTONE,
  VOIDSTONE, WOOD, LEAVES, SAND, SAPLING, FLOWER, FLOWER_B, FLOWER_C,
  BRICK, LANTERN,
} = BLOCK;

// Cube faces: [normal, four corners CCW from outside, base shading].
// Side shading is kept close together so nothing goes muddy.
const FACES = [
  { dir: [1, 0, 0], corners: [[1, 1, 0], [1, 1, 1], [1, 0, 1], [1, 0, 0]], shade: 0.87 },
  { dir: [-1, 0, 0], corners: [[0, 1, 1], [0, 1, 0], [0, 0, 0], [0, 0, 1]], shade: 0.84 },
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0 },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.7 },
  { dir: [0, 0, 1], corners: [[1, 1, 1], [0, 1, 1], [0, 0, 1], [1, 0, 1]], shade: 0.92 },
  { dir: [0, 0, -1], corners: [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]], shade: 0.9 },
];

// Ambient occlusion floors at 0.58 so a corner in shadow still shows its texture.
const AO_LEVELS = [0.58, 0.7, 0.86, 1.0];

function vertexAO(sideA, sideB, corner) {
  if (sideA && sideB) return 0;
  return 3 - (sideA + sideB + corner);
}

function isSolidType(t) {
  const def = BLOCK_DEFS[t];
  return !!def && def.solid;
}

export class World {
  constructor(atlas) {
    this.atlas = atlas;
    this.seed = 1;
    this.data = new Uint8Array(WORLD_X * WORLD_Y * WORLD_Z);
    this.heights = new Uint8Array(WORLD_X * WORLD_Z);
    this.group = new THREE.Group();
    this.chunks = new Map();
    this.material = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
    this.decorMaterial = new THREE.MeshLambertMaterial({
      map: atlas.texture, vertexColors: true, transparent: true,
      alphaTest: 0.45, side: THREE.DoubleSide,
    });
    this.waterGroup = new THREE.Group();
    this.waterMeshes = [];
    this.spawn = { x: CENTER_X + 0.5, y: 32, z: CENTER_Z + 0.5 };
    this.island = { x: CENTER_X, z: CENTER_Z, radius: 17, bottom: 56, top: 62 };
    this.temple = null;
    this.sunCoreSpots = [];
    this.pools = [];
    this.trees = [];
    this.landed = false;
  }

  index(x, y, z) { return x + WORLD_X * (z + WORLD_Z * y); }

  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < WORLD_X && y < WORLD_Y && z < WORLD_Z;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return 0;
    return this.data[this.index(x, y, z)];
  }

  set(x, y, z, type) {
    if (!this.inBounds(x, y, z)) return false;
    this.data[this.index(x, y, z)] = type;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    this.rebuildChunk(cx, cz);
    // a block on a chunk seam also changes the neighbour's culling
    if (x % CHUNK_SIZE === 0 && cx > 0) this.rebuildChunk(cx - 1, cz);
    if ((x + 1) % CHUNK_SIZE === 0 && cx < Math.floor((WORLD_X - 1) / CHUNK_SIZE)) this.rebuildChunk(cx + 1, cz);
    if (z % CHUNK_SIZE === 0 && cz > 0) this.rebuildChunk(cx, cz - 1);
    if ((z + 1) % CHUNK_SIZE === 0 && cz < Math.floor((WORLD_Z - 1) / CHUNK_SIZE)) this.rebuildChunk(cx, cz + 1);
    return true;
  }

  // Write without remeshing (bulk edits; call rebuildAll afterwards).
  setRaw(x, y, z, type) {
    if (!this.inBounds(x, y, z)) return false;
    this.data[this.index(x, y, z)] = type;
    return true;
  }

  isSolid(x, y, z) {
    return isSolidType(this.get(Math.floor(x), Math.floor(y), Math.floor(z)));
  }

  surfaceY(x, z) {
    if (x < 0 || z < 0 || x >= WORLD_X || z >= WORLD_Z) return -1;
    for (let y = WORLD_Y - 1; y >= 0; y--) if (isSolidType(this.get(x, y, z))) return y;
    return -1;
  }

  // ---------------------------------------------------------------- worldgen
  generate(seed) {
    this.seed = seed | 0;
    this.data.fill(0);
    this.heights.fill(0);
    const rnd = mulberry32(this.seed);

    this.carveGround(rnd);
    this.scatterFlipPads(rnd);
    this.raiseIslets(rnd);
    this.decorateSurface(rnd);
    this.raiseSkyIsland();
    this.buildSkyTemple();
    this.sealVoidFloor();
    this.chooseSpawn();
    this.landed = true;
  }

  carveGround(rnd) {
    const radius = 42;
    for (let x = 0; x < WORLD_X; x++) {
      for (let z = 0; z < WORLD_Z; z++) {
        const d = Math.hypot(x - CENTER_X, z - CENTER_Z);
        const falloff = 1 - smoothstep(radius * 0.7, radius * 1.05, d);
        if (falloff <= 0.005) continue;

        let h = 24 + fbm2(x * 0.04, z * 0.04, this.seed + 11, 4) * 10
          + fbm2(x * 0.13, z * 0.13, this.seed + 29, 2) * 2.5;
        h = Math.round(h * (0.3 + 0.7 * falloff) - (1 - falloff) * 9);
        if (h < 2) h = 2;
        this.heights[x + WORLD_X * z] = h;

        const thickness = 5 + Math.round(fbm2(x * 0.07, z * 0.07, this.seed + 5, 2) * 6)
          + Math.round((1 - falloff) * 4);
        const bottom = Math.max(1, h - thickness);

        for (let y = bottom; y <= h; y++) {
          let b = STONE;
          if (y === h) b = TURF;
          else if (y >= h - 2) b = SOIL;
          else if (y <= bottom + 1) b = BASALT;

          // Ore pockets: two banded veins rather than salt-and-pepper specks,
          // so an exposed pocket is worth walking to.
          if (b === STONE && y <= h - 4 && y >= bottom + 2) {
            const vein = fbm3(x * 0.2, y * 0.22, z * 0.2, this.seed + 99, 2);
            if (vein > 0.72) b = AZUR;
            else if (vein > 0.655) b = EMBER;
          }

          // Hollows in the rock: caves the player can mine into.
          if (b === STONE && y > bottom + 2 && y < h - 3
            && Math.abs(x - CENTER_X) + Math.abs(z - CENTER_Z) > 6) {
            const cave = fbm3(x * 0.11, y * 0.13, z * 0.11, this.seed + 200, 2);
            if (cave > 0.7) b = 0;
          }
          if (b !== 0) this.data[this.index(x, y, z)] = b;
        }
        this.data[this.index(x, bottom, z)] = BASALT;
      }
    }
  }

  scatterFlipPads(rnd) {
    const pads = [{ x: CENTER_X + 6, z: CENTER_Z + 3 }];
    for (let i = 0; i < 9; i++) {
      pads.push({
        x: Math.round(rnd() * (WORLD_X - 6)) + 3,
        z: Math.round(rnd() * (WORLD_Z - 6)) + 3,
      });
    }
    for (const p of pads) {
      const h = this.heights[p.x + WORLD_X * p.z];
      if (h > 8) {
        this.data[this.index(p.x, h, p.z)] = FLIPPAD;
        this.data[this.index(p.x, h - 1, p.z)] = BASALT;
      }
    }
  }

  raiseIslets(rnd) {
    const spots = [[-34, 26], [32, -28], [12, -34]];
    for (const [ox, oz] of spots) {
      const ix = Math.round(CENTER_X + ox);
      const iz = Math.round(CENTER_Z + oz);
      const ir = 6 + Math.round(rnd() * 4);
      for (let x = ix - ir; x <= ix + ir; x++) {
        for (let z = iz - ir; z <= iz + ir; z++) {
          if (!this.inBounds(x, 0, z)) continue;
          if (Math.hypot(x - ix, z - iz) > ir) continue;
          const h = 16 + Math.round(rnd() * 8);
          for (let y = h - 3; y <= h; y++) {
            this.data[this.index(x, y, z)] = y === h ? TURF : (y <= h - 2 ? BASALT : STONE);
          }
        }
      }
    }
  }

  decorateSurface(rnd) {
    const cells = [];
    for (let x = 0; x < WORLD_X; x++) {
      for (let z = 0; z < WORLD_Z; z++) {
        const h = this.heights[x + WORLD_X * z];
        if (h < 8) continue;
        if (Math.hypot(x - CENTER_X, z - CENTER_Z) > 40) continue;
        cells.push({ x, z, h });
      }
    }

    // Water pools: a shallow bowl lined with sand, plus a water surface plane.
    this.pools = [];
    const taken = [];
    for (let k = 0; k < 8; k++) {
      const c = cells[Math.floor(rnd() * cells.length)];
      if (!c) continue;
      if (Math.hypot(c.x - CENTER_X, c.z - CENTER_Z) < 9) continue;
      let clear = true;
      for (const p of taken) if (Math.hypot(p.x - c.x, p.z - c.z) < 12) clear = false;
      if (!clear) continue;
      taken.push(c);
      const pr = 2.6 + rnd() * 1.8;
      let lowest = 999;
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          const x = c.x + dx;
          const z = c.z + dz;
          if (!this.inBounds(x, 0, z)) continue;
          const d = Math.hypot(dx, dz);
          const h = this.heights[x + WORLD_X * z];
          if (h < 10) continue;
          if (d <= pr) {
            const depth = d < pr * 0.55 ? 2 : 1;
            for (let dy = 0; dy < depth; dy++) this.data[this.index(x, h - dy, z)] = 0;
            const bed = Math.max(1, h - depth);
            this.data[this.index(x, bed, z)] = SAND;
            lowest = Math.min(lowest, bed);
          } else if (d <= pr + 1.7) {
            this.data[this.index(x, h, z)] = SAND;
          }
        }
      }
      if (lowest < 999) this.pools.push({ x: c.x + 0.5, z: c.z + 0.5, r: pr, y: lowest + 1.85 });
    }

    // Sand patches: shoreline fringe plus wind-blown drifts.
    for (const c of cells) {
      if (this.get(c.x, c.h, c.z) !== TURF) continue;
      let nearPool = false;
      for (const p of this.pools) {
        if (Math.hypot(p.x - c.x, p.z - c.z) < p.r + 3) { nearPool = true; break; }
      }
      if (nearPool || hash2(c.x, c.z, this.seed + 700) < 0.05) {
        this.data[this.index(c.x, c.h, c.z)] = SAND;
      }
    }

    // Trees, saplings and meadows.
    let trees = 0;
    for (const c of cells) {
      if (this.get(c.x, c.h, c.z) !== TURF) continue;
      if (this.get(c.x, c.h + 1, c.z) !== 0) continue;
      const r = hash2(c.x, c.z, this.seed + 1100);
      if (r < 0.006 && trees < 44) {
        this.plantTree(c.x, c.z, 4 + (r < 0.002 ? 2 : 0));
        trees++;
      } else if (r < 0.0105) {
        this.data[this.index(c.x, c.h + 1, c.z)] = SAPLING;
      }
    }

    const FLOWERS = [FLOWER, FLOWER_B, FLOWER_C];
    for (const c of cells) {
      if (this.get(c.x, c.h, c.z) !== TURF) continue;
      if (this.get(c.x, c.h + 1, c.z) !== 0) continue;
      const meadow = fbm2(c.x * 0.12, c.z * 0.12, this.seed + 880, 2);
      if (meadow < 0.55) continue;
      if (hash2(c.x, c.z, this.seed + 881) > 0.35) continue;
      const kind = FLOWERS[Math.floor(hash2(c.x, c.z, this.seed + 882) * FLOWERS.length)];
      this.data[this.index(c.x, c.h + 1, c.z)] = kind;
    }

    // Stone outcrops: bare rock shoulders on the high ground.
    for (const c of cells) {
      if (c.h > 30 && hash2(c.x, c.z, this.seed + 1300) < 0.15) {
        this.data[this.index(c.x, c.h, c.z)] = STONE;
      }
    }

    this.trees = [];
    for (const c of cells) {
      if (this.get(c.x, c.h + 1, c.z) === WOOD) this.trees.push({ x: c.x, z: c.z, h: c.h });
    }
  }

  raiseSkyIsland() {
    const ir = 16;
    let islandBottom = 999;
    let islandTop = 0;
    for (let dx = -ir; dx <= ir; dx++) {
      for (let dz = -ir; dz <= ir; dz++) {
        const x = CENTER_X + dx;
        const z = CENTER_Z + dz;
        if (!this.inBounds(x, 0, z)) continue;
        const d = Math.hypot(dx, dz);
        const edge = 1 - smoothstep(ir * 0.55, ir, d);
        if (edge <= 0.01) continue;

        const wobble = fbm2(dx * 0.18, dz * 0.18, this.seed + 500, 3);
        const bottom = Math.round(52 - edge * 4 + wobble * 2);
        const top = Math.round(58 + edge * 4 + wobble * 1.5);
        islandBottom = Math.min(islandBottom, bottom);
        islandTop = Math.max(islandTop, top);

        for (let y = bottom; y <= top; y++) {
          let b = CLOUDSTONE;
          if (y === bottom || y === top) b = SUNSTONE;
          this.data[this.index(x, y, z)] = b;
        }

        // Stalactites hanging off the belly: the underside detail the flip shot needs.
        if (d < 11 && hash3(x, 0, z, this.seed + 777) < 0.06) {
          const len = 1 + Math.round(hash3(x, 1, z, this.seed + 888) * 2);
          for (let s = 1; s <= len; s++) {
            if (this.inBounds(x, bottom - s, z)) this.data[this.index(x, bottom - s, z)] = CLOUDSTONE;
          }
        }
        if (d > ir * 0.6 && this.inBounds(x, bottom - 1, z)) {
          this.data[this.index(x, bottom - 1, z)] = SUNSTONE;
        }
      }
    }
    this.island = { x: CENTER_X, z: CENTER_Z, radius: ir, bottom: islandBottom, top: islandTop };
  }

  // The Sky Temple crowns the island's roof: a sunken brick plaza under an open
  // colonnade, an altar at the middle and two side pedestals. The three Sun
  // Cores (game.js) hover over those three spots, so the shrine is the landmark
  // a player sees from the ground and the place a second flip is worth making.
  buildSkyTemple() {
    const sx = CENTER_X;
    const sz = CENTER_Z;
    const top = this.surfaceY(sx, sz);
    if (top < 1) return;
    const ty = top; // walkable floor level: brick laid in place of the sunstone roof
    const solidAt = (x, y, z) => isSolidType(this.get(x, y, z));

    // Level the plaza: 9x9 brick floor with a sunstone edge course, clearing any
    // wobble or stalactite above and packing soil under a lower column.
    for (let dx = -7; dx <= 7; dx++) {
      for (let dz = -7; dz <= 7; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > 7.6) continue;
        const x = sx + dx;
        const z = sz + dz;
        if (!this.inBounds(x, 0, z)) continue;
        for (let y = ty + 1; y <= ty + 12; y++) this.setRaw(x, y, z, 0);
        const ground = this.surfaceY(x, z);
        if (ground < ty) {
          for (let y = ground + 1; y < ty; y++) this.setRaw(x, y, z, BRICK);
        }
        const edge = d > 6.35;
        this.setRaw(x, ty, z, edge ? SUNSTONE : BRICK);
      }
    }

    // A sunstone inlay ring and four lanterns mark the altar approach.
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const x = Math.round(sx + Math.cos(a) * 4.6);
      const z = Math.round(sz + Math.sin(a) * 4.6);
      if (this.get(x, ty, z) === BRICK) this.setRaw(x, ty, z, SUNSTONE);
    }
    for (const [dx, dz] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
      if (this.get(sx + dx, ty + 1, sz + dz) === 0) this.setRaw(sx + dx, ty + 1, sz + dz, LANTERN);
    }

    // Central altar: a low brick step. The centre core hovers one block above
    // its top, clear of stone so its glow reads from every side of the colonnade.
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (this.get(sx + dx, ty + 1, sz + dz) === 0) this.setRaw(sx + dx, ty + 1, sz + dz, BRICK);
      }
    }

    // Side pedestals under the two flanking cores: one block each, top at ty+2,
    // so a core centred at ty+2.4 peeks over its cap.
    for (const [dx, dz] of [[-3, 1], [3, -1]]) {
      this.setRaw(sx + dx, ty + 1, sz + dz, BRICK);
    }

    // Colonnade: four brick pillars capped in lanterns, joined by sunstone
    // lintels. The roof is deliberately open so the cores read from above.
    const P = 6;
    for (const [dx, dz] of [[-P, -P], [P, -P], [-P, P], [P, P]]) {
      const x = sx + dx;
      const z = sz + dz;
      for (let y = ty + 1; y <= ty + 7; y++) this.setRaw(x, y, z, BRICK);
      this.setRaw(x, ty + 8, z, LANTERN);
    }
    for (let d = -P + 1; d <= P - 1; d++) {
      this.setRaw(sx + d, ty + 8, sz - P, SUNSTONE);
      this.setRaw(sx + d, ty + 8, sz + P, SUNSTONE);
      this.setRaw(sx - P, ty + 8, sz + d, SUNSTONE);
      this.setRaw(sx + P, ty + 8, sz + d, SUNSTONE);
    }

    // Entrance arch on the north face, plus two steps up from the island roof.
    for (const dx of [-2, 2]) {
      for (let y = ty + 1; y <= ty + 4; y++) this.setRaw(sx + dx, y, sz - P - 1, BRICK);
      this.setRaw(sx + dx, ty + 5, sz - P - 1, LANTERN);
    }
    for (let dx = -2; dx <= 2; dx++) this.setRaw(sx + dx, ty + 5, sz - P - 1, SUNSTONE);
    for (let dx = -3; dx <= 3; dx++) {
      this.setRaw(sx + dx, ty, sz - P - 2, SUNSTONE);
    }

    // Shard sockets: a sunstone notch in the belly under each shard ring spot,
    // so the underside reads as the same shrine seen from below.
    const bottom = this.island.bottom;
    const MAX = 6;
    for (let i = 0; i < MAX; i++) {
      const a = (i / MAX) * Math.PI * 2 + 0.35;
      const r = 8 + (i % 3) * 2.5;
      const x = Math.round(sx + Math.cos(a) * r);
      const z = Math.round(sz + Math.sin(a) * r);
      if (this.get(x, bottom, z) === CLOUDSTONE || this.get(x, bottom, z) === SUNSTONE) {
        this.setRaw(x, bottom, z, SUNSTONE);
      }
    }

    // game.js places the three Sun Cores at island.top + 3.0 / + 2.4, so publish
    // the temple's own floor here: the cores then hover over their plinths.
    this.island.top = ty;
    this.temple = { x: sx, z: sz, floor: ty, top: ty + 8 };
  }

  sealVoidFloor() {
    for (let x = 0; x < WORLD_X; x++) {
      for (let z = 0; z < WORLD_Z; z++) {
        if (this.data[this.index(x, 0, z)] === 0) this.data[this.index(x, 0, z)] = VOIDSTONE;
      }
    }
  }

  chooseSpawn() {
    // Spawn on the ground island, under the floating mass, never on its roof.
    const sx = CENTER_X;
    const sz = CENTER_Z;
    let sy = 1;
    for (let y = Math.min(WORLD_Y - 1, this.island.bottom - 6); y >= 0; y--) {
      if (isSolidType(this.get(sx, y, sz))) { sy = y; break; }
    }
    this.spawn = { x: sx + 0.5, y: sy + 1, z: sz + 0.5 };
  }

  // ---------------------------------------------------------------- meshing
  build(scene) {
    this.group.clear();
    this.chunks.clear();
    if (!this.group.parent) scene.add(this.group);
    if (!this.waterGroup.parent) scene.add(this.waterGroup);
    this.buildWater();
    for (let cx = 0; cx < Math.ceil(WORLD_X / CHUNK_SIZE); cx++) {
      for (let cz = 0; cz < Math.ceil(WORLD_Z / CHUNK_SIZE); cz++) this.buildChunk(cx, cz);
    }
  }

  buildWater() {
    for (const m of this.waterMeshes) m.geometry.dispose();
    this.waterGroup.clear();
    this.waterMeshes = [];
    const mat = new THREE.MeshLambertMaterial({
      color: 0x3fa8e8, transparent: true, opacity: 0.8, side: THREE.DoubleSide,
      emissive: 0x0d3a55, emissiveIntensity: 0.35,
    });
    for (const p of this.pools) {
      const geo = new THREE.CircleGeometry(p.r - 0.2, 28);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(p.x, p.y, p.z);
      mesh.userData.baseY = p.y;
      mesh.userData.phase = p.x * 0.7;
      this.waterGroup.add(mesh);
      this.waterMeshes.push(mesh);
    }
  }

  // Tiny bob so the pools read as water rather than blue discs.
  updateWater(t) {
    for (const mesh of this.waterMeshes) {
      mesh.position.y = mesh.userData.baseY + Math.sin(t * 1.4 + mesh.userData.phase) * 0.035;
    }
  }

  inWater(x, z, y) {
    for (const p of this.pools) {
      if (Math.hypot(x - p.x, z - p.z) < p.r && y <= p.y + 0.2 && y > p.y - 2.4) return true;
    }
    return false;
  }

  chunkKey(cx, cz) { return cx + ',' + cz; }

  rebuildChunk(cx, cz) {
    const key = this.chunkKey(cx, cz);
    for (const k of [key, key + ':decor']) {
      const old = this.chunks.get(k);
      if (!old) continue;
      this.group.remove(old);
      old.geometry.dispose();
      this.chunks.delete(k);
    }
    this.buildChunk(cx, cz);
  }

  tileFor(type, face) {
    const def = BLOCK_DEFS[type];
    if (!def) return 0;
    if (face === 2) return def.tiles.top;
    if (face === 3) return def.tiles.bottom;
    return def.tiles.side;
  }

  buildChunk(cx, cz) {
    const x0 = cx * CHUNK_SIZE;
    const z0 = cz * CHUNK_SIZE;
    const x1 = Math.min(WORLD_X, x0 + CHUNK_SIZE);
    const z1 = Math.min(WORLD_Z, z0 + CHUNK_SIZE);
    const positions = [], normals = [], uvs = [], colors = [], indices = [];
    const dPos = [], dNor = [], dUv = [], dCol = [], dIdx = [];
    let dvi = 0;
    const tileFrac = 1 / this.atlas.cols;
    const inset = 0.02 / this.atlas.size;
    const solid = (x, y, z) => isSolidType(this.get(x, y, z));

    let vi = 0;
    for (let y = 0; y < WORLD_Y; y++) {
      for (let z = z0; z < z1; z++) {
        for (let x = x0; x < x1; x++) {
          const type = this.get(x, y, z);
          const def = BLOCK_DEFS[type];
          if (!def) continue;

          // Plants: two crossed quads, never culling their neighbours.
          if (def.plant) {
            const tile = def.tiles.side;
            const col = tile % this.atlas.cols;
            const row = Math.floor(tile / this.atlas.cols);
            const u0 = col * tileFrac + inset;
            const u1 = (col + 1) * tileFrac - inset;
            const v0 = 1 - (row + 1) * tileFrac + inset;
            const v1 = 1 - row * tileFrac - inset;
            const lo = 0.12;
            const hi = 0.88;
            const lx = x - x0;
            const lz = z - z0;
            const quads = [
              { a: [lo, lo], b: [hi, hi] },
              { a: [hi, lo], b: [lo, hi] },
            ];
            for (const q of quads) {
              const base = dvi;
              const dx = q.b[0] - q.a[0];
              const dz = q.b[1] - q.a[1];
              dPos.push(lx + q.a[0] - dx * 0.15, y, lz + q.a[1] - dz * 0.15);
              dPos.push(lx + q.b[0] - dx * 0.15, y, lz + q.b[1] - dz * 0.15);
              dPos.push(lx + q.b[0] + dx * 0.15, y + 0.92, lz + q.b[1] + dz * 0.15);
              dPos.push(lx + q.a[0] + dx * 0.15, y + 0.92, lz + q.a[1] + dz * 0.15);
              for (let ci = 0; ci < 4; ci++) {
                dNor.push(0, 1, 0);
                dCol.push(1, 1, 1);
              }
              dUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
              dIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
              dvi += 4;
            }
            continue;
          }

          if (!def.solid) continue;

          for (let fi = 0; fi < FACES.length; fi++) {
            const f = FACES[fi];
            const nx = x + f.dir[0];
            const ny = y + f.dir[1];
            const nz = z + f.dir[2];
            if (solid(nx, ny, nz)) continue;

            const tile = this.tileFor(type, fi);
            const col = tile % this.atlas.cols;
            const row = Math.floor(tile / this.atlas.cols);
            const u0 = col * tileFrac + inset;
            const u1 = (col + 1) * tileFrac - inset;
            const v0 = 1 - (row + 1) * tileFrac + inset;
            const v1 = 1 - row * tileFrac - inset;

            const ao = [];
            const axes = [];
            for (let a = 0; a < 3; a++) if (f.dir[a] === 0) axes.push(a);
            for (let ci = 0; ci < 4; ci++) {
              const c = f.corners[ci];
              const sa = c[axes[0]] === 1 ? 1 : -1;
              const sb = c[axes[1]] === 1 ? 1 : -1;
              const n = [x + f.dir[0], y + f.dir[1], z + f.dir[2]];
              const s1 = solid(
                n[0] + (axes[0] === 0 ? sa : 0),
                n[1] + (axes[0] === 1 ? sa : 0),
                n[2] + (axes[0] === 2 ? sa : 0),
              ) ? 1 : 0;
              const s2 = solid(
                n[0] + (axes[1] === 0 ? sb : 0),
                n[1] + (axes[1] === 1 ? sb : 0),
                n[2] + (axes[1] === 2 ? sb : 0),
              ) ? 1 : 0;
              const cc = solid(
                n[0] + (axes[0] === 0 ? sa : 0) + (axes[1] === 0 ? sb : 0),
                n[1] + (axes[0] === 1 ? sa : 0) + (axes[1] === 1 ? sb : 0),
                n[2] + (axes[0] === 2 ? sa : 0) + (axes[1] === 2 ? sb : 0),
              ) ? 1 : 0;
              ao.push(AO_LEVELS[vertexAO(s1, s2, cc)]);
            }

            const lx = x - x0;
            const lz = z - z0;
            for (let ci = 0; ci < 4; ci++) {
              const c = f.corners[ci];
              positions.push(lx + c[0], y + c[1], lz + c[2]);
              normals.push(f.dir[0], f.dir[1], f.dir[2]);
              const u = (ci === 0 || ci === 3) ? u0 : u1;
              const v = (ci === 0 || ci === 1) ? v1 : v0;
              uvs.push(u, v);
              const a = ao[ci] * f.shade;
              colors.push(a, a, a);
            }
            const base = vi;
            indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
            vi += 4;
          }
        }
      }
    }

    if (positions.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometry.computeBoundingSphere();

    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.position.set(x0, 0, z0);
    this.group.add(mesh);
    this.chunks.set(this.chunkKey(cx, cz), mesh);

    if (dPos.length) {
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
      dGeo.setAttribute('normal', new THREE.Float32BufferAttribute(dNor, 3));
      dGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUv, 2));
      dGeo.setAttribute('color', new THREE.Float32BufferAttribute(dCol, 3));
      dGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(dIdx), 1));
      dGeo.computeBoundingSphere();
      const dMesh = new THREE.Mesh(dGeo, this.decorMaterial);
      dMesh.position.set(x0, 0, z0);
      this.group.add(dMesh);
      this.chunks.set(this.chunkKey(cx, cz) + ':decor', dMesh);
    }
  }

  // ------------------------------------------------------------ edit helpers
  rebuildAll() {
    for (const [key, mesh] of [...this.chunks.entries()]) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
      this.chunks.delete(key);
    }
    for (let cx = 0; cx < Math.ceil(WORLD_X / CHUNK_SIZE); cx++) {
      for (let cz = 0; cz < Math.ceil(WORLD_Z / CHUNK_SIZE); cz++) this.buildChunk(cx, cz);
    }
    this.buildWater();
  }

  // Plant a full tree on the surface cell (x, z), used by worldgen and staging.
  plantTree(x, z, height = 4) {
    const h = this.surfaceY(x, z);
    if (h < 1) return false;
    const ground = this.get(x, h, z);
    if (ground !== TURF && ground !== SAND) return false;
    const trunk = Math.max(2, Math.min(6, height));
    for (let i = 1; i <= trunk; i++) {
      if (this.inBounds(x, h + i, z)) this.setRaw(x, h + i, z, WOOD);
    }
    const top = h + trunk;
    const r = trunk >= 4 ? 2 : 1;
    for (let dy = -1; dy <= 2; dy++) {
      const ring = dy === 2 ? 1 : r;
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dz = -ring; dz <= ring; dz++) {
          if (Math.abs(dx) === ring && Math.abs(dz) === ring) continue;
          if (Math.hypot(dx, dz) > ring + 0.2) continue;
          const xx = x + dx;
          const yy = top + dy;
          const zz = z + dz;
          if (!this.inBounds(xx, yy, zz)) continue;
          if (this.get(xx, yy, zz) === 0) this.setRaw(xx, yy, zz, LEAVES);
        }
      }
    }
    if (this.get(x, top + 2, z) === 0) this.setRaw(x, top + 2, z, LEAVES);
    return true;
  }

  // Level a square of ground to one height (used to stage a readable shot).
  plateau(cx, cz, r, y0) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const x = Math.round(cx + dx);
        const z = Math.round(cz + dz);
        if (!this.inBounds(x, 0, z)) continue;
        const h = this.surfaceY(x, z);
        if (h < 1) continue;
        const sandy = this.get(x, h, z) === SAND;
        if (h > y0) {
          for (let y = y0 + 1; y <= h; y++) this.setRaw(x, y, z, 0);
        } else if (h < y0) {
          for (let y = h + 1; y < y0; y++) this.setRaw(x, y, z, SOIL);
        }
        this.setRaw(x, y0, z, sandy ? SAND : TURF);
      }
    }
  }

  // Carve a shallow pool and line its rim with sand.
  carvePool(cx, cz, r = 3, maxDepth = 2) {
    let lowest = 999;
    const reach = Math.ceil(r) + 2;
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dz = -reach; dz <= reach; dz++) {
        const x = Math.round(cx + dx);
        const z = Math.round(cz + dz);
        if (!this.inBounds(x, 0, z)) continue;
        const d = Math.hypot(dx, dz);
        const h = this.surfaceY(x, z);
        if (h < 4) continue;
        if (d <= r) {
          const depth = Math.min(maxDepth, d < r * 0.55 ? 2 : 1);
          for (let i = 0; i < depth; i++) this.setRaw(x, h - i, z, 0);
          const bed = h - depth;
          this.setRaw(x, bed, z, SAND);
          lowest = Math.min(lowest, bed);
        } else if (d <= r + 1.6) {
          this.setRaw(x, h, z, SAND);
        }
      }
    }
    if (lowest < 999) this.pools.push({ x: cx, z: cz, r, y: lowest + 1.85 });
  }

  // ------------------------------------------------------------------ raycast
  raycast(origin, dir, maxDist = 6) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    if (isSolidType(this.get(x, y, z))) return null;

    const stepX = dir.x > 0 ? 1 : (dir.x < 0 ? -1 : 0);
    const stepY = dir.y > 0 ? 1 : (dir.y < 0 ? -1 : 0);
    const stepZ = dir.z > 0 ? 1 : (dir.z < 0 ? -1 : 0);
    const dX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const dY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const dZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tX = stepX > 0 ? (x + 1 - origin.x) / dir.x : (stepX < 0 ? (x - origin.x) / dir.x : Infinity);
    let tY = stepY > 0 ? (y + 1 - origin.y) / dir.y : (stepY < 0 ? (y - origin.y) / dir.y : Infinity);
    let tZ = stepZ > 0 ? (z + 1 - origin.z) / dir.z : (stepZ < 0 ? (z - origin.z) / dir.z : Infinity);

    let nx = 0, ny = 0, nz = 0;
    let t = 0;
    for (let i = 0; i < 256; i++) {
      if (t > maxDist) break;
      if (x < 0 || y < 0 || z < 0 || x >= WORLD_X || y >= WORLD_Y || z >= WORLD_Z) break;
      const type = this.get(x, y, z);
      if (isSolidType(type)) return { x, y, z, nx, ny, nz, type, distance: t };
      if (tX < tY && tX < tZ) {
        x += stepX; t = tX; tX += dX; nx = -stepX; ny = 0; nz = 0;
      } else if (tY < tZ) {
        y += stepY; t = tY; tY += dY; nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ; t = tZ; tZ += dZ; nx = 0; ny = 0; nz = -stepZ;
      }
    }
    return null;
  }

  dispose() {
    for (const mesh of this.chunks.values()) mesh.geometry.dispose();
    this.chunks.clear();
    this.group.clear();
    for (const mesh of this.waterMeshes) mesh.geometry.dispose();
    this.waterMeshes = [];
    this.waterGroup.clear();
    if (this.group.parent) this.group.parent.remove(this.group);
    if (this.waterGroup.parent) this.waterGroup.parent.remove(this.waterGroup);
  }
}
