// GRAVIFALL — procedural canvas textures (no external assets).
import THREE from './three.js';

export const ATLAS_COLS = 8;
export const TILE_PX = 16;
export const ATLAS_SIZE = ATLAS_COLS * TILE_PX;

function rnd(x, y, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function pick(palette, r) {
  return palette[Math.min(palette.length - 1, Math.floor(r * palette.length))];
}

function turfTop(ctx, ox, oy, s) {
  const g = ['#5a8f3a', '#5f983f', '#568a35', '#4e7f30', '#6aa046'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      const r = rnd(x, y, s);
      ctx.fillStyle = pick(g, r);
      ctx.fillRect(ox + x, oy + y, 1, 1);
      if (rnd(x + 17, y + 31, s + 5) < 0.06) { ctx.fillStyle = '#7bb34a'; ctx.fillRect(ox + x, oy + y, 1, 1); }
      if (rnd(x + 9, y + 9, s + 9) < 0.025) { ctx.fillStyle = '#3a6b2a'; ctx.fillRect(ox + x, oy + y, 1, 1); }
    }
}

function turfSide(ctx, ox, oy, s) {
  const g = ['#6b4b30', '#624429', '#74533a', '#5a3f26'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      if (y < 5 + (rnd(x, y, s) > 0.5 ? 1 : 0)) {
        const r = rnd(x, y, s + 1);
        ctx.fillStyle = r > 0.5 ? '#5a8f3a' : '#568a35';
      } else {
        ctx.fillStyle = pick(g, rnd(x, y, s + 2));
      }
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  for (let i = 0; i < 8; i++) {
    const x = Math.floor(rnd(i, 0, s + 3) * TILE_PX);
    const y = 6 + Math.floor(rnd(0, i, s + 4) * 10);
    ctx.fillStyle = '#4a3320'; ctx.fillRect(ox + x, oy + y, 1, 1);
  }
}

function soilTile(ctx, ox, oy, s) {
  const g = ['#6f4d34', '#66462f', '#78543a', '#5c3f28'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      ctx.fillStyle = pick(g, rnd(x, y, s));
      ctx.fillRect(ox + x, oy + y, 1, 1);
      if (rnd(x + 3, y + 7, s + 7) < 0.04) { ctx.fillStyle = '#4a3320'; ctx.fillRect(ox + x, oy + y, 1, 1); }
    }
}

function stoneTile(ctx, ox, oy, s) {
  const g = ['#7c8288', '#747a80', '#868c92', '#6e747a'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      ctx.fillStyle = pick(g, rnd(x, y, s));
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  let cx = Math.floor(rnd(0, 0, s + 1) * 12) + 2;
  let cy = Math.floor(rnd(0, 1, s + 2) * 12) + 2;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = '#5a6066';
    ctx.fillRect(ox + cx, oy + cy, 1, 1);
    cx += (rnd(i, 0, s + 3) > 0.5 ? 1 : -1);
    cy += (rnd(0, i, s + 4) > 0.5 ? 1 : -1);
    cx = Math.max(0, Math.min(15, cx));
    cy = Math.max(0, Math.min(15, cy));
  }
}

function basaltTile(ctx, ox, oy, s) {
  const g = ['#3f4652', '#363d49', '#474f5c', '#2d333e'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      ctx.fillStyle = pick(g, rnd(x, y, s));
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(rnd(i, 2, s + 1) * TILE_PX);
    const y = Math.floor(rnd(2, i, s + 2) * TILE_PX);
    ctx.fillStyle = '#56607a'; ctx.fillRect(ox + x, oy + y, 1, 1);
  }
}

function azurTile(ctx, ox, oy, s) {
  stoneTile(ctx, ox, oy, s);
  for (let i = 0; i < 7; i++) {
    const x = 2 + Math.floor(rnd(i, 1, s + 10) * 12);
    const y = 2 + Math.floor(rnd(1, i, s + 11) * 12);
    ctx.fillStyle = '#4ee3ff'; ctx.fillRect(ox + x, oy + y, 1, 1);
    ctx.fillStyle = '#9af0ff'; ctx.fillRect(ox + x, oy + y - 1, 1, 1);
  }
}

function emberTile(ctx, ox, oy, s) {
  stoneTile(ctx, ox, oy, s);
  for (let i = 0; i < 7; i++) {
    const x = 2 + Math.floor(rnd(i, 2, s + 20) * 12);
    const y = 2 + Math.floor(rnd(2, i, s + 21) * 12);
    ctx.fillStyle = '#ff7a3a'; ctx.fillRect(ox + x, oy + y, 1, 1);
    ctx.fillStyle = '#ffb347'; ctx.fillRect(ox + x - 1, oy + y, 1, 1);
  }
}

function flipTop(ctx, ox, oy, s) {
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      ctx.fillStyle = '#2a1b4a';
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  const cx = 7.5, cy = 7.5;
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > 4 && d < 6) { ctx.fillStyle = '#c56bff'; ctx.fillRect(ox + x, oy + y, 1, 1); }
      if (d < 2.5) { ctx.fillStyle = '#7cf6d0'; ctx.fillRect(ox + x, oy + y, 1, 1); }
    }
  for (let i = 0; i < 6; i++) {
    const x = 7 + (i < 3 ? -i : i - 3);
    const y = 4 + i;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + x, oy + y, 1, 1);
    ctx.fillRect(ox + (14 - x), oy + y, 1, 1);
  }
  ctx.fillStyle = '#ffffff';
  for (let y = 5; y < 12; y++) ctx.fillRect(ox + 7, oy + y, 1, 1);
}

