// GRAVIFALL — procedural world data, chunk meshing, block raycasting.
import THREE from './three.js';
import { WORLD_X, WORLD_Y, WORLD_Z, CHUNK_SIZE, CENTER_X, CENTER_Z, BLOCK, BLOCK_DEFS } from './config.js';
import { mulberry32, hash2, valueNoise2, fbm2, hash3, valueNoise3, fbm3, smoothstep } from './random.js';

const { AIR, TURF, SOIL, STONE, BASALT, AZUR, EMBER, FLIPPAD, SUNSTONE, CLOUDSTONE, VOIDSTONE } = BLOCK;

const FACES = [
  { dir: [1, 0, 0], corners: [[1, 1, 0], [1, 1, 1], [1, 0, 1], [1, 0, 0]], shade: 0.84 },
  { dir: [-1, 0, 0], corners: [[0, 1, 1], [0, 1, 0], [0, 0, 0], [0, 0, 1]], shade: 0.84 },
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0 },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.58 },
  { dir: [0, 0, 1], corners: [[1, 1, 1], [0, 1, 1], [0, 0, 1], [1, 0, 1]], shade: 0.9 },
  { dir: [0, 0, -1], corners: [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]], shade: 0.9 },
];

const AO_LEVELS = [0.46, 0.62, 0.78, 1.0];

function vertexAO(side1, side2, corner) {
  if (side1 && side2) return 0;
  return 3 - (side1 + side2 + corner);
}

function isSolidType(t) { const d = BLOCK_DEFS[t]; return !!d && d.solid; }

export class World {
  constructor(atlas) {
    this.atlas = atlas;
    this.seed = 1;
    this.data = new Uint8Array(WORLD_X * WORLD_Y * WORLD_Z);
    this.heights = new Uint8Array(WORLD_X * WORLD_Z);
    this.group = new THREE.Group();
    this.material = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
    this.chunks = new Map();
    this.spawn = { x: CENTER_X + 0.5, y: 32, z: CENTER_Z + 0.5 };
    this.island = { x: CENTER_X, z: CENTER_Z, radius: 17, bottom: 56 };
    this.skyGems = [];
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
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    this.rebuildChunk(cx, cz);
    if (x % CHUNK_SIZE === 0 && cx > 0) this.rebuildChunk(cx - 1, cz);
    if ((x + 1) % CHUNK_SIZE === 0 && cx < Math.floor((WORLD_X - 1) / CHUNK_SIZE)) this.rebuildChunk(cx + 1, cz);
    if (z % CHUNK_SIZE === 0 && cz > 0) this.rebuildChunk(cx, cz - 1);
    if ((z + 1) % CHUNK_SIZE === 0 && cz < Math.floor((WORLD_Z - 1) / CHUNK_SIZE)) this.rebuildChunk(cx, cz + 1);
    return true;
  }

  isSolid(x, y, z) { return isSolidType(this.get(Math.floor(x), Math.floor(y), Math.floor(z))); }

  surfaceY(x, z) {
    for (let y = WORLD_Y - 1; y >= 0; y--) if (isSolidType(this.get(x, y, z))) return y;
    return -1;
  }

