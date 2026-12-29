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
  | 'snow_rock'
  | 'arctic_wall'
  | 'ice_block'
  | 'cyber_wall'
  | 'neon_pink'
  | 'neon_cyan';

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
  theme: 'night' | 'arctic' | 'cyber';
  halfSize: number;
  boxes: MapBox[];
  hardpoints: HardpointDef[];
  payloadPath: Vec3[];
  spawns: Record<Team, Array<{ pos: Vec3; yaw: number }>>;
}

export const MAP_HALF_SIZE = 40;

// ============================================================================
// 地图 1: FROSTBITE BASE · 极地科考要塞 (168m × 168m, halfSize = 84)
// 特色：冰雪白天、中央巨型雷达高台(y=4.2)与地底供暖隧道、西侧60m室内机库、东侧85m冰脊狙击线
// ============================================================================
const FROSTBITE_HARDPOINTS: HardpointDef[] = [
  { name: 'ALPHA · 中央雷达穹顶', x: 0, y: 4.2, z: 0, radius: 8.0 },
  { name: 'BRAVO · 西侧极地机库', x: -50, y: 0, z: 0, radius: 7.5 },
  { name: 'CHARLIE · 东侧冰脊哨塔', x: 50, y: 0, z: 0, radius: 7.5 },
  { name: 'DELTA · 地下供暖枢纽', x: 0, y: 0, z: 0, radius: 6.5 },
];

const FROSTBITE_SPAWNS: Record<Team, Array<{ pos: Vec3; yaw: number }>> = {
  blue: [
    { pos: { x: -16, y: 0, z: 70 }, yaw: 0 },
    { pos: { x: 0, y: 0, z: 72 }, yaw: 0 },
    { pos: { x: 16, y: 0, z: 70 }, yaw: 0 },
    { pos: { x: -34, y: 0, z: 66 }, yaw: 0.25 },
    { pos: { x: 34, y: 0, z: 66 }, yaw: -0.25 },
  ],
  red: [
    { pos: { x: -16, y: 0, z: -70 }, yaw: Math.PI },
    { pos: { x: 0, y: 0, z: -72 }, yaw: Math.PI },
    { pos: { x: 16, y: 0, z: -70 }, yaw: Math.PI },
    { pos: { x: -34, y: 0, z: -66 }, yaw: Math.PI - 0.25 },
    { pos: { x: 34, y: 0, z: -66 }, yaw: Math.PI + 0.25 },
  ],
};

