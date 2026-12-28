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
  | 'wood_crate'
  | 'wood_door';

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
  halfSize: number;
  boxes: MapBox[];
  hardpoints: HardpointDef[];
  spawns: Record<Team, Array<{ pos: Vec3; yaw: number }>>;
}

export const MAP_HALF_SIZE = 40; // fallback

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
  { id: 'wall_n', x: 0, y: 5, z: -40.5, w: 82, h: 10, d: 1, mat: 'concrete' },
  { id: 'wall_s', x: 0, y: 5, z: 40.5, w: 82, h: 10, d: 1, mat: 'concrete' },
  { id: 'wall_w', x: -40.5, y: 5, z: 0, w: 1, h: 10, d: 82, mat: 'concrete' },
  { id: 'wall_e', x: 40.5, y: 5, z: 0, w: 1, h: 10, d: 82, mat: 'concrete' },

  { id: 'core_base', x: 0, y: 0.4, z: 0, w: 4.4, h: 0.8, d: 4.4, mat: 'hazard' },
  { id: 'core_pillar', x: 0, y: 6.5, z: 0, w: 2.6, h: 12.2, d: 2.6, mat: 'core_pillar', emissive: 0x00d8ff },
  { id: 'mid_cov_nw', x: -7.5, y: 0.65, z: -6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_ne', x: 7.5, y: 0.65, z: -6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_sw', x: -7.5, y: 0.65, z: 6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_se', x: 7.5, y: 0.65, z: 6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },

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

  { id: 'west_wall_in_n', x: -15, y: 2.6, z: -9, w: 1.0, h: 5.2, d: 9, mat: 'concrete' },
  { id: 'west_wall_in_s', x: -15, y: 2.6, z: 9, w: 1.0, h: 5.2, d: 9, mat: 'concrete' },
  { id: 'west_wall_out', x: -31, y: 2.6, z: 0, w: 1.0, h: 5.2, d: 24, mat: 'concrete' },
  { id: 'west_roof', x: -23, y: 5.4, z: 0, w: 17, h: 0.5, d: 26, mat: 'metal_dark' },
  { id: 'srv_1', x: -22, y: 1.4, z: -6.5, w: 2.4, h: 2.8, d: 1.4, mat: 'metal_panel', emissive: 0x16a3ff },
  { id: 'srv_2', x: -22, y: 1.4, z: 6.5, w: 2.4, h: 2.8, d: 1.4, mat: 'metal_panel', emissive: 0x16a3ff },
  { id: 'srv_3', x: -26.5, y: 1.4, z: 0, w: 1.6, h: 2.8, d: 4.5, mat: 'metal_dark' },
  { id: 'west_cov_mid', x: -19.5, y: 0.65, z: 0, w: 1.0, h: 1.3, d: 3.8, mat: 'hazard' },

  { id: 'east_wall_in_n', x: 15, y: 2.2, z: -9.5, w: 1.0, h: 4.4, d: 8, mat: 'metal_dark' },
  { id: 'east_wall_in_s', x: 15, y: 2.2, z: 9.5, w: 1.0, h: 4.4, d: 8, mat: 'metal_dark' },
  { id: 'cont_1', x: 23, y: 1.45, z: -7.5, w: 3.2, h: 2.9, d: 7.2, mat: 'crate_orange' },
  { id: 'cont_2', x: 23, y: 1.45, z: 7.5, w: 3.2, h: 2.9, d: 7.2, mat: 'crate_blue' },
  { id: 'cont_3', x: 31, y: 1.45, z: 0, w: 3.2, h: 2.9, d: 9.0, mat: 'crate_orange' },
  { id: 'east_cov_1', x: 19.5, y: 0.65, z: 0, w: 1.1, h: 1.3, d: 4.0, mat: 'hazard' },
  { id: 'east_cov_2', x: 27.5, y: 0.65, z: -14, w: 3.6, h: 1.3, d: 1.2, mat: 'metal_panel' },
  { id: 'east_cov_3', x: 27.5, y: 0.65, z: 14, w: 3.6, h: 1.3, d: 1.2, mat: 'metal_panel' },

  { id: 'spawn_s_mid', x: 0, y: 1.6, z: 25, w: 10, h: 3.2, d: 1.2, mat: 'concrete' },
  { id: 'spawn_s_w', x: -16, y: 1.1, z: 24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
  { id: 'spawn_s_e', x: 16, y: 1.1, z: 24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
  { id: 'spawn_n_mid', x: 0, y: 1.6, z: -25, w: 10, h: 3.2, d: 1.2, mat: 'concrete' },
  { id: 'spawn_n_w', x: -16, y: 1.1, z: -24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
  { id: 'spawn_n_e', x: 16, y: 1.1, z: -24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
];

/**
 * ============================================================================
 * CS 经典沙漠灰 (de_dust2) 1:1 比例拓扑复刻 (104m × 104m)
 * 严格对齐官方 Radar 俯视图方位：
 *   北 (-Z): A点 (东北) / CT 警家地道 (中北) / B点 (西北)
 *   中 (0):  A大道 + 大坑 + A门房 (东) / A小道 Catwalk + 中门 + Xbox (中) / 上B洞 + 下B洞 (西)
 *   南 (+Z): T 匪家高台 + 自杀道 Suicide + B洞外广场 + A门外
 * ============================================================================
 */
const DUST2_HARDPOINTS: HardpointDef[] = [
  { name: 'A SITE · A 点平台', x: 30, y: 3.2, z: -34, radius: 6.5 },
  { name: 'B SITE · B 点包点', x: -34, y: 1.2, z: -34, radius: 6.5 },
  { name: 'MID · 中门广场', x: -6, y: 0, z: -18, radius: 5.8 },
  { name: 'A SHORT · A 小道高台', x: 11, y: 3.2, z: -14, radius: 5.5 },
];

const DUST2_SPAWNS: Record<Team, Array<{ pos: Vec3; yaw: number }>> = {
  // CT 警家 (蓝方)：位于 A 小道正下方的经典 CT Spawn 地道区，朝南面向中门与 A 斜坡
  blue: [
    { pos: { x: 8, y: 0, z: -32 }, yaw: Math.PI },
    { pos: { x: 13, y: 0, z: -34 }, yaw: Math.PI },
    { pos: { x: 4, y: 0, z: -35 }, yaw: Math.PI },
    { pos: { x: 16, y: 0, z: -30 }, yaw: Math.PI + 0.3 },
    { pos: { x: 1, y: 0, z: -31 }, yaw: Math.PI - 0.3 },
  ],
  // T 匪家 (红方)：位于南侧高台 (y=3.2)，朝北 (-Z) 直接面向自杀道与中门缝！
  red: [
    { pos: { x: -6, y: 3.2, z: 43 }, yaw: 0 },
    { pos: { x: 0, y: 3.2, z: 44 }, yaw: 0 },
    { pos: { x: 6, y: 3.2, z: 43 }, yaw: 0 },
    { pos: { x: -12, y: 3.2, z: 42 }, yaw: 0.2 },
    { pos: { x: 12, y: 3.2, z: 42 }, yaw: -0.2 },
  ],
};

const DUST2_BOXES: MapBox[] = [
  // ===== 外围沙漠砂岩高墙 (104m x 104m) =====
  { id: 'd2_bnd_n', x: 0, y: 6.5, z: -52.5, w: 106, h: 13, d: 1, mat: 'sandstone' },
  { id: 'd2_bnd_s', x: 0, y: 6.5, z: 52.5, w: 106, h: 13, d: 1, mat: 'sandstone' },
  { id: 'd2_bnd_w', x: -52.5, y: 6.5, z: 0, w: 1, h: 13, d: 106, mat: 'sandstone' },
  { id: 'd2_bnd_e', x: 52.5, y: 6.5, z: 0, w: 1, h: 13, d: 106, mat: 'sandstone' },

  // =========================================================================
  // 1. 南侧：T 匪家高台 (T Spawn, y=3.2) + 自杀道 (Suicide) + T 斜坡
  // =========================================================================
  // T 匪家高台主体
  { id: 'd2_t_plat', x: 0, y: 1.6, z: 44, w: 40, h: 3.2, d: 16, mat: 'sand_plaster' },
  // 匪家狙击台前侧矮护墙（留出中间狙击口看中门！）
  { id: 'd2_t_wall_l', x: -15, y: 4.1, z: 36.4, w: 10, h: 1.8, d: 1.0, mat: 'sandstone' },
  { id: 'd2_t_wall_r', x: 12, y: 4.1, z: 36.4, w: 16, h: 1.8, d: 1.0, mat: 'sandstone' },
  // T 匪家往西去 B 洞外广场的宽斜坡 (T Ramp)
  { id: 'd2_t_ramp_w', x: -24, y: 1.6, z: 42, w: 8, h: 3.2, d: 10, mat: 'sandstone', rampDir: '+x' },
  // T 匪家往东去 A 门外广场的斜坡 (Outside Long)
  { id: 'd2_t_ramp_e', x: 24, y: 1.6, z: 42, w: 8, h: 3.2, d: 10, mat: 'sandstone', rampDir: '-x' },
  // 自杀道 (Suicide) 两侧高墙（形成经典狭长狙击槽，直通上中路）
  { id: 'd2_sui_w', x: -9.5, y: 3.6, z: 27, w: 1.6, h: 7.2, d: 18, mat: 'sandstone' },
  { id: 'd2_sui_e', x: -1.5, y: 3.6, z: 27, w: 1.6, h: 7.2, d: 18, mat: 'sandstone' },
  // 自杀道斜坡（从 T 高台直降到上中路 y=2.0）
  { id: 'd2_sui_ramp', x: -5.5, y: 1.4, z: 30, w: 6.4, h: 2.8, d: 12, mat: 'sand_plaster', rampDir: '+z' },

  // =========================================================================
  // 2. 西南 & 西侧：B 洞外广场 + 上 B 洞 (Upper Tunnels) + 下 B 洞 (Lower Tunnels)
  // =========================================================================
  // B 洞外广场高台 (y=1.2) 与斜坡
  { id: 'd2_out_tun_floor', x: -38, y: 0.6, z: 24, w: 26, h: 1.2, d: 24, mat: 'sand_plaster' },
  { id: 'd2_out_tun_ramp', x: -38, y: 0.6, z: 39, w: 14, h: 1.2, d: 6, mat: 'sandstone', rampDir: '-z' },
  // B 洞外经典木箱掩体
  { id: 'd2_out_tun_box', x: -32, y: 2.0, z: 26, w: 2.6, h: 1.6, d: 2.6, mat: 'wood_crate' },

  // 上 B 洞室内隧道 (Upper B Tunnels: X=-48..-28, Z=-18..+12, 地面 y=1.2, 带顶棚!)
  { id: 'd2_utun_floor', x: -38, y: 0.6, z: -3, w: 20, h: 1.2, d: 30, mat: 'sand_plaster' },
  { id: 'd2_utun_roof', x: -38, y: 6.4, z: -3, w: 22, h: 0.8, d: 30, mat: 'sand_plaster' },
  { id: 'd2_utun_wall_w', x: -48.5, y: 3.6, z: -3, w: 1.6, h: 6.0, d: 30, mat: 'sandstone' },
  // 上 B 洞东墙（南北两段，中间 Z=-8..+2 留出通往下 B 洞的入口！）
  { id: 'd2_utun_wall_en', x: -27.5, y: 3.6, z: -13, w: 1.6, h: 6.0, d: 10, mat: 'sandstone' },
  { id: 'd2_utun_wall_es', x: -27.5, y: 3.6, z: 7, w: 1.6, h: 6.0, d: 10, mat: 'sandstone' },
  // 上 B 洞中央立柱与木箱
  { id: 'd2_utun_pillar', x: -38, y: 3.6, z: -4, w: 2.8, h: 5.2, d: 2.8, mat: 'sandstone' },
  { id: 'd2_utun_box', x: -44, y: 2.0, z: 4, w: 2.4, h: 1.6, d: 2.4, mat: 'wood_crate' },

  // 下 B 洞 (Lower Tunnels: 从上 B 洞东口一路下坡到中路 y=0!)
  { id: 'd2_ltun_ramp', x: -21, y: 0.6, z: -3, w: 11, h: 1.2, d: 8.5, mat: 'sandstone', rampDir: '-x' },
  { id: 'd2_ltun_roof', x: -21, y: 5.8, z: -3, w: 12, h: 0.8, d: 10, mat: 'sand_plaster' },
  { id: 'd2_ltun_wall_n', x: -21, y: 3.0, z: -8.2, w: 12, h: 6.0, d: 1.2, mat: 'sandstone' },
  { id: 'd2_ltun_wall_s', x: -21, y: 3.0, z: 2.2, w: 12, h: 6.0, d: 1.2, mat: 'sandstone' },

  // =========================================================================
  // 3. 西北角：B 包点 (Bombsite B) + B 门 (B Doors) + 可跳 B 窗 (B Window)
  // =========================================================================
  // B 包点地面与西侧 B 平台高台 (y=1.2)
  { id: 'd2_b_floor', x: -36, y: 0.6, z: -34, w: 28, h: 1.2, d: 32, mat: 'sand_plaster' },
  { id: 'd2_b_plat', x: -45, y: 1.8, z: -38, w: 10, h: 1.2, d: 18, mat: 'sandstone' },
  { id: 'd2_b_plat_ramp', x: -38, y: 1.8, z: -42, w: 4, h: 1.2, d: 6, mat: 'sandstone', rampDir: '-x' },
  // B 点经典掩体：狗洞大木箱、双层箱、B 车位 (Car)
  { id: 'd2_b_bigbox', x: -35, y: 2.4, z: -35, w: 3.2, h: 2.4, d: 3.2, mat: 'wood_crate' },
  { id: 'd2_b_dblbox', x: -31, y: 2.0, z: -33, w: 2.2, h: 1.6, d: 2.2, mat: 'wood_crate' },
  { id: 'd2_b_car', x: -45, y: 2.0, z: -24, w: 3.0, h: 1.6, d: 5.2, mat: 'crate_orange' },
  { id: 'd2_b_backbox', x: -45, y: 3.2, z: -45, w: 2.6, h: 1.6, d: 2.6, mat: 'wood_crate' },
  // B 点东侧围墙（X = -21.5）：留出经典 B 门 (Z=-28..-23) 和 B 窗 (Z=-37..-33)！
  { id: 'd2_b_wall_s', x: -21.5, y: 3.6, z: -19, w: 1.6, h: 7.2, d: 8, mat: 'sandstone' },
  { id: 'd2_b_wall_mid', x: -21.5, y: 3.6, z: -30.5, w: 1.6, h: 7.2, d: 5, mat: 'sandstone' },
  { id: 'd2_b_wall_n', x: -21.5, y: 3.6, z: -44.5, w: 1.6, h: 7.2, d: 15, mat: 'sandstone' },
  // B 门经典棕色双开木门叶
  { id: 'd2_b_door_l', x: -21.5, y: 2.2, z: -23.6, w: 0.4, h: 3.6, d: 1.8, mat: 'wood_door' },
  { id: 'd2_b_door_r', x: -21.5, y: 2.2, z: -27.4, w: 0.4, h: 3.6, d: 1.8, mat: 'wood_door' },
  // B 窗窗台（高 1.2m，从 B 点或 CT Mid 均可助跑跳跃翻越！）
  { id: 'd2_b_win_sill', x: -21.5, y: 1.1, z: -35, w: 1.6, h: 2.2, d: 4.2, mat: 'sand_plaster' },
  { id: 'd2_b_win_top', x: -21.5, y: 5.8, z: -35, w: 1.6, h: 2.8, d: 4.2, mat: 'sandstone' },
  // CT Mid 进 B 门的斜坡 (y=0 -> y=1.2)
  { id: 'd2_b_door_ramp', x: -18, y: 0.6, z: -25.5, w: 5.4, h: 1.2, d: 6.5, mat: 'sandstone', rampDir: '-x' },
  // B 窗外侧跳箱（方便从 CT Mid 跳进 B 窗）
  { id: 'd2_b_win_box', x: -19.2, y: 0.6, z: -35, w: 2.2, h: 1.2, d: 2.6, mat: 'wood_crate' },

  // =========================================================================
  // 4. 中路 (Mid) + 经典中门 (Mid Doors 狙击对穿缝!) + Xbox 跳箱
  // =========================================================================
  // 上中路 (Top Mid) 高地与向北一路下坡至中门的斜坡
  { id: 'd2_topmid_plat', x: -4, y: 1.0, z: 16, w: 22, h: 2.0, d: 14, mat: 'sand_plaster' },
  { id: 'd2_mid_slope', x: -5, y: 1.0, z: 1, w: 18, h: 2.0, d: 16, mat: 'sand_plaster', rampDir: '+z' },
  // 中路西侧隔墙（下 B 洞以北至中门）
  { id: 'd2_mid_wall_w', x: -15, y: 3.6, z: -13, w: 1.8, h: 7.2, d: 10, mat: 'sandstone' },
  // 经典中门 (Mid Doors: Z=-20)：两扇厚重木门，中间留 1.4m 狙击对穿缝！
  { id: 'd2_mdoor_wall_l', x: -13, y: 3.6, z: -20, w: 6, h: 7.2, d: 1.6, mat: 'sandstone' },
  { id: 'd2_mdoor_wall_r', x: 2.5, y: 3.6, z: -20, w: 9, h: 7.2, d: 1.6, mat: 'sandstone' },
  { id: 'd2_mdoor_leaf_l', x: -8.3, y: 2.1, z: -20, w: 3.2, h: 4.2, d: 0.45, mat: 'wood_door' },
  { id: 'd2_mdoor_leaf_r', x: -3.7, y: 2.1, z: -20, w: 3.2, h: 4.2, d: 0.45, mat: 'wood_door' },
  { id: 'd2_mdoor_top', x: -6, y: 5.6, z: -20, w: 8.5, h: 3.2, d: 1.6, mat: 'sandstone' },
  // 经典中路 Xbox 跳箱（跳上 Xbox 可直接跳上 A 小道 Catwalk！）
  { id: 'd2_xbox', x: 3.8, y: 0.85, z: -12, w: 2.6, h: 1.7, d: 2.6, mat: 'wood_crate' },
  // 上中路木箱掩体
  { id: 'd2_topmid_box', x: 1, y: 2.8, z: 14, w: 2.4, h: 1.6, d: 2.4, mat: 'wood_crate' },

  // =========================================================================
  // 5. A 小道 (Catwalk / A Short) + 正下方 CT 警家地道 (CT Spawn Underpass!)
  // =========================================================================
  // A 小道南段（从上中路经斜坡上到 y=2.8）
  { id: 'd2_cat_ramp_s', x: 11, y: 1.4, z: 12, w: 6, h: 2.8, d: 10, mat: 'sandstone', rampDir: '-z' },
  { id: 'd2_cat_walk_s', x: 11, y: 1.4, z: -5, w: 7, h: 2.8, d: 24, mat: 'sand_plaster' },
  // A 小道西侧护栏墙（可探头看中路与中门）
  { id: 'd2_cat_rail', x: 7.8, y: 3.35, z: -8, w: 0.6, h: 1.1, d: 14, mat: 'sandstone' },
  // A 小道北段高架桥面（底面 y=2.6，顶面 y=3.2 —— 正下方留 2.6m 净高给 CT 警家穿行！）
  { id: 'd2_cat_bridge', x: 11, y: 2.9, z: -26, w: 8, h: 0.6, d: 18, mat: 'sand_plaster' },
  // A 小道高架桥东西护墙
  { id: 'd2_cat_br_w', x: 7.2, y: 3.7, z: -26, w: 0.6, h: 1.2, d: 18, mat: 'sandstone' },
  // A 小道短梯出口连向 A 平台 (A Short -> A Site)
  { id: 'd2_cat_to_a', x: 18, y: 2.9, z: -32, w: 7, h: 0.6, d: 8, mat: 'sand_plaster' },
  // CT 警家内侧掩体木箱（地道旁）
  { id: 'd2_ct_box1', x: 1, y: 0.9, z: -38, w: 2.6, h: 1.8, d: 2.6, mat: 'wood_crate' },
  { id: 'd2_ct_box2', x: -8, y: 0.9, z: -34, w: 2.4, h: 1.8, d: 2.4, mat: 'wood_crate' },

  // =========================================================================
  // 6. 东北角：A 包点 (Bombsite A, y=3.2) + A 斜坡 + A 大道 + 大坑 Pit + A 门蓝门房
  // =========================================================================
  // A 包点主体高台 (y=3.2)
  { id: 'd2_a_site', x: 34, y: 1.6, z: -36, w: 26, h: 3.2, d: 20, mat: 'sand_plaster' },
  // A 点经典双木箱（Default Box + Triple Box）与 Goose 鹅位墙角
  { id: 'd2_a_defbox', x: 31, y: 4.1, z: -35, w: 2.4, h: 1.8, d: 2.4, mat: 'wood_crate' },
  { id: 'd2_a_tribox1', x: 33.6, y: 3.95, z: -33.5, w: 2.0, h: 1.5, d: 2.0, mat: 'wood_crate' },
  { id: 'd2_a_tribox2', x: 38, y: 4.1, z: -41, w: 2.6, h: 1.8, d: 2.6, mat: 'wood_crate' },
  // A 斜坡（从 A 大道 y=0 一路上坡到 A 点高台 y=3.2！）
  { id: 'd2_a_ramp', x: 36, y: 1.6, z: -19, w: 12, h: 3.2, d: 14, mat: 'sandstone', rampDir: '-z' },
  // CT 警家东侧通往 A 斜坡底部的过道墙
  { id: 'd2_a_ct_wall', x: 22, y: 3.6, z: -21, w: 2.0, h: 7.2, d: 10, mat: 'sandstone' },
  // A 大道西侧长高墙（隔离 A 大道与 A 小道/中路）
  { id: 'd2_along_wall_w', x: 21, y: 4.0, z: 2, w: 2.0, h: 8.0, d: 34, mat: 'sandstone' },
  // A 大车位掩体 (A Long Car)
  { id: 'd2_along_car', x: 47, y: 0.9, z: -16, w: 3.4, h: 1.8, d: 5.4, mat: 'crate_orange' },
  // A 大经典蓝箱 (Blue Container)
  { id: 'd2_along_blue', x: 25, y: 1.4, z: 10, w: 3.2, h: 2.8, d: 6.4, mat: 'crate_blue' },
  // A 大经典大坑 (Pit) 两侧掩体斜坡台（提供绝佳卡头位）
  { id: 'd2_pit_lip', x: 44, y: 0.65, z: 16, w: 10, h: 1.3, d: 1.8, mat: 'sandstone' },
  { id: 'd2_pit_ramp', x: 44, y: 0.65, z: 20, w: 10, h: 1.3, d: 6, mat: 'sand_plaster', rampDir: '-z' },

  // A 门独立双门房 (Long Doors / Blue Doors: X=20..36, Z=22..34, 带顶棚!)
  { id: 'd2_ldoor_roof', x: 28, y: 6.0, z: 28, w: 16, h: 0.8, d: 12, mat: 'sand_plaster' },
  { id: 'd2_ldoor_wall_n', x: 26, y: 3.0, z: 22, w: 10, h: 6.0, d: 1.4, mat: 'sandstone' },
  { id: 'd2_ldoor_wall_s', x: 28, y: 3.0, z: 34, w: 16, h: 6.0, d: 1.4, mat: 'sandstone' },
  // A 门出口经典蓝门门叶（朝向 A 大道）
  { id: 'd2_ldoor_blue_l', x: 35.5, y: 2.0, z: 24.5, w: 0.45, h: 4.0, d: 2.4, mat: 'crate_blue' },
  { id: 'd2_ldoor_blue_r', x: 35.5, y: 2.0, z: 31.2, w: 0.45, h: 4.0, d: 2.4, mat: 'crate_blue' },
  // A 门外入口木箱掩体
  { id: 'd2_ldoor_outbox', x: 16, y: 0.9, z: 28, w: 2.4, h: 1.8, d: 2.4, mat: 'wood_crate' },
];

export const MAPS: Record<MapId, MapDefinition> = {
  orbital: {
    id: 'orbital',
    name: 'ORBITAL OUTPOST · 轨道前哨',
    subtitle: '80×80m 近未来夜战双层工业基地',
    theme: 'night',
    halfSize: 40,
    boxes: ORBITAL_BOXES,
    hardpoints: ORBITAL_HARDPOINTS,
    spawns: ORBITAL_SPAWNS,
  },
  dust2: {
    id: 'dust2',
    name: 'de_dust2 · 经典沙漠灰',
    subtitle: '104×104m CS 1:1 复刻 · T高台狙中门/CT地道/A大坑/A小/上下B洞',
    theme: 'desert',
    halfSize: 52,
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