  generate(seed) {
    this.seed = seed | 0;
    this.data.fill(0);
    this.heights.fill(0);
    const rnd = mulberry32(this.seed);

    const radius = 42;
    for (let x = 0; x < WORLD_X; x++) {
      for (let z = 0; z < WORLD_Z; z++) {
        const dx = x - CENTER_X, dz = z - CENTER_Z;
        const d = Math.hypot(dx, dz);
        const falloff = 1 - smoothstep(radius * 0.7, radius * 1.05, d);
        if (falloff <= 0.005) { this.heights[x + WORLD_X * z] = 0; continue; }
        let h = 24 + fbm2(x * 0.04, z * 0.04, this.seed + 11, 4) * 10 + fbm2(x * 0.13, z * 0.13, this.seed + 29, 2) * 2.5;
        h = Math.round(h * (0.3 + 0.7 * falloff) - (1 - falloff) * 9);
        if (h < 2) h = 2;
        this.heights[x + WORLD_X * z] = h;

        const thickness = 5 + Math.round(fbm2(x * 0.07, z * 0.07, this.seed + 5, 2) * 6) + Math.round((1 - falloff) * 4);
        const bottom = Math.max(1, h - thickness);

        for (let y = bottom; y <= h; y++) {
          let b = STONE;
          if (y === h) b = TURF;
          else if (y >= h - 2) b = SOIL;
          else if (y <= bottom + 1) b = BASALT;
          if (b === STONE && y < h - 5) {
            const rr = hash3(x, y, z, this.seed + 99);
            if (rr < 0.014) b = AZUR;
            else if (rr < 0.027) b = EMBER;
          }
          if (b === STONE || b === BASALT) {
            if (y > bottom + 2 && y < h - 3 && Math.abs(x - CENTER_X) + Math.abs(z - CENTER_Z) > 6) {
              const cn = fbm3(x * 0.11, y * 0.13, z * 0.11, this.seed + 200, 2);
              if (cn > 0.68) b = AIR;
            }
          }
          if (b !== AIR) this.data[this.index(x, y, z)] = b;
        }
        this.data[this.index(x, bottom, z)] = BASALT;
      }
    }

    // surface flip pads
    const pads = [];
    pads.push({ x: CENTER_X + 6, z: CENTER_Z + 3 });
    for (let i = 0; i < 9; i++) {
      const px = Math.round(rnd() * (WORLD_X - 6)) + 3;
      const pz = Math.round(rnd() * (WORLD_Z - 6)) + 3;
      pads.push({ x: px, z: pz });
    }
    for (const p of pads) {
      const h = this.heights[p.x + WORLD_X * p.z];
      if (h > 8) { this.data[this.index(p.x, h, p.z)] = FLIPPAD; this.data[this.index(p.x, h - 1, p.z)] = BASALT; }
    }

    // side islets
    for (let k = 0; k < 3; k++) {
      const ix = Math.round(CENTER_X + (k === 0 ? -34 : k === 1 ? 32 : 12));
      const iz = Math.round(CENTER_Z + (k === 0 ? 26 : k === 1 ? -28 : -34));
      const ir = 6 + Math.round(rnd() * 4);
      for (let x = ix - ir; x <= ix + ir; x++) {
        for (let z = iz - ir; z <= iz + ir; z++) {
          if (!this.inBounds(x, 0, z)) continue;
          const d = Math.hypot(x - ix, z - iz);
          if (d > ir) continue;
          const h = 16 + Math.round(rnd() * 8);
          const bottom = h - 3;
          for (let y = bottom; y <= h; y++) this.data[this.index(x, y, z)] = (y === h ? TURF : (y <= bottom + 1 ? BASALT : STONE));
        }
      }
    }

    // sky island
    const icx = CENTER_X, icz = CENTER_Z;
    const ir = 16;
    let islandBottom = 999;
    for (let dx = -ir; dx <= ir; dx++) {
      for (let dz = -ir; dz <= ir; dz++) {
        const x = icx + dx, z = icz + dz;
        if (!this.inBounds(x, 0, z)) continue;
        const d = Math.hypot(dx, dz);
        const edge = 1 - smoothstep(ir * 0.55, ir * 1.0, d);
        if (edge <= 0.01) continue;
        const wobble = fbm2(dx * 0.18, dz * 0.18, this.seed + 500, 3);
        const bottom = Math.round(52 - edge * 4 + wobble * 2);
        const top = Math.round(58 + edge * 4 + wobble * 1.5);
        if (bottom < islandBottom) islandBottom = bottom;
        for (let y = bottom; y <= top; y++) {
          let b = CLOUDSTONE;
          if (y === bottom) b = SUNSTONE;
          if (y === top) b = SUNSTONE;
          if (d < 11 && hash3(x, y, z, this.seed + 777) < 0.022 && y === bottom) {
            for (let s = 1; s <= 1 + Math.round(hash3(x, y, z, this.seed + 888) * 2); s++) {
              if (this.inBounds(x, bottom - s, z)) this.data[this.index(x, bottom - s, z)] = CLOUDSTONE;
            }
          }
          if (this.inBounds(x, y, z)) this.data[this.index(x, y, z)] = b;
        }
        if (this.inBounds(x, bottom - 1, z) && d > ir * 0.6) this.data[this.index(x, bottom - 1, z)] = SUNSTONE;
      }
    }
    this.island = { x: icx, z: icz, radius: ir, bottom: islandBottom };

    // voidstone shell at world bottom
    for (let x = 0; x < WORLD_X; x++)
      for (let z = 0; z < WORLD_Z; z++)
        if (this.data[this.index(x, 0, z)] === 0) this.data[this.index(x, 0, z)] = VOIDSTONE;

    // Spawn on the ground island, not on the sky island's roof: scan down from just
    // below the floating mass so the player starts the run at the bottom of the world.
    const sx = CENTER_X, sz = CENTER_Z;
    let sy = 1;
    for (let y = Math.min(WORLD_Y - 1, islandBottom - 5); y >= 0; y--) {
      if (isSolidType(this.get(sx, y, sz))) { sy = y; break; }
    }
    this.spawn = { x: sx + 0.5, y: sy + 1, z: sz + 0.5 };
  }

  build(scene) {
    scene.add(this.group);
    for (let cx = 0; cx < Math.ceil(WORLD_X / CHUNK_SIZE); cx++)
      for (let cz = 0; cz < Math.ceil(WORLD_Z / CHUNK_SIZE); cz++)
        this.buildChunk(cx, cz);
  }

  chunkKey(cx, cz) { return cx + ',' + cz; }

  rebuildChunk(cx, cz) {
    const key = this.chunkKey(cx, cz);
    const old = this.chunks.get(key);
    if (old) { this.group.remove(old); old.geometry.dispose(); this.chunks.delete(key); }
    this.buildChunk(cx, cz);
  }