const FROSTBITE_BOXES: MapBox[] = [
  // 外围极地防风墙 (168m × 168m)
  { id: 'fb_bnd_n', x: 0, y: 8, z: -84.5, w: 170, h: 16, d: 1.4, mat: 'arctic_wall' },
  { id: 'fb_bnd_s', x: 0, y: 8, z: 84.5, w: 170, h: 16, d: 1.4, mat: 'arctic_wall' },
  { id: 'fb_bnd_w', x: -84.5, y: 8, z: 0, w: 1.4, h: 16, d: 170, mat: 'arctic_wall' },
  { id: 'fb_bnd_e', x: 84.5, y: 8, z: 0, w: 1.4, h: 16, d: 170, mat: 'arctic_wall' },

  // ===== 中央：雷达高台 (y=4.2) + 四面宽斜坡 + 下方地底穿行通道 =====
  { id: 'fb_mid_deck', x: 0, y: 3.9, z: 0, w: 28, h: 0.6, d: 28, mat: 'floor_deck' },
  // 四个承重巨柱（留出东西与南北十字穿行通道）
  { id: 'fb_mid_p1', x: -12, y: 1.9, z: -12, w: 3.6, h: 3.8, d: 3.6, mat: 'metal_dark' },
  { id: 'fb_mid_p2', x: 12, y: 1.9, z: -12, w: 3.6, h: 3.8, d: 3.6, mat: 'metal_dark' },
  { id: 'fb_mid_p3', x: -12, y: 1.9, z: 12, w: 3.6, h: 3.8, d: 3.6, mat: 'metal_dark' },
  { id: 'fb_mid_p4', x: 12, y: 1.9, z: 12, w: 3.6, h: 3.8, d: 3.6, mat: 'metal_dark' },
  // 雷达塔核心柱与顶部护栏
  { id: 'fb_radar_core', x: 0, y: 8.8, z: 0, w: 4.6, h: 9.2, d: 4.6, mat: 'core_pillar', emissive: 0x38d9ff },
  { id: 'fb_mid_rail_n', x: 0, y: 4.8, z: -13.6, w: 12, h: 1.2, d: 0.6, mat: 'glass_tactical' },
  { id: 'fb_mid_rail_s', x: 0, y: 4.8, z: 13.6, w: 12, h: 1.2, d: 0.6, mat: 'glass_tactical' },
  { id: 'fb_mid_cov_w', x: -8.5, y: 4.9, z: 0, w: 1.4, h: 1.4, d: 5.5, mat: 'crate_orange' },
  { id: 'fb_mid_cov_e', x: 8.5, y: 4.9, z: 0, w: 1.4, h: 1.4, d: 5.5, mat: 'crate_orange' },
  // 南北东西 4 条宽斜坡冲上中央雷达平台
  { id: 'fb_ramp_n', x: 0, y: 2.1, z: -22, w: 8, h: 4.2, d: 16, mat: 'metal_dark', rampDir: '+z' },
  { id: 'fb_ramp_s', x: 0, y: 2.1, z: 22, w: 8, h: 4.2, d: 16, mat: 'metal_dark', rampDir: '-z' },
  { id: 'fb_ramp_w', x: -22, y: 2.1, z: 0, w: 16, h: 4.2, d: 8, mat: 'metal_dark', rampDir: '+x' },
  { id: 'fb_ramp_e', x: 22, y: 2.1, z: 0, w: 16, h: 4.2, d: 8, mat: 'metal_dark', rampDir: '-x' },

  // ===== 西线：60m 超长极地室内机库 (ICE HANGAR) =====
  { id: 'fb_hangar_roof', x: -52, y: 9.2, z: 0, w: 32, h: 0.8, d: 64, mat: 'metal_dark' },
  { id: 'fb_hangar_wall_w', x: -68, y: 4.6, z: 0, w: 1.6, h: 9.2, d: 64, mat: 'arctic_wall' },
  { id: 'fb_hangar_wall_en', x: -36, y: 4.6, z: -21, w: 1.6, h: 9.2, d: 22, mat: 'arctic_wall' },
  { id: 'fb_hangar_wall_es', x: -36, y: 4.6, z: 21, w: 1.6, h: 9.2, d: 22, mat: 'arctic_wall' },
  // 机库内部醒目橙/蓝极地科研货柜阵列
  { id: 'fb_h_c1', x: -54, y: 1.6, z: -16, w: 4.2, h: 3.2, d: 10, mat: 'crate_orange' },
  { id: 'fb_h_c2', x: -46, y: 1.6, z: 16, w: 4.2, h: 3.2, d: 10, mat: 'crate_blue' },
  { id: 'fb_h_c3', x: -58, y: 1.6, z: 4, w: 4.2, h: 3.2, d: 10, mat: 'crate_orange' },
  { id: 'fb_h_cov1', x: -45, y: 0.75, z: -4, w: 1.6, h: 1.5, d: 6.0, mat: 'hazard' },
  { id: 'fb_h_cov2', x: -52, y: 0.75, z: -28, w: 6.5, h: 1.5, d: 1.6, mat: 'metal_panel' },
  { id: 'fb_h_cov3', x: -52, y: 0.75, z: 28, w: 6.5, h: 1.5, d: 1.6, mat: 'metal_panel' },

  // ===== 东线：85m 冰脊狙击大道与双哨塔高台 (GLACIER RIDGE) =====
  // 东侧天然巨型冰岩掩体群
  { id: 'fb_ice_1', x: 42, y: 2.2, z: -24, w: 8, h: 4.4, d: 7, mat: 'ice_block' },
  { id: 'fb_ice_2', x: 64, y: 2.8, z: -12, w: 10, h: 5.6, d: 9, mat: 'snow_rock' },
  { id: 'fb_ice_3', x: 42, y: 2.2, z: 24, w: 8, h: 4.4, d: 7, mat: 'ice_block' },
  { id: 'fb_ice_4', x: 64, y: 2.8, z: 12, w: 10, h: 5.6, d: 9, mat: 'snow_rock' },
  { id: 'fb_ice_mid', x: 52, y: 1.4, z: 0, w: 6.5, h: 2.8, d: 6.5, mat: 'ice_block' },
  // 东侧狙击哨塔高台 (y=4.4) 与斜坡
  { id: 'fb_tower_e', x: 70, y: 2.2, z: 0, w: 12, h: 4.4, d: 14, mat: 'arctic_wall' },
  { id: 'fb_tower_ramp_n', x: 70, y: 2.2, z: -13, w: 6, h: 4.4, d: 12, mat: 'metal_dark', rampDir: '+z' },
  { id: 'fb_tower_ramp_s', x: 70, y: 2.2, z: 13, w: 6, h: 4.4, d: 12, mat: 'metal_dark', rampDir: '-z' },
  { id: 'fb_tower_rail', x: 64.4, y: 5.0, z: 0, w: 0.7, h: 1.2, d: 10, mat: 'glass_tactical' },

  // ===== 南北双方基地防堵门掩体群与中场过渡掩体 =====
  { id: 'fb_s_wall_mid', x: 0, y: 2.2, z: 54, w: 18, h: 4.4, d: 2.0, mat: 'arctic_wall' },
  { id: 'fb_s_box_w', x: -24, y: 1.5, z: 48, w: 6, h: 3.0, d: 3.5, mat: 'crate_blue' },
  { id: 'fb_s_box_e', x: 24, y: 1.5, z: 48, w: 6, h: 3.0, d: 3.5, mat: 'crate_orange' },
  { id: 'fb_s_midcov', x: -16, y: 0.75, z: 34, w: 6, h: 1.5, d: 1.4, mat: 'hazard' },
  { id: 'fb_s_midcov2', x: 16, y: 0.75, z: 34, w: 6, h: 1.5, d: 1.4, mat: 'hazard' },

  { id: 'fb_n_wall_mid', x: 0, y: 2.2, z: -54, w: 18, h: 4.4, d: 2.0, mat: 'arctic_wall' },
  { id: 'fb_n_box_w', x: -24, y: 1.5, z: -48, w: 6, h: 3.0, d: 3.5, mat: 'crate_orange' },
  { id: 'fb_n_box_e', x: 24, y: 1.5, z: -48, w: 6, h: 3.0, d: 3.5, mat: 'crate_blue' },
  { id: 'fb_n_midcov', x: -16, y: 0.75, z: -34, w: 6, h: 1.5, d: 1.4, mat: 'hazard' },
  { id: 'fb_n_midcov2', x: 16, y: 0.75, z: -34, w: 6, h: 1.5, d: 1.4, mat: 'hazard' },
];

