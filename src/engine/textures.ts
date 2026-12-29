import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialBank {
  floor: THREE.MeshStandardMaterial;
  snow_floor: THREE.MeshStandardMaterial;
  cyber_floor: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  metal_dark: THREE.MeshStandardMaterial;
  metal_panel: THREE.MeshStandardMaterial;
  crate_blue: THREE.MeshStandardMaterial;
  crate_orange: THREE.MeshStandardMaterial;
  glass_tactical: THREE.MeshPhysicalMaterial;
  hazard: THREE.MeshStandardMaterial;
  core_pillar: THREE.MeshStandardMaterial;
  floor_deck: THREE.MeshStandardMaterial;
  snow_rock: THREE.MeshStandardMaterial;
  arctic_wall: THREE.MeshStandardMaterial;
  ice_block: THREE.MeshPhysicalMaterial;
  cyber_wall: THREE.MeshStandardMaterial;
  neon_pink: THREE.MeshStandardMaterial;
  neon_cyan: THREE.MeshStandardMaterial;
  gunMetal: THREE.MeshStandardMaterial;
  gunAccent: THREE.MeshStandardMaterial;
  gunCarbon: THREE.MeshStandardMaterial;
}

export function createMaterialBank(): MaterialBank {
  // 1. 工业战术地板（拼接混凝土 + 防滑颗粒 + 轻微湿润反光粗糙度）
  const [floorC, fCtx] = makeCanvas(512, 512);
  fCtx.fillStyle = '#252a32';
  fCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const v = 32 + Math.floor(Math.random() * 24);
    fCtx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    fCtx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  // 板块接缝
  fCtx.strokeStyle = '#151920';
  fCtx.lineWidth = 4;
  fCtx.strokeRect(2, 2, 508, 508);
  fCtx.lineWidth = 2;
  fCtx.beginPath();
  fCtx.moveTo(256, 0);
  fCtx.lineTo(256, 512);
  fCtx.moveTo(0, 256);
  fCtx.lineTo(512, 256);
  fCtx.stroke();
  // 角落铆钉
  fCtx.fillStyle = '#3c4554';
  for (const x of [14, 242, 270, 498]) {
    for (const y of [14, 242, 270, 498]) {
      fCtx.fillRect(x - 3, y - 3, 6, 6);
    }
  }

  const [floorRoughC, frCtx] = makeCanvas(512, 512);
  frCtx.fillStyle = '#999999';
  frCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 400; i++) {
    const shade = 75 + Math.floor(Math.random() * 90);
    frCtx.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
    frCtx.beginPath();
    frCtx.arc(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 32, 0, Math.PI * 2);
    frCtx.fill();
  }

  const floor = new THREE.MeshStandardMaterial({
    map: finalizeTex(floorC, 22, 22, true),
    roughnessMap: finalizeTex(floorRoughC, 22, 22, false),
    bumpMap: finalizeTex(floorC, 22, 22, false),
    bumpScale: 0.04,
    roughness: 0.62,
    metalness: 0.22,
  });

  // 2. 工业装甲墙面（混凝土+拼接凹槽）
  const [concC, cCtx] = makeCanvas(512, 512);
  cCtx.fillStyle = '#343b46';
  cCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    const v = 45 + Math.floor(Math.random() * 25);
    cCtx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
    cCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  cCtx.strokeStyle = '#1b2028';
  cCtx.lineWidth = 6;
  cCtx.strokeRect(4, 4, 504, 248);
  cCtx.strokeRect(4, 260, 504, 248);
  // 细微发光条纹细节
  cCtx.fillStyle = '#475263';
  cCtx.fillRect(20, 244, 472, 6);

  const concrete = new THREE.MeshStandardMaterial({
    map: finalizeTex(concC, 2, 1, true),
    bumpMap: finalizeTex(concC, 2, 1, false),
    bumpScale: 0.05,
    roughness: 0.72,
    metalness: 0.18,
  });

  // 3. 深色战术合金面板
  const [panelC, pCtx] = makeCanvas(512, 512);
  pCtx.fillStyle = '#202630';
  pCtx.fillRect(0, 0, 512, 512);
  pCtx.strokeStyle = '#10141a';
  pCtx.lineWidth = 5;
  pCtx.strokeRect(6, 6, 500, 500);
  pCtx.strokeStyle = '#38465a';
  pCtx.lineWidth = 2;
  pCtx.strokeRect(20, 20, 472, 472);
  // 散热格栅
  pCtx.fillStyle = '#141920';
  for (let y = 60; y < 220; y += 18) {
    pCtx.fillRect(48, y, 416, 8);
  }
  // 底部战术标识线
  pCtx.fillStyle = '#2d8cff';
  pCtx.fillRect(48, 430, 140, 10);
  pCtx.fillStyle = '#536277';
  pCtx.fillRect(200, 430, 264, 10);

  const metal_panel = new THREE.MeshStandardMaterial({
    map: finalizeTex(panelC, 1, 1, true),
    bumpMap: finalizeTex(panelC, 1, 1, false),
    bumpScale: 0.04,
    roughness: 0.36,
    metalness: 0.72,
  });

  const metal_dark = new THREE.MeshStandardMaterial({
    map: finalizeTex(panelC, 2, 2, true),
    color: 0x8b98ab,
    roughness: 0.42,
    metalness: 0.78,
  });

  // 4. 瓦楞集装箱贴图生成器
  const makeCrateMat = (baseHex: string, darkHex: string) => {
    const [cc, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 28) {
      ctx.fillStyle = darkHex;
      ctx.fillRect(x, 0, 12, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 12, 0, 4, 512);
    }
    ctx.strokeStyle = '#181c22';
    ctx.lineWidth = 18;
    ctx.strokeRect(0, 0, 512, 512);
    // 编号印字
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('VNG-04 // ORBITAL', 44, 96);
    return new THREE.MeshStandardMaterial({
      map: finalizeTex(cc, 1, 1, true),
      bumpMap: finalizeTex(cc, 1, 1, false),
      bumpScale: 0.06,
      roughness: 0.48,
      metalness: 0.55,
    });
  };

  const crate_blue = makeCrateMat('#1d4b7a', '#133252');
  const crate_orange = makeCrateMat('#b84d1a', '#85350f');

  // 5. 黄黑工业警示条纹
  const [hazC, hCtx] = makeCanvas(256, 256);
  hCtx.fillStyle = '#1b1f26';
  hCtx.fillRect(0, 0, 256, 256);
  hCtx.fillStyle = '#e5a018';
  for (let i = -256; i < 512; i += 48) {
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i + 24, 0);
    hCtx.lineTo(i - 104, 256);
    hCtx.lineTo(i - 128, 256);
    hCtx.closePath();
    hCtx.fill();
  }
  const hazard = new THREE.MeshStandardMaterial({
    map: finalizeTex(hazC, 2, 1, true),
    roughness: 0.45,
    metalness: 0.4,
  });

  // 6. 战术防弹玻璃
  const glass_tactical = new THREE.MeshPhysicalMaterial({
    color: 0x7cd8ff,
    roughness: 0.12,
    metalness: 0.1,
    transmission: 0.62,
    transparent: true,
    opacity: 0.52,
    ior: 1.45,
  });

  // 7. 轨道核心能量柱
  const [coreC, coCtx] = makeCanvas(256, 512);
  coCtx.fillStyle = '#0d1a26';
  coCtx.fillRect(0, 0, 256, 512);
  coCtx.fillStyle = '#00e5ff';
  for (let y = 24; y < 512; y += 64) {
    coCtx.fillRect(16, y, 224, 14);
  }
  const core_pillar = new THREE.MeshStandardMaterial({
    map: finalizeTex(coreC, 1, 2, true),
    emissive: new THREE.Color(0x00c8ff),
    emissiveMap: finalizeTex(coreC, 1, 2, true),
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.85,
  });

  // 8. 高架金属甲板
  const floor_deck = new THREE.MeshStandardMaterial({
    map: finalizeTex(panelC, 3, 1, true),
    color: 0xaab7c9,
    roughness: 0.38,
    metalness: 0.72,
  });

  // 9. 武器专用拉丝钛合金 + 碳纤维材质
  const [carbC, cbCtx] = makeCanvas(128, 128);
  cbCtx.fillStyle = '#181c22';
  cbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      cbCtx.fillStyle = (x + y) % 16 === 0 ? '#242a34' : '#12161c';
      cbCtx.fillRect(x, y, 6, 6);
    }
  }

  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x262d38,
    roughness: 0.28,
    metalness: 0.88,
  });

  const gunAccent = new THREE.MeshStandardMaterial({
    color: 0x4b586c,
    roughness: 0.32,
    metalness: 0.82,
  });

  const gunCarbon = new THREE.MeshStandardMaterial({
    map: finalizeTex(carbC, 3, 3, true),
    bumpMap: finalizeTex(carbC, 3, 3, false),
    bumpScale: 0.015,
    roughness: 0.42,
    metalness: 0.45,
  });

  // 10. 极地科考要塞专属 PBR 材质（积雪地面、极地钢构墙、冰岩、晶莹冰块）
  const [snC, snCtx] = makeCanvas(512, 512);
  snCtx.fillStyle = '#d6e3f0';
  snCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8000; i++) {
    const v = 205 + Math.floor(Math.random() * 42);
    snCtx.fillStyle = `rgb(${v},${v + 5},${Math.min(255, v + 12)})`;
    snCtx.fillRect(Math.random() * 512, Math.random() * 512, 4, 3);
  }
  snCtx.strokeStyle = 'rgba(130, 160, 190, 0.25)';
  snCtx.lineWidth = 3;
  snCtx.strokeRect(4, 4, 504, 504);
  const snow_floor = new THREE.MeshStandardMaterial({
    map: finalizeTex(snC, 28, 28, true),
    bumpMap: finalizeTex(snC, 28, 28, false),
    bumpScale: 0.05,
    roughness: 0.72,
    metalness: 0.06,
  });

  const [awC, awCtx] = makeCanvas(512, 512);
  awCtx.fillStyle = '#c2cedb';
  awCtx.fillRect(0, 0, 512, 512);
  awCtx.strokeStyle = '#6f8094';
  awCtx.lineWidth = 6;
  awCtx.strokeRect(4, 4, 504, 248);
  awCtx.strokeRect(4, 260, 504, 248);
  awCtx.fillStyle = '#e85d22'; // 极地醒目橙红警戒条
  awCtx.fillRect(16, 430, 480, 22);
  awCtx.fillStyle = '#2b3847';
  awCtx.font = 'bold 28px monospace';
  awCtx.fillText('FROSTBITE // SEC-09', 36, 92);
  const arctic_wall = new THREE.MeshStandardMaterial({
    map: finalizeTex(awC, 2, 1, true),
    bumpMap: finalizeTex(awC, 2, 1, false),
    bumpScale: 0.04,
    roughness: 0.52,
    metalness: 0.35,
  });

  const [srC, srCtx] = makeCanvas(512, 512);
  srCtx.fillStyle = '#4e5d6e';
  srCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const isSnow = Math.random() > 0.62;
    srCtx.fillStyle = isSnow ? 'rgba(220,236,250,0.45)' : 'rgba(42,52,66,0.5)';
    srCtx.fillRect(Math.random() * 512, Math.random() * 512, 8, 5);
  }
  const snow_rock = new THREE.MeshStandardMaterial({
    map: finalizeTex(srC, 2, 2, true),
    bumpMap: finalizeTex(srC, 2, 2, false),
    bumpScale: 0.1,
    roughness: 0.84,
    metalness: 0.08,
  });

  const ice_block = new THREE.MeshPhysicalMaterial({
    color: 0x8be2ff,
    roughness: 0.18,
    metalness: 0.08,
    transmission: 0.35,
    transparent: true,
    opacity: 0.86,
    ior: 1.31,
  });

  // 11. 霓虹赛博天台专属 PBR 材质（湿润反光柏油、深紫合金幕墙、品红/青蓝霓虹灯箱）
  const [cfC, cfCtx] = makeCanvas(512, 512);
  cfCtx.fillStyle = '#141724';
  cfCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    const v = 18 + Math.floor(Math.random() * 20);
    cfCtx.fillStyle = `rgb(${v},${v + 2},${v + 12})`;
    cfCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  cfCtx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
  cfCtx.lineWidth = 3;
  cfCtx.strokeRect(4, 4, 504, 504);
  const cyber_floor = new THREE.MeshStandardMaterial({
    map: finalizeTex(cfC, 30, 30, true),
    roughnessMap: finalizeTex(floorRoughC, 30, 30, false),
    roughness: 0.34,
    metalness: 0.42,
  });

  const [cwC, cwCtx] = makeCanvas(512, 512);
  cwCtx.fillStyle = '#181c2e';
  cwCtx.fillRect(0, 0, 512, 512);
  cwCtx.strokeStyle = '#0c0f1a';
  cwCtx.lineWidth = 8;
  for (let y = 0; y < 512; y += 64) {
    cwCtx.strokeRect(4, y + 4, 504, 56);
  }
  cwCtx.fillStyle = '#00e5ff';
  cwCtx.fillRect(24, 24, 180, 10);
  cwCtx.fillStyle = '#ff2a85';
  cwCtx.fillRect(220, 24, 120, 10);
  const cyber_wall = new THREE.MeshStandardMaterial({
    map: finalizeTex(cwC, 2, 1, true),
    roughness: 0.32,
    metalness: 0.76,
  });

  const neon_pink = new THREE.MeshStandardMaterial({
    color: 0xff2a85,
    emissive: new THREE.Color(0xff2a85),
    emissiveIntensity: 1.65,
    roughness: 0.2,
    metalness: 0.5,
  });

  const neon_cyan = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: new THREE.Color(0x00e5ff),
    emissiveIntensity: 1.65,
    roughness: 0.2,
    metalness: 0.5,
  });

  return {
    floor,
    snow_floor,
    cyber_floor,
    concrete,
    metal_dark,
    metal_panel,
    crate_blue,
    crate_orange,
    glass_tactical,
    hazard,
    core_pillar,
    floor_deck,
    snow_rock,
    arctic_wall,
    ice_block,
    cyber_wall,
    neon_pink,
    neon_cyan,
    gunMetal,
    gunAccent,
    gunCarbon,
  };
}

