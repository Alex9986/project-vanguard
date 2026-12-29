import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { WEAPONS, type WeaponId } from '../../shared/types.ts';
import type { MaterialBank } from './textures.ts';

export interface WeaponViewModel {
  root: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  muzzleLight: THREE.PointLight;
  hipPos: THREE.Vector3;
  adsPos: THREE.Vector3;
  boltNode?: THREE.Object3D;
  boltRestX?: number;
  drumNode?: THREE.Object3D;
  arrowNode?: THREE.Object3D;
  bowStringLine?: THREE.Line;
  bowStringPositions?: Float32Array;
  bowTipGlow?: THREE.Mesh;
}

const gltfLoader = new GLTFLoader();

let cachedWoodMat: THREE.MeshStandardMaterial | null = null;
function getWalnutWoodMat(): THREE.MeshStandardMaterial {
  if (cachedWoodMat) return cachedWoodMat;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6b3a1e';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const shade = Math.sin(y * 0.14) * 18 + (Math.random() - 0.5) * 14;
    ctx.fillStyle = `rgb(${Math.round(108 + shade)},${Math.round(58 + shade * 0.55)},${Math.round(28 + shade * 0.3)})`;
    ctx.fillRect(0, y, 256, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedWoodMat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.012,
    roughness: 0.52,
    metalness: 0.08,
  });
  return cachedWoodMat;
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
 * 构建第一人称武器模型：
 * - ak47 / m4a1 直接异步加载 Blender 导出的高精 GLB 模型，并绑定真实 3D 可动枪机节点
 * - vx9 / k88 / p22 使用高精细程序化模型
 */
