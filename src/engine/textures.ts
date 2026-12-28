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
  sand_floor: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  metal_dark: THREE.MeshStandardMaterial;
  metal_panel: THREE.MeshStandardMaterial;
  crate_blue: THREE.MeshStandardMaterial;
  crate_orange: THREE.MeshStandardMaterial;
  glass_tactical: THREE.MeshPhysicalMaterial;
  hazard: THREE.MeshStandardMaterial;
  core_pillar: THREE.MeshStandardMaterial;
  floor_deck: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  sand_plaster: THREE.MeshStandardMaterial;
  wood_crate: THREE.MeshStandardMaterial;
  wood_door: THREE.MeshStandardMaterial;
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

  // 10. 沙漠灰专属 4 套 PBR 材质（黄沙石板地、暖色砂岩砌块、风化灰泥墙、经典 CS 木质军火箱）
  const [sfC, sfCtx] = makeCanvas(512, 512);
  sfCtx.fillStyle = '#c9a675';
  sfCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const d = Math.floor((Math.random() - 0.5) * 34);
    sfCtx.fillStyle = `rgb(${200 + d},${166 + d},${118 + d})`;
    sfCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  sfCtx.strokeStyle = 'rgba(115, 86, 52, 0.35)';
  sfCtx.lineWidth = 3;
  for (let p = 0; p < 512; p += 128) {
    sfCtx.strokeRect(p + 2, 2, 124, 250);
    sfCtx.strokeRect(p + 2, 258, 124, 250);
  }
  const sand_floor = new THREE.MeshStandardMaterial({
    map: finalizeTex(sfC, 18, 18, true),
    bumpMap: finalizeTex(sfC, 18, 18, false),
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.04,
  });

  const [ssC, ssCtx] = makeCanvas(512, 512);
  ssCtx.fillStyle = '#cfa976';
  ssCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    const offset = (row % 2) * 64;
    for (let col = -1; col < 5; col++) {
      const x = col * 128 + offset;
      const tone = Math.floor((Math.random() - 0.5) * 20);
      ssCtx.fillStyle = `rgb(${208 + tone},${171 + tone},${122 + tone})`;
      ssCtx.fillRect(x + 3, y + 3, 122, 58);
      ssCtx.strokeStyle = '#9a784e';
      ssCtx.lineWidth = 3;
      ssCtx.strokeRect(x + 2, y + 2, 124, 60);
    }
  }
  for (let i = 0; i < 4000; i++) {
    ssCtx.fillStyle = 'rgba(90, 62, 32, 0.14)';
    ssCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  const sandstone = new THREE.MeshStandardMaterial({
    map: finalizeTex(ssC, 2, 1, true),
    bumpMap: finalizeTex(ssC, 2, 1, false),
    bumpScale: 0.07,
    roughness: 0.86,
    metalness: 0.05,
  });

  const [spC, spCtx] = makeCanvas(512, 512);
  spCtx.fillStyle = '#d8c29d';
  spCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const v = Math.floor((Math.random() - 0.5) * 26);
    spCtx.fillStyle = `rgb(${214 + v},${192 + v},${154 + v})`;
    spCtx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
  }
  // 底部风沙剥落感
  const grad = spCtx.createLinearGradient(0, 340, 0, 512);
  grad.addColorStop(0, 'rgba(130, 96, 56, 0)');
  grad.addColorStop(1, 'rgba(130, 96, 56, 0.36)');
  spCtx.fillStyle = grad;
  spCtx.fillRect(0, 340, 512, 172);
  const sand_plaster = new THREE.MeshStandardMaterial({
    map: finalizeTex(spC, 2, 1, true),
    bumpMap: finalizeTex(spC, 2, 1, false),
    bumpScale: 0.04,
    roughness: 0.84,
    metalness: 0.04,
  });

  // 经典 CS 木质军火箱（木板纹 + 边框 + 对角加强筋）
  const [wcC, wcCtx] = makeCanvas(512, 512);
  wcCtx.fillStyle = '#9c7344';
  wcCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    wcCtx.fillStyle = y % 128 === 0 ? '#936a3c' : '#a47a4a';
    wcCtx.fillRect(0, y, 512, 62);
    wcCtx.fillStyle = '#5c3f1e';
    wcCtx.fillRect(0, y + 61, 512, 3);
  }
  // 对角加强木条
  wcCtx.strokeStyle = '#755128';
  wcCtx.lineWidth = 42;
  wcCtx.beginPath();
  wcCtx.moveTo(24, 24);
  wcCtx.lineTo(488, 488);
  wcCtx.stroke();
  wcCtx.strokeStyle = '#634320';
  wcCtx.lineWidth = 44;
  wcCtx.strokeRect(22, 22, 468, 468);
  // 军工喷字
  wcCtx.fillStyle = 'rgba(30, 22, 14, 0.58)';
  wcCtx.font = 'bold 34px monospace';
  wcCtx.fillText('DUST-II // MIL-SPEC', 62, 110);
  const wood_crate = new THREE.MeshStandardMaterial({
    map: finalizeTex(wcC, 1, 1, true),
    bumpMap: finalizeTex(wcC, 1, 1, false),
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.08,
  });

  // 经典 CS 沙漠灰深棕色双开重型木门（中门 / B门）
  const [wdC, wdCtx] = makeCanvas(256, 512);
  wdCtx.fillStyle = '#5c3c22';
  wdCtx.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 32) {
    wdCtx.fillStyle = x % 64 === 0 ? '#52341c' : '#664327';
    wdCtx.fillRect(x, 0, 30, 512);
  }
  // 门板铁质横条与铆钉
  wdCtx.fillStyle = '#2b2420';
  wdCtx.fillRect(0, 80, 256, 26);
  wdCtx.fillRect(0, 390, 256, 26);
  wdCtx.strokeStyle = '#332012';
  wdCtx.lineWidth = 14;
  wdCtx.strokeRect(7, 7, 242, 498);
  const wood_door = new THREE.MeshStandardMaterial({
    map: finalizeTex(wdC, 1, 1, true),
    bumpMap: finalizeTex(wdC, 1, 1, false),
    bumpScale: 0.05,
    roughness: 0.72,
    metalness: 0.16,
  });

  return {
    floor,
    sand_floor,
    concrete,
    metal_dark,
    metal_panel,
    crate_blue,
    crate_orange,
    glass_tactical,
    hazard,
    core_pillar,
    floor_deck,
    sandstone,
    sand_plaster,
    wood_crate,
    wood_door,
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
 * 构建烈日沙漠 HDRI 环境反射贴图（暖金阳光 + 晴蓝天空反射，让枪械金属在沙漠灰中闪耀暖光）
 */
export function createDesertEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x9ec6e8);

  // 炙热太阳光球
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(4, 16, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(6.0, 5.2, 3.6) })
  );
  sun.position.set(16, 18, 12);
  envScene.add(sun);

  // 底部暖沙反光面
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 50),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.1, 0.75), side: THREE.DoubleSide })
  );
  ground.position.set(0, -10, 0);
  ground.rotation.x = -Math.PI / 2;
  envScene.add(ground);

  const renderTarget = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return renderTarget.texture;
}
