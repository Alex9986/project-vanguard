import { getMapDef, MAP_HALF_SIZE } from '../../shared/mapData.ts';
import type { MapId } from '../../shared/types.ts';

export interface MoveResult {
  x: number;
  y: number;
  z: number;
  vy: number;
  grounded: boolean;
}

const PLAYER_RADIUS = 0.42;
const STEP_HEIGHT = 0.55;

/**
 * 计算某个 (x, z) 处所有斜坡或平台顶部高度
 */
function getSupportHeight(x: number, z: number, currentY: number, mapId: MapId): number {
  const boxes = getMapDef(mapId).boxes;
  let maxGround = 0;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const minX = b.x - b.w * 0.5 - PLAYER_RADIUS * 0.6;
    const maxX = b.x + b.w * 0.5 + PLAYER_RADIUS * 0.6;
    const minZ = b.z - b.d * 0.5 - PLAYER_RADIUS * 0.6;
    const maxZ = b.z + b.d * 0.5 + PLAYER_RADIUS * 0.6;

    if (x < minX || x > maxX || z < minZ || z > maxZ) continue;

    if (b.rampDir) {
      // 斜坡线性插值高度
      const baseBottom = b.y - b.h * 0.5;
      let t = 0;
      if (b.rampDir === '+x') {
        t = (x - (b.x - b.w * 0.5)) / b.w;
      } else if (b.rampDir === '-x') {
        t = ((b.x + b.w * 0.5) - x) / b.w;
      } else if (b.rampDir === '+z') {
        t = (z - (b.z - b.d * 0.5)) / b.d;
      } else {
        t = ((b.z + b.d * 0.5) - z) / b.d;
      }
      t = Math.max(0, Math.min(1, t));
      const rampY = baseBottom + t * b.h;
      if (rampY <= currentY + STEP_HEIGHT + 0.35 && rampY > maxGround) {
        maxGround = rampY;
      }
    } else {
      const topY = b.y + b.h * 0.5;
      if (topY <= currentY + STEP_HEIGHT && topY > maxGround) {
        maxGround = topY;
      }
    }
  }

  return maxGround;
}

function resolveHorizontal(
  x: number,
  y: number,
  z: number,
  playerHeight: number,
  mapId: MapId
): { x: number; z: number } {
  const def = getMapDef(mapId);
  const boxes = def.boxes;
  const half = def.halfSize;
  let nx = Math.max(-half + 0.7, Math.min(half - 0.7, x));
  let nz = Math.max(-half + 0.7, Math.min(half - 0.7, z));

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.rampDir) continue;

      const minY = b.y - b.h * 0.5;
      const maxY = b.y + b.h * 0.5;

      // 如果玩家脚底高于物体顶面（或可迈上），或头顶低于物体底面，不发生水平阻挡
      if (y + STEP_HEIGHT >= maxY || y + playerHeight <= minY) continue;

      const minX = b.x - b.w * 0.5 - PLAYER_RADIUS;
      const maxX = b.x + b.w * 0.5 + PLAYER_RADIUS;
      const minZ = b.z - b.d * 0.5 - PLAYER_RADIUS;
      const maxZ = b.z + b.d * 0.5 + PLAYER_RADIUS;

      if (nx > minX && nx < maxX && nz > minZ && nz < maxZ) {
        const penLeft = nx - minX;
        const penRight = maxX - nx;
        const penFront = nz - minZ;
        const penBack = maxZ - nz;
        const minPen = Math.min(penLeft, penRight, penFront, penBack);

        if (minPen === penLeft) nx = minX;
        else if (minPen === penRight) nx = maxX;
        else if (minPen === penFront) nz = minZ;
        else nz = maxZ;
      }
    }
  }

  return { x: nx, z: nz };
}

/**
 * 单帧角色物理步进（支持重力、斜坡丝滑行走、防卡墙滑动）
 */
export function stepPlayerPhysics(
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  dt: number,
  playerHeight: number,
  mapId: MapId = 'orbital'
): MoveResult {
  const gravity = 24.0;
  let nextVy = vy - gravity * dt;

  // 先水平移动再解算碰撞
  const horiz = resolveHorizontal(x + vx * dt, y, z + vz * dt, playerHeight, mapId);
  let nextY = y + nextVy * dt;

  const supportY = getSupportHeight(horiz.x, horiz.z, y, mapId);
  let grounded = false;

  if (nextY <= supportY) {
    nextY = supportY;
    nextVy = 0;
    grounded = true;
  } else if (nextY - supportY < 0.16 && nextVy <= 0) {
    // 下斜坡贴地吸附，防止下坡一跳一跳
    nextY = supportY;
    nextVy = 0;
    grounded = true;
  }

  return {
    x: horiz.x,
    y: nextY,
    z: horiz.z,
    vy: nextVy,
    grounded,
  };
}
