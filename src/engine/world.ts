import * as THREE from 'three';
import { getMapDef, type MapBox } from '../../shared/mapData.ts';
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
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(b.x, b.y, b.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 构建 3A 地图场景（支持 'frostbite' 极地要塞 / 'neoncity' 赛博天台 / 'orbital' 轨道前哨）
 */
export function buildArenaScene(scene: THREE.Scene, mats: MaterialBank, mapId: MapId = 'frostbite'): ArenaHandle {
  const def = getMapDef(mapId);
  const theme = def.theme;
  const root = new THREE.Group();
  scene.add(root);

  // 1. 天空与大气雾效（柔和护眼对比度，绝不泛白晃眼）
  if (theme === 'arctic') {
    scene.background = new THREE.Color(0x55718c);
    scene.fog = new THREE.FogExp2(0x6e8ba6, 0.0046);
  } else if (theme === 'cyber') {
    scene.background = new THREE.Color(0x0b0718);
    scene.fog = new THREE.FogExp2(0x130b26, 0.0052);
  } else {
    scene.background = new THREE.Color(0x09101b);
    scene.fog = new THREE.FogExp2(0x0c1524, 0.0135);
  }

  // 2. 主光源与软阴影
  const hemi =
    theme === 'arctic'
      ? new THREE.HemisphereLight(0xaac7e0, 0x4c5f73, 0.82)
      : theme === 'cyber'
      ? new THREE.HemisphereLight(0x5872cc, 0x22102e, 0.95)
      : new THREE.HemisphereLight(0x9bc8f5, 0x2d3646, 1.15);
  root.add(hemi);

  const dirLight =
    theme === 'arctic'
      ? new THREE.DirectionalLight(0xdce9f5, 1.48)
      : theme === 'cyber'
      ? new THREE.DirectionalLight(0x94c2f5, 1.65)
      : new THREE.DirectionalLight(0xe6f2ff, 2.2);
  dirLight.position.set(36, 56, 26);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 5;
  dirLight.shadow.camera.far = 260;
  const d = def.halfSize + 14;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  root.add(dirLight);

  // 3. 地面
  const floorMat = theme === 'arctic' ? mats.snow_floor : theme === 'cyber' ? mats.cyber_floor : mats.floor;
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(def.halfSize * 2 + 4, def.halfSize * 2 + 4),
    floorMat
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // 4. 渲染所有共享地图几何体
  for (const b of def.boxes) {
    const mat = mats[b.mat] || mats.concrete;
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
      const stripGeo = new THREE.BoxGeometry(b.w + 0.1, 0.18, b.d + 0.1);
      const stripMat = new THREE.MeshBasicMaterial({ color: b.emissive });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(b.x, b.y + b.h * 0.36, b.z);
      root.add(strip);
    }
  }

  // 5. 地图专属宏大远景与氛围光源
  if (theme === 'arctic') {
    // 室内机库与地下供暖通道暖橙灯光
    const addWarm = (x: number, y: number, z: number, i = 20) => {
      const l = new THREE.PointLight(0xff9b42, i, 34, 1.5);
      l.position.set(x, y, z);
      root.add(l);
    };
    addWarm(-52, 7.2, -16, 22);
    addWarm(-52, 7.2, 16, 22);
    addWarm(0, 3.0, 0, 18);

    // 远景连绵极地雪山冰川山峰
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x6f879e, roughness: 0.9, metalness: 0.04 });
    const peaks = [
      [-130, 38, -125, 54, 76],
      [-40, 46, -145, 66, 92],
      [65, 42, -140, 58, 84],
      [140, 36, -110, 52, 72],
      [-145, 34, 65, 50, 68],
      [145, 40, 85, 56, 80],
    ];
    for (const [x, y, z, r, h] of peaks) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), peakMat);
      cone.position.set(x, y, z);
      root.add(cone);
    }

    // 空中飘雪粒子
    const snowCount = 700;
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 165;
      snowPos[i * 3 + 1] = 2 + Math.random() * 28;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 165;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    root.add(
      new THREE.Points(
        snowGeo,
        new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0.78 })
      )
    );
  } else if (theme === 'cyber') {
    // 赛博霓虹点光源（品红 + 青蓝 + 琥珀）
    const addNeon = (color: number, x: number, y: number, z: number, i = 28) => {
      const l = new THREE.PointLight(color, i, 44, 1.5);
      l.position.set(x, y, z);
      root.add(l);
    };
    addNeon(0x00f0ff, 0, 8, 0, 30);
    addNeon(0xff2a85, -50, 7, -18, 28);
    addNeon(0x00f0ff, -50, 7, 18, 28);
    addNeon(0xffa726, 56, 6, 0, 24);
    addNeon(0x28a9ff, 0, 6, 62, 22);
    addNeon(0xff2a85, 0, 6, -62, 22);

    // 东侧停机坪巨大发光 "H" 标志
    const hCanvas = document.createElement('canvas');
    hCanvas.width = 256;
    hCanvas.height = 256;
    const hCtx = hCanvas.getContext('2d')!;
    hCtx.clearRect(0, 0, 256, 256);
    hCtx.strokeStyle = '#ffb830';
    hCtx.lineWidth = 14;
    hCtx.beginPath();
    hCtx.arc(128, 128, 108, 0, Math.PI * 2);
    hCtx.stroke();
    hCtx.fillStyle = '#ffb830';
    hCtx.font = 'bold 148px sans-serif';
    hCtx.textAlign = 'center';
    hCtx.textBaseline = 'middle';
    hCtx.fillText('H', 128, 134);
    const heliMark = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hCanvas), transparent: true })
    );
    heliMark.rotation.x = -Math.PI / 2;
    heliMark.position.set(56, 0.54, 0);
    root.add(heliMark);

    // 环绕天台的赛博摩天大楼群与发光霓虹楼顶线
    const skyMat = new THREE.MeshStandardMaterial({ color: 0x0d1022, roughness: 0.7, metalness: 0.5 });
    const skyscrapers = [
      [-128, 42, -110, 24, 110, 24, 0xff2a85],
      [-55, 54, -135, 28, 130, 28, 0x00f0ff],
      [48, 60, -138, 26, 145, 26, 0xff2a85],
      [130, 48, -105, 24, 118, 24, 0x00f0ff],
      [-135, 38, 95, 26, 100, 26, 0x00f0ff],
      [132, 46, 105, 28, 115, 28, 0xffa726],
    ];
    for (const [x, y, z, w, h, dep, glow] of skyscrapers) {
      const bld = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), skyMat);
      bld.position.set(x, y, z);
      root.add(bld);
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.6, 1.4, dep + 0.6),
        new THREE.MeshBasicMaterial({ color: glow })
      );
      crown.position.set(x, y + h * 0.5 - 2, z);
      root.add(crown);
    }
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
    root.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: 0xbad9ff, size: 0.9, transparent: true, opacity: 0.75 })
      )
    );
  }

  // 6. 动态热点全息投影光圈 + 光柱
  const hpGroup = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(5.8, 6.5, 48),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  hpGroup.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(6.0, 6.0, 7.0, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: theme === 'arctic' ? 0.1 : 0.13,
      depthWrite: false,
    })
  );
  beam.position.y = 3.5;
  hpGroup.add(beam);

  const hpLight = new THREE.PointLight(0x00e5ff, theme === 'arctic' ? 4 : 10, 20, 1.8);
  hpLight.position.y = 2.2;
  hpGroup.add(hpLight);
  root.add(hpGroup);

  return { root, hardpoint: { group: hpGroup, ring, beam, light: hpLight } };
}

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