// ============================================================================
// 地图 2: NEON SKYLINE · 霓虹赛博天台 (176m × 176m, halfSize = 88)
// 特色：赛博雨夜摩天大楼顶层、南北双层超长空中天桥(y=4.8)、西侧霓虹商业街、东侧航空停机坪大道
// ============================================================================
const NEON_HARDPOINTS: HardpointDef[] = [
  { name: 'ALPHA · 全息纪念广场', x: 0, y: 0, z: 0, radius: 8.5 },
  { name: 'BRAVO · 西侧霓虹商业街', x: -54, y: 0, z: 0, radius: 7.5 },
  { name: 'CHARLIE · 东侧高空停机坪', x: 54, y: 0, z: 0, radius: 8.5 },
  { name: 'DELTA · 北侧空中天桥', x: 0, y: 4.8, z: -26, radius: 6.5 },
];

const NEON_SPAWNS: Record<Team, Array<{ pos: Vec3; yaw: number }>> = {
  blue: [
    { pos: { x: -18, y: 0, z: 74 }, yaw: 0 },
    { pos: { x: 0, y: 0, z: 76 }, yaw: 0 },
    { pos: { x: 18, y: 0, z: 74 }, yaw: 0 },
    { pos: { x: -38, y: 0, z: 68 }, yaw: 0.25 },
    { pos: { x: 38, y: 0, z: 68 }, yaw: -0.25 },
  ],
  red: [
    { pos: { x: -18, y: 0, z: -74 }, yaw: Math.PI },
    { pos: { x: 0, y: 0, z: -76 }, yaw: Math.PI },
    { pos: { x: 18, y: 0, z: -74 }, yaw: Math.PI },
    { pos: { x: -38, y: 0, z: -68 }, yaw: Math.PI - 0.25 },
    { pos: { x: 38, y: 0, z: -68 }, yaw: Math.PI + 0.25 },
  ],
};