function flipSide(ctx, ox, oy, s) {
  const g = ['#2a1b4a', '#231540', '#32205a'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      ctx.fillStyle = pick(g, rnd(x, y, s));
      ctx.fillRect(ox + x, oy + y, 1, 1);
      if (y === 2 || y === 13) { ctx.fillStyle = '#c56bff'; ctx.fillRect(ox + x, oy + y, 1, 1); }
    }
}

function sunstoneTile(ctx, ox, oy, s) {
  const g = ['#d9b06a', '#e6c07a', '#cfa05a', '#f0d090'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      ctx.fillStyle = pick(g, rnd(x, y, s));
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  for (let y = 4; y <= 11; y++)
    for (let x = 4; x <= 11; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d < 4) { ctx.fillStyle = '#ffe8a0'; ctx.fillRect(ox + x, oy + y, 1, 1); }
      if (d < 2) { ctx.fillStyle = '#fff6d0'; ctx.fillRect(ox + x, oy + y, 1, 1); }
    }
}

function cloudstoneTile(ctx, ox, oy, s) {
  const g = ['#cfd8e8', '#d9e0ee', '#c4cfe2', '#e4eaf4'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      ctx.fillStyle = pick(g, rnd(x, y, s));
      ctx.fillRect(ox + x, oy + y, 1, 1);
      if (rnd(x + 5, y + 11, s + 3) < 0.05) { ctx.fillStyle = '#a8b4cc'; ctx.fillRect(ox + x, oy + y, 1, 1); }
    }
}

function voidstoneTile(ctx, ox, oy, s) {
  const g = ['#14121c', '#1a1724', '#0f0d16'];
  for (let y = 0; y < TILE_PX; y++)
    for (let x = 0; x < TILE_PX; x++) {
      ctx.fillStyle = pick(g, rnd(x, y, s));
      ctx.fillRect(ox + x, oy + y, 1, 1);
      if (rnd(x + 1, y + 1, s + 1) < 0.03) { ctx.fillStyle = '#3a2a5a'; ctx.fillRect(ox + x, oy + y, 1, 1); }
    }
}

export function createAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const painters = [
    turfTop, turfSide, soilTile, stoneTile, basaltTile, azurTile, emberTile, flipTop,
    flipSide, sunstoneTile, cloudstoneTile, voidstoneTile,
  ];
  for (let i = 0; i < painters.length; i++) {
    const col = i % ATLAS_COLS, row = Math.floor(i / ATLAS_COLS);
    painters[i](ctx, col * TILE_PX, row * TILE_PX, 1000 + i * 97);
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

export function createSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#0a0620');
  g.addColorStop(0.35, '#1a1240');
  g.addColorStop(0.62, '#2a1f55');
  g.addColorStop(0.82, '#1f3a5a');
  g.addColorStop(1, '#0f2840');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(Math.random() * c.width);
    const y = Math.floor(Math.random() * c.height * 0.7);
    const b = 120 + Math.floor(Math.random() * 135);
    ctx.fillStyle = `rgb(${b},${b},${b})`;
    ctx.fillRect(x, y, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function tilePreview(canvas, tileIndex, atlasCanvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const col = tileIndex % ATLAS_COLS, row = Math.floor(tileIndex / ATLAS_COLS);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(atlasCanvas, col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX, 0, 0, canvas.width, canvas.height);
}

export function blockColorHex(type) {
  const map = {
    1: '#5a8f3a', 2: '#6f4d34', 3: '#7c8288', 4: '#3f4652',
    5: '#4ee3ff', 6: '#ff7a3a', 7: '#c56bff', 8: '#d9b06a',
    9: '#cfd8e8', 10: '#14121c',
  };
  return map[type] || '#ffffff';
}