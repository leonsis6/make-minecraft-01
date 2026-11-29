// GRAVIFALL — every texture in the game, painted into one canvas atlas.
// No image files: the block tiles, the flower kinds and the hotbar icons all
// come from this module.
import THREE from './three.js';
import { T } from './config.js';

export const ATLAS_COLS = 8;
export const TILE_PX = 16;
export const ATLAS_SIZE = ATLAS_COLS * TILE_PX;

// Deterministic 1px noise, so a tile looks like rock and not like static.
function rnd(x, y, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function px(ctx, ox, oy, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(ox + x, oy + y, 1, 1);
}

// Speckled fill: the base of most tiles.
function speckle(ctx, ox, oy, seed, palette, extras = []) {
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const r = rnd(x, y, seed);
      const base = palette[Math.min(palette.length - 1, Math.floor(r * palette.length))];
      px(ctx, ox, oy, x, y, base);
      for (const [chance, color, salt] of extras) {
        if (rnd(x + salt, y + salt * 3, seed + salt) < chance) px(ctx, ox, oy, x, y, color);
      }
    }
  }
}

function clearTile(ctx, ox, oy) {
  ctx.clearRect(ox, oy, TILE_PX, TILE_PX);
}

function turfTop(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#5a8f3a', '#5f983f', '#568a35', '#4e7f30', '#6aa046'], [
    [0.06, '#7bb34a', 5],
    [0.025, '#3a6b2a', 9],
  ]);
  // Short blade strokes so the grass reads as blades, not as flat noise.
  for (let i = 0; i < 14; i++) {
    const x = 1 + Math.floor(rnd(i, 5, s + 21) * 13);
    const y = 2 + Math.floor(rnd(5, i, s + 22) * 12);
    px(ctx, ox, oy, x, y, '#8cc457');
    px(ctx, ox, oy, x, y + 1, '#4f8231');
  }
}

function turfSide(ctx, ox, oy, s) {
  const dirt = ['#6b4b30', '#624429', '#74533a', '#5a3f26'];
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const grassEdge = 4 + (rnd(x, 0, s) > 0.55 ? 1 : 0);
      if (y < grassEdge) px(ctx, ox, oy, x, y, rnd(x, y, s + 1) > 0.5 ? '#5a8f3a' : '#568a35');
      else px(ctx, ox, oy, x, y, dirt[Math.floor(rnd(x, y, s + 2) * dirt.length)]);
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(rnd(i, 3, s + 3) * TILE_PX);
    const y = 6 + Math.floor(rnd(4, i, s + 4) * 9);
    px(ctx, ox, oy, x, y, '#4a3320');
  }
}

function soilTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#6f4d34', '#66462f', '#78543a', '#5c3f28'], [[0.04, '#4a3320', 7]]);
}

function stoneTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#7c8288', '#747a80', '#868c92', '#6e747a']);
  // a short crack, walked from a pseudo-random start
  let cx = 2 + Math.floor(rnd(0, 0, s + 1) * 11);
  let cy = 2 + Math.floor(rnd(0, 1, s + 2) * 11);
  for (let i = 0; i < 6; i++) {
    px(ctx, ox, oy, cx, cy, '#5a6066');
    cx = Math.max(0, Math.min(15, cx + (rnd(i, 0, s + 3) > 0.5 ? 1 : -1)));
    cy = Math.max(0, Math.min(15, cy + (rnd(0, i, s + 4) > 0.4 ? 1 : -1)));
  }
}

function basaltTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#3f4652', '#363d49', '#474f5c', '#2d333e']);
  for (let i = 0; i < 12; i++) {
    px(ctx, ox, oy,
      Math.floor(rnd(i, 2, s + 1) * TILE_PX),
      Math.floor(rnd(2, i, s + 2) * TILE_PX),
      '#56607a');
  }
}

// Ore tiles reuse the stone base and stud it with glowing flecks.
function oreTile(ctx, ox, oy, s, deep, bright) {
  stoneTile(ctx, ox, oy, s);
  for (let i = 0; i < 8; i++) {
    const x = 1 + Math.floor(rnd(i, 1, s + 10) * 13);
    const y = 1 + Math.floor(rnd(1, i, s + 11) * 13);
    px(ctx, ox, oy, x, y, deep);
    px(ctx, ox, oy, x + 1, y, bright);
    if (rnd(i, 4, s + 12) > 0.5) px(ctx, ox, oy, x, y + 1, bright);
  }
}

function azurTile(ctx, ox, oy, s) { oreTile(ctx, ox, oy, s, '#2fb8d8', '#b6f7ff'); }
function emberTile(ctx, ox, oy, s) { oreTile(ctx, ox, oy, s, '#e8562a', '#ffcf6a'); }