const NEON_BOXES: MapBox[] = [
  // 天台外围防弹玻璃与合金围栏 (176m × 176m)
  { id: 'nc_bnd_n', x: 0, y: 5, z: -88.5, w: 178, h: 10, d: 1.4, mat: 'cyber_wall' },
  { id: 'nc_bnd_s', x: 0, y: 5, z: 88.5, w: 178, h: 10, d: 1.4, mat: 'cyber_wall' },
  { id: 'nc_bnd_w', x: -88.5, y: 5, z: 0, w: 1.4, h: 10, d: 178, mat: 'cyber_wall' },
  { id: 'nc_bnd_e', x: 88.5, y: 5, z: 0, w: 1.4, h: 10, d: 178, mat: 'cyber_wall' },

  // ===== 中央全息数据广场 =====
  { id: 'nc_holo_base', x: 0, y: 0.5, z: 0, w: 8, h: 1.0, d: 8, mat: 'metal_dark' },
  { id: 'nc_holo_spire', x: 0, y: 11, z: 0, w: 3.4, h: 20, d: 3.4, mat: 'neon_cyan', emissive: 0x00f0ff },
  { id: 'nc_plaza_c1', x: -12, y: 0.8, z: -10, w: 5.5, h: 1.6, d: 1.2, mat: 'glass_tactical' },
  { id: 'nc_plaza_c2', x: 12, y: 0.8, z: -10, w: 5.5, h: 1.6, d: 1.2, mat: 'glass_tactical' },
  { id: 'nc_plaza_c3', x: -12, y: 0.8, z: 10, w: 5.5, h: 1.6, d: 1.2, mat: 'glass_tactical' },
  { id: 'nc_plaza_c4', x: 12, y: 0.8, z: 10, w: 5.5, h: 1.6, d: 1.2, mat: 'glass_tactical' },

  // ===== 南北双层超长空中天桥 (y=4.8, 俯瞰全广场!) =====
  // 北天桥
  { id: 'nc_br_n', x: 0, y: 4.5, z: -26, w: 46, h: 0.6, d: 8, mat: 'floor_deck' },
  { id: 'nc_br_n_p1', x: -20, y: 2.2, z: -26, w: 2.2, h: 4.4, d: 7, mat: 'cyber_wall' },
  { id: 'nc_br_n_p2', x: 20, y: 2.2, z: -26, w: 2.2, h: 4.4, d: 7, mat: 'cyber_wall' },
  { id: 'nc_br_n_rail', x: 0, y: 5.4, z: -22.2, w: 34, h: 1.2, d: 0.4, mat: 'glass_tactical' },
  { id: 'nc_br_n_rw', x: -31, y: 2.4, z: -26, w: 16, h: 4.8, d: 6.5, mat: 'metal_dark', rampDir: '+x' },
  { id: 'nc_br_n_re', x: 31, y: 2.4, z: -26, w: 16, h: 4.8, d: 6.5, mat: 'metal_dark', rampDir: '-x' },

  // 南天桥
  { id: 'nc_br_s', x: 0, y: 4.5, z: 26, w: 46, h: 0.6, d: 8, mat: 'floor_deck' },
  { id: 'nc_br_s_p1', x: -20, y: 2.2, z: 26, w: 2.2, h: 4.4, d: 7, mat: 'cyber_wall' },
  { id: 'nc_br_s_p2', x: 20, y: 2.2, z: 26, w: 2.2, h: 4.4, d: 7, mat: 'cyber_wall' },
  { id: 'nc_br_s_rail', x: 0, y: 5.4, z: 22.2, w: 34, h: 1.2, d: 0.4, mat: 'glass_tactical' },
  { id: 'nc_br_s_rw', x: -31, y: 2.4, z: 26, w: 16, h: 4.8, d: 6.5, mat: 'metal_dark', rampDir: '+x' },
  { id: 'nc_br_s_re', x: 31, y: 2.4, z: 26, w: 16, h: 4.8, d: 6.5, mat: 'metal_dark', rampDir: '-x' },

  // ===== 西线：霓虹赛博商业街 (CYBER MALL) =====
  { id: 'nc_mall_b1', x: -54, y: 4.5, z: -20, w: 16, h: 9.0, d: 14, mat: 'cyber_wall', emissive: 0xff2a85 },
  { id: 'nc_mall_b2', x: -54, y: 4.5, z: 20, w: 16, h: 9.0, d: 14, mat: 'cyber_wall', emissive: 0x00f0ff },
  { id: 'nc_mall_neon1', x: -45.5, y: 5.2, z: -20, w: 0.6, h: 3.4, d: 10, mat: 'neon_pink' },
  { id: 'nc_mall_neon2', x: -45.5, y: 5.2, z: 20, w: 0.6, h: 3.4, d: 10, mat: 'neon_cyan' },
  { id: 'nc_mall_c1', x: -54, y: 1.2, z: 0, w: 6, h: 2.4, d: 6, mat: 'metal_panel', emissive: 0xff2a85 },
  { id: 'nc_mall_c2', x: -72, y: 1.5, z: -6, w: 4, h: 3.0, d: 12, mat: 'crate_blue' },
  { id: 'nc_mall_c3', x: -72, y: 1.5, z: 12, w: 4, h: 3.0, d: 10, mat: 'crate_orange' },

  // ===== 东线：高空停机坪大道 (HELIPAD) =====
  { id: 'nc_heli_pad', x: 56, y: 0.25, z: 0, w: 28, h: 0.5, d: 28, mat: 'metal_dark' },
  { id: 'nc_heli_c1', x: 42, y: 1.5, z: -18, w: 4.5, h: 3.0, d: 9, mat: 'crate_orange' },
  { id: 'nc_heli_c2', x: 42, y: 1.5, z: 18, w: 4.5, h: 3.0, d: 9, mat: 'crate_blue' },
  { id: 'nc_heli_tower', x: 76, y: 5.5, z: 0, w: 10, h: 11.0, d: 18, mat: 'cyber_wall', emissive: 0x00f0ff },
  { id: 'nc_heli_cov1', x: 56, y: 0.75, z: -16, w: 7, h: 1.5, d: 1.4, mat: 'hazard' },
  { id: 'nc_heli_cov2', x: 56, y: 0.75, z: 16, w: 7, h: 1.5, d: 1.4, mat: 'hazard' },
  { id: 'nc_heli_cov3', x: 64, y: 0.75, z: 0, w: 1.4, h: 1.5, d: 7, mat: 'glass_tactical' },

  // ===== 南北基地掩体群 =====
  { id: 'nc_s_wall', x: 0, y: 2.4, z: 58, w: 22, h: 4.8, d: 2.0, mat: 'cyber_wall', emissive: 0x28a9ff },
  { id: 'nc_s_l', x: -28, y: 1.5, z: 50, w: 8, h: 3.0, d: 2.2, mat: 'metal_panel' },
  { id: 'nc_s_r', x: 28, y: 1.5, z: 50, w: 8, h: 3.0, d: 2.2, mat: 'metal_panel' },

  { id: 'nc_n_wall', x: 0, y: 2.4, z: -58, w: 22, h: 4.8, d: 2.0, mat: 'cyber_wall', emissive: 0xff2a85 },
  { id: 'nc_n_l', x: -28, y: 1.5, z: -50, w: 8, h: 3.0, d: 2.2, mat: 'metal_panel' },
  { id: 'nc_n_r', x: 28, y: 1.5, z: -50, w: 8, h: 3.0, d: 2.2, mat: 'metal_panel' },
];

