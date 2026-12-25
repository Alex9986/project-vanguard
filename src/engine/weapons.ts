import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../../shared/types.ts';
import type { MaterialBank } from './textures.ts';

export interface WeaponViewModel {
  root: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  muzzleLight: THREE.PointLight;
  hipPos: THREE.Vector3;
  adsPos: THREE.Vector3;
}

function addPart(
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

/**
 * 构建高精细度第一人称近未来科幻武器模型（带全息红点、导轨、能量条与枪口焰）
 */
export function buildWeaponViewModel(weaponId: WeaponId, mats: MaterialBank): WeaponViewModel {
  const spec = WEAPONS[weaponId];
  const root = new THREE.Group();

  const glowMat = new THREE.MeshBasicMaterial({ color: spec.tracerColor });
  const holoGlassMat = new THREE.MeshBasicMaterial({
    color: spec.tracerColor,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
  });
  const gripMat = mats.gunCarbon;
  const bodyMat = mats.gunMetal;
  const trimMat = mats.gunAccent;

  // 第一人称战术护腕与手套（增强代入感）
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.75, metalness: 0.2 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.6, metalness: 0.3 });

  let muzzleZ = -0.68;
  let hipPos = new THREE.Vector3(0.24, -0.23, -0.44);
  let adsPos = new THREE.Vector3(0, -0.145, -0.32);

  if (weaponId === 'm41x') {
    // ===== M41-X 脉冲突击步枪 =====
    // 主机匣
    addPart(root, new THREE.BoxGeometry(0.068, 0.088, 0.42), bodyMat, 0, 0, -0.12);
    // 顶部皮卡汀尼导轨
    addPart(root, new THREE.BoxGeometry(0.04, 0.016, 0.46), trimMat, 0, 0.052, -0.15);
    // 护木 + 散热导槽
    addPart(root, new THREE.BoxGeometry(0.058, 0.066, 0.28), gripMat, 0, 0.005, -0.44);
    // 枪管与消焰器
    addPart(root, new THREE.CylinderGeometry(0.014, 0.014, 0.24, 12), trimMat, 0, 0.012, -0.62, Math.PI / 2);
    addPart(root, new THREE.CylinderGeometry(0.02, 0.018, 0.07, 10), bodyMat, 0, 0.012, -0.74, Math.PI / 2);
    // 倾斜弹匣
    addPart(root, new THREE.BoxGeometry(0.044, 0.19, 0.085), gripMat, 0, -0.11, -0.16, 0.16);
    // 握把
    addPart(root, new THREE.BoxGeometry(0.044, 0.13, 0.062), gripMat, 0, -0.095, 0.04, -0.25);
    // 侧边青色能量状态灯条
    addPart(root, new THREE.BoxGeometry(0.072, 0.012, 0.18), glowMat, 0, 0.024, -0.38);
    // 全息红点瞄准镜（开放式金属框 + 发光准星点）
    addPart(root, new THREE.BoxGeometry(0.054, 0.016, 0.1), bodyMat, 0, 0.066, -0.06);
    addPart(root, new THREE.BoxGeometry(0.008, 0.058, 0.08), trimMat, -0.024, 0.098, -0.06);
    addPart(root, new THREE.BoxGeometry(0.008, 0.058, 0.08), trimMat, 0.024, 0.098, -0.06);
    addPart(root, new THREE.BoxGeometry(0.056, 0.008, 0.08), trimMat, 0, 0.128, -0.06);
    addPart(root, new THREE.PlaneGeometry(0.042, 0.048), holoGlassMat, 0, 0.098, -0.06);
    addPart(root, new THREE.BoxGeometry(0.005, 0.005, 0.005), glowMat, 0, 0.098, -0.06);
    // 左手托枪
    addPart(root, new THREE.BoxGeometry(0.075, 0.065, 0.24), sleeveMat, -0.09, -0.09, -0.24, 0.2, -0.35, 0.2);
    addPart(root, new THREE.BoxGeometry(0.062, 0.052, 0.09), gloveMat, -0.02, -0.04, -0.38);

    muzzleZ = -0.78;
    adsPos = new THREE.Vector3(0, -0.098, -0.28);
  } else if (weaponId === 'vx9') {
    // ===== VX-9 紧凑冲锋枪 =====
    addPart(root, new THREE.BoxGeometry(0.062, 0.092, 0.34), bodyMat, 0, 0, -0.1);
    addPart(root, new THREE.BoxGeometry(0.05, 0.05, 0.16), gripMat, 0, -0.01, -0.32);
    addPart(root, new THREE.CylinderGeometry(0.018, 0.018, 0.14, 12), trimMat, 0, 0.005, -0.44, Math.PI / 2);
    // 冲锋枪加长倾斜弹匣
    addPart(root, new THREE.BoxGeometry(0.036, 0.22, 0.055), gripMat, 0, -0.12, -0.24, 0.22);
    addPart(root, new THREE.BoxGeometry(0.042, 0.12, 0.055), gripMat, 0, -0.09, 0.02, -0.22);
    // 橙色战术装饰条
    addPart(root, new THREE.BoxGeometry(0.066, 0.014, 0.14), glowMat, 0, 0.026, -0.18);
    // 紧凑全息环镜
    addPart(root, new THREE.BoxGeometry(0.048, 0.014, 0.07), bodyMat, 0, 0.055, -0.08);
    addPart(root, new THREE.TorusGeometry(0.024, 0.004, 8, 20), trimMat, 0, 0.088, -0.08);
    addPart(root, new THREE.BoxGeometry(0.005, 0.005, 0.005), glowMat, 0, 0.088, -0.08);
    addPart(root, new THREE.BoxGeometry(0.07, 0.06, 0.22), sleeveMat, -0.08, -0.09, -0.18, 0.2, -0.3, 0.2);

    muzzleZ = -0.52;
    hipPos = new THREE.Vector3(0.22, -0.22, -0.4);
    adsPos = new THREE.Vector3(0, -0.088, -0.26);
  } else if (weaponId === 'k88') {
    // ===== K-88 电磁精确射手步枪（轨道双轨枪管） =====
    addPart(root, new THREE.BoxGeometry(0.07, 0.095, 0.48), bodyMat, 0, 0, -0.14);
    // 上下双电磁轨道
    addPart(root, new THREE.BoxGeometry(0.046, 0.022, 0.56), trimMat, 0, 0.032, -0.58);
    addPart(root, new THREE.BoxGeometry(0.046, 0.022, 0.56), trimMat, 0, -0.022, -0.58);
    // 轨道中间紫蓝色等离子核心条
    addPart(root, new THREE.BoxGeometry(0.016, 0.018, 0.54), glowMat, 0, 0.005, -0.56);
    addPart(root, new THREE.BoxGeometry(0.046, 0.15, 0.11), gripMat, 0, -0.1, -0.12);
    // 高倍狙击镜筒
    addPart(root, new THREE.CylinderGeometry(0.026, 0.024, 0.28, 16), bodyMat, 0, 0.092, -0.12, Math.PI / 2);
    addPart(root, new THREE.CylinderGeometry(0.032, 0.026, 0.06, 16), trimMat, 0, 0.092, -0.28, Math.PI / 2);
    addPart(root, new THREE.BoxGeometry(0.075, 0.065, 0.26), sleeveMat, -0.09, -0.09, -0.28, 0.2, -0.35, 0.2);

    muzzleZ = -0.88;
    hipPos = new THREE.Vector3(0.26, -0.24, -0.46);
    adsPos = new THREE.Vector3(0, -0.092, -0.22);
  } else {
    // ===== P-22 战术手枪 =====
    addPart(root, new THREE.BoxGeometry(0.042, 0.056, 0.24), bodyMat, 0, 0.01, -0.08);
    addPart(root, new THREE.BoxGeometry(0.046, 0.034, 0.23), trimMat, 0, 0.032, -0.08);
    addPart(root, new THREE.BoxGeometry(0.038, 0.13, 0.055), gripMat, 0, -0.07, 0.01, -0.24);
    addPart(root, new THREE.BoxGeometry(0.048, 0.008, 0.07), glowMat, 0, 0.034, -0.12);
    addPart(root, new THREE.BoxGeometry(0.01, 0.014, 0.014), glowMat, 0, 0.054, -0.18);

    muzzleZ = -0.24;
    hipPos = new THREE.Vector3(0.2, -0.21, -0.36);
    adsPos = new THREE.Vector3(0, -0.065, -0.25);
  }

  // 枪口发射锚点与 3D 枪口焰 + 实时照亮周围墙壁的点光源
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.012, muzzleZ);
  root.add(muzzlePoint);

  const flashGeo = new THREE.OctahedronGeometry(0.07, 0);
  flashGeo.scale(1, 1, 2.4);
  const flashMat = new THREE.MeshBasicMaterial({
    color: spec.tracerColor,
    transparent: true,
    opacity: 0.92,
  });
  const muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
  muzzleFlash.position.copy(muzzlePoint.position);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(spec.tracerColor, 0, 12, 2);
  muzzleLight.position.copy(muzzlePoint.position);
  root.add(muzzleLight);

  root.position.copy(hipPos);

  return { root, muzzlePoint, muzzleFlash, muzzleLight, hipPos, adsPos };
}