function flipTop(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#2a1b4a', '#241741', '#302056']);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 4.1 && d < 5.9) px(ctx, ox, oy, x, y, '#c56bff');
      if (d < 2.4) px(ctx, ox, oy, x, y, '#7cf6d0');
    }
  }
  // upward arrow: the pad's whole promise
  for (let i = 0; i < 4; i++) {
    px(ctx, ox, oy, 7 - i, 9 - i, '#ffffff');
    px(ctx, ox, oy, 8 + i, 9 - i, '#ffffff');
  }
  for (let y = 6; y < 12; y++) px(ctx, ox, oy, 7, y, '#ffffff');
}

function flipSide(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#2a1b4a', '#231540', '#32205a'], []);
  for (let x = 0; x < TILE_PX; x++) {
    px(ctx, ox, oy, x, 2, '#c56bff');
    px(ctx, ox, oy, x, 13, '#c56bff');
  }
}

function sunstoneTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#d9b06a', '#e6c07a', '#cfa05a', '#f0d090']);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d < 4.2) px(ctx, ox, oy, x, y, '#ffe8a0');
      if (d < 2.0) px(ctx, ox, oy, x, y, '#fff6d0');
      if (Math.abs(x - 7.5) < 0.7 && Math.abs(y - 7.5) < 6.5) px(ctx, ox, oy, x, y, '#fff6d0');
      if (Math.abs(y - 7.5) < 0.7 && Math.abs(x - 7.5) < 6.5) px(ctx, ox, oy, x, y, '#fff6d0');
    }
  }
}

function cloudstoneTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#cfd8e8', '#d9e0ee', '#c4cfe2', '#e4eaf4'], [[0.05, '#a8b4cc', 3]]);
}

function voidstoneTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#1d1a2c', '#24203a', '#171426'], [[0.035, '#4a3a78', 1]]);
}

function woodTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#a06a3c', '#8f5c34', '#b07a46', '#7f502c'], []);
  for (let x = 0; x < TILE_PX; x++) {
    for (let y = 0; y < TILE_PX; y++) {
      if (y % 4 === 0 && rnd(x, y, s + 3) < 0.45) px(ctx, ox, oy, x, y, '#5a3a20');
    }
  }
}

function leavesTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#4f9a44', '#5aa84e', '#438a3c', '#6cb85a'], [
    [0.1, '#3a7a34', 2],
    [0.08, '#86cc70', 7],
  ]);
  // leafy gaps so the canopy does not read as a solid cube
  for (let i = 0; i < 7; i++) {
    const x = Math.floor(rnd(i, 1, s + 5) * 15);
    const y = Math.floor(rnd(1, i, s + 6) * 15);
    ctx.clearRect(ox + x, oy + y, 1, 1);
  }
}

function sandTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#d9c27a', '#e2cc84', '#cfb66e', '#d4bc74'], [[0.035, '#b8a05a', 4]]);
}

function brickTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#a0523a', '#954a34', '#ab5a40', '#8a4430'], []);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const mortar = y % 4 === 0 || (y % 4 === 2 && (x % 8 === 0 || x % 8 === 7));
      if (mortar) px(ctx, ox, oy, x, y, '#c8b8a0');
    }
  }
}

function glassTile(ctx, ox, oy, s) {
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) px(ctx, ox, oy, x, y, 'rgba(158,203,255,0.5)');
  }
  for (let i = 0; i < TILE_PX; i += 4) {
    px(ctx, ox, oy, i, 2, '#ffffff');
    px(ctx, ox, oy, i + 1, 2, '#ffffff');
    px(ctx, ox, oy, 2, i, '#ffffff');
    px(ctx, ox, oy, 2, i + 1, '#ffffff');
  }
  for (let y = 0; y < TILE_PX; y++) {
    px(ctx, ox, oy, 0, y, '#d8f0ff');
    px(ctx, ox, oy, TILE_PX - 1, y, '#d8f0ff');
  }
}

function lanternTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#3a2a1a', '#33240f', '#453322'], []);
  for (let y = 2; y <= 13; y++) {
    for (let x = 2; x <= 13; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d < 5.4) px(ctx, ox, oy, x, y, d < 2.6 ? '#fff6d0' : '#ffb347');
    }
  }
  for (let y = 1; y < 5; y++) px(ctx, ox, oy, 7, y, '#6a5230');
}

function saplingTile(ctx, ox, oy) {
  clearTile(ctx, ox, oy);
  for (let y = 5; y <= 14; y++) {
    px(ctx, ox, oy, 7, y, '#6a4a26');
    px(ctx, ox, oy, 8, y, '#5c4020');
  }
  for (let y = 2; y <= 7; y++) {
    for (let x = 3; x <= 12; x++) {
      if (Math.hypot((x - 7.5) * 0.9, y - 4) < 3.4) {
        px(ctx, ox, oy, x, y, rnd(x, y, 3) > 0.5 ? '#6cc25a' : '#4f9a44');
      }
    }
  }
}