// ============================================================================
// 地图 3: ORBITAL OUTPOST · 轨道前哨 (80m × 80m 快节奏紧凑图)
// ============================================================================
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

export const MAPS: Record<MapId, MapDefinition> = {
  frostbite: {
    id: 'frostbite',
    name: 'FROSTBITE · 极地科考要塞',
    subtitle: '168×168m 超大雪原基地 · 中央雷达穹顶/60m室内机库/85m冰脊狙击线',
    theme: 'arctic',
    halfSize: 84,
    boxes: FROSTBITE_BOXES,
    hardpoints: FROSTBITE_HARDPOINTS,
    payloadPath: [
      { x: 0, y: 0, z: 62 },
      { x: -24, y: 0, z: 42 },
      { x: -28, y: 0, z: 16 },
      { x: -28, y: 0, z: -18 },
      { x: 0, y: 0, z: -38 },
      { x: 0, y: 0, z: -64 },
    ],
    spawns: FROSTBITE_SPAWNS,
  },
  neoncity: {
    id: 'neoncity',
    name: 'NEON SKYLINE · 霓虹赛博天台',
    subtitle: '176×176m 超大都市天台 · 双层空中天桥/赛博商业街/高空停机坪',
    theme: 'cyber',
    halfSize: 88,
    boxes: NEON_BOXES,
    hardpoints: NEON_HARDPOINTS,
    payloadPath: [
      { x: 0, y: 0, z: 64 },
      { x: 26, y: 0, z: 42 },
      { x: 34, y: 0, z: 10 },
      { x: 34, y: 0, z: -18 },
      { x: 0, y: 0, z: -42 },
      { x: 0, y: 0, z: -66 },
    ],
    spawns: NEON_SPAWNS,
  },
  orbital: {
    id: 'orbital',
    name: 'ORBITAL OUTPOST · 轨道前哨',
    subtitle: '80×80m 快节奏夜战工业基地',
    theme: 'night',
    halfSize: 40,
    boxes: ORBITAL_BOXES,
    hardpoints: ORBITAL_HARDPOINTS,
    payloadPath: [
      { x: 0, y: 0, z: 28 },
      { x: -12, y: 0, z: 18 },
      { x: -12, y: 0, z: 0 },
      { x: -12, y: 0, z: -18 },
      { x: 0, y: 0, z: -28 },
    ],
    spawns: ORBITAL_SPAWNS,
  },
};

export function samplePayloadPath(path: Vec3[], progress: number): { x: number; y: number; z: number; yaw: number } {
  const t = Math.max(0, Math.min(1, progress));
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const l = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z);
    segLens.push(l);
    total += l;
  }
  let target = t * total;
  for (let i = 0; i < segLens.length; i++) {
    const l = segLens[i] || 1;
    if (target <= l || i === segLens.length - 1) {
      const f = Math.max(0, Math.min(1, target / l));
      const a = path[i];
      const b = path[i + 1];
      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        z: a.z + (b.z - a.z) * f,
        yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)),
      };
    }
    target -= l;
  }
  const last = path[path.length - 1];
  return { x: last.x, y: last.y, z: last.z, yaw: 0 };
}

export function getMapDef(mapId: MapId = 'frostbite'): MapDefinition {
  return MAPS[mapId] || MAPS.frostbite;
}

export function raycastMap(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  mapId: MapId = 'frostbite'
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
