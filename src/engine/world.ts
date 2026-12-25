import * as THREE from 'three';
import { MAP_BOXES, MAP_HALF_SIZE, type MapBox } from '../../shared/mapData.ts';
import type { Team } from '../../shared/types.ts';
import type { MaterialBank } from './textures.ts';

export interface HardpointVisual {
  group: THREE.Group;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  light: THREE.PointLight;
}

export interface RemoteAvatar {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  headMesh: THREE.Mesh;
  visorMesh: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  nameSprite: THREE.Sprite;
  scanOutline: THREE.Mesh;
  team: Team;
}

function createRampMesh(b: MapBox, mat: THREE.Material): THREE.Mesh {
  // 创建真正的三角形楔形斜坡，让玩家视觉与行走高度完全一致
  const shape = new THREE.Shape();
  if (b.rampDir === '+x' || b.rampDir === '-x') {
    const hw = b.w * 0.5;
    const hh = b.h * 0.5;
    if (b.rampDir === '+x') {
      shape.moveTo(-hw, -hh);
      shape.lineTo(hw, -hh);
      shape.lineTo(hw, hh);
      shape.closePath();
    } else {
      shape.moveTo(-hw, -hh);
      shape.lineTo(hw, -hh);
      shape.lineTo(-hw, hh);
      shape.closePath();
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: b.d, bevelEnabled: false });
    geo.translate(0, 0, -b.d * 0.5);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(b.x, b.y, b.z);
  return mesh;
}

/**
 * 构建 3A 质感“轨道发射控制前哨”地图场景
 */
export function buildArenaScene(scene: THREE.Scene, mats: MaterialBank): HardpointVisual {
  // 1. 深邃近未来夜空与体积雾效
  scene.background = new THREE.Color(0x09101b);
  scene.fog = new THREE.FogExp2(0x0c1524, 0.0135);

  // 2. 主光源（冷月光/轨道探照灯方向光 + 柔和软阴影，保证高辨识度 3A 光影）
  const hemi = new THREE.HemisphereLight(0x9bc8f5, 0x2d3646, 1.25);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xe6f2ff, 2.45);
  dirLight.position.set(28, 46, 22);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 5;
  dirLight.shadow.camera.far = 130;
  const d = 46;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  // 3. 工业战术地面 (82m x 82m)
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(MAP_HALF_SIZE * 2 + 4, MAP_HALF_SIZE * 2 + 4), mats.floor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // 4. 渲染所有共享地图几何体（确保与碰撞体 100% 一致）
  for (const b of MAP_BOXES) {
    const mat = mats[b.mat] || mats.concrete;
    if (b.rampDir) {
      scene.add(createRampMesh(b, mat));
      continue;
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = b.mat !== 'glass_tactical';
    mesh.receiveShadow = true;
    scene.add(mesh);

    // 为机柜、能量柱添加发光灯条装饰
    if (b.emissive) {
      const stripGeo = new THREE.BoxGeometry(b.w + 0.08, 0.14, b.d + 0.08);
      const stripMat = new THREE.MeshBasicMaterial({ color: b.emissive });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(b.x, b.y + b.h * 0.35, b.z);
      scene.add(strip);
    }
  }

  // 5. 3A 氛围点光源（冷暖对比：中路青色核心、西侧蓝光机房、东侧暖橙货运区）
  const addPoint = (color: number, intensity: number, dist: number, x: number, y: number, z: number) => {
    const l = new THREE.PointLight(color, intensity, dist, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
  };
  addPoint(0x00d4ff, 22, 26, 0, 5.5, 0);
  addPoint(0x2892ff, 16, 22, -22, 4.2, 0);
  addPoint(0xff6b2b, 18, 24, 24, 5.0, 0);
  addPoint(0x2589ff, 14, 20, 0, 4.5, 30); // 蓝方出生点冷光
  addPoint(0xff3b4e, 14, 20, 0, 4.5, -30); // 红方出生点红光

  // 6. 远景科幻天际线（巨大轨道环 + 远处高塔 + 星空）
  const ringGeo = new THREE.TorusGeometry(130, 1.8, 12, 96);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x1b4d7a, transparent: true, opacity: 0.55 });
  const orbitalRing = new THREE.Mesh(ringGeo, ringMat);
  orbitalRing.position.set(0, 38, -80);
  orbitalRing.rotation.set(0.45, 0.2, 0.12);
  scene.add(orbitalRing);

  // 远景工业剪影塔楼
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x0f1724, roughness: 0.85, metalness: 0.4 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const towerPositions = [
    [-65, 22, -62, 12, 44, 12],
    [68, 28, -55, 14, 56, 14],
    [-70, 18, 52, 12, 36, 12],
    [65, 24, 60, 14, 48, 14],
    [0, 32, -85, 18, 64, 16],
  ];
  for (const [x, y, z, w, h, d] of towerPositions) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerMat);
    t.position.set(x, y, z);
    scene.add(t);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), beaconMat);
    beacon.position.set(x, y + h * 0.5 + 1, z);
    scene.add(beacon);
  }

  // 星空粒子
  const starCount = 500;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 160 + Math.random() * 40;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 10;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xbad9ff, size: 0.9, transparent: true, opacity: 0.75 })
  );
  scene.add(stars);

  // 7. 蓝/红双方出生区全息地面标识线
  const blueLine = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 0.25),
    new THREE.MeshBasicMaterial({ color: 0x2299ff, side: THREE.DoubleSide })
  );
  blueLine.rotation.x = -Math.PI / 2;
  blueLine.position.set(0, 0.03, 27);
  scene.add(blueLine);

  const redLine = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 0.25),
    new THREE.MeshBasicMaterial({ color: 0xff3b52, side: THREE.DoubleSide })
  );
  redLine.rotation.x = -Math.PI / 2;
  redLine.position.set(0, 0.03, -27);
  scene.add(redLine);

  // 8. 动态热点全息投影光圈 + 光柱
  const hpGroup = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(5.6, 6.2, 48),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  hpGroup.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(5.8, 5.8, 6.0, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    })
  );
  beam.position.y = 3.0;
  hpGroup.add(beam);

  const hpLight = new THREE.PointLight(0x00e5ff, 8, 16, 1.8);
  hpLight.position.y = 2.0;
  hpGroup.add(hpLight);
  scene.add(hpGroup);

  return { group: hpGroup, ring, beam, light: hpLight };
}