// A stem with a coloured head; `palette` picks the flower kind.
function flowerTile(ctx, ox, oy, s, palette, petals = 5) {
  clearTile(ctx, ox, oy);
  for (let y = 7; y <= 15; y++) {
    px(ctx, ox, oy, 7, y, '#3f8a3a');
    px(ctx, ox, oy, 8, y, '#357a30');
  }
  for (let y = 9; y <= 12; y++) {
    px(ctx, ox, oy, 5, y, '#5aa84a');
    px(ctx, ox, oy, 10, y, '#5aa84a');
  }
  const cx = 7.5, cy = 5;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + rnd(0, 0, s) * 2;
    for (let r = 2; r <= 4; r++) {
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(cy + Math.sin(a) * r * 0.8);
      if (x >= 1 && x < 15 && y >= 1 && y < 12) px(ctx, ox, oy, x, y, palette[i % palette.length]);
    }
  }
  px(ctx, ox, oy, 7, 4, '#fff0b0');
  px(ctx, ox, oy, 8, 5, '#fff0b0');
}

function waterTile(ctx, ox, oy, s) {
  speckle(ctx, ox, oy, s, ['#3a8fd9', '#4a9fe9', '#3f9ae4'], [[0.08, '#bfe0ff', 3]]);
  // Two long crests: enough to read as moving water from a few blocks away.
  for (const y0 of [4, 11]) {
    for (let x = 0; x < TILE_PX; x++) {
      const y = y0 + Math.round(Math.sin(x * 0.55 + y0) * 1.2);
      if (y >= 0 && y < TILE_PX) px(ctx, ox, oy, x, y, '#8fd2ff');
    }
  }
}

const PAINTERS = [];
PAINTERS[T.TURF_TOP] = turfTop;
PAINTERS[T.TURF_SIDE] = turfSide;
PAINTERS[T.SOIL] = soilTile;
PAINTERS[T.STONE] = stoneTile;
PAINTERS[T.BASALT] = basaltTile;
PAINTERS[T.AZUR] = azurTile;
PAINTERS[T.EMBER] = emberTile;
PAINTERS[T.FLIP_TOP] = flipTop;
PAINTERS[T.FLIP_SIDE] = flipSide;
PAINTERS[T.SUNSTONE] = sunstoneTile;
PAINTERS[T.CLOUDSTONE] = cloudstoneTile;
PAINTERS[T.VOIDSTONE] = voidstoneTile;
PAINTERS[T.WOOD] = woodTile;
PAINTERS[T.LEAVES] = leavesTile;
PAINTERS[T.SAND] = sandTile;
PAINTERS[T.BRICK] = brickTile;
PAINTERS[T.GLASS] = glassTile;
PAINTERS[T.LANTERN] = lanternTile;
PAINTERS[T.SAPLING] = saplingTile;
PAINTERS[T.FLOWER] = (ctx, ox, oy, s) => flowerTile(ctx, ox, oy, s, ['#ff5a8a', '#ff7aa8', '#ffd83a']);
PAINTERS[T.WATER] = waterTile;
PAINTERS[T.FLOWER_B] = (ctx, ox, oy, s) => flowerTile(ctx, ox, oy, s, ['#ffd23a', '#ffb03a', '#fff0a0'], 6);
PAINTERS[T.FLOWER_C] = (ctx, ox, oy, s) => flowerTile(ctx, ox, oy, s, ['#a97bff', '#8a5aff', '#d8c0ff'], 4);

export function createAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < PAINTERS.length; i++) {
    const paint = PAINTERS[i];
    if (!paint) continue;
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    paint(ctx, col * TILE_PX, row * TILE_PX, 1000 + i * 97);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, canvas, cols: ATLAS_COLS, tile: TILE_PX, size: ATLAS_SIZE };
}

// A vertical night gradient, used by the fallback backdrop only.
export function createSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#122a55');
  g.addColorStop(0.5, '#2a5f9a');
  g.addColorStop(1, '#bfe0ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function tilePreview(canvas, tileIndex, atlasCanvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const col = tileIndex % ATLAS_COLS;
  const row = Math.floor(tileIndex / ATLAS_COLS);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(atlasCanvas, col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX, 0, 0, canvas.width, canvas.height);
}

export function blockColorHex(type) {
  const map = {
    1: '#5a8f3a', 2: '#6f4d34', 3: '#7c8288', 4: '#3f4652',
    5: '#4ee3ff', 6: '#ff7a3a', 7: '#c56bff', 8: '#d9b06a',
    9: '#cfd8e8', 10: '#1d1a2c', 11: '#8b5a33', 12: '#3f7a3a',
    13: '#d9c27a', 14: '#a0523a', 15: '#9ecbff', 16: '#ffb347',
    17: '#4a9a3a', 18: '#e85a8a', 19: '#3fa8e8', 20: '#ffd23a', 21: '#a97bff',
  };
  return map[type] || '#ffffff';
}
