import type { Team, Vec3 } from './types.ts';

export type BoxMaterialKind =
  | 'concrete'
  | 'metal_dark'
  | 'metal_panel'
  | 'crate_blue'
  | 'crate_orange'
  | 'glass_tactical'
  | 'hazard'
  | 'core_pillar'
  | 'floor_deck';

export interface MapBox {
  id: string;
  x: number; // center x
  y: number; // center y
  z: number; // center z
  w: number; // width (x)
  h: number; // height (y)
  d: number; // depth (z)
  mat: BoxMaterialKind;
  emissive?: number;
  /** Optional ramp slope: walks smoothly along +z, -z, +x, -x */
  rampDir?: '+x' | '-x' | '+z' | '-z';
}

export interface HardpointDef {
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export const MAP_HALF_SIZE = 40; // 80m x 80m arena

export const HARDPOINTS: HardpointDef[] = [
  { name: 'ALPHA · 轨道核心广场', x: 0, y: 0, z: 0, radius: 6.5 },
  { name: 'BRAVO · 西侧数据机房', x: -22, y: 0, z: 0, radius: 6.0 },
  { name: 'CHARLIE · 东侧货运平台', x: 22, y: 0, z: 0, radius: 6.0 },
  { name: 'DELTA · 中央高架桥面', x: 0, y: 3.6, z: -12, radius: 5.5 },
];

export const SPAWN_POINTS: Record<Team, Array<{ pos: Vec3; yaw: number }>> = {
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

/**
 * 80m x 80m 轨道发射控制前哨（3-Lane + 局部双层结构）
 * 所有静态几何体前后端共享，用于精确物理碰撞与权威射线检测。
 */
export const MAP_BOXES: MapBox[] = [
  // ===== 外围高墙 (Perimeter) =====
  { id: 'wall_n', x: 0, y: 5, z: -40.5, w: 82, h: 10, d: 1, mat: 'concrete' },
  { id: 'wall_s', x: 0, y: 5, z: 40.5, w: 82, h: 10, d: 1, mat: 'concrete' },
  { id: 'wall_w', x: -40.5, y: 5, z: 0, w: 1, h: 10, d: 82, mat: 'concrete' },
  { id: 'wall_e', x: 40.5, y: 5, z: 0, w: 1, h: 10, d: 82, mat: 'concrete' },

  // ===== 中路：轨道发射核心广场 (Center Reactor Plaza) =====
  // 中心能量反应堆柱（四周可绕柱对枪）
  { id: 'core_base', x: 0, y: 0.4, z: 0, w: 4.4, h: 0.8, d: 4.4, mat: 'hazard' },
  { id: 'core_pillar', x: 0, y: 6.5, z: 0, w: 2.6, h: 12.2, d: 2.6, mat: 'core_pillar', emissive: 0x00d8ff },
  // 中心广场四角半身掩体 (1.2m 高度，蹲下全遮挡，站立可架枪)
  { id: 'mid_cov_nw', x: -7.5, y: 0.65, z: -6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_ne', x: 7.5, y: 0.65, z: -6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_sw', x: -7.5, y: 0.65, z: 6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },
  { id: 'mid_cov_se', x: 7.5, y: 0.65, z: 6.5, w: 3.4, h: 1.3, d: 0.9, mat: 'metal_panel' },

  // ===== 双层高架桥（南北对称高台，可上二层架枪） =====
  // 北侧高台 (y=3.6 顶面)
  { id: 'bridge_n', x: 0, y: 3.3, z: -12, w: 14, h: 0.6, d: 5, mat: 'floor_deck' },
  { id: 'bridge_n_p1', x: -6.4, y: 1.65, z: -12, w: 1.0, h: 3.3, d: 4.6, mat: 'metal_dark' },
  { id: 'bridge_n_p2', x: 6.4, y: 1.65, z: -12, w: 1.0, h: 3.3, d: 4.6, mat: 'metal_dark' },
  // 北侧高台矮护栏
  { id: 'bridge_n_rail', x: 0, y: 4.15, z: -9.7, w: 8.5, h: 1.1, d: 0.35, mat: 'glass_tactical' },
  // 北侧左右斜坡（平滑走上高台）
  { id: 'ramp_nw', x: -10.5, y: 1.8, z: -12, w: 7, h: 3.6, d: 3.6, mat: 'metal_dark', rampDir: '+x' },
  { id: 'ramp_ne', x: 10.5, y: 1.8, z: -12, w: 7, h: 3.6, d: 3.6, mat: 'metal_dark', rampDir: '-x' },

  // 南侧高台 (y=3.6 顶面)
  { id: 'bridge_s', x: 0, y: 3.3, z: 12, w: 14, h: 0.6, d: 5, mat: 'floor_deck' },
  { id: 'bridge_s_p1', x: -6.4, y: 1.65, z: 12, w: 1.0, h: 3.3, d: 4.6, mat: 'metal_dark' },
  { id: 'bridge_s_p2', x: 6.4, y: 1.65, z: 12, w: 1.0, h: 3.3, d: 4.6, mat: 'metal_dark' },
  { id: 'bridge_s_rail', x: 0, y: 4.15, z: 9.7, w: 8.5, h: 1.1, d: 0.35, mat: 'glass_tactical' },
  { id: 'ramp_sw', x: -10.5, y: 1.8, z: 12, w: 7, h: 3.6, d: 3.6, mat: 'metal_dark', rampDir: '+x' },
  { id: 'ramp_se', x: 10.5, y: 1.8, z: 12, w: 7, h: 3.6, d: 3.6, mat: 'metal_dark', rampDir: '-x' },

  // ===== 西侧（A区）：数据机房 CQB 建筑 =====
  // 建筑外墙（留出南北大门与中路入口）
  { id: 'west_wall_in_n', x: -15, y: 2.6, z: -9, w: 1.0, h: 5.2, d: 9, mat: 'concrete' },
  { id: 'west_wall_in_s', x: -15, y: 2.6, z: 9, w: 1.0, h: 5.2, d: 9, mat: 'concrete' },
  { id: 'west_wall_out', x: -31, y: 2.6, z: 0, w: 1.0, h: 5.2, d: 24, mat: 'concrete' },
  { id: 'west_roof', x: -23, y: 5.4, z: 0, w: 17, h: 0.5, d: 26, mat: 'metal_dark' },
  // 机房内部服务器机柜阵列
  { id: 'srv_1', x: -22, y: 1.4, z: -6.5, w: 2.4, h: 2.8, d: 1.4, mat: 'metal_panel', emissive: 0x16a3ff },
  { id: 'srv_2', x: -22, y: 1.4, z: 6.5, w: 2.4, h: 2.8, d: 1.4, mat: 'metal_panel', emissive: 0x16a3ff },
  { id: 'srv_3', x: -26.5, y: 1.4, z: 0, w: 1.6, h: 2.8, d: 4.5, mat: 'metal_dark' },
  { id: 'west_cov_mid', x: -19.5, y: 0.65, z: 0, w: 1.0, h: 1.3, d: 3.8, mat: 'hazard' },

  // ===== 东侧（B区）：货运装卸平台与战术集装箱 =====
  { id: 'east_wall_in_n', x: 15, y: 2.2, z: -9.5, w: 1.0, h: 4.4, d: 8, mat: 'metal_dark' },
  { id: 'east_wall_in_s', x: 15, y: 2.2, z: 9.5, w: 1.0, h: 4.4, d: 8, mat: 'metal_dark' },
  // 工业集装箱（高辨识度蓝/橙色）
  { id: 'cont_1', x: 23, y: 1.45, z: -7.5, w: 3.2, h: 2.9, d: 7.2, mat: 'crate_orange' },
  { id: 'cont_2', x: 23, y: 1.45, z: 7.5, w: 3.2, h: 2.9, d: 7.2, mat: 'crate_blue' },
  { id: 'cont_3', x: 31, y: 1.45, z: 0, w: 3.2, h: 2.9, d: 9.0, mat: 'crate_orange' },
  // 东侧装卸区低掩体
  { id: 'east_cov_1', x: 19.5, y: 0.65, z: 0, w: 1.1, h: 1.3, d: 4.0, mat: 'hazard' },
  { id: 'east_cov_2', x: 27.5, y: 0.65, z: -14, w: 3.6, h: 1.3, d: 1.2, mat: 'metal_panel' },
  { id: 'east_cov_3', x: 27.5, y: 0.65, z: 14, w: 3.6, h: 1.3, d: 1.2, mat: 'metal_panel' },

  // ===== 出生点前方防堵门掩体（防止被直接狙击出生点） =====
  { id: 'spawn_s_mid', x: 0, y: 1.6, z: 25, w: 10, h: 3.2, d: 1.2, mat: 'concrete' },
  { id: 'spawn_s_w', x: -16, y: 1.1, z: 24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
  { id: 'spawn_s_e', x: 16, y: 1.1, z: 24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },

  { id: 'spawn_n_mid', x: 0, y: 1.6, z: -25, w: 10, h: 3.2, d: 1.2, mat: 'concrete' },
  { id: 'spawn_n_w', x: -16, y: 1.1, z: -24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
  { id: 'spawn_n_e', x: 16, y: 1.1, z: -24, w: 5.5, h: 2.2, d: 1.2, mat: 'metal_panel' },
];

/**
 * 射线与 AABB 相交检测（前后端共用，支持斜坡近似与掩体挡子弹）
 */
export function raycastMap(
  origin: Vec3,
  dir: Vec3,
  maxDist: number
): { hit: boolean; dist: number; point: Vec3; normal: Vec3; boxId?: string } {
  let closest = maxDist;
  let hitBoxId: string | undefined;
  let hitNormal: Vec3 = { x: 0, y: 1, z: 0 };

  // 地板 y = 0 相交
  if (dir.y < -1e-5 && origin.y > 0) {
    const tFloor = -origin.y / dir.y;
    if (tFloor > 0 && tFloor < closest) {
      closest = tFloor;
      hitBoxId = 'floor';
      hitNormal = { x: 0, y: 1, z: 0 };
    }
  }

  for (let i = 0; i < MAP_BOXES.length; i++) {
    const b = MAP_BOXES[i];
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

    // X slab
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

    // Y slab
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

    // Z slab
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