/**
 * 创建高辨识度 3A 科幻战术干员模型（供联机同事与 AI 机器人显示）
 */
export function createRemoteAvatar(name: string, team: Team): RemoteAvatar {
  const group = new THREE.Group();
  const primaryColor = team === 'blue' ? 0x1e66c8 : 0xc82538;
  const glowColor = team === 'blue' ? 0x38d9ff : 0xff3b58;

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x384558,
    roughness: 0.34,
    metalness: 0.68,
  });
  const teamMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    emissive: new THREE.Color(primaryColor),
    emissiveIntensity: 0.32,
    roughness: 0.38,
    metalness: 0.48,
  });
  const visorMat = new THREE.MeshBasicMaterial({ color: glowColor });

  // 躯干战术胸甲（用于 Hitbox 命中判定）
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), armorMat);
  bodyMesh.position.set(0, 1.08, 0);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // 肩甲与胸口阵营能量核心
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.36), teamMat);
  chestPlate.position.set(0, 1.18, 0);
  group.add(chestPlate);

  const lShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.26), teamMat);
  lShoulder.position.set(-0.37, 1.3, 0);
  group.add(lShoulder);

  const rShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.26), teamMat);
  rShoulder.position.set(0.37, 1.3, 0);
  group.add(rShoulder);

  // 战术头盔（用于爆头 Hitbox 判定）
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.34), armorMat);
  headMesh.position.set(0, 1.62, 0);
  headMesh.castShadow = true;
  group.add(headMesh);

  // 发光科幻护目镜（极高辨识度，方便远距离瞄准头部）
  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), visorMat);
  visorMesh.position.set(0, 1.64, -0.16);
  group.add(visorMesh);

  // 双腿（可随移动摆动）
  const legGeo = new THREE.BoxGeometry(0.2, 0.72, 0.22);
  const leftLeg = new THREE.Mesh(legGeo, armorMat);
  leftLeg.position.set(-0.15, 0.36, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, armorMat);
  rightLeg.position.set(0.15, 0.36, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // 手持简模步枪
  const gunMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.65), armorMat);
  gunMesh.position.set(0.32, 1.12, -0.34);
  group.add(gunMesh);

  // 脉冲侦察透视轮廓（默认隐藏，按下 Q 扫描后透过墙壁高亮敌方！）
  const scanOutline = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.38, 1.05, 4, 8),
    new THREE.MeshBasicMaterial({
      color: 0xff3355,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    })
  );
  scanOutline.position.set(0, 0.95, 0);
  scanOutline.visible = false;
  scanOutline.renderOrder = 999;
  group.add(scanOutline);

  // 头顶战术铭牌 Sprite
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(8, 13, 22, 0.72)';
  ctx.fillRect(16, 12, 224, 40);
  ctx.fillStyle = team === 'blue' ? '#38d9ff' : '#ff465f';
  ctx.fillRect(16, 12, 8, 40);
  ctx.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(name, 132, 41);

  const labelTex = new THREE.CanvasTexture(canvas);
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
  );
  nameSprite.scale.set(1.5, 0.38, 1);
  nameSprite.position.set(0, 2.08, 0);
  group.add(nameSprite);

  return {
    group,
    bodyMesh,
    headMesh,
    visorMesh,
    leftLeg,
    rightLeg,
    nameSprite,
    scanOutline,
    team,
  };
}
