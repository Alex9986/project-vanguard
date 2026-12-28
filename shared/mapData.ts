import type { MapId, Team, Vec3 } from './types.ts';

export type BoxMaterialKind =
  | 'concrete'
  | 'metal_dark'
  | 'metal_panel'
  | 'crate_blue'
  | 'crate_orange'
  | 'glass_tactical'
  | 'hazard'
  | 'core_pillar'
  | 'floor_deck'
  | 'sandstone'
  | 'sand_plaster'
  | 'wood_crate';

export interface MapBox {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  mat: BoxMaterialKind;
  emissive?: number;
  rampDir?: '+x' | '-x' | '+z' | '-z';
}

export interface HardpointDef {
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  theme: 'night' | 'desert';
  boxes: MapBox[];
  hardpoints: HardpointDef[];
  spawns: Record<Team, Array<{ pos: Vec3; yaw: number }>>;
}

export const MAP_HALF_SIZE = 40; // 80m x 80m arena

const ORBITAL_HARDPOINTS: HardpointDef[] = [
  { name: 'ALPHA · 轨道核心广场', x: 0, y: 0, z: 0, radius: 6.5 },
  { name: 'BRAVO · 西侧数据机房', x: -22, y: 0, z: 0, radius: 6.0 },
  { name: 'CHARLIE · 东侧货运平台', x: 22, y: 0, z: 0, radius: 6.0 },
  { name: 'DELTA · 中央高架桥面', x: 0, y: 3.6, z: -12, radius: 5.5 },
];

const ORBITAL_SPAWNS: Record<Team, Array<{ pos: Vec3; yaw: number }>> = {
  blue: [
    { pos: { x: -10, y: 0, z: 33 }, yaw: 0 },
    { pos: { x: 0, y: 0, z: 34 }, yaw: 0 },
    { pos: { x: 10, y: 0, z: 33 }, yaw: 0 },
    { pos: { x: -20, y: 0, z: 30 }, yaw: 0.25 },
    { pos: { x: 20, y: 0, z: 30 }, yaw: -0.25 },
  ],
  red: [
    { pos: { x: -10, y: 0, z: -33 }, yaw: Math.PI },
    { pos: { x: 0, y: 0, z: -34 }, yaw: Math.PI },
    { pos: { x: 10, y: 0, z: -33 }, yaw: Math.PI },
    { pos: { x: -20, y: 0, z: -30 }, yaw: Math.PI - 0.25 },
    { pos: { x: 20, y: 0, z: -30 }, yaw: Math.PI + 0.25 },
  ],
};

