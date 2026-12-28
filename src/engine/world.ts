import * as THREE from 'three';
import { getMapDef, MAP_HALF_SIZE, type MapBox } from '../../shared/mapData.ts';
import type { MapId, Team } from '../../shared/types.ts';
import type { MaterialBank } from './textures.ts';

export interface HardpointVisual {
  group: THREE.Group;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  light: THREE.PointLight;
}

export interface ArenaHandle {
  root: THREE.Group;
  hardpoint: HardpointVisual;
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

  // +z / -z 斜坡（如沙漠灰 A 大斜坡与 A 小道斜坡）
  const hd = b.d * 0.5;
  const hh = b.h * 0.5;
  if (b.rampDir === '+z') {
    shape.moveTo(-hd, -hh);
    shape.lineTo(hd, -hh);
    shape.lineTo(hd, hh);
    shape.closePath();
  } else {
    shape.moveTo(-hd, -hh);
    shape.lineTo(hd, -hh);
    shape.lineTo(-hd, hh);
    shape.closePath();
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: b.w, bevelEnabled: false });
  geo.translate(0, 0, -b.w * 0.5);
  // 绕 Y 轴旋转 -90° 使 2D X 轴对齐世界 +Z 轴
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(b.x, b.y, b.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 构建指定地图的 3A 场景（支持 'orbital' 夜战科幻轨道前哨 & 'dust2' 经典烈日沙漠灰）
 */
export function buildArenaScene(scene: THREE.Scene, mats: MaterialBank, mapId: MapId = 'orbital'): ArenaHandle {
  const def = getMapDef(mapId);
  const isDesert = def.theme === 'desert';
  const root = new THREE.Group();
  scene.add(root);

  // 1. 天空与大气雾效
  if (isDesert) {
    scene.background = new THREE.Color(0x9bc4e6);
    scene.fog = new THREE.FogExp2(0xd8bd92, 0.0042);
  } else {
    scene.background = new THREE.Color(0x09101b);
    scene.fog = new THREE.FogExp2(0x0c1524, 0.0135);
  }

  // 2. 主光源与软阴影
  const hemi = isDesert
    ? new THREE.HemisphereLight(0xd9ecff, 0xb88b54, 1.35)
    : new THREE.HemisphereLight(0x9bc8f5, 0x2d3646, 1.25);
  root.add(hemi);

  const dirLight = isDesert
    ? new THREE.DirectionalLight(0xfff1d6, 2.85)
    : new THREE.DirectionalLight(0xe6f2ff, 2.45);
  dirLight.position.set(isDesert ? 34 : 28, isDesert ? 52 : 46, isDesert ? 24 : 22);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 5;
  dirLight.shadow.camera.far = 240;
  const d = def.halfSize + 14;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  root.add(dirLight);

  // 3. 地面（自适应当前地图尺寸）
  const floorMat = isDesert ? mats.sand_floor : mats.floor;
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(def.halfSize * 2 + 4, def.halfSize * 2 + 4),
    floorMat
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // 4. 渲染当前地图所有共享几何体
  for (const b of def.boxes) {
    const mat = mats[b.mat] || (isDesert ? mats.sandstone : mats.concrete);
    if (b.rampDir) {
      root.add(createRampMesh(b, mat));
      continue;
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = b.mat !== 'glass_tactical';
    mesh.receiveShadow = true;
    root.add(mesh);

    if (b.emissive) {
      const stripGeo = new THREE.BoxGeometry(b.w + 0.08, 0.14, b.d + 0.08);
      const stripMat = new THREE.MeshBasicMaterial({ color: b.emissive });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(b.x, b.y + b.h * 0.35, b.z);
      root.add(strip);
    }
  }

  // 5. 地图专属氛围装饰与天际线
  if (isDesert) {
    // 沙漠灰上 B 洞、下 B 洞与 A 门房室内暖黄吊灯补光
    const addWarm = (x: number, y: number, z: number, intensity = 16) => {
      const l = new THREE.PointLight(0xffb454, intensity, 26, 1.5);
      l.position.set(x, y, z);
      root.add(l);
    };
    addWarm(-60, 5.4, -5, 22); // 上 B 洞
    addWarm(-34, 4.8, -5, 16); // 下 B 洞
    addWarm(45, 5.0, 45, 20); // A 门蓝门房
    addWarm(18, 2.2, -42, 16); // CT 警家地道

    // 沙漠烈日视觉球体
    const sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(10, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff7dc })
    );
    sunMesh.position.set(135, 145, 95);
    root.add(sunMesh);

    // 远景中东砂岩城楼与圆顶塔剪影
    const farMat = new THREE.MeshStandardMaterial({ color: 0xc29e6d, roughness: 0.92, metalness: 0.02 });
    const farTowers = [
      [-115, 24, -115, 24, 48, 24],
      [118, 30, -110, 26, 60, 26],
      [-120, 20, 108, 22, 40, 22],
      [115, 26, 112, 24, 52, 24],
      [0, 34, -135, 22, 68, 22],
    ];
    for (const [x, y, z, w, h, dep] of farTowers) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), farMat);
      t.position.set(x, y, z);
      root.add(t);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), farMat);
      dome.position.set(x, y + h * 0.5, z);
      root.add(dome);
    }

    // A 点 / B 点醒目经典红漆涂鸦标牌
    const addSiteSign = (label: string, x: number, y: number, z: number, ry = 0) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(180, 32, 32, 0.9)';
      ctx.fillRect(10, 10, 236, 108);
      ctx.strokeStyle = '#f5e6c8';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, 228, 100);
      ctx.fillStyle = '#fff5e0';
      ctx.font = 'bold 58px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 128, 84);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 2.1),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide })
      );
      sign.position.set(x, y, z);
      sign.rotation.y = ry;
      root.add(sign);
    };
    addSiteSign('SITE A', 83.2, 6.8, -58, -Math.PI / 2);
    addSiteSign('GOOSE', 66, 6.6, -83.2, 0);
    addSiteSign('SITE B', -83.2, 5.6, -54, Math.PI / 2);
  } else {
    const addPoint = (color: number, intensity: number, dist: number, x: number, y: number, z: number) => {
      const l = new THREE.PointLight(color, intensity, dist, 1.6);
      l.position.set(x, y, z);
      root.add(l);
    };
    addPoint(0x00d4ff, 22, 26, 0, 5.5, 0);
    addPoint(0x2892ff, 16, 22, -22, 4.2, 0);
    addPoint(0xff6b2b, 18, 24, 24, 5.0, 0);
    addPoint(0x2589ff, 14, 20, 0, 4.5, 30);
    addPoint(0xff3b4e, 14, 20, 0, 4.5, -30);

    const ringGeo = new THREE.TorusGeometry(130, 1.8, 12, 96);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x1b4d7a, transparent: true, opacity: 0.55 });
    const orbitalRing = new THREE.Mesh(ringGeo, ringMat);
    orbitalRing.position.set(0, 38, -80);
    orbitalRing.rotation.set(0.45, 0.2, 0.12);
    root.add(orbitalRing);

    const towerMat = new THREE.MeshStandardMaterial({ color: 0x0f1724, roughness: 0.85, metalness: 0.4 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const towerPositions = [
      [-65, 22, -62, 12, 44, 12],
      [68, 28, -55, 14, 56, 14],
      [-70, 18, 52, 12, 36, 12],
      [65, 24, 60, 14, 48, 14],
      [0, 32, -85, 18, 64, 16],
    ];
    for (const [x, y, z, w, h, dep] of towerPositions) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), towerMat);
      t.position.set(x, y, z);
      root.add(t);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), beaconMat);
      beacon.position.set(x, y + h * 0.5 + 1, z);
      root.add(beacon);
    }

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
    root.add(stars);
  }

  // 6. 动态热点全息投影光圈 + 光柱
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
      opacity: isDesert ? 0.08 : 0.11,
      depthWrite: false,
    })
  );
  beam.position.y = 3.0;
  hpGroup.add(beam);

  const hpLight = new THREE.PointLight(0x00e5ff, isDesert ? 4 : 8, 16, 1.8);
  hpLight.position.y = 2.0;
  hpGroup.add(hpLight);
  root.add(hpGroup);

  return { root, hardpoint: { group: hpGroup, ring, beam, light: hpLight } };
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

  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), armorMat);
  bodyMesh.position.set(0, 1.08, 0);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.36), teamMat);
  chestPlate.position.set(0, 1.18, 0);
  group.add(chestPlate);

  const lShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.26), teamMat);
  lShoulder.position.set(-0.37, 1.3, 0);
  group.add(lShoulder);

  const rShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.26), teamMat);
  rShoulder.position.set(0.37, 1.3, 0);
  group.add(rShoulder);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.34), armorMat);
  headMesh.position.set(0, 1.62, 0);
  headMesh.castShadow = true;
  group.add(headMesh);

  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), visorMat);
  visorMesh.position.set(0, 1.64, -0.16);
  group.add(visorMesh);

  const legGeo = new THREE.BoxGeometry(0.2, 0.72, 0.22);
  const leftLeg = new THREE.Mesh(legGeo, armorMat);
  leftLeg.position.set(-0.15, 0.36, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, armorMat);
  rightLeg.position.set(0.15, 0.36, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const gunMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.65), armorMat);
  gunMesh.position.set(0.32, 1.12, -0.34);
  group.add(gunMesh);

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