/**
 * 构建程序化科幻 HDRI 环境反射贴图（让所有金属枪械、装甲和湿润地面有 3A 级 IBL 反光）
 */
export function createSciFiEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0a111c);

  // 顶部冷白工业光带
  const lightGeo = new THREE.PlaneGeometry(18, 3);
  const topLightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 4.0, 5.2), side: THREE.DoubleSide });
  for (let i = -2; i <= 2; i++) {
    const strip = new THREE.Mesh(lightGeo, topLightMat);
    strip.position.set(0, 14, i * 8);
    strip.rotation.x = Math.PI / 2;
    envScene.add(strip);
  }

  // 两侧暖橙与青蓝环境补光板（打造经典 3A 电影冷暖反射对比）
  const sideGeo = new THREE.PlaneGeometry(24, 8);
  const cyanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.2, 3.8), side: THREE.DoubleSide });
  const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.4, 0.4), side: THREE.DoubleSide });

  const leftPanel = new THREE.Mesh(sideGeo, cyanMat);
  leftPanel.position.set(-18, 4, 0);
  leftPanel.rotation.y = Math.PI / 2;
  envScene.add(leftPanel);

  const rightPanel = new THREE.Mesh(sideGeo, warmMat);
  rightPanel.position.set(18, 4, 0);
  rightPanel.rotation.y = -Math.PI / 2;
  envScene.add(rightPanel);

  const renderTarget = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return renderTarget.texture;
}

/**
 * 极地冰原 HDRI 环境反射贴图
 */
export function createArcticEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x8db9e0);
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(5, 16, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 5.8, 6.2) })
  );
  sun.position.set(16, 20, 14);
  envScene.add(sun);
  const snowBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 50),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.6, 1.8), side: THREE.DoubleSide })
  );
  snowBounce.position.set(0, -10, 0);
  snowBounce.rotation.x = -Math.PI / 2;
  envScene.add(snowBounce);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/**
 * 霓虹赛博雨夜 HDRI 环境反射贴图（品红 + 青蓝双色霓虹反光）
 */
export function createCyberEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0818);
  const panelGeo = new THREE.PlaneGeometry(24, 10);
  const pink = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 0.4, 2.5), side: THREE.DoubleSide }));
  pink.position.set(-18, 6, 0);
  pink.rotation.y = Math.PI / 2;
  envScene.add(pink);
  const cyan = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 3.8, 4.8), side: THREE.DoubleSide }));
  cyan.position.set(18, 6, 0);
  cyan.rotation.y = -Math.PI / 2;
  envScene.add(cyan);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}