const ORBITAL_BOXES: MapBox[] = [
  // 外围高墙
  { id: 'wall_n', x: 0, y: 5, z: -40.5, w: 82, h: 10, d: 1, mat: 'concrete' },
  { id: 'wall_s', x: 0, y: 5, z: 40.5, w: 82, h: 10, d: 1, mat: 'concrete' },
  { id: 'wall_w', x: -40.5, y: 5, z: 0, w: 1, h: 10, d: 82, mat: 'concrete' },
  { id: 'wall_e', x: 40.5, y: 5, z: 0, w: 1, h: 10, d: 82, mat: 'concrete' },

  // 中路：轨道发射核心广场
  { id: 'core_base', x: 0, y: 0.4, z: 0, w: 4.4, h: 0.8, d: 4.4, mat: 'hazard' },
  { id: 'core_pillar', x: 0, y: 6.5, z: 0, w: 2.6, h: 12.2, d: 2.6, mat: 'core_pillar', emissive: 0x00d8ff },
  { id: 'mid_cov_nw', x: -7.5, y: 0.65, z: -6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_ne', x: 7.5, y: 0.65, z: -6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_sw', x: -7.5, y: 0.65, z: 6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_se', x: 7.5, y: 0.65, z: 6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },

  // 双层高架桥
  { id: 'bridge_n', x: 0, y: 3.3, z: -12, w: 14, h: 0.6, d: 5, mat: 'floor_deck' },
  { id: 'bridge_n_p1', x: -6.4, y: 1.65, z: -12, w: 1.0, h: 3.3, d: 4.6, mat: 'metal_dark' },
  { id: 'bridge_n_p2', x: 6.4, y: 1.65, z: -12, w: 1.0, h: 3.3, d: 4.6, mat: 'metal_dark' },
  { id: 'bridge_n_rail', x: 0, y: 4.15, z: -9.7, w: 8.5, h: 1.1, d: 0.35, mat: 'glass_tactical' },
  { id: 'ramp_nw', x: -10.5, y: 1.8, z: -12, w: 7, h: 3.6, d: 3.6, mat: 'metal_dark', rampDir: '+x' },
  { id: 'ramp_ne', x: 10.5, y: 1.8, z: -12, w: 7, h: 3.6, d: 3.6, mat: 'metal_dark', rampDir: '-x' },

  { id: 'bridge_s', x: 0, y: 3.3, z: 12, w: 14, h: 0.6, d: 5, mat: 'floor_deck' },
  { id: 'bridge_s_p1', x: -6.4, y: 1.65, z: 12, w: 1.0, h: 3.3, d: 4.6, mat: 'metal_dark' },
  { id: 'bridge_s_p2', x: 6.4, y: 1.65, z: 12, w: 1.0, h: 3.3, d: 4.6, mat: 'metal_dark' },
  { id: 'bridge_s_rail', x: 0, y: 4.15, z: 9.7, w: 8.5, h: 1.1, d: 0.35, mat: 'glass_tactical' },
  { id: 'ramp_sw', x: -10.5, y: 1.8, z: 12, w: 7, h: 3.6, d: 3.6, mat: 'metal_dark', rampDir: '+x' },
  { id: 'ramp_se', x: 10.5, y: 1.8, z: 12, w: 7, h: 3.6, d: 3.6, mat: 'metal_dark', rampDir: '-x' },

  // 西侧数据机房
  { id: 'west_wall_in_n', x: -15, y: 2.6, z: -9, w: 1.0, h: 5.2, d: 9, mat: 'concrete' },
  { id: 'west_wall_in_s', x: -15, y: 2.6, z: 9, w: 1.0, h: 5.2, d: 9, mat: 'concrete' },
  { id: 'west_wall_out', x: -31, y: 2.6, z: 0, w: 1.0, h: 5.2, d: 24, mat: 'concrete' },
  { id: 'west_roof', x: -23, y: 5.4, z: 0, w: 17, h: 0.5, d: 26, mat: 'metal_dark' },
  { id: 'srv_1', x: -22, y: 1.4, z: -6.5, w: 2.4, h: 2.8, d: 1.4, mat: 'metal_panel', emissive: 0x16a3ff },
  { id: 'srv_2', x: -22, y: 1.4, z: 6.5, w: 2.4, h: 2.8, d: 1.4, mat: 'metal_panel', emissive: 0x16a3ff },
  { id: 'srv_3', x: -26.5, y: 1.4, z: 0, w: 1.6, h: 2.8, d: 4.5, mat: 'metal_dark' },
  { id: 'west_cov_mid', x: -19.5, y: 0.65, z: 0, w: 1.0, h: 1.3, d: 3.8, mat: 'hazard' },

  // 东侧货运平台
  { id: 'east_wall_in_n', x: 15, y: 2.2, z: -9.5, w: 1.0, h: 4.4, d: 8, mat: 'metal_dark' },
  { id: 'east_wall_in_s', x: 15, y: 2.2, z: 9.5, w: 1.0, h: 4.4, d: 8, mat: 'metal_dark' },
  { id: 'cont_1', x: 23, y: 1.45, z: -7.5, w: 3.2, h: 2.9, d: 7.2, mat: 'crate_orange' },
  { id: 'cont_2', x: 23, y: 1.45, z: 7.5, w: 3.2, h: 2.9, d: 7.2, mat: 'crate_blue' },
  { id: 'cont_3', x: 31, y: 1.45, z: 0, w: 3.2, h: 2.9, d: 9.0, mat: 'crate_orange' },
  { id: 'east_cov_1', x: 19.5, y: 0.65, z: 0, w: 1.1, h: 1.3, d: 4.0, mat: 'hazard' },
  { id: 'east_cov_2', x: 27.5, y: 0.65, z: -14, w: 3.6, h: 1.3, d: 1.2, mat: 'metal_panel' },
  { id: 'east_cov_3', x: 27.5, y: 0.65, z: 14, w: 3.6, h: 1.3, d: 1.2, mat: 'metal_panel' },

  // 出生点掩体
  { id: 'spawn_s_mid', x: 0, y: 1.6, z: 25, w: 10, h: 3.2, d: 1.2, mat: 'concrete' },
  { id: 'spawn_s_w', x: -16, y: 1.1, z: 24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
  { id: 'spawn_s_e', x: 16, y: 1.1, z: 24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
  { id: 'spawn_n_mid', x: 0, y: 1.6, z: -25, w: 10, h: 3.2, d: 1.2, mat: 'concrete' },
  { id: 'spawn_n_w', x: -16, y: 1.1, z: -24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
  { id: 'spawn_n_e', x: 16, y: 1.1, z: -24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
];

/**
 * 经典沙漠灰（DUST II）战术布局（80m x 80m 精炼还原）
 * - 南侧 (Z=+32): CT 警家（蓝方出生点）
 * - 北侧 (Z=-32): T 匪家（红方出生点）
 * - 东侧 (X=+22): A 大道、A 门、A 斜坡、A 平台（高台）、A 小道（Catwalk）
 * - 中路 (X=0): 中门狙击对穿缝、Xbox 跳箱
 * - 西侧 (X=-24): B 通隧道（带顶棚）、B 门、B 窗、B 包点
 */
const DUST2_HARDPOINTS: HardpointDef[] = [
  { name: 'A SITE · A 点平台', x: 24, y: 2.2, z: 18, radius: 6.2 },
  { name: 'MID · 中门广场', x: 0, y: 0, z: 2, radius: 6.0 },
  { name: 'B SITE · B 点包点', x: -26, y: 0, z: 20, radius: 6.5 },
  { name: 'A SHORT · A 小道高台', x: 10, y: 2.2, z: 6, radius: 5.5 },
];

const DUST2_SPAWNS: Record<Team, Array<{ pos: Vec3; yaw: number }>> = {
  blue: [
    // CT 警家（偏中南，快速协防 A/B 与中门）
    { pos: { x: -4, y: 0, z: 32 }, yaw: 0 },
    { pos: { x: 4, y: 0, z: 32 }, yaw: 0 },
    { pos: { x: 11, y: 0, z: 31 }, yaw: -0.2 },
    { pos: { x: -11, y: 0, z: 31 }, yaw: 0.2 },
    { pos: { x: 0, y: 0, z: 34 }, yaw: 0 },
  ],
  red: [
    // T 匪家（北侧，快速进攻 A 门、中路与 B 通）
    { pos: { x: -8, y: 0, z: -33 }, yaw: Math.PI },
    { pos: { x: 0, y: 0, z: -34 }, yaw: Math.PI },
    { pos: { x: 8, y: 0, z: -33 }, yaw: Math.PI },
    { pos: { x: -18, y: 0, z: -31 }, yaw: Math.PI - 0.2 },
    { pos: { x: 18, y: 0, z: -31 }, yaw: Math.PI + 0.2 },
  ],
};

const DUST2_BOXES: MapBox[] = [
  // ===== 外围沙漠砂岩城墙 =====
  { id: 'd2_wall_n', x: 0, y: 5.5, z: -40.5, w: 82, h: 11, d: 1, mat: 'sandstone' },
  { id: 'd2_wall_s', x: 0, y: 5.5, z: 40.5, w: 82, h: 11, d: 1, mat: 'sandstone' },
  { id: 'd2_wall_w', x: -40.5, y: 5.5, z: 0, w: 1, h: 11, d: 82, mat: 'sandstone' },
  { id: 'd2_wall_e', x: 40.5, y: 5.5, z: 0, w: 1, h: 11, d: 82, mat: 'sandstone' },

  // ===== 东侧：A 点高台 (A Site, y=2.2) + A 大道 + A 门 + A 小道 =====
  // A 平台主体
  { id: 'd2_a_plat', x: 25, y: 1.1, z: 20, w: 18, h: 2.2, d: 16, mat: 'sand_plaster' },
  // A 斜坡（从 A 大道北侧上 A 平台）
  { id: 'd2_a_ramp_long', x: 27, y: 1.1, z: 8, w: 8, h: 2.2, d: 8, mat: 'sandstone', rampDir: '+z' },
  // CT 警家上 A 平台斜坡（从西侧上来）
  { id: 'd2_a_ramp_ct', x: 13, y: 1.1, z: 23, w: 6, h: 2.2, d: 6, mat: 'sandstone', rampDir: '+x' },
  // A 平台经典军火木箱（双叠箱 + 掩体箱）
  { id: 'd2_a_crate1', x: 23, y: 3.1, z: 18, w: 2.2, h: 1.8, d: 2.2, mat: 'wood_crate' },
  { id: 'd2_a_crate2', x: 25.3, y: 2.95, z: 19.2, w: 1.8, h: 1.5, d: 1.8, mat: 'wood_crate' },
  { id: 'd2_a_crate3', x: 31, y: 3.0, z: 24, w: 2.4, h: 1.6, d: 2.4, mat: 'wood_crate' },
  // A 门建筑墙（北侧分隔 A 大道与匪家入口，留经典双开门洞）
  { id: 'd2_long_wall_l', x: 17.5, y: 3.2, z: -12, w: 11, h: 6.4, d: 1.6, mat: 'sandstone' },
  { id: 'd2_long_wall_r', x: 35.5, y: 3.2, z: -12, w: 9, h: 6.4, d: 1.6, mat: 'sandstone' },
  { id: 'd2_long_door_top', x: 27, y: 5.2, z: -12, w: 8.5, h: 2.4, d: 1.6, mat: 'sand_plaster' },
  // A 门屋左侧隔墙 + 经典 A 大蓝色大箱
  { id: 'd2_long_sep', x: 14, y: 3.2, z: -2, w: 1.6, h: 6.4, d: 18, mat: 'sandstone' },
  { id: 'd2_long_blue', x: 35.5, y: 1.4, z: -4, w: 3.2, h: 2.8, d: 6.4, mat: 'crate_blue' },
  // A 大拐角汽车/掩体箱
  { id: 'd2_long_car', x: 34, y: 0.9, z: 8, w: 3.8, h: 1.8, d: 2.2, mat: 'crate_orange' },

  // ===== A 小道（Catwalk / A Short 高台，连通中路与 A 点） =====
  { id: 'd2_cat_deck', x: 11, y: 1.1, z: 7, w: 6, h: 2.2, d: 16, mat: 'sand_plaster' },
  // 从中路走向 A 小道的斜坡楼梯
  { id: 'd2_cat_ramp', x: 11, y: 1.1, z: -4.5, w: 5.6, h: 2.2, d: 7, mat: 'sandstone', rampDir: '+z' },
  // A 小道转角掩体墙（护栏）
  { id: 'd2_cat_rail', x: 8.2, y: 2.75, z: 7, w: 0.6, h: 1.1, d: 12, mat: 'sandstone' },
  // A 小道连接 A 平台高架连桥
  { id: 'd2_cat_bridge', x: 15, y: 1.1, z: 14, w: 4, h: 2.2, d: 4.5, mat: 'sand_plaster' },

  // ===== 中路（Mid）+ 经典中门（Mid Doors 狙击对穿缝！） =====
  // 中路左侧建筑墙（隔离 B 通）
  { id: 'd2_mid_wall_w', x: -12, y: 3.4, z: 2, w: 1.8, h: 6.8, d: 26, mat: 'sandstone' },
  // 经典中门双扇重型木/铁门（中间留 1.4m 经典对狙缝隙！）
  { id: 'd2_mid_door_l', x: -5.8, y: 2.8, z: 12, w: 10.6, h: 5.6, d: 1.4, mat: 'sand_plaster' },
  { id: 'd2_mid_door_r', x: 5.8, y: 2.8, z: 12, w: 7.4, h: 5.6, d: 1.4, mat: 'sand_plaster' },
  { id: 'd2_mid_door_lintel', x: 0, y: 5.2, z: 12, w: 4.5, h: 1.6, d: 1.4, mat: 'sandstone' },
  // 经典中路 Xbox 跳箱（在木箱上可直接跳上 A 小道！）
  { id: 'd2_xbox', x: 4.5, y: 0.85, z: -5, w: 2.6, h: 1.7, d: 2.6, mat: 'wood_crate' },
  // 中路匪家方向防开局直瞄掩体墙（经典 T 狙击台）
  { id: 'd2_t_mid_cov', x: -2, y: 0.75, z: -22, w: 5.5, h: 1.5, d: 1.4, mat: 'sandstone' },
  { id: 'd2_mid_crate', x: -6.5, y: 0.8, z: -12, w: 2.4, h: 1.6, d: 2.4, mat: 'wood_crate' },

  // ===== 西侧：B 通隧道（带顶棚）+ B 包点 + B 门/B 窗 =====
  // B 洞室内隧道（Z=-20 到 Z=+4）
  { id: 'd2_btun_wall_w', x: -34, y: 3.0, z: -8, w: 1.6, h: 6.0, d: 24, mat: 'sandstone' },
  { id: 'd2_btun_wall_e', x: -19, y: 3.0, z: -10, w: 1.6, h: 6.0, d: 20, mat: 'sandstone' },
  { id: 'd2_btun_roof', x: -26.5, y: 5.8, z: -9, w: 16.5, h: 0.6, d: 22, mat: 'sand_plaster' },
  { id: 'd2_btun_pillar', x: -26.5, y: 2.8, z: -8, w: 2.4, h: 5.6, d: 2.4, mat: 'sandstone' },
  // B 包点东侧围墙（留 B 门与可翻越 B 窗！）
  { id: 'd2_b_wall_s', x: -14.5, y: 3.0, z: 27, w: 1.6, h: 6.0, d: 12, mat: 'sandstone' },
  { id: 'd2_b_wall_n', x: -14.5, y: 3.0, z: 12, w: 1.6, h: 6.0, d: 9, mat: 'sandstone' },
  // B 窗矮台（可跳跃进出 B 点）
  { id: 'd2_b_window_sill', x: -14.5, y: 0.65, z: 18.8, w: 1.6, h: 1.3, d: 4.6, mat: 'sand_plaster' },
  // B 包点内部经典双层木箱与高台掩体
  { id: 'd2_b_crate1', x: -26, y: 0.95, z: 20, w: 2.8, h: 1.9, d: 2.8, mat: 'wood_crate' },
  { id: 'd2_b_crate2', x: -29.2, y: 0.85, z: 21.2, w: 2.2, h: 1.7, d: 2.2, mat: 'wood_crate' },
  { id: 'd2_b_crate3', x: -34, y: 1.2, z: 28, w: 3.2, h: 2.4, d: 3.2, mat: 'wood_crate' },
  { id: 'd2_b_car', x: -35, y: 0.9, z: 12, w: 2.6, h: 1.8, d: 4.5, mat: 'crate_orange' },

  // ===== CT 警家掩体与箱子 =====
  { id: 'd2_ct_crate1', x: 0, y: 0.95, z: 24, w: 4.2, h: 1.9, d: 2.2, mat: 'wood_crate' },
  { id: 'd2_ct_crate2', x: -9, y: 1.1, z: 26, w: 2.6, h: 2.2, d: 2.6, mat: 'wood_crate' },
];

export const MAPS: Record<MapId, MapDefinition> = {
  orbital: {
    id: 'orbital',
    name: 'ORBITAL OUTPOST · 轨道前哨',
    subtitle: '80×80m 近未来夜战双层工业基地',
    theme: 'night',
    boxes: ORBITAL_BOXES,
    hardpoints: ORBITAL_HARDPOINTS,
    spawns: ORBITAL_SPAWNS,
  },
  dust2: {
    id: 'dust2',
    name: 'DUST II · 经典沙漠灰',
    subtitle: '烈日砂岩 · A大/A小/中门对狙/B通经典还原',
    theme: 'desert',
    boxes: DUST2_BOXES,
    hardpoints: DUST2_HARDPOINTS,
    spawns: DUST2_SPAWNS,
  },
};

export function getMapDef(mapId: MapId = 'orbital'): MapDefinition {
  return MAPS[mapId] || MAPS.orbital;
}

/**
 * 射线与当前地图 AABB 相交检测（返回精确交点与表面法线）
 */
export function raycastMap(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  mapId: MapId = 'orbital'
): { hit: boolean; dist: number; point: Vec3; normal: Vec3; boxId?: string } {
  const boxes = getMapDef(mapId).boxes;
  let closest = maxDist;
  let hitBoxId: string | undefined;
  let hitNormal: Vec3 = { x: 0, y: 1, z: 0 };

  if (dir.y < -1e-5 && origin.y > 0) {
    const tFloor = -origin.y / dir.y;
    if (tFloor > 0 && tFloor < closest) {
      closest = tFloor;
      hitBoxId = 'floor';
      hitNormal = { x: 0, y: 1, z: 0 };
    }
  }

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const minX = b.x - b.w * 0.5;
    const maxX = b.x + b.w * 0.5;
    const minY = b.y - b.h * 0.5;
    const maxY = b.y + b.h * 0.5;
    const minZ = b.z - b.d * 0.5;
    const maxZ = b.z + b.d * 0.5;

    let tmin = 0;
    let tmax = closest;
    let nx = 0;
    let ny = 0;
    let nz = 0;

    if (Math.abs(dir.x) < 1e-8) {
      if (origin.x < minX || origin.x > maxX) continue;
    } else {
      const inv = 1 / dir.x;
      let t1 = (minX - origin.x) * inv;
      let t2 = (maxX - origin.x) * inv;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        nx = sign;
        ny = 0;
        nz = 0;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dir.y) < 1e-8) {
      if (origin.y < minY || origin.y > maxY) continue;
    } else {
      const inv = 1 / dir.y;
      let t1 = (minY - origin.y) * inv;
      let t2 = (maxY - origin.y) * inv;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        nx = 0;
        ny = sign;
        nz = 0;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dir.z) < 1e-8) {
      if (origin.z < minZ || origin.z > maxZ) continue;
    } else {
      const inv = 1 / dir.z;
      let t1 = (minZ - origin.z) * inv;
      let t2 = (maxZ - origin.z) * inv;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        nx = 0;
        ny = 0;
        nz = sign;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0 && tmin < closest) {
      closest = tmin;
      hitBoxId = b.id;
      hitNormal = { x: nx, y: ny, z: nz };
    }
  }

  return {
    hit: hitBoxId !== undefined,
    dist: closest,
    point: {
      x: origin.x + dir.x * closest,
      y: origin.y + dir.y * closest,
      z: origin.z + dir.z * closest,
    },
    normal: hitNormal,
    boxId: hitBoxId,
  };
}