  buildChunk(cx, cz) {
    const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
    const x1 = Math.min(WORLD_X, x0 + CHUNK_SIZE);
    const z1 = Math.min(WORLD_Z, z0 + CHUNK_SIZE);
    const positions = [], normals = [], uvs = [], colors = [], indices = [];
    const tileFrac = 1 / this.atlas.cols;
    const inset = 0.02 / this.atlas.size;

    const getT = (x, y, z) => this.get(x, y, z);
    const solid = (x, y, z) => isSolidType(getT(x, y, z));

    const tileIndexFor = (type, face) => {
      const def = BLOCK_DEFS[type]; if (!def) return 0;
      if (face === 2) return def.tiles.top;
      if (face === 3) return def.tiles.bottom;
      return def.tiles.side;
    };

    let vi = 0;
    for (let y = 0; y < WORLD_Y; y++) {
      for (let z = z0; z < z1; z++) {
        for (let x = x0; x < x1; x++) {
          const t = getT(x, y, z);
          if (!isSolidType(t)) continue;
          for (let fi = 0; fi < FACES.length; fi++) {
            const f = FACES[fi];
            const nx = x + f.dir[0], ny = y + f.dir[1], nz = z + f.dir[2];
            if (solid(nx, ny, nz)) continue;
            const tile = tileIndexFor(t, fi);
            const col = tile % this.atlas.cols;
            const row = Math.floor(tile / this.atlas.cols);
            const u0 = col * tileFrac + inset;
            const u1 = (col + 1) * tileFrac - inset;
            const v0 = 1 - (row + 1) * tileFrac + inset;
            const v1 = 1 - row * tileFrac - inset;

            const ao = [];
            for (let ci = 0; ci < 4; ci++) {
              const c = f.corners[ci];
              const axes = [];
              for (let a = 0; a < 3; a++) if (f.dir[a] === 0) axes.push(a);
              const sa = c[axes[0]] === 1 ? 1 : -1;
              const sb = c[axes[1]] === 1 ? 1 : -1;
              const n = [x + f.dir[0], y + f.dir[1], z + f.dir[2]];
              const s1 = solid(n[0] + (axes[0] === 0 ? sa : 0), n[1] + (axes[0] === 1 ? sa : 0), n[2] + (axes[0] === 2 ? sa : 0)) ? 1 : 0;
              const s2 = solid(n[0] + (axes[1] === 0 ? sb : 0), n[1] + (axes[1] === 1 ? sb : 0), n[2] + (axes[1] === 2 ? sb : 0)) ? 1 : 0;
              const cc = solid(n[0] + (axes[0] === 0 ? sa : 0) + (axes[1] === 0 ? sb : 0), n[1] + (axes[0] === 1 ? sa : 0) + (axes[1] === 1 ? sb : 0), n[2] + (axes[0] === 2 ? sa : 0) + (axes[1] === 2 ? sb : 0)) ? 1 : 0;
              const aoi = vertexAO(s1, s2, cc);
              ao.push(AO_LEVELS[aoi]);
            }

            const shade = f.shade;
            const lx = x - x0, ly = y, lz = z - z0;
            for (let ci = 0; ci < 4; ci++) {
              const c = f.corners[ci];
              positions.push(lx + c[0], ly + c[1], lz + c[2]);
              normals.push(f.dir[0], f.dir[1], f.dir[2]);
              const uvx = (ci === 0 || ci === 3) ? u0 : u1;
              const uvy = (ci === 0 || ci === 1) ? v1 : v0;
              uvs.push(uvx, uvy);
              const a = ao[ci] * shade;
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
  }

  raycast(origin, dir, maxDist) {
    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const stepX = dir.x > 0 ? 1 : (dir.x < 0 ? -1 : 0);
    const stepY = dir.y > 0 ? 1 : (dir.y < 0 ? -1 : 0);
    const stepZ = dir.z > 0 ? 1 : (dir.z < 0 ? -1 : 0);
    const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tMaxX = stepX > 0 ? (x + 1 - origin.x) / dir.x : (stepX < 0 ? (x - origin.x) / dir.x : Infinity);
    let tMaxY = stepY > 0 ? (y + 1 - origin.y) / dir.y : (stepY < 0 ? (y - origin.y) / dir.y : Infinity);
    let tMaxZ = stepZ > 0 ? (z + 1 - origin.z) / dir.z : (stepZ < 0 ? (z - origin.z) / dir.z : Infinity);
    if (!isFinite(tMaxX)) tMaxX = Infinity;
    if (!isFinite(tMaxY)) tMaxY = Infinity;
    if (!isFinite(tMaxZ)) tMaxZ = Infinity;
    const maxD = maxDist || 6;
    let nx = 0, ny = 0, nz = 0;
    if (isSolidType(this.get(x, y, z))) return null;
    let t = 0;
    for (let i = 0; i < 200; i++) {
      if (t > maxD) break;
      if (x < 0 || y < 0 || z < 0 || x >= WORLD_X || y >= WORLD_Y || z >= WORLD_Z) break;
      if (isSolidType(this.get(x, y, z))) {
        return { x, y, z, nx, ny, nz, type: this.get(x, y, z), distance: t };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
    }
    return null;
  }

  dispose() {
    for (const m of this.chunks.values()) { m.geometry.dispose(); }
    this.chunks.clear();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}