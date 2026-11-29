// GRAVIFALL — configuration: world size, block catalogue, hotbar, tuning.
// Everything here is plain data so worldgen, meshing, the HUD and the rules
// all read one source of truth.

export const CHUNK_SIZE = 16;
export const WORLD_X = 96;
export const WORLD_Y = 80;
export const WORLD_Z = 96;
export const CENTER_X = 48;
export const CENTER_Z = 48;

// Block ids. 0-10 are terrain and world furniture, 11-18 the buildable set,
// 19 is water (drawn as a pool surface, never meshed), 20-21 are the extra
// flower kinds so meadows are not one colour.
export const BLOCK = Object.freeze({
  AIR: 0, TURF: 1, SOIL: 2, STONE: 3, BASALT: 4, AZUR: 5, EMBER: 6,
  FLIPPAD: 7, SUNSTONE: 8, CLOUDSTONE: 9, VOIDSTONE: 10,
  WOOD: 11, LEAVES: 12, SAND: 13, BRICK: 14, GLASS: 15, LANTERN: 16,
  SAPLING: 17, FLOWER: 18, WATER: 19, FLOWER_B: 20, FLOWER_C: 21,
});

// Atlas tile indices, in the order textures.js paints them.
export const T = Object.freeze({
  TURF_TOP: 0, TURF_SIDE: 1, SOIL: 2, STONE: 3, BASALT: 4, AZUR: 5,
  EMBER: 6, FLIP_TOP: 7, FLIP_SIDE: 8, SUNSTONE: 9, CLOUDSTONE: 10, VOIDSTONE: 11,
  WOOD: 12, LEAVES: 13, SAND: 14, BRICK: 15, GLASS: 16, LANTERN: 17,
  SAPLING: 18, FLOWER: 19, WATER: 20, FLOWER_B: 21, FLOWER_C: 22,
});

const all = (tile) => ({ top: tile, side: tile, bottom: tile });

export const BLOCK_DEFS = {
  0: { name: 'Air', solid: false, tiles: all(0), placeable: false, score: 0, drop: null, hardness: 0, color: '#cfe8ff' },
  1: { name: 'Turf', solid: true, tiles: { top: T.TURF_TOP, side: T.TURF_SIDE, bottom: T.SOIL }, placeable: true, score: 0, drop: 1, hardness: 0.5, color: '#5a8f3a' },
  2: { name: 'Soil', solid: true, tiles: all(T.SOIL), placeable: true, score: 0, drop: 2, hardness: 0.4, color: '#6f4d34' },
  3: { name: 'Stone', solid: true, tiles: all(T.STONE), placeable: true, score: 0, drop: 3, hardness: 1.0, color: '#7c8288' },
  4: { name: 'Basalt', solid: true, tiles: all(T.BASALT), placeable: true, score: 0, drop: 4, hardness: 1.2, color: '#3f4652' },
  5: { name: 'Azurite', solid: true, tiles: all(T.AZUR), placeable: false, score: 25, drop: null, hardness: 1.4, color: '#4ee3ff' },
  6: { name: 'Emberite', solid: true, tiles: all(T.EMBER), placeable: false, score: 25, drop: null, hardness: 1.4, color: '#ff7a3a' },
  7: { name: 'Flip Pad', solid: true, tiles: { top: T.FLIP_TOP, side: T.FLIP_SIDE, bottom: T.FLIP_SIDE }, placeable: true, score: 0, drop: 7, hardness: 0.8, color: '#c56bff' },
  8: { name: 'Sunstone', solid: true, tiles: all(T.SUNSTONE), placeable: false, score: 15, drop: null, hardness: 99, color: '#d9b06a' },
  9: { name: 'Cloudstone', solid: true, tiles: all(T.CLOUDSTONE), placeable: false, score: 0, drop: null, hardness: 99, color: '#cfd8e8' },
  10: { name: 'Voidstone', solid: true, tiles: all(T.VOIDSTONE), placeable: false, score: 0, drop: null, hardness: 99, color: '#1b1830' },
  11: { name: 'Wood', solid: true, tiles: all(T.WOOD), placeable: true, score: 0, drop: 11, hardness: 0.8, color: '#8b5a33' },
  12: { name: 'Leaves', solid: true, tiles: all(T.LEAVES), placeable: true, score: 0, drop: 12, hardness: 0.3, color: '#3f7a3a' },
  13: { name: 'Sand', solid: true, tiles: all(T.SAND), placeable: true, score: 0, drop: 13, hardness: 0.5, color: '#d9c27a' },
  14: { name: 'Brick', solid: true, tiles: all(T.BRICK), placeable: true, score: 0, drop: 14, hardness: 1.2, color: '#a0523a' },
  15: { name: 'Glass', solid: true, tiles: all(T.GLASS), placeable: true, score: 0, drop: 15, hardness: 0.6, color: '#9ecbff' },
  16: { name: 'Lantern', solid: true, tiles: all(T.LANTERN), placeable: true, score: 0, drop: 16, hardness: 0.9, color: '#ffb347' },
  17: { name: 'Sapling', solid: false, plant: true, tiles: all(T.SAPLING), placeable: true, score: 0, drop: 17, hardness: 0.2, color: '#4a9a3a' },
  18: { name: 'Flower', solid: false, plant: true, tiles: all(T.FLOWER), placeable: true, score: 0, drop: 18, hardness: 0.2, color: '#e85a8a' },
  19: { name: 'Water', solid: false, plant: false, tiles: all(T.WATER), placeable: false, score: 0, drop: null, hardness: 99, color: '#3fa8e8' },
  20: { name: 'Goldbloom', solid: false, plant: true, tiles: all(T.FLOWER_B), placeable: true, score: 0, drop: 20, hardness: 0.2, color: '#ffd23a' },
  21: { name: 'Violetbell', solid: false, plant: true, tiles: all(T.FLOWER_C), placeable: true, score: 0, drop: 21, hardness: 0.2, color: '#a97bff' },
};

// 12 slots: the palette a builder actually wants on a floating island.
export const HOTBAR = [
  { block: BLOCK.TURF, label: 'Turf', key: '1' },
  { block: BLOCK.SOIL, label: 'Soil', key: '2' },
  { block: BLOCK.STONE, label: 'Stone', key: '3' },
  { block: BLOCK.BASALT, label: 'Basalt', key: '4' },
  { block: BLOCK.FLIPPAD, label: 'Flip Pad', key: '5' },
  { block: BLOCK.WOOD, label: 'Wood', key: '6' },
  { block: BLOCK.LEAVES, label: 'Leaves', key: '7' },
  { block: BLOCK.SAND, label: 'Sand', key: '8' },
  { block: BLOCK.BRICK, label: 'Brick', key: '9' },
  { block: BLOCK.GLASS, label: 'Glass', key: '0' },
  { block: BLOCK.LANTERN, label: 'Lantern', key: '-' },
  { block: BLOCK.SAPLING, label: 'Sapling', key: '=' },
];

export const INVENTORY_START = {
  [BLOCK.TURF]: 24,
  [BLOCK.SOIL]: 16,
  [BLOCK.STONE]: 24,
  [BLOCK.BASALT]: 12,
  [BLOCK.FLIPPAD]: 3,
  [BLOCK.WOOD]: 8,
  [BLOCK.LEAVES]: 10,
  [BLOCK.SAND]: 12,
  [BLOCK.BRICK]: 8,
  [BLOCK.GLASS]: 6,
  [BLOCK.LANTERN]: 4,
  [BLOCK.SAPLING]: 4,
};

export const PLAYER = {
  radius: 0.3,
  height: 1.76,
  eye: 1.62,
  walkSpeed: 5.4,
  sprintScale: 1.5,
  airAccel: 18,
  groundAccel: 44,
  friction: 9,
  jump: 8.6,
  gravity: 26,
  terminal: 44,
  reach: 6.5,
  stepUp: 0.65,
  wadeScale: 0.62,
};

export const MAX_SHARDS = 6;
export const SHARD_SCORE = 100;
export const GEM_SCORE = 500;
export const EMBER_CORE_SCORE = 500;
export const EMBER_NEED = 4;
export const AZUR_NEED = 4;
export const EMBER_BONUS_SECONDS = 12;
export const EMBER_BONUS_SCALE = 1.6;

export const VOID_Y_MIN = -24;
export const VOID_Y_MAX = 96;

// One full day/night cycle, in seconds.
export const DAY_CYCLE = 240;

// Tree growth: sapling -> young after YOUNG_AFTER, -> mature YOUNG_AFTER+M...
export const TREE_STAGE_SECONDS = 55;

// Sky Temple: three Sun Cores hidden in the temple on the sky island.
export const MAX_SUN_CORES = 3;
export const SUN_CORE_SCORE = 150;
export const MASTER_SCORE_BONUS = 1000;

// Void Wisps: hostile floaters. Spawn cadence and speed scale with shards.
export const WISP_SCORE = 50;
export const WISP_HIT_SCORE = -100;
// Warn the player once wisps pile up beyond this count.
export const WISP_THREAT_WARN = 4;
