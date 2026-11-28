// GRAVIFALL — configuration, block definitions, tuning.
export const CHUNK_SIZE = 16;
export const WORLD_X = 96;
export const WORLD_Y = 80;
export const WORLD_Z = 96;
export const CENTER_X = 48;
export const CENTER_Z = 48;

export const BLOCK = Object.freeze({
  AIR: 0, TURF: 1, SOIL: 2, STONE: 3, BASALT: 4, AZUR: 5, EMBER: 6,
  FLIPPAD: 7, SUNSTONE: 8, CLOUDSTONE: 9, VOIDSTONE: 10,
});

export const T = Object.freeze({
  TURF_TOP: 0, TURF_SIDE: 1, SOIL: 2, STONE: 3, BASALT: 4, AZUR: 5,
  EMBER: 6, FLIP_TOP: 7, FLIP_SIDE: 8, SUNSTONE: 9, CLOUDSTONE: 10, VOIDSTONE: 11,
});

export const BLOCK_DEFS = {
  0: { name: 'Air', solid: false, tiles: { top: 0, side: 0, bottom: 0 }, placeable: false, score: 0, drop: null, hardness: 0, color: '#000000' },
  1: { name: 'Turf', solid: true, tiles: { top: T.TURF_TOP, side: T.TURF_SIDE, bottom: T.SOIL }, placeable: true, score: 0, drop: 1, hardness: 0.5, color: '#5a8f3a' },
  2: { name: 'Soil', solid: true, tiles: { top: T.SOIL, side: T.SOIL, bottom: T.SOIL }, placeable: true, score: 0, drop: 2, hardness: 0.4, color: '#6f4d34' },
  3: { name: 'Stone', solid: true, tiles: { top: T.STONE, side: T.STONE, bottom: T.STONE }, placeable: true, score: 0, drop: 3, hardness: 1.0, color: '#7c8288' },
  4: { name: 'Basalt', solid: true, tiles: { top: T.BASALT, side: T.BASALT, bottom: T.BASALT }, placeable: true, score: 0, drop: 4, hardness: 1.2, color: '#3f4652' },
  5: { name: 'Azurite', solid: true, tiles: { top: T.AZUR, side: T.AZUR, bottom: T.AZUR }, placeable: false, score: 25, drop: null, hardness: 1.4, color: '#4ee3ff' },
  6: { name: 'Emberite', solid: true, tiles: { top: T.EMBER, side: T.EMBER, bottom: T.EMBER }, placeable: false, score: 25, drop: null, hardness: 1.4, color: '#ff7a3a' },
  7: { name: 'Flip Pad', solid: true, tiles: { top: T.FLIP_TOP, side: T.FLIP_SIDE, bottom: T.FLIP_SIDE }, placeable: true, score: 0, drop: 7, hardness: 0.8, color: '#c56bff' },
  8: { name: 'Sunstone', solid: true, tiles: { top: T.SUNSTONE, side: T.SUNSTONE, bottom: T.SUNSTONE }, placeable: false, score: 15, drop: null, hardness: 99, color: '#d9b06a' },
  9: { name: 'Cloudstone', solid: true, tiles: { top: T.CLOUDSTONE, side: T.CLOUDSTONE, bottom: T.CLOUDSTONE }, placeable: false, score: 0, drop: null, hardness: 99, color: '#cfd8e8' },
  10: { name: 'Voidstone', solid: true, tiles: { top: T.VOIDSTONE, side: T.VOIDSTONE, bottom: T.VOIDSTONE }, placeable: false, score: 0, drop: null, hardness: 99, color: '#14121c' },
};

export const HOTBAR = [
  { block: 1, label: 'Turf', key: '1', start: 24 },
  { block: 2, label: 'Soil', key: '2', start: 16 },
  { block: 3, label: 'Stone', key: '3', start: 24 },
  { block: 4, label: 'Basalt', key: '4', start: 12 },
  { block: 7, label: 'Flip Pad', key: '5', start: 3 },
];

export const PLAYER = {
  radius: 0.3,
  height: 1.76,
  eye: 1.62,
  walkSpeed: 5.4,
  airAccel: 18,
  groundAccel: 44,
  friction: 9,
  jump: 8.6,
  gravity: 26,
  terminal: 44,
  reach: 6.5,
  stepUp: 0.65,
};

export const MAX_SHARDS = 6;
export const SHARD_SCORE = 100;
export const GEM_SCORE = 500;
export const VOID_Y_MIN = -24;
export const VOID_Y_MAX = 96;
export const INVENTORY_START = { 1: 24, 2: 16, 3: 24, 4: 12, 7: 3 };