export function buildWeaponViewModel(weaponId: WeaponId, mats: MaterialBank): WeaponViewModel {
  const spec = WEAPONS[weaponId];
  const root = new THREE.Group();

  const glowMat = new THREE.MeshBasicMaterial({ color: spec.tracerColor });
  const gripMat = mats.gunCarbon;
  const bodyMat = mats.gunMetal;
  const trimMat = mats.gunAccent;
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.75, metalness: 0.2 });

  let muzzleZ = -0.68;
  let muzzleY = 0.012;
  let hipPos = new THREE.Vector3(0.24, -0.23, -0.44);
  let adsPos = new THREE.Vector3(0, -0.145, -0.32);

  const vm: WeaponViewModel = {
    root,
    muzzlePoint: new THREE.Object3D(),
    muzzleFlash: new THREE.Mesh(),
    muzzleLight: new THREE.PointLight(spec.tracerColor, 0, 12, 2),
    hipPos,
    adsPos,
  };

  if (weaponId === 'ak47' || weaponId === 'm4a1' || weaponId === 'an94' || weaponId === 'awm') {
    const modelUrl = `/models/${weaponId}.glb`;
    const scale = weaponId === 'awm' ? 1.05 : 1.25;
    muzzleZ = weaponId === 'awm' ? -0.86 : weaponId === 'ak47' ? -0.7 : -0.66;
    muzzleY = weaponId === 'awm' ? 0.02 : weaponId === 'm4a1' ? 0.03 : 0.015;
    hipPos =
      weaponId === 'awm'
        ? new THREE.Vector3(0.24, -0.22, -0.45)
        : weaponId === 'an94'
        ? new THREE.Vector3(0.23, -0.22, -0.45)
        : weaponId === 'ak47'
        ? new THREE.Vector3(0.23, -0.21, -0.46)
        : new THREE.Vector3(0.23, -0.22, -0.44);
    adsPos =
      weaponId === 'awm'
        ? new THREE.Vector3(0, -0.095, -0.24)
        : weaponId === 'an94'
        ? new THREE.Vector3(0, -0.088, -0.32)
        : weaponId === 'ak47'
        ? new THREE.Vector3(0, -0.072, -0.34)
        : new THREE.Vector3(0, -0.118, -0.28);

    const modelHolder = new THREE.Group();
    modelHolder.rotation.y = Math.PI / 2;
    modelHolder.scale.setScalar(scale);
    root.add(modelHolder);

    const awmOliveMat = new THREE.MeshStandardMaterial({
      color: 0x3f4f3c,
      roughness: 0.62,
      metalness: 0.16,
    });
    const an94PolyMat = new THREE.MeshStandardMaterial({
      color: 0x1c2129,
      roughness: 0.56,
      metalness: 0.28,
    });

    gltfLoader.load(
      modelUrl,
      (gltf) => {
        const sceneObj = gltf.scene;
        sceneObj.traverse((child) => {
          if (child.name.includes('BrakeJet')) {
            child.visible = false;
            return;
          }
          if (
            child.name === 'AK_Bolt_Carrier_Root' ||
            child.name === 'Bolt_Carrier_Body' ||
            child.name === 'Bolt_Carrier' ||
            child.name === 'AN94_Bolt_Carrier' ||
            child.name === 'AWM_Bolt_Root'
          ) {
            if (!vm.boltNode) {
              vm.boltNode = child;
              vm.boltRestX = child.position.x;
            }
          }
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.frustumCulled = false;
            const n = mesh.name;
            if (weaponId === 'ak47' && (n.includes('Wood') || n.includes('Buttstock') || n.includes('Pistol_Grip'))) {
              mesh.material = getWalnutWoodMat();
            } else if (weaponId === 'awm' && (n.includes('Chassis') || n.includes('Stock'))) {
              mesh.material = awmOliveMat;
            } else if (weaponId === 'an94' && (n.includes('Chassis') || n.includes('Handguard') || n.includes('Stock') || n.includes('Pistol_Grip'))) {
              mesh.material = an94PolyMat;
            } else if (n.includes('Optic_Lens') || n.includes('Scope_Lens')) {
              mesh.material = new THREE.MeshBasicMaterial({
                color: 0x38d9ff,
                transparent: true,
                opacity: 0.08,
                depthWrite: false,
              });
            } else if (n.includes('Bolt') || n.includes('Charging_Handle')) {
              mesh.material = new THREE.MeshStandardMaterial({
                color: 0x8d97a6,
                roughness: 0.24,
                metalness: 0.92,
              });
            } else {
              const m = mesh.material as THREE.MeshStandardMaterial;
              if (m && m.isMeshStandardMaterial) {
                if (m.color && m.color.r > 0.78 && m.color.g > 0.78 && m.color.b > 0.78) {
                  mesh.material = mats.gunMetal;
                } else {
                  m.envMapIntensity = 1.2;
                  m.needsUpdate = true;
                }
              }
            }
          }
        });
        modelHolder.add(sceneObj);
      },
      undefined,
      (err) => {
        console.warn(`Failed to load ${modelUrl}:`, err);
      }
    );
  } else if (weaponId === 'bow') {
    // ===== STORM BOW 半藏式流线型反曲复合战弓（TubeGeometry 弧形弓臂 + 真实动态 V 字弓弦 + 搭箭动画） =====
    const bowRig = new THREE.Group();
    // 半藏标志性 42° 侧倾举弓，视野中心完全开阔
    bowRig.rotation.z = 0.68;
    root.add(bowRig);

    // 1. 镂空战术弓把 (Riser) + 发光瞄具窗
    addPart(bowRig, new THREE.BoxGeometry(0.032, 0.22, 0.052), bodyMat, 0, 0, -0.36);
    addPart(bowRig, new THREE.BoxGeometry(0.018, 0.14, 0.02), gripMat, 0, -0.02, -0.33);
    addPart(bowRig, new THREE.TorusGeometry(0.026, 0.004, 8, 20), glowMat, 0.03, 0.04, -0.38);

    // 2. 流线型反曲弓臂 (CatmullRomCurve3 + TubeGeometry，告别方块感！)
    const upperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.1, -0.36),
      new THREE.Vector3(0, 0.24, -0.33),
      new THREE.Vector3(0, 0.36, -0.26),
      new THREE.Vector3(0, 0.44, -0.29),
    ]);
    const lowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.1, -0.36),
      new THREE.Vector3(0, -0.24, -0.33),
      new THREE.Vector3(0, -0.36, -0.26),
      new THREE.Vector3(0, -0.44, -0.29),
    ]);
    bowRig.add(new THREE.Mesh(new THREE.TubeGeometry(upperCurve, 18, 0.014, 8, false), gripMat));
    bowRig.add(new THREE.Mesh(new THREE.TubeGeometry(lowerCurve, 18, 0.014, 8, false), gripMat));
    // 弓臂青蓝发光龙魂能量脊
    bowRig.add(new THREE.Mesh(new THREE.TubeGeometry(upperCurve, 14, 0.006, 6, false), glowMat));
    bowRig.add(new THREE.Mesh(new THREE.TubeGeometry(lowerCurve, 14, 0.006, 6, false), glowMat));

    // 3. 上下双复合滑轮 (Cams)
    addPart(bowRig, new THREE.CylinderGeometry(0.032, 0.032, 0.014, 16), trimMat, 0, 0.44, -0.29, 0, 0, Math.PI / 2);
    addPart(bowRig, new THREE.CylinderGeometry(0.032, 0.032, 0.014, 16), trimMat, 0, -0.44, -0.29, 0, 0, Math.PI / 2);

    // 4. 真实动态 3 顶点能量弓弦（上滑轮 -> 箭尾扣点 -> 下滑轮，100% 物理联动绝不脱节！）
    const strPos = new Float32Array([
      0, 0.44, -0.29,
      0.025, 0.02, -0.29,
      0, -0.44, -0.29,
    ]);
    const strGeo = new THREE.BufferGeometry();
    strGeo.setAttribute('position', new THREE.BufferAttribute(strPos, 3));
    const strLine = new THREE.Line(strGeo, new THREE.LineBasicMaterial({ color: 0x7df9ff }));
    bowRig.add(strLine);
    vm.bowStringLine = strLine;
    vm.bowStringPositions = strPos;

    // 5. 高精碳纤维箭矢 + 发光能量箭头 + 三片青蓝箭羽
    const arrowGroup = new THREE.Group();
    arrowGroup.position.set(0.025, 0.02, -0.34);
    addPart(arrowGroup, new THREE.CylinderGeometry(0.005, 0.005, 0.62, 8), trimMat, 0, 0, 0, Math.PI / 2);
    const tipMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
    vm.bowTipGlow = addPart(arrowGroup, new THREE.ConeGeometry(0.016, 0.075, 4), tipMat, 0, 0, -0.33, -Math.PI / 2);
    // 三片羽翼
    for (let f = 0; f < 3; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.003, 0.08), glowMat);
      fin.position.set(0, 0, 0.25);
      fin.rotation.z = (f * Math.PI * 2) / 3;
      arrowGroup.add(fin);
    }
    bowRig.add(arrowGroup);
    vm.arrowNode = arrowGroup;

    // 左手持弓护腕
    addPart(bowRig, new THREE.BoxGeometry(0.065, 0.056, 0.24), sleeveMat, -0.02, -0.06, -0.24, 0.12, -0.15, 0);

    muzzleZ = -0.68;
    muzzleY = 0.02;
    hipPos = new THREE.Vector3(0.24, -0.16, -0.38);
    adsPos = new THREE.Vector3(0.11, -0.11, -0.34);
  } else if (weaponId === 'launcher') {
    // ===== M32-R 狂鼠式转轮榴弹发射器（大口径炮管 + 6孔旋转转轮弹鼓 + 废土警戒涂装） =====
    const drumGroup = new THREE.Group();
    drumGroup.position.set(0, 0.01, -0.18);
    // 转轮弹鼓中心轴 + 6 发橙色发光榴弹腔室
    addPart(drumGroup, new THREE.CylinderGeometry(0.068, 0.068, 0.14, 16), bodyMat, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      addPart(
        drumGroup,
        new THREE.CylinderGeometry(0.017, 0.017, 0.15, 10),
        glowMat,
        Math.cos(ang) * 0.042,
        Math.sin(ang) * 0.042,
        0,
        Math.PI / 2
      );
    }
    root.add(drumGroup);
    vm.drumNode = drumGroup;

    // 粗短大口径榴弹炮管 + 黄黑警戒炮口箍
    addPart(root, new THREE.CylinderGeometry(0.036, 0.038, 0.34, 16), bodyMat, 0, 0.032, -0.44, Math.PI / 2);
    addPart(root, new THREE.CylinderGeometry(0.044, 0.044, 0.055, 16), mats.hazard, 0, 0.032, -0.58, Math.PI / 2);
    // 顶部框架桥 + 仰角测距标尺框
    addPart(root, new THREE.BoxGeometry(0.042, 0.022, 0.44), trimMat, 0, 0.095, -0.24);
    addPart(root, new THREE.BoxGeometry(0.05, 0.04, 0.01), glowMat, 0, 0.122, -0.32);
    // 后机匣与厚重握把
    addPart(root, new THREE.BoxGeometry(0.072, 0.09, 0.16), bodyMat, 0, 0.01, 0.0);
    addPart(root, new THREE.BoxGeometry(0.048, 0.14, 0.068), gripMat, 0, -0.09, 0.04, -0.24);
    // 左侧前握把与战术衣袖
    addPart(root, new THREE.BoxGeometry(0.042, 0.11, 0.048), gripMat, 0, -0.065, -0.42);
    addPart(root, new THREE.BoxGeometry(0.075, 0.065, 0.24), sleeveMat, -0.09, -0.09, -0.26, 0.2, -0.35, 0.2);

    muzzleZ = -0.64;
    muzzleY = 0.032;
    hipPos = new THREE.Vector3(0.24, -0.23, -0.44);
    adsPos = new THREE.Vector3(0, -0.14, -0.32);
  } else if (weaponId === 'vx9') {
    addPart(root, new THREE.BoxGeometry(0.062, 0.092, 0.34), bodyMat, 0, 0, -0.1);
    addPart(root, new THREE.BoxGeometry(0.05, 0.05, 0.16), gripMat, 0, -0.01, -0.32);
    addPart(root, new THREE.CylinderGeometry(0.018, 0.018, 0.14, 12), trimMat, 0, 0.005, -0.44, Math.PI / 2);
    addPart(root, new THREE.BoxGeometry(0.036, 0.22, 0.055), gripMat, 0, -0.12, -0.24, 0.22);
    addPart(root, new THREE.BoxGeometry(0.042, 0.12, 0.055), gripMat, 0, -0.09, 0.02, -0.22);
    addPart(root, new THREE.BoxGeometry(0.066, 0.014, 0.14), glowMat, 0, 0.026, -0.18);
    addPart(root, new THREE.BoxGeometry(0.048, 0.014, 0.07), bodyMat, 0, 0.055, -0.08);
    addPart(root, new THREE.TorusGeometry(0.024, 0.004, 8, 20), trimMat, 0, 0.088, -0.08);
    addPart(root, new THREE.BoxGeometry(0.005, 0.005, 0.005), glowMat, 0, 0.088, -0.08);
    addPart(root, new THREE.BoxGeometry(0.07, 0.06, 0.22), sleeveMat, -0.08, -0.09, -0.18, 0.2, -0.3, 0.2);

    muzzleZ = -0.52;
    hipPos = new THREE.Vector3(0.22, -0.22, -0.4);
    adsPos = new THREE.Vector3(0, -0.088, -0.26);
  } else {
    addPart(root, new THREE.BoxGeometry(0.042, 0.056, 0.24), bodyMat, 0, 0.01, -0.08);
    addPart(root, new THREE.BoxGeometry(0.046, 0.034, 0.23), trimMat, 0, 0.032, -0.08);
    addPart(root, new THREE.BoxGeometry(0.038, 0.13, 0.055), gripMat, 0, -0.07, 0.01, -0.24);
    addPart(root, new THREE.BoxGeometry(0.048, 0.008, 0.07), glowMat, 0, 0.034, -0.12);
    addPart(root, new THREE.BoxGeometry(0.01, 0.014, 0.014), glowMat, 0, 0.054, -0.18);

    muzzleZ = -0.24;
    hipPos = new THREE.Vector3(0.2, -0.21, -0.36);
    adsPos = new THREE.Vector3(0, -0.065, -0.25);
  }

  // 枪口锚点、3D 枪口焰与动态点光源
  vm.muzzlePoint.position.set(0, muzzleY, muzzleZ);
  root.add(vm.muzzlePoint);

  const flashGeo = new THREE.OctahedronGeometry(0.075, 0);
  flashGeo.scale(1, 1, 2.5);
  const flashMat = new THREE.MeshBasicMaterial({
    color: spec.tracerColor,
    transparent: true,
    opacity: 0.92,
  });
  vm.muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
  vm.muzzleFlash.position.copy(vm.muzzlePoint.position);
  vm.muzzleFlash.visible = false;
  root.add(vm.muzzleFlash);

  vm.muzzleLight.position.copy(vm.muzzlePoint.position);
  root.add(vm.muzzleLight);

  vm.hipPos = hipPos;
  vm.adsPos = adsPos;
  root.position.copy(hipPos);

  return vm;
}
