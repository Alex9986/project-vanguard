import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  WEAPONS,
  WEAPON_ORDER,
  type ArrowSnapshot,
  type ClientMessage,
  type GameMode,
  type GrenadeSnapshot,
  type GrenadeType,
  type HardpointState,
  type KillFeedEvent,
  type MapId,
  type MatchOverData,
  type PayloadState,
  type PlayerSnapshot,
  type ServerMessage,
  type ShieldSnapshot,
  type SmokeCloudSnapshot,
  type Team,
  type Vec3,
  type WeaponId,
} from '../shared/types.ts';
import { getMapDef, raycastMap } from '../shared/mapData.ts';
import {
  createArcticEnvironment,
  createCyberEnvironment,
  createMaterialBank,
  createSciFiEnvironment,
  type MaterialBank,
} from './engine/textures.ts';
import { SoundEngine } from './engine/audio.ts';
import { buildWeaponViewModel, type WeaponViewModel } from './engine/weapons.ts';
import { buildArenaScene, createRemoteAvatar, type ArenaHandle, type HardpointVisual, type RemoteAvatar } from './engine/world.ts';
import { stepPlayerPhysics } from './engine/physics.ts';

interface TracerFx {
  line: THREE.Line;
  expiresAt: number;
}

interface SparkFx {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  expiresAt: number;
}

interface ExplosionFx {
  mesh: THREE.Mesh;
  createdAt: number;
  duration: number;
  maxScale: number;
}

interface LocalArrowFx {
  mesh: THREE.Group;
  trailLine: THREE.Line;
  trailPoints: THREE.Vector3[];
  vel: THREE.Vector3;
  stuck: boolean;
  expiresAt: number;
}

interface GrenadeEntity {
  mesh: THREE.Mesh;
  targetPos: THREE.Vector3;
  kind: GrenadeType;
  lastTrailAt: number;
}

interface ShieldEntity {
  snapshot: ShieldSnapshot;
  group: THREE.Group;
  planeMesh: THREE.Mesh;
}

interface RemoteEntity {
  snapshot: PlayerSnapshot;
  avatar: RemoteAvatar;
  targetPos: THREE.Vector3;
  targetYaw: number;
  walkPhase: number;
}

class VanguardGame {
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private weaponScene!: THREE.Scene;
  private weaponCamera!: THREE.PerspectiveCamera;
  private sound = new SoundEngine();

  private viewModels: Partial<Record<WeaponId, WeaponViewModel>> = {};
  private currentWeapon: WeaponId = 'ak47';
  private ammoMag: Record<WeaponId, number> = { ak47: 30, m4a1: 30, an94: 30, awm: 5, vx9: 36, p22: 15, launcher: 5, bow: 1 };
  private ammoReserve: Record<WeaponId, number> = { ak47: 120, m4a1: 150, an94: 150, awm: 35, vx9: 180, p22: 90, launcher: 35, bow: 999 };

  // Local player state
  private myId = '';
  private myTeam: Team = 'blue';
  private myMap: MapId = 'frostbite';
  private myMode: GameMode = 'escort';
  private myName = `OP-${Math.floor(100 + Math.random() * 899)}`;
  private myRoom = 'ALPHA-1';
  private armoryWindowUntil = 0;
  private armoryOpen = false;
  // 半藏风暴弓蓄力状态
  private bowCharging = false;
  private bowCharge = 0; // 0..1
  private bowFullNotified = false;
  private bowNockUntil = 0; // 射出后 0.28s 搭新箭动画
  private localArrows: LocalArrowFx[] = [];
  private mats!: MaterialBank;
  private nightEnv!: THREE.Texture;
  private arcticEnv!: THREE.Texture;
  private cyberEnv!: THREE.Texture;
  private arenaHandle: ArenaHandle | null = null;
  private pos = new THREE.Vector3(0, 0, 32);
  private vel = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private grounded = true;
  private alive = true;
  private hp = 100;
  private armor = 50;

  // 3C & weapon feel
  private keys = new Set<string>();
  private pointerLocked = false;
  private isFiring = false;
  private isAds = false;
  private adsBlend = 0;
  private lastShotTime = 0;
  private reloadingUntil = 0;
  private slideUntil = 0;
  private slideCooldownUntil = 0;
  private slideDir = new THREE.Vector3();
  private scanCooldownUntil = 0;
  private scanActiveUntil = 0;
  private grenadeCooldownUntil = 0;
  private flashCooldownUntil = 0;
  private smokeCooldownUntil = 0;
  private shieldCooldownUntil = 0;
  private flashBlindOpacity = 0;
  private flashHoldUntil = 0;
  private coyoteUntil = 0;
  private jumpBufferUntil = 0;
  private landingDip = 0;
  private screenShake = 0;
  private breathStamina = 1.0; // 0..1 狙击屏息肺活量
  private holdingBreath = false;
  private swayPhase = 0;
  private killStreak = 0;
  private lastKillAt = 0;
  private lastHardpointPos = new THREE.Vector3(0, 0, 0);
  private damageIndTimeout = 0;

  // Player settings (persisted)
  private sensitivityMult = Number(localStorage.getItem('vg_sens') || '1.0');
  private masterVolume = Number(localStorage.getItem('vg_vol') || '85') / 100;
  private bloomEnabled = localStorage.getItem('vg_bloom') !== 'false';

  // Procedural spring recoil & sway
  private recoilKickZ = 0;
  private recoilPitchOffset = 0;
  private swayX = 0;
  private swayY = 0;
  private bobTime = 0;
  private lastFootstepAt = 0;
  private muzzleFlashUntil = 0;
  private cameraRoll = 0;
  private crosshairSpread = 0;

  // Multiplayer & scene entities
  private ws: WebSocket | null = null;
  private connected = false;
  private deployed = false;
  private pingMs = 12;
  private lastStateSendAt = 0;
  private remoteEntities = new Map<string, RemoteEntity>();
  private grenadeEntities = new Map<string, GrenadeEntity>();
  private grenadeGeo = new THREE.SphereGeometry(0.14, 10, 10);
  private grenadeMats: Record<GrenadeType, THREE.MeshStandardMaterial> = {
    frag: new THREE.MeshStandardMaterial({
      color: 0x222831,
      emissive: 0xff3b30,
      emissiveIntensity: 2.2,
      roughness: 0.35,
      metalness: 0.7,
    }),
    flash: new THREE.MeshStandardMaterial({
      color: 0xd8e6f5,
      emissive: 0x38e8ff,
      emissiveIntensity: 2.4,
      roughness: 0.3,
      metalness: 0.6,
    }),
    smoke: new THREE.MeshStandardMaterial({
      color: 0x2a3b34,
      emissive: 0x4ef59e,
      emissiveIntensity: 2.0,
      roughness: 0.4,
      metalness: 0.5,
    }),
    launcher: new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xff5500,
      emissiveIntensity: 2.8,
      roughness: 0.25,
      metalness: 0.4,
    }),
  };
  private smokeGroups = new Map<string, { group: THREE.Group; snap: SmokeCloudSnapshot; createdAt: number }>();
  private smokePuffGeo = new THREE.IcosahedronGeometry(2.3, 1);
  private smokePuffMat = new THREE.MeshStandardMaterial({
    color: 0xc2cdd8,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  private arrowMeshes = new Map<string, { mesh: THREE.Group; targetPos: THREE.Vector3 }>();
  private payloadMesh: THREE.Group | null = null;
  private payloadTargetPos = new THREE.Vector3();
  private payloadTargetYaw = 0;
  private latestPayload: PayloadState | undefined;
  private explosionGeo = new THREE.SphereGeometry(0.6, 14, 14);
  private explosionLight!: THREE.PointLight;
  private explosionLightUntil = 0;
  private shieldEntities = new Map<string, ShieldEntity>();
  private explosions: ExplosionFx[] = [];
  private decalPool: THREE.Mesh[] = [];
  private decalCursor = 0;
  private latestSnapshots: PlayerSnapshot[] = [];
  private hardpointVisual!: HardpointVisual;
  private tracers: TracerFx[] = [];
  private sparks: SparkFx[] = [];
  private sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
  private sparkMats = new Map<number, THREE.MeshBasicMaterial>();
  private matchOverInterval = 0;

  // Perf counters
  private fpsFrames = 0;
  private fpsLastCheck = performance.now();
  private currentFps = 60;
  private prevFrameTime = performance.now();
  private lobbyOrbitAngle = 0;

  // Cached DOM elements
  private el = {
    canvas: document.getElementById('game-canvas') as HTMLCanvasElement,
    hud: document.getElementById('hud')!,
    lobby: document.getElementById('lobby-overlay')!,
    deathOverlay: document.getElementById('death-overlay')!,
    deathKiller: document.getElementById('death-killer')!,
    respawnCountdown: document.getElementById('respawn-countdown')!,
    scoreboard: document.getElementById('scoreboard')!,
    sbBlue: document.getElementById('sb-blue-body')!,
    sbRed: document.getElementById('sb-red-body')!,
    sbRoom: document.getElementById('sb-room-info')!,
    sbTitle: document.querySelector('.sb-title')!,
    lobbyMapDesc: document.getElementById('lobby-map-desc')!,
    scoreBlue: document.getElementById('score-blue')!,
    scoreRed: document.getElementById('score-red')!,
    hpStatus: document.getElementById('hardpoint-status')!,
    hpTimer: document.getElementById('hardpoint-timer')!,
    netInfo: document.getElementById('net-info')!,
    hpBar: document.getElementById('hp-bar')!,
    hpNum: document.getElementById('hp-num')!,
    armorBar: document.getElementById('armor-bar')!,
    armorNum: document.getElementById('armor-num')!,
    weaponName: document.getElementById('weapon-name')!,
    ammoMag: document.getElementById('ammo-mag')!,
    ammoReserve: document.getElementById('ammo-reserve')!,
    weaponSlots: document.getElementById('weapon-slots')!,
    crosshair: document.getElementById('crosshair')!,
    hitmarker: document.getElementById('hitmarker')!,
    killBanner: document.getElementById('kill-banner')!,
    killFeed: document.getElementById('kill-feed')!,
    damageVignette: document.getElementById('damage-vignette')!,
    scanOverlay: document.getElementById('scan-overlay')!,
    flashOverlay: document.getElementById('flash-overlay')!,
    smokeOverlay: document.getElementById('smoke-overlay')!,
    sniperScope: document.getElementById('sniper-scope')!,
    breathLabel: document.getElementById('breath-label')!,
    breathFill: document.getElementById('breath-fill')!,
    m4a1Optic: document.getElementById('m4a1-optic')!,
    reloadWrap: document.getElementById('reload-bar-wrap')!,
    reloadFill: document.getElementById('reload-fill')!,
    scanCd: document.getElementById('scan-cd')!,
    slideCd: document.getElementById('slide-cd')!,
    grenadeCd: document.getElementById('grenade-cd')!,
    flashCd: document.getElementById('flash-cd')!,
    smokeCd: document.getElementById('smoke-cd')!,
    shieldCd: document.getElementById('shield-cd')!,
    jumpStatus: document.getElementById('jump-status')!,
    abilityJump: document.getElementById('ability-jump')!,
    damageIndicator: document.getElementById('damage-indicator')!,
    floatingDamageLayer: document.getElementById('floating-damage-layer')!,
    minimap: document.getElementById('minimap-canvas') as HTMLCanvasElement,
    matchOverOverlay: document.getElementById('match-over-overlay')!,
    moResult: document.getElementById('mo-result')!,
    moScore: document.getElementById('mo-score')!,
    moMvpName: document.getElementById('mo-mvp-name')!,
    moMvpStats: document.getElementById('mo-mvp-stats')!,
    moTopList: document.getElementById('mo-top-list')!,
    moCountdown: document.getElementById('mo-countdown')!,
    payloadHud: document.getElementById('payload-hud')!,
    plStatus: document.getElementById('pl-status')!,
    plSpeed: document.getElementById('pl-speed')!,
    plFill: document.getElementById('pl-fill')!,
    plOvertimeWrap: document.getElementById('pl-overtime-wrap')!,
    plOtFill: document.getElementById('pl-ot-fill')!,
    armoryHint: document.getElementById('armory-hint')!,
    armoryTimer: document.getElementById('armory-timer')!,
    armoryModal: document.getElementById('armory-modal')!,
    armoryGrid: document.getElementById('armory-grid')!,
    btnCloseArmory: document.getElementById('btn-close-armory')!,
    bowChargeWrap: document.getElementById('bow-charge-wrap')!,
    bowChargeFill: document.getElementById('bow-charge-fill')!,
    setSens: document.getElementById('set-sens') as HTMLInputElement,
    valSens: document.getElementById('val-sens')!,
    setVol: document.getElementById('set-vol') as HTMLInputElement,
    valVol: document.getElementById('val-vol')!,
    setBloom: document.getElementById('set-bloom') as HTMLInputElement,
    inputName: document.getElementById('input-name') as HTMLInputElement,
    inputRoom: document.getElementById('input-room') as HTMLInputElement,
    toggleBots: document.getElementById('toggle-bots') as HTMLInputElement,
    btnPlay: document.getElementById('btn-play')!,
    btnCopyLink: document.getElementById('btn-copy-link')!,
    lanBox: document.getElementById('lan-box')!,
  };

  private hitmarkerTimeout = 0;
  private killBannerTimeout = 0;
  private damageVignetteTimeout = 0;
  private respawnInterval = 0;

  constructor() {
    this.initUrlParams();
    this.initThree();
    this.initUI();
    this.initInputs();
    this.fetchLanInfo();
    this.animate();
  }

  private initUrlParams(): void {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      this.myRoom = roomParam.toUpperCase().slice(0, 16);
      this.el.inputRoom.value = this.myRoom;
    }
    const mapParam = params.get('map');
    if (mapParam === 'frostbite' || mapParam === 'neoncity' || mapParam === 'orbital') {
      this.myMap = mapParam;
    }
    this.el.inputName.value = this.myName;
  }

  private initThree(): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.el.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.42;
    this.renderer.autoClear = false;

    this.scene = new THREE.Scene();
    this.nightEnv = createSciFiEnvironment(this.renderer);
    this.arcticEnv = createArcticEnvironment(this.renderer);
    this.cyberEnv = createCyberEnvironment(this.renderer);

    this.camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.1, 420);
    this.camera.rotation.order = 'YXZ';

    // 独立第一人称武器场景（防贴墙穿模）
    this.weaponScene = new THREE.Scene();
    const wHemi = new THREE.HemisphereLight(0xd8eeff, 0x3b4860, 2.2);
    this.weaponScene.add(wHemi);
    const wDir = new THREE.DirectionalLight(0xffffff, 2.6);
    wDir.position.set(2, 4, 3);
    this.weaponScene.add(wDir);
    const wRim = new THREE.DirectionalLight(0x38d9ff, 1.4);
    wRim.position.set(-3, 2, -2);
    this.weaponScene.add(wRim);

    this.weaponCamera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.02, 5);

    this.mats = createMaterialBank();
    this.loadMap(this.myMap);
    this.initPayloadVehicle();

    // 预创建常驻爆炸动态光源（初始强度为 0），避免爆炸时动态 add/remove PointLight 触发全场景 Shader 重编译卡顿！
    this.explosionLight = new THREE.PointLight(0xff7b29, 0, 24, 1.5);
    this.explosionLight.position.set(0, -100, 0);
    this.scene.add(this.explosionLight);

    // 构建 4 把第一人称 3D 武器
    for (const wId of WEAPON_ORDER) {
      const vm = buildWeaponViewModel(wId, this.mats);
      vm.root.visible = wId === this.currentWeapon;
      this.weaponScene.add(vm.root);
      this.viewModels[wId] = vm;
    }

    // 电影级后处理：UnrealBloomPass（高阈值 1.05，仅霓虹/准星/枪口焰发光，雪地绝不泛白刺眼）
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.34, // strength
      0.32, // radius
      1.05 // threshold
    );
    this.composer.addPass(bloomPass);

    // 预分配 80 个子弹弹孔贴花对象池（零 GC 卡顿）
    const decalGeo = new THREE.CircleGeometry(0.065, 10);
    const decalMat = new THREE.MeshBasicMaterial({
      color: 0x0b0e14,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (let i = 0; i < 80; i++) {
      const m = new THREE.Mesh(decalGeo, decalMat);
      m.visible = false;
      this.scene.add(m);
      this.decalPool.push(m);
    }

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.weaponCamera.aspect = w / h;
      this.weaponCamera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
    });
  }

  private async fetchLanInfo(): Promise<void> {
    try {
      const res = await fetch('/api/info');
      const data = (await res.json()) as { port: number; lanIps: string[] };
      const room = encodeURIComponent(this.el.inputRoom.value.trim().toUpperCase() || 'ALPHA-1');
      if (data.lanIps.length > 0) {
        const lanUrl = `http://${data.lanIps[0]}:${window.location.port || data.port}/?room=${room}`;
        this.el.lanBox.innerHTML = `<strong>同事局域网直连地址：</strong><br/>${lanUrl}<br/><span style="opacity:0.7">同一 Wi-Fi / 公司内网下发给同事，浏览器点开直接一起打！</span>`;
      } else {
        this.el.lanBox.textContent = `当前房间链接：${window.location.origin}/?room=${room}`;
      }
    } catch {
      this.el.lanBox.textContent = '单机/开发模式运行中 · 启动后端服务即可支持同事联机';
    }
  }

  private initUI(): void {
    // 模式选择（守望先锋护送推车 vs 热点争夺）
    const syncModeButtons = () => {
      document.querySelectorAll('.mode-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-mode') === this.myMode);
      });
    };
    syncModeButtons();
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.myMode = (btn.getAttribute('data-mode') as GameMode) || 'escort';
        syncModeButtons();
      });
    });

    // 初始化 B 键复活军火库武器卡片
    const weaponDescs: Record<WeaponId, string> = {
      ak47: '7.62mm 高精木托步枪 · 爆头一枪秒杀',
      m4a1: '5.56mm 战术卡宾 · 高清全息红点镜',
      an94: '800 RPM 高频稳射 · 中远精准点射',
      awm: '.338 重型拉栓狙 · Mil-Dot + Shift屏息',
      vx9: '960 RPM 冲锋枪 · 滑铲近战贴脸利器',
      p22: '半自动战术手枪 · 极速切枪补刀',
      launcher: '狂鼠式弹跳榴弹炮 · 拐角反弹高爆',
      bow: '半藏式风暴战弓 · 按住蓄力松开秒杀',
    };
    this.el.armoryGrid.innerHTML = WEAPON_ORDER.map((wId, idx) => {
      const sp = WEAPONS[wId];
      return `<button class="arm-item" data-weapon="${wId}">
        <div class="arm-key">SLOT ${idx + 1}</div>
        <div class="arm-name">${sp.shortName}</div>
        <div class="arm-desc">${weaponDescs[wId]}</div>
      </button>`;
    }).join('');
    this.el.armoryGrid.querySelectorAll('.arm-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wId = btn.getAttribute('data-weapon') as WeaponId;
        this.switchWeapon(wId);
        this.closeArmory();
      });
    });
    this.el.btnCloseArmory.addEventListener('click', () => this.closeArmory());

    // 地图选择（点击实时切换背后 3D 预览场景）
    const syncMapButtons = () => {
      document.querySelectorAll('.map-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-map') === this.myMap);
      });
    };
    syncMapButtons();
    document.querySelectorAll('.map-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMap = (btn.getAttribute('data-map') as MapId) || 'frostbite';
        if (nextMap !== this.myMap) {
          this.loadMap(nextMap);
          syncMapButtons();
        }
      });
    });

    // 阵营选择
    document.querySelectorAll('.team-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.team-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.myTeam = (btn.getAttribute('data-team') as Team) || 'blue';
      });
    });

    this.el.toggleBots.addEventListener('change', () => {
      this.sendWs({ type: 'toggleBots', enabled: this.el.toggleBots.checked });
    });

    // 初始化并绑定设置面板
    this.el.setSens.value = String(this.sensitivityMult);
    this.el.valSens.textContent = `${this.sensitivityMult.toFixed(1)}x`;
    this.el.setVol.value = String(Math.round(this.masterVolume * 100));
    this.el.valVol.textContent = `${Math.round(this.masterVolume * 100)}%`;
    this.el.setBloom.checked = this.bloomEnabled;
    this.sound.setVolume(this.masterVolume);

    this.el.setSens.addEventListener('input', () => {
      this.sensitivityMult = Number(this.el.setSens.value);
      this.el.valSens.textContent = `${this.sensitivityMult.toFixed(1)}x`;
      localStorage.setItem('vg_sens', String(this.sensitivityMult));
    });
    this.el.setVol.addEventListener('input', () => {
      const pct = Number(this.el.setVol.value);
      this.masterVolume = pct / 100;
      this.el.valVol.textContent = `${pct}%`;
      this.sound.setVolume(this.masterVolume);
      localStorage.setItem('vg_vol', String(pct));
    });
    this.el.setBloom.addEventListener('change', () => {
      this.bloomEnabled = this.el.setBloom.checked;
      localStorage.setItem('vg_bloom', String(this.bloomEnabled));
    });

    this.el.btnPlay.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.startAmbient();
      this.myName = this.el.inputName.value.trim().slice(0, 14) || this.myName;
      this.myRoom = this.el.inputRoom.value.trim().toUpperCase().slice(0, 16) || 'ALPHA-1';
      this.el.sbRoom.textContent = `ROOM: ${this.myRoom}`;

      if (!this.connected) {
        this.connectWs();
      } else if (!this.deployed) {
        this.sendJoin();
      }

      this.deployed = true;
      this.el.lobby.classList.add('hidden');
      this.el.hud.classList.remove('hidden');
      this.requestPointerLock();
      this.updateWeaponHud();
    });

    this.el.btnCopyLink.addEventListener('click', async () => {
      const room = encodeURIComponent(this.el.inputRoom.value.trim().toUpperCase() || 'ALPHA-1');
      let shareUrl = `${window.location.origin}/?room=${room}`;
      try {
        const res = await fetch('/api/info');
        const data = (await res.json()) as { port: number; lanIps: string[] };
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
          if (data.lanIps.length > 0) {
            shareUrl = `http://${data.lanIps[0]}:${window.location.port || data.port}/?room=${room}`;
          }
        }
      } catch {
        // fallback to origin
      }
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      this.el.btnCopyLink.textContent = '已复制！发给同事即可';
      setTimeout(() => {
        this.el.btnCopyLink.textContent = '复制同事联机链接';
      }, 2200);
    });
  }

  private requestPointerLock(): void {
    try {
      const req = this.el.canvas.requestPointerLock as unknown as (opts?: { unadjustedMovement?: boolean }) => Promise<void> | void;
      const result = req.call(this.el.canvas, { unadjustedMovement: true });
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch(() => {
          try {
            const fallback = this.el.canvas.requestPointerLock() as unknown as Promise<void> | void;
            if (fallback && typeof fallback.catch === 'function') fallback.catch(() => {});
          } catch {
            // ignore in embedded webviews
          }
        });
      }
    } catch {
      // ignore
    }
  }

  private initInputs(): void {
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.el.canvas;
      if (!this.pointerLocked && this.deployed && !this.armoryOpen) {
        this.isFiring = false;
        this.isAds = false;
        this.bowCharging = false;
        this.bowCharge = 0;
        this.el.m4a1Optic.classList.remove('active');
        this.el.sniperScope.classList.remove('active');
        this.el.lobby.classList.remove('hidden');
        this.el.btnPlay.textContent = '继续战斗 (RESUME)';
      }
    });

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Tab' && this.deployed) {
        e.preventDefault();
        this.el.scoreboard.classList.remove('hidden');
      }
      // B 键打开/关闭复活军火库选择武器
      if (e.code === 'KeyB' && this.deployed && this.alive) {
        e.preventDefault();
        if (this.armoryOpen) {
          this.closeArmory();
        } else if (performance.now() < this.armoryWindowUntil) {
          this.openArmory();
        } else {
          this.showKillBanner('复活后 15 秒内可按 [B] 打开军火库');
        }
        return;
      }
      if (e.code === 'Escape' && this.armoryOpen) {
        this.closeArmory();
        return;
      }
      if (!this.pointerLocked || !this.alive) return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.jumpBufferUntil = performance.now() + 140;
      }
      if (e.code === 'Digit1') this.switchWeapon('ak47');
      if (e.code === 'Digit2') this.switchWeapon('m4a1');
      if (e.code === 'Digit3') this.switchWeapon('an94');
      if (e.code === 'Digit4') this.switchWeapon('awm');
      if (e.code === 'Digit5') this.switchWeapon('vx9');
      if (e.code === 'Digit6') this.switchWeapon('p22');
      if (e.code === 'Digit7') this.switchWeapon('launcher');
      if (e.code === 'Digit8') this.switchWeapon('bow');
      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'KeyQ') this.triggerPulseScan();
      if (e.code === 'KeyG') this.triggerThrowGrenade('frag');
      if (e.code === 'KeyF') this.triggerThrowGrenade('flash');
      if (e.code === 'KeyX') this.triggerThrowGrenade('smoke');
      if (e.code === 'KeyE') this.triggerDeployShield();
      if ((e.code === 'KeyC' || e.code === 'ControlLeft') && this.keys.has('ShiftLeft')) {
        this.triggerSlide();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab') {
        this.el.scoreboard.classList.add('hidden');
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked || !this.alive) return;
      const sens = (this.isAds ? 0.0012 : 0.0021) * this.sensitivityMult;
      this.yaw -= e.movementX * sens;
      this.pitch -= e.movementY * sens;
      this.pitch = Math.max(-Math.PI * 0.47, Math.min(Math.PI * 0.47, this.pitch));

      // Weapon sway
      this.swayX = THREE.MathUtils.clamp(this.swayX - e.movementX * 0.0005, -0.04, 0.04);
      this.swayY = THREE.MathUtils.clamp(this.swayY + e.movementY * 0.0005, -0.03, 0.03);
    });

    window.addEventListener('mousedown', (e) => {
      if (!this.deployed) return;
      if (!this.pointerLocked) {
        if (this.el.lobby.classList.contains('hidden')) {
          this.requestPointerLock();
        }
        return;
      }
      if (!this.alive) return;
      if (e.button === 0) {
        if (this.currentWeapon === 'bow') {
          // 半藏风暴弓：按住左键拉弓蓄力瞄准！
          if (!this.bowCharging && performance.now() >= this.bowNockUntil) {
            this.bowCharging = true;
            this.bowCharge = 0;
            this.bowFullNotified = false;
            this.sound.playBowDraw();
          }
        } else {
          this.isFiring = true;
          this.tryFire();
        }
      } else if (e.button === 2) {
        if (this.currentWeapon === 'bow') {
          // 拉弓时按右键取消蓄力（半藏同款细节）
          this.bowCharging = false;
          this.bowCharge = 0;
        } else {
          if (!this.isAds) this.sound.playAds(true);
          this.isAds = true;
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.isFiring = false;
        // 半藏风暴弓：松开左键发射高速箭矢！
        if (this.currentWeapon === 'bow' && this.bowCharging && this.alive && this.pointerLocked) {
          this.releaseBowArrow();
        }
      }
      if (e.button === 2) {
        if (this.isAds) this.sound.playAds(false);
        this.isAds = false;
      }
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('wheel', (e) => {
      if (!this.pointerLocked || !this.alive) return;
      const idx = WEAPON_ORDER.indexOf(this.currentWeapon);
      const next = (idx + (e.deltaY > 0 ? 1 : -1) + WEAPON_ORDER.length) % WEAPON_ORDER.length;
      this.switchWeapon(WEAPON_ORDER[next]);
    });
  }

  private connectWs(): void {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${proto}://${window.location.host}/ws`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      this.connected = true;
      this.sendJoin();
    };

    this.ws.onmessage = (ev) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(ev.data) as ServerMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };

    this.ws.onclose = () => {
      this.connected = false;
      setTimeout(() => {
        if (this.deployed) this.connectWs();
      }, 2000);
    };

    // Periodic ping
    setInterval(() => {
      if (this.connected) {
        this.sendWs({ type: 'ping', t: performance.now() });
      }
    }, 2000);
  }

  private loadMap(mapId: MapId): void {
    this.myMap = mapId;
    if (this.arenaHandle) {
      this.scene.remove(this.arenaHandle.root);
      this.arenaHandle = null;
    }
    // 隐藏旧地图上的弹孔贴花
    for (const d of this.decalPool) d.visible = false;

    const def = getMapDef(mapId);
    const envTex = def.theme === 'arctic' ? this.arcticEnv : def.theme === 'cyber' ? this.cyberEnv : this.nightEnv;
    this.scene.environment = envTex;
    this.weaponScene.environment = envTex;
    this.renderer.toneMappingExposure = def.theme === 'arctic' ? 0.88 : def.theme === 'cyber' ? 1.12 : 1.25;

    this.arenaHandle = buildArenaScene(this.scene, this.mats, mapId);
    this.hardpointVisual = this.arenaHandle.hardpoint;
    this.el.sbTitle.textContent = `TACTICAL SCOREBOARD // ${def.name}`;
    this.el.lobbyMapDesc.textContent = `${def.name}（${def.subtitle}）`;
  }

  private sendJoin(): void {
    this.sendWs({
      type: 'join',
      name: this.myName,
      team: this.myTeam,
      room: this.myRoom,
      mapId: this.myMap,
      mode: this.myMode,
      botsEnabled: this.el.toggleBots.checked,
    });
  }

  private openArmory(): void {
    this.armoryOpen = true;
    this.isFiring = false;
    this.isAds = false;
    this.bowCharging = false;
    this.bowCharge = 0;
    this.el.armoryGrid.querySelectorAll('.arm-item').forEach((el) => {
      el.classList.toggle('selected', el.getAttribute('data-weapon') === this.currentWeapon);
    });
    this.el.armoryModal.classList.remove('hidden');
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  private closeArmory(): void {
    this.armoryOpen = false;
    this.el.armoryModal.classList.add('hidden');
    if (this.deployed && this.alive) {
      this.requestPointerLock();
    }
  }

  private initPayloadVehicle(): void {
    const group = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.35, metalness: 0.78 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x1e66c8, roughness: 0.4, metalness: 0.6 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
    const orangeGlow = new THREE.MeshBasicMaterial({ color: 0xffa828 });

    // 悬浮装甲运载车主体
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.35, 5.4), hullMat);
    hull.position.y = 1.05;
    hull.castShadow = true;
    group.add(hull);

    // 顶部能源舱与全息核心
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 1.1, 16), accentMat);
    core.position.set(0, 2.05, 0);
    group.add(core);
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.1, 8, 24), glowMat);
    coreRing.rotation.x = Math.PI / 2;
    coreRing.position.set(0, 2.1, 0);
    group.add(coreRing);

    // 前置警示灯条与两侧悬浮推力器
    const frontBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.18), orangeGlow);
    frontBar.position.set(0, 1.25, -2.75);
    group.add(frontBar);

    // 地面 6.8m 护送范围光圈
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(6.4, 6.8, 48),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.08;
    group.add(aura);

    group.visible = false;
    this.scene.add(group);
    this.payloadMesh = group;
  }

  private releaseBowArrow(): void {
    const charge = Math.max(0.12, this.bowCharge);
    this.bowCharging = false;
    this.bowCharge = 0;
    this.bowFullNotified = false;
    this.bowNockUntil = performance.now() + 280;
    this.sound.playBowRelease(charge);
    this.recoilKickZ = 0.065;
    this.pitch = Math.min(Math.PI * 0.47, this.pitch + 0.016 * charge);

    const originVec = this.camera.position.clone();
    const dirVec = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);

    // 零延迟本地实体 3D 箭矢 + 青蓝龙魂拖尾（不再等服务端 50ms 快照！）
    const startPos = originVec
      .clone()
      .addScaledVector(dirVec, 0.75)
      .addScaledVector(rightVec, 0.08)
      .addScaledVector(upVec, -0.05);
    const speed = 28 + charge * 46;
    const vel = dirVec.clone().multiplyScalar(speed);
    vel.y += (1 - charge) * 1.5;
    this.spawnLocalArrowFx(startPos, vel);

    this.sendWs({
      type: 'shootArrow',
      origin: { x: originVec.x, y: originVec.y, z: originVec.z },
      dir: { x: dirVec.x, y: dirVec.y, z: dirVec.z },
      charge,
    });
  }

  private spawnLocalArrowFx(startPos: THREE.Vector3, vel: THREE.Vector3): void {
    const grp = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.95, 6),
      new THREE.MeshBasicMaterial({ color: 0xe6fbff })
    );
    shaft.rotation.x = Math.PI / 2;
    grp.add(shaft);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.14, 4),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.5;
    grp.add(tip);
    grp.position.copy(startPos);
    grp.lookAt(startPos.clone().add(vel));
    this.scene.add(grp);

    const pts = [startPos.clone(), startPos.clone()];
    const trailGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.82 })
    );
    this.scene.add(trailLine);

    this.localArrows.push({
      mesh: grp,
      trailLine,
      trailPoints: pts,
      vel,
      stuck: false,
      expiresAt: performance.now() + 5500,
    });
  }

  private sendWs(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private handleServerMessage(msg: ServerMessage): void {
    if (msg.type === 'pong') {
      this.pingMs = Math.round(performance.now() - msg.t);
      return;
    }

    if (msg.type === 'welcome') {
      this.myId = msg.id;
      this.myMode = msg.mode || this.myMode;
      if (msg.mapId && msg.mapId !== this.myMap) {
        this.loadMap(msg.mapId);
      }
      this.pos.set(msg.spawn.x, msg.spawn.y, msg.spawn.z);
      this.yaw = msg.yaw;
      this.pitch = 0;
      this.alive = true;
      this.hp = 100;
      this.armor = 50;
      this.armoryWindowUntil = performance.now() + 15000;
      this.updateVitalsHud();
      return;
    }

    if (msg.type === 'snapshot') {
      this.myMode = msg.mode || this.myMode;
      if (msg.mapId && msg.mapId !== this.myMap) {
        this.loadMap(msg.mapId);
      }
      this.latestSnapshots = msg.players;
      // 同步本地护甲恢复与推车回血
      const me = msg.players.find((p) => p.id === this.myId);
      if (me && me.alive && (Math.abs(me.armor - this.armor) >= 0.5 || Math.abs(me.hp - this.hp) >= 0.5)) {
        this.armor = me.armor;
        this.hp = me.hp;
        this.updateVitalsHud();
      }
      this.el.scoreBlue.textContent = this.myMode === 'escort' ? `${msg.scoreBlue}%` : String(msg.scoreBlue);
      this.el.scoreRed.textContent = this.myMode === 'escort' ? `${msg.scoreRed}%` : String(msg.scoreRed);
      if (this.myMode === 'escort' && msg.payload) {
        this.hardpointVisual.group.visible = false;
        this.updatePayloadVisual(msg.payload);
      } else {
        this.hardpointVisual.group.visible = true;
        if (this.payloadMesh) this.payloadMesh.visible = false;
        this.el.payloadHud.classList.add('hidden');
        this.updateHardpointVisual(msg.hardpoint);
      }
      this.syncRemoteEntities(msg.players);
      this.syncGrenades(msg.grenades || []);
      this.syncArrows(msg.arrows || []);
      this.syncSmokes(msg.smokes || []);
      this.syncShields(msg.shields || []);
      this.renderScoreboard(msg.players);
      return;
    }

    if (msg.type === 'flashbang') {
      this.handleFlashbang(msg.pos);
      return;
    }

    if (msg.type === 'smokePop') {
      const dx = msg.pos.x - this.pos.x;
      const dz = msg.pos.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      const pan = dist > 0.5 ? (dx * rightX + dz * rightZ) / dist : 0;
      this.sound.playSmokePop(dist, pan);
      return;
    }

    if (msg.type === 'explosion') {
      const dx = msg.pos.x - this.pos.x;
      const dz = msg.pos.z - this.pos.z;
      const dist = Math.hypot(dx, msg.pos.y - this.pos.y, dz);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      const pan = dist > 0.5 ? (dx * rightX + dz * rightZ) / dist : 0;
      this.sound.playExplosion(dist, pan);
      this.spawnExplosionFx(msg.pos, msg.radius);
      if (dist < 22) {
        this.screenShake = Math.min(0.28, this.screenShake + (1 - dist / 22) * 0.22);
      }
      return;
    }

    if (msg.type === 'matchOver') {
      this.showMatchOver(msg.data);
      return;
    }

    if (msg.type === 'matchReset') {
      this.el.matchOverOverlay.classList.add('hidden');
      clearInterval(this.matchOverInterval);
      this.killStreak = 0;
      return;
    }

    if (msg.type === 'shotFx') {
      const dx = msg.origin.x - this.pos.x;
      const dz = msg.origin.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      // 计算相对玩家左右耳的立体声像 (-1 左, +1 右)
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      const pan = dist > 0.5 ? (dx * rightX + dz * rightZ) / dist : 0;
      this.sound.playShot(msg.weapon, dist, pan);
      if (msg.weapon !== 'launcher') {
        this.spawnTracer(msg.origin, msg.hitPoint, WEAPONS[msg.weapon].tracerColor);
        this.spawnSparks(msg.hitPoint, msg.hitPlayer ? 0xff3b58 : 0xffcc66, 6);
      }
      return;
    }

    if (msg.type === 'hitConfirm') {
      this.sound.playHitmarker(msg.headshot, msg.killed, msg.armorBroken);
      this.showHitmarker(msg.headshot);
      this.spawnDamageNumber(msg.hitPoint, msg.damage, msg.headshot, msg.hitArmor, msg.armorBroken);
      if (msg.killed) {
        const now = performance.now();
        this.killStreak = now - this.lastKillAt < 6500 ? this.killStreak + 1 : 1;
        this.lastKillAt = now;
        const streakLabels = ['', '', 'DOUBLE KILL · 双杀!', 'TRIPLE KILL · 三杀!', 'QUADRA KILL · 四杀!', 'UNSTOPPABLE · 无人可挡!'];
        if (this.killStreak >= 2) {
          this.sound.playMultiKill(this.killStreak);
          const label = streakLabels[Math.min(this.killStreak, streakLabels.length - 1)];
          this.showKillBanner(label);
        } else {
          this.showKillBanner(msg.headshot ? 'HEADSHOT ELIMINATION +150' : 'TARGET ELIMINATED +100');
        }
      }
      return;
    }

    if (msg.type === 'damaged') {
      this.hp = msg.hp;
      this.armor = msg.armor;
      this.updateVitalsHud();
      this.sound.playDamaged();
      this.screenShake = Math.min(0.16, this.screenShake + 0.05);
      this.el.damageVignette.style.opacity = '0.9';
      clearTimeout(this.damageVignetteTimeout);
      this.damageVignetteTimeout = window.setTimeout(() => {
        this.el.damageVignette.style.opacity = '0';
      }, 200);

      // 计算受击方位并旋转准星旁的红色受击指示弧
      const dx = msg.attackerPos.x - this.pos.x;
      const dz = msg.attackerPos.z - this.pos.z;
      const worldAngle = Math.atan2(-dx, -dz);
      const relAngle = worldAngle - this.yaw;
      this.el.damageIndicator.style.transform = `rotate(${-relAngle}rad)`;
      this.el.damageIndicator.classList.add('show');
      clearTimeout(this.damageIndTimeout);
      this.damageIndTimeout = window.setTimeout(() => {
        this.el.damageIndicator.classList.remove('show');
      }, 650);
      return;
    }

    if (msg.type === 'killed') {
      this.alive = false;
      this.isFiring = false;
      this.isAds = false;
      this.el.m4a1Optic.classList.remove('active');
      this.el.sniperScope.classList.remove('active');
      this.el.deathOverlay.classList.remove('hidden');
      const weapLabel = msg.weapon === 'frag' ? '破片手雷' : WEAPONS[msg.weapon].shortName;
      this.el.deathKiller.textContent = `被 ${msg.killerName} [${weapLabel}] 击杀`;
      let left = msg.respawnSeconds;
      this.el.respawnCountdown.textContent = String(left);
      clearInterval(this.respawnInterval);
      this.respawnInterval = window.setInterval(() => {
        left -= 1;
        if (left > 0) this.el.respawnCountdown.textContent = String(left);
        else clearInterval(this.respawnInterval);
      }, 1000);
      return;
    }

    if (msg.type === 'respawn') {
      this.alive = true;
      this.hp = 100;
      this.armor = 50;
      this.pos.set(msg.pos.x, msg.pos.y, msg.pos.z);
      this.vel.set(0, 0, 0);
      this.yaw = msg.yaw;
      this.pitch = 0;
      this.armoryWindowUntil = performance.now() + 15000;
      for (const wId of WEAPON_ORDER) {
        this.ammoMag[wId] = WEAPONS[wId].magSize;
        this.ammoReserve[wId] = WEAPONS[wId].reserveMax;
      }
      this.el.deathOverlay.classList.add('hidden');
      this.updateVitalsHud();
      this.updateWeaponHud();
      return;
    }

    if (msg.type === 'killFeed') {
      this.pushKillFeed(msg.event);
      return;
    }

    if (msg.type === 'scanPulse') {
      if (msg.team === this.myTeam) {
        this.scanActiveUntil = performance.now() + 3200;
        this.sound.playScanPulse();
        this.el.scanOverlay.style.opacity = '1';
        setTimeout(() => {
          this.el.scanOverlay.style.opacity = '0';
        }, 450);
      }
    }
  }

  private updatePayloadVisual(pl: PayloadState): void {
    this.latestPayload = pl;
    this.lastHardpointPos.set(pl.x, pl.y, pl.z);
    if (this.payloadMesh) {
      this.payloadMesh.visible = true;
      this.payloadTargetPos.set(pl.x, pl.y, pl.z);
      this.payloadTargetYaw = pl.yaw;
    }
    this.el.payloadHud.classList.remove('hidden');
    this.el.plFill.style.width = `${Math.round(pl.progress * 100)}%`;

    const mins = Math.floor(pl.timeLeft / 60);
    const secs = String(pl.timeLeft % 60).padStart(2, '0');
    this.el.hpStatus.textContent = pl.overtime ? 'OVERTIME · 加时赛!' : 'ESCORT · 护送运载目标';
    this.el.hpTimer.textContent = pl.overtime ? 'OT' : `${mins}:${secs}`;

    this.el.plStatus.classList.toggle('contested', pl.contested);
    if (pl.contested) {
      this.el.plStatus.textContent = 'CONTESTED · 争夺中（停滞）';
    } else if (pl.rollingBack) {
      this.el.plStatus.textContent = 'ROLLBACK · 无人护送正在倒退';
    } else if (pl.attackers > 0) {
      this.el.plStatus.textContent = `PUSHING · 护送推进中 (${Math.round(pl.progress * 100)}%)`;
    } else {
      this.el.plStatus.textContent = `ESCORT · 目标待护送 (${Math.round(pl.progress * 100)}%)`;
    }

    const arrows = pl.attackers >= 3 ? '»»» 3 MAX' : pl.attackers === 2 ? '»» 2人' : pl.attackers === 1 ? '» 1人' : '0人';
    this.el.plSpeed.textContent = arrows;

    this.el.plOvertimeWrap.classList.toggle('hidden', !pl.overtime);
    if (pl.overtime) {
      this.el.plOtFill.style.width = `${Math.round(pl.overtimeBar * 100)}%`;
    }
  }

  private syncArrows(list: ArrowSnapshot[]): void {
    const active = new Set<string>();
    for (const a of list) {
      active.add(a.id);
      let ent = this.arrowMeshes.get(a.id);
      if (!ent) {
        const grp = new THREE.Group();
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6),
          new THREE.MeshBasicMaterial({ color: a.team === 'blue' ? 0x38e8ff : 0xff5b73 })
        );
        shaft.rotation.x = Math.PI / 2;
        grp.add(shaft);
        grp.position.set(a.x, a.y, a.z);
        this.scene.add(grp);
        ent = { mesh: grp, targetPos: new THREE.Vector3(a.x, a.y, a.z) };
        this.arrowMeshes.set(a.id, ent);
      } else {
        ent.targetPos.set(a.x, a.y, a.z);
      }
      ent.mesh.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
    }
    for (const [id, ent] of this.arrowMeshes.entries()) {
      if (!active.has(id)) {
        this.scene.remove(ent.mesh);
        this.arrowMeshes.delete(id);
      }
    }
  }

  private updateHardpointVisual(hp: HardpointState): void {
    this.el.hpStatus.textContent = hp.name;
    this.el.hpTimer.textContent = `${hp.timeLeft}s`;
    this.lastHardpointPos.set(hp.x, hp.y, hp.z);
    this.hardpointVisual.group.position.set(hp.x, hp.y, hp.z);

    let color = 0x00e5ff;
    if (hp.owner === 'blue') color = 0x28a9ff;
    else if (hp.owner === 'red') color = 0xff3b58;
    else if (hp.owner === 'contested') color = 0xffb830;

    (this.hardpointVisual.ring.material as THREE.MeshBasicMaterial).color.setHex(color);
    (this.hardpointVisual.beam.material as THREE.MeshBasicMaterial).color.setHex(color);
    this.hardpointVisual.light.color.setHex(color);
  }

  private syncRemoteEntities(players: PlayerSnapshot[]): void {
    const activeIds = new Set<string>();
    for (const p of players) {
      if (p.id === this.myId) continue;
      activeIds.add(p.id);
      let ent = this.remoteEntities.get(p.id);
      if (!ent) {
        const avatar = createRemoteAvatar(p.name, p.team);
        avatar.group.position.set(p.x, p.y, p.z);
        this.scene.add(avatar.group);
        ent = {
          snapshot: p,
          avatar,
          targetPos: new THREE.Vector3(p.x, p.y, p.z),
          targetYaw: p.yaw,
          walkPhase: Math.random() * Math.PI * 2,
        };
        this.remoteEntities.set(p.id, ent);
      } else {
        ent.snapshot = p;
        ent.targetPos.set(p.x, p.y, p.z);
        ent.targetYaw = p.yaw;
      }
      ent.avatar.group.visible = p.alive;
    }

    for (const [id, ent] of this.remoteEntities.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(ent.avatar.group);
        this.remoteEntities.delete(id);
      }
    }
  }

  private renderScoreboard(players: PlayerSnapshot[]): void {
    if (this.el.scoreboard.classList.contains('hidden')) return;
    const renderTeam = (team: Team, tbody: HTMLElement) => {
      const list = players.filter((p) => p.team === team).sort((a, b) => b.score - a.score);
      tbody.innerHTML = list
        .map(
          (p) =>
            `<tr style="${p.id === this.myId ? 'background:rgba(56,232,255,0.14);font-weight:700;' : ''}">
              <td>${p.name}${p.isBot ? ' <span style="opacity:0.45;font-size:10px">[AI]</span>' : ''}</td>
              <td>${p.kills}</td>
              <td>${p.deaths}</td>
              <td>${p.score}</td>
            </tr>`
        )
        .join('');
    };
    renderTeam('blue', this.el.sbBlue);
    renderTeam('red', this.el.sbRed);
  }

  private switchWeapon(wId: WeaponId): void {
    if (this.currentWeapon === wId) return;
    this.reloadingUntil = 0;
    this.bowCharging = false;
    this.bowCharge = 0;
    this.el.reloadWrap.classList.add('hidden');
    const prev = this.viewModels[this.currentWeapon];
    if (prev) prev.root.visible = false;
    this.currentWeapon = wId;
    const next = this.viewModels[wId];
    if (next) next.root.visible = true;
    this.sound.playWeaponSwitch();
    this.updateWeaponHud();
  }

  private startReload(): void {
    const spec = WEAPONS[this.currentWeapon];
    if (this.reloadingUntil > performance.now()) return;
    if (this.ammoMag[this.currentWeapon] >= spec.magSize) return;

    this.reloadingUntil = performance.now() + spec.reloadTime * 1000;
    this.sound.playReload(spec.reloadTime);
    this.el.reloadWrap.classList.remove('hidden');
  }

  private triggerSlide(): void {
    const now = performance.now();
    if (!this.grounded || now < this.slideCooldownUntil) return;
    this.slideUntil = now + 580;
    this.slideCooldownUntil = now + 1800;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.slideDir.copy(forward).normalize();
    this.sound.playSlide();
  }

  private triggerPulseScan(): void {
    const now = performance.now();
    if (now < this.scanCooldownUntil) return;
    this.scanCooldownUntil = now + 10000;
    this.scanActiveUntil = now + 3200;
    this.sound.playScanPulse();
    this.el.scanOverlay.style.opacity = '1';
    setTimeout(() => {
      this.el.scanOverlay.style.opacity = '0';
    }, 450);
    this.sendWs({ type: 'scan' });
  }

  private triggerThrowGrenade(kind: GrenadeType): void {
    const now = performance.now();
    if (kind === 'frag') {
      if (now < this.grenadeCooldownUntil) return;
      this.grenadeCooldownUntil = now + 7500;
    } else if (kind === 'flash') {
      if (now < this.flashCooldownUntil) return;
      this.flashCooldownUntil = now + 8500;
    } else {
      if (now < this.smokeCooldownUntil) return;
      this.smokeCooldownUntil = now + 12000;
    }
    this.sound.playGrenadeThrow();
    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    origin.addScaledVector(dir, 0.35);
    this.sendWs({
      type: 'throwGrenade',
      kind,
      origin: { x: origin.x, y: origin.y, z: origin.z },
      dir: { x: dir.x, y: dir.y, z: dir.z },
    });
  }

  private handleFlashbang(pos: Vec3): void {
    const toFlash = new THREE.Vector3(
      pos.x - this.camera.position.x,
      pos.y + 0.3 - this.camera.position.y,
      pos.z - this.camera.position.z
    );
    const dist = toFlash.length();
    if (dist > 34) return;
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const facing = lookDir.dot(toFlash.clone().normalize()); // 1 = 直视, <=0 = 背身背闪

    // 检查是否隔墙
    const wallCheck = raycastMap(
      { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
      { x: toFlash.x / dist, y: toFlash.y / dist, z: toFlash.z / dist },
      dist,
      this.myMap
    );
    if (wallCheck.hit && wallCheck.dist < dist - 0.5) return;

    const distFactor = Math.max(0.15, 1 - dist / 34);
    const angleFactor = facing > 0.25 ? 1.0 : facing > -0.1 ? 0.45 : 0.18; // 支持背闪！
    const intensity = distFactor * angleFactor;

    this.sound.playFlashbang(intensity);
    this.flashBlindOpacity = Math.min(1, Math.max(this.flashBlindOpacity, intensity * 1.15));
    this.flashHoldUntil = performance.now() + (facing > 0.25 ? 1200 * distFactor : 180);
  }

  private triggerDeployShield(): void {
    const now = performance.now();
    if (now < this.shieldCooldownUntil) return;
    this.shieldCooldownUntil = now + 14000;
    this.sound.playShieldDeploy();
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    // 防止贴墙部署时嵌进墙体，自动保持安全展开距离
    const wallHit = raycastMap(
      { x: this.pos.x, y: this.pos.y + 1.0, z: this.pos.z },
      { x: forward.x, y: 0, z: forward.z },
      2.8,
      this.myMap
    );
    const dist = wallHit.hit ? Math.max(1.1, wallHit.dist - 0.5) : 2.5;
    const deployPos = this.pos.clone().addScaledVector(forward, dist);
    this.sendWs({
      type: 'deployShield',
      pos: { x: deployPos.x, y: this.pos.y, z: deployPos.z },
      yaw: this.yaw,
    });
  }

  private tryFire(): void {
    const now = performance.now();
    const spec = WEAPONS[this.currentWeapon];
    if (this.reloadingUntil > now) return;
    if (now - this.lastShotTime < 60000 / spec.rpm) return;

    if (this.ammoMag[this.currentWeapon] <= 0) {
      this.startReload();
      return;
    }

    this.lastShotTime = now;
    this.ammoMag[this.currentWeapon] -= 1;
    this.updateWeaponHud();

    // 声音与枪口焰
    this.sound.playShot(this.currentWeapon, 0);
    this.muzzleFlashUntil = now + 45;
    this.recoilKickZ = Math.min(0.14, this.recoilKickZ + spec.recoilKickZ);
    this.recoilPitchOffset = Math.min(0.12, this.recoilPitchOffset + spec.recoilPitch * 0.65);
    this.pitch = Math.min(Math.PI * 0.47, this.pitch + spec.recoilPitch);
    this.yaw += (Math.random() - 0.5) * spec.recoilYaw;
    this.crosshairSpread = Math.min(26, this.crosshairSpread + 7);

    // 精确射线检测（地图 + 敌方干员 Hitbox）
    const originVec = this.camera.position.clone();
    const dirVec = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    const spread = this.isAds ? spec.spreadAds : spec.spreadHip;
    dirVec.x += (Math.random() - 0.5) * spread;
    dirVec.y += (Math.random() - 0.5) * spread;
    dirVec.z += (Math.random() - 0.5) * spread;
    dirVec.normalize();

    // 狂鼠式榴弹发射器：旋转 6 孔转轮弹鼓并向服务端发射实体 3D 弹跳榴弹！
    if (this.currentWeapon === 'launcher') {
      const vm = this.viewModels.launcher;
      if (vm?.drumNode) {
        vm.drumNode.rotation.z += Math.PI / 3;
      }
      this.sendWs({
        type: 'shoot',
        origin: { x: originVec.x, y: originVec.y, z: originVec.z },
        dir: { x: dirVec.x, y: dirVec.y, z: dirVec.z },
        weapon: 'launcher',
        hitPoint: { x: originVec.x, y: originVec.y, z: originVec.z },
      });
      if (this.ammoMag[this.currentWeapon] === 0) {
        this.startReload();
      }
      return;
    }

    const mapHit = raycastMap(originVec, dirVec, spec.range, this.myMap);
    let bestDist = mapHit.dist;
    let finalPoint: Vec3 = mapHit.point;
    let hitTargetId: string | undefined;
    let hitShieldId: string | undefined;
    let headshot = false;

    const raycaster = new THREE.Raycaster(originVec, dirVec, 0.2, bestDist);

    // 检测是否被敌方全息能量盾拦截
    for (const [sId, sh] of this.shieldEntities.entries()) {
      if (sh.snapshot.team === this.myTeam) continue;
      const shHits = raycaster.intersectObject(sh.planeMesh, false);
      if (shHits.length > 0 && shHits[0].distance < bestDist) {
        bestDist = shHits[0].distance;
        finalPoint = { x: shHits[0].point.x, y: shHits[0].point.y, z: shHits[0].point.z };
        hitShieldId = sId;
      }
    }

    for (const [id, ent] of this.remoteEntities.entries()) {
      if (!ent.snapshot.alive || ent.snapshot.team === this.myTeam) continue;
      const headHits = raycaster.intersectObject(ent.avatar.headMesh, false);
      if (headHits.length > 0 && headHits[0].distance < bestDist) {
        bestDist = headHits[0].distance;
        finalPoint = { x: headHits[0].point.x, y: headHits[0].point.y, z: headHits[0].point.z };
        hitTargetId = id;
        hitShieldId = undefined;
        headshot = true;
      }
      const bodyHits = raycaster.intersectObject(ent.avatar.bodyMesh, false);
      if (bodyHits.length > 0 && bodyHits[0].distance < bestDist) {
        bestDist = bodyHits[0].distance;
        finalPoint = { x: bodyHits[0].point.x, y: bodyHits[0].point.y, z: bodyHits[0].point.z };
        hitTargetId = id;
        hitShieldId = undefined;
        headshot = false;
      }
    }

    // 弹道曳光起点（偏右下枪口视觉位）
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const tracerStart = originVec
      .clone()
      .addScaledVector(dirVec, 0.9)
      .addScaledVector(rightVec, this.isAds ? 0 : 0.14)
      .addScaledVector(upVec, -0.09);

    this.spawnTracer(tracerStart, finalPoint, spec.tracerColor);
    if (hitShieldId) {
      this.sound.playShieldHit();
      this.spawnSparks(finalPoint, 0x38e8ff, 9);
    } else if (hitTargetId) {
      this.spawnSparks(finalPoint, 0xff3b58, 10);
    } else {
      this.spawnSparks(finalPoint, spec.tracerColor, 6);
      if (mapHit.hit) {
        this.spawnBulletDecal(mapHit.point, mapHit.normal);
      }
    }

    this.sendWs({
      type: 'shoot',
      origin: { x: originVec.x, y: originVec.y, z: originVec.z },
      dir: { x: dirVec.x, y: dirVec.y, z: dirVec.z },
      weapon: this.currentWeapon,
      hitTargetId,
      hitShieldId,
      headshot,
      hitPoint: finalPoint,
    });

    if (this.ammoMag[this.currentWeapon] === 0) {
      this.startReload();
    }
  }

  private spawnTracer(start: Vec3, end: Vec3, color: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(start.x, start.y, start.z),
      new THREE.Vector3(end.x, end.y, end.z),
    ]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, expiresAt: performance.now() + 75 });
  }

  private spawnSparks(point: Vec3, color: number, count: number): void {
    let mat = this.sparkMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.sparkMats.set(color, mat);
    }
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(point.x, point.y, point.z);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          1.5 + Math.random() * 4.5,
          (Math.random() - 0.5) * 6
        ),
        expiresAt: performance.now() + 260 + Math.random() * 180,
      });
    }
  }

  private showHitmarker(headshot: boolean): void {
    this.el.hitmarker.classList.toggle('headshot', headshot);
    this.el.hitmarker.classList.add('show');
    clearTimeout(this.hitmarkerTimeout);
    this.hitmarkerTimeout = window.setTimeout(() => {
      this.el.hitmarker.classList.remove('show');
    }, 110);
  }

  private showKillBanner(text: string): void {
    this.el.killBanner.textContent = text;
    this.el.killBanner.classList.remove('hidden');
    clearTimeout(this.killBannerTimeout);
    this.killBannerTimeout = window.setTimeout(() => {
      this.el.killBanner.classList.add('hidden');
    }, 1400);
  }

  private pushKillFeed(ev: KillFeedEvent): void {
    const item = document.createElement('div');
    item.className = 'kf-item';
    const kCls = ev.killerTeam === 'blue' ? 'kf-blue' : 'kf-red';
    const vCls = ev.victimTeam === 'blue' ? 'kf-blue' : 'kf-red';
    const weapTag = ev.weapon === 'frag' ? 'FRAG' : WEAPONS[ev.weapon].shortName;
    item.innerHTML = `<span class="${kCls}">${ev.killerName}</span>
      <span class="kf-weap">${weapTag}</span>
      ${ev.headshot ? '<span class="kf-hs">⌖</span>' : ''}
      <span class="${vCls}">${ev.victimName}</span>`;
    this.el.killFeed.prepend(item);
    while (this.el.killFeed.children.length > 5) {
      this.el.killFeed.lastChild?.remove();
    }
    setTimeout(() => item.remove(), 5500);
  }

  private spawnBulletDecal(point: Vec3, normal: Vec3): void {
    const decal = this.decalPool[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % this.decalPool.length;
    decal.position.set(point.x + normal.x * 0.015, point.y + normal.y * 0.015, point.z + normal.z * 0.015);
    decal.lookAt(point.x + normal.x * 2, point.y + normal.y * 2, point.z + normal.z * 2);
    decal.visible = true;
  }

  private spawnDamageNumber(
    worldPos: Vec3,
    damage: number,
    headshot: boolean,
    hitArmor: boolean,
    armorBroken: boolean
  ): void {
    const projected = new THREE.Vector3(worldPos.x, worldPos.y + 0.25, worldPos.z).project(this.camera);
    if (projected.z > 1) return;
    const sx = (projected.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 22;
    const sy = (-projected.y * 0.5 + 0.5) * window.innerHeight - 10;

    const el = document.createElement('div');
    el.className = `dmg-pop ${headshot ? 'headshot' : armorBroken ? 'broken' : hitArmor ? 'armor' : 'flesh'}`;
    el.textContent = `${damage}${armorBroken ? ' ⚡' : headshot ? ' ⌖' : ''}`;
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    this.el.floatingDamageLayer.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  private syncGrenades(list: GrenadeSnapshot[]): void {
    const active = new Set<string>();
    for (const g of list) {
      active.add(g.id);
      let ent = this.grenadeEntities.get(g.id);
      if (!ent) {
        const mesh = new THREE.Mesh(this.grenadeGeo, this.grenadeMats[g.kind] || this.grenadeMats.frag);
        if (g.kind === 'launcher') mesh.scale.setScalar(1.38);
        mesh.position.set(g.x, g.y, g.z);
        this.scene.add(mesh);
        ent = { mesh, targetPos: new THREE.Vector3(g.x, g.y, g.z), kind: g.kind, lastTrailAt: 0 };
        this.grenadeEntities.set(g.id, ent);
      } else {
        ent.targetPos.set(g.x, g.y, g.z);
      }
    }
    for (const [id, ent] of this.grenadeEntities.entries()) {
      if (!active.has(id)) {
        this.scene.remove(ent.mesh);
        this.grenadeEntities.delete(id);
      }
    }
  }

  private syncSmokes(list: SmokeCloudSnapshot[]): void {
    const active = new Set<string>();
    const now = performance.now();
    for (const s of list) {
      active.add(s.id);
      if (!this.smokeGroups.has(s.id)) {
        const group = new THREE.Group();
        group.position.set(s.x, s.y, s.z);
        // 由 9 团错落有致的浓密烟雾球组成体积感 3D 烟墙
        const offsets = [
          [0, 1.8, 0, 1.35],
          [-2.1, 1.5, 1.2, 1.15],
          [2.1, 1.5, -1.2, 1.15],
          [1.6, 1.6, 1.9, 1.1],
          [-1.7, 1.6, -1.8, 1.1],
          [0, 3.4, 0.6, 1.05],
          [-1.2, 3.1, -0.8, 0.95],
          [1.4, 3.0, 0.4, 0.95],
          [0, 1.2, 2.4, 1.0],
        ];
        for (const [ox, oy, oz, sc] of offsets) {
          const puff = new THREE.Mesh(this.smokePuffGeo, this.smokePuffMat);
          puff.position.set(ox, oy, oz);
          puff.scale.setScalar(sc);
          group.add(puff);
        }
        group.scale.setScalar(0.15);
        this.scene.add(group);
        this.smokeGroups.set(s.id, { group, snap: s, createdAt: now });
      }
    }
    for (const [id, ent] of this.smokeGroups.entries()) {
      if (!active.has(id)) {
        this.scene.remove(ent.group);
        this.smokeGroups.delete(id);
      }
    }
  }

  private syncShields(list: ShieldSnapshot[]): void {
    const active = new Set<string>();
    for (const s of list) {
      active.add(s.id);
      let ent = this.shieldEntities.get(s.id);
      if (!ent) {
        const group = new THREE.Group();
        const color = s.team === 'blue' ? 0x28c8ff : 0xff3b58;
        const planeMesh = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 2.5, 0.16),
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.3,
            side: THREE.DoubleSide,
          })
        );
        planeMesh.position.y = 1.25;
        group.add(planeMesh);

        const frame = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(4.42, 2.52, 0.18)),
          new THREE.LineBasicMaterial({ color })
        );
        frame.position.y = 1.25;
        group.add(frame);

        const base = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 0.2, 0.42),
          new THREE.MeshStandardMaterial({
            color: 0x1b222c,
            emissive: new THREE.Color(color),
            emissiveIntensity: 0.4,
            roughness: 0.4,
            metalness: 0.8,
          })
        );
        base.position.y = 0.1;
        group.add(base);

        group.position.set(s.x, s.y, s.z);
        group.rotation.y = s.yaw;
        this.scene.add(group);
        ent = { snapshot: s, group, planeMesh };
        this.shieldEntities.set(s.id, ent);
      } else {
        ent.snapshot = s;
        const ratio = Math.max(0.2, s.hp / s.maxHp);
        (ent.planeMesh.material as THREE.MeshBasicMaterial).opacity = 0.14 + ratio * 0.2;
      }
    }
    for (const [id, ent] of this.shieldEntities.entries()) {
      if (!active.has(id)) {
        this.scene.remove(ent.group);
        this.shieldEntities.delete(id);
      }
    }
  }

  private spawnExplosionFx(pos: Vec3, radius: number): void {
    const mesh = new THREE.Mesh(
      this.explosionGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff6a1a,
        transparent: true,
        opacity: 0.92,
      })
    );
    mesh.position.set(pos.x, pos.y + 0.3, pos.z);
    this.scene.add(mesh);

    // 复用常驻爆炸光源（0 Shader 重编译开销）
    this.explosionLight.position.set(pos.x, pos.y + 0.8, pos.z);
    this.explosionLight.intensity = 34;
    this.explosionLightUntil = performance.now() + 460;

    this.explosions.push({
      mesh,
      createdAt: performance.now(),
      duration: 460,
      maxScale: radius * 0.72,
    });
    this.spawnSparks(pos, 0xff922b, 18);
  }

  private showMatchOver(data: MatchOverData): void {
    const isWin = data.winner === this.myTeam;
    this.el.moResult.textContent = isWin ? 'VICTORY // 胜利' : 'DEFEAT // 战败';
    this.el.moResult.classList.toggle('defeat', !isWin);
    this.el.moScore.textContent = `VANGUARD ${data.scoreBlue} : ${data.scoreRed} PHANTOM`;
    this.el.moMvpName.textContent = `${data.mvp.name} (${data.mvp.team === 'blue' ? '蓝方' : '红方'})`;
    this.el.moMvpStats.textContent = `${data.mvp.kills} 击杀 · ${data.mvp.deaths} 阵亡 · ${data.mvp.score} 得分`;
    this.el.moTopList.innerHTML = data.topPlayers
      .map(
        (p, i) =>
          `<div class="mo-row">
            <span>#${i + 1} <b class="${p.team === 'blue' ? 'kf-blue' : 'kf-red'}">${p.name}</b></span>
            <span>${p.kills}K / ${p.deaths}D · ${p.score} PTS</span>
          </div>`
      )
      .join('');
    this.el.matchOverOverlay.classList.remove('hidden');

    let left = data.nextMatchSeconds;
    this.el.moCountdown.textContent = String(left);
    clearInterval(this.matchOverInterval);
    this.matchOverInterval = window.setInterval(() => {
      left -= 1;
      if (left > 0) this.el.moCountdown.textContent = String(left);
      else clearInterval(this.matchOverInterval);
    }, 1000);
  }

  private updateVitalsHud(): void {
    this.el.hpBar.style.width = `${Math.max(0, this.hp)}%`;
    this.el.hpNum.textContent = String(Math.max(0, Math.round(this.hp)));
    this.el.armorBar.style.width = `${Math.max(0, (this.armor / 50) * 100)}%`;
    this.el.armorNum.textContent = String(Math.max(0, Math.round(this.armor)));
  }

  private updateWeaponHud(): void {
    const spec = WEAPONS[this.currentWeapon];
    this.el.weaponName.textContent = spec.name;
    this.el.ammoMag.textContent = String(this.ammoMag[this.currentWeapon]);
    this.el.ammoReserve.textContent = '∞';
    this.el.weaponSlots.querySelectorAll('.w-slot').forEach((el) => {
      const slot = Number(el.getAttribute('data-slot'));
      el.classList.toggle('active', slot === spec.slot);
    });
  }

  private updateLocalPlayer(dt: number, now: number): void {
    if (!this.deployed) {
      // 大厅背景电影感缓慢环绕轨道前哨俯瞰镜头
      this.lobbyOrbitAngle += dt * 0.14;
      this.camera.position.set(
        Math.cos(this.lobbyOrbitAngle) * 28,
        13.5,
        Math.sin(this.lobbyOrbitAngle) * 28
      );
      this.camera.lookAt(0, 2.5, 0);
      return;
    }

    if (!this.alive) return;

    // 自动武器连发
    if (this.isFiring && WEAPONS[this.currentWeapon].automatic) {
      this.tryFire();
    }

    // 换弹进度更新
    if (this.reloadingUntil > 0) {
      const spec = WEAPONS[this.currentWeapon];
      const rem = this.reloadingUntil - now;
      if (rem <= 0) {
        this.reloadingUntil = 0;
        this.ammoMag[this.currentWeapon] = spec.magSize;
        this.el.reloadWrap.classList.add('hidden');
        this.updateWeaponHud();
      } else {
        const pct = (1 - rem / (spec.reloadTime * 1000)) * 100;
        this.el.reloadFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      }
    }

    // 移动输入
    const isSliding = now < this.slideUntil;
    const isCrouching = isSliding || this.keys.has('KeyC') || this.keys.has('ControlLeft');
    const isSprinting =
      this.keys.has('ShiftLeft') && this.keys.has('KeyW') && !this.isAds && !isCrouching;

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const moveDir = new THREE.Vector3();

    if (this.pointerLocked) {
      if (this.keys.has('KeyW')) moveDir.add(forward);
      if (this.keys.has('KeyS')) moveDir.sub(forward);
      if (this.keys.has('KeyD')) moveDir.add(right);
      if (this.keys.has('KeyA')) moveDir.sub(right);
    }

    let speed = isCrouching ? 2.6 : isSprinting ? 7.2 : this.isAds ? 3.2 : 4.8;
    if (isSliding) {
      moveDir.copy(this.slideDir);
      speed = 8.4;
    } else if (moveDir.lengthSq() > 0) {
      moveDir.normalize();
    }

    const accel = this.grounded ? 18 : 5;
    this.vel.x = THREE.MathUtils.lerp(this.vel.x, moveDir.x * speed, Math.min(1, accel * dt));
    this.vel.z = THREE.MathUtils.lerp(this.vel.z, moveDir.z * speed, Math.min(1, accel * dt));

    if (this.grounded) {
      this.coyoteUntil = now + 120;
    }

    const wantJump = this.pointerLocked && (this.jumpBufferUntil > now || this.keys.has('Space'));
    if (wantJump && now <= this.coyoteUntil) {
      this.vel.y = 8.8;
      this.grounded = false;
      this.coyoteUntil = 0;
      this.jumpBufferUntil = 0;
      this.sound.playJump();
    }

    const wasGrounded = this.grounded;
    const prevVy = this.vel.y;
    const playerHeight = isCrouching ? 1.15 : 1.78;
    const res = stepPlayerPhysics(
      this.pos.x,
      this.pos.y,
      this.pos.z,
      this.vel.x,
      this.vel.y,
      this.vel.z,
      dt,
      playerHeight,
      this.myMap
    );
    this.pos.set(res.x, res.y, res.z);
    this.vel.y = res.vy;
    this.grounded = res.grounded;

    // 落地瞬间冲击反馈（相机轻微下沉回弹 + 混凝土/金属落地音效）
    const surface = this.pos.y > 0.25 ? 'metal' : 'concrete';
    if (!wasGrounded && this.grounded && prevVy < -3.0) {
      this.landingDip = Math.min(0.18, Math.abs(prevVy) * 0.014);
      this.sound.playLand(Math.abs(prevVy), surface);
    }
    this.landingDip = THREE.MathUtils.lerp(this.landingDip, 0, Math.min(1, dt * 14));

    // 脚步声与视角微倾（区分蹲行/步行/冲刺 + 混凝土/金属甲板）
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && horizSpeed > 1.0 && !isSliding) {
      this.bobTime += dt * (isSprinting ? 13 : isCrouching ? 6.5 : 9);
      const stepInterval = isSprinting ? 300 : isCrouching ? 560 : 430;
      if (now - this.lastFootstepAt > stepInterval) {
        this.lastFootstepAt = now;
        const gait = isSprinting ? 'sprint' : isCrouching ? 'crouch' : 'walk';
        this.sound.playFootstep(gait, surface);
      }
    }

    const targetRoll = isSliding
      ? -0.14
      : (this.keys.has('KeyA') ? 0.022 : 0) - (this.keys.has('KeyD') ? 0.022 : 0);
    this.cameraRoll = THREE.MathUtils.lerp(this.cameraRoll, targetRoll, Math.min(1, dt * 10));

    const eyeY = isCrouching ? 1.02 : 1.62;
    const bobOffset = this.grounded && horizSpeed > 1.2 && !this.isAds ? Math.sin(this.bobTime) * 0.045 : 0;
    this.screenShake = Math.max(0, this.screenShake - dt * 0.9);
    const shakeX = (Math.random() - 0.5) * this.screenShake;
    const shakeY = (Math.random() - 0.5) * this.screenShake;

    // AWM 狙击镜呼吸自然晃动 + 按住 Shift 屏息稳镜
    const useSniperScope = this.currentWeapon === 'awm' && this.adsBlend > 0.52;
    const wantBreath = useSniperScope && this.keys.has('ShiftLeft') && this.breathStamina > 0.05;
    if (wantBreath) {
      if (!this.holdingBreath) {
        this.holdingBreath = true;
        this.sound.playHoldBreath();
      }
      this.breathStamina = Math.max(0, this.breathStamina - dt * 0.25); // 4 秒满屏息
      if (this.breathStamina <= 0.01) this.holdingBreath = false;
    } else {
      this.holdingBreath = false;
      this.breathStamina = Math.min(1, this.breathStamina + dt * 0.22);
    }

    let sniperSwayYaw = 0;
    let sniperSwayPitch = 0;
    if (useSniperScope) {
      this.swayPhase += dt;
      const swayAmp = this.holdingBreath ? 0.0001 : 0.0034;
      sniperSwayYaw = Math.sin(this.swayPhase * 1.45) * swayAmp;
      sniperSwayPitch = Math.cos(this.swayPhase * 2.15) * swayAmp * 0.8;
      this.el.breathFill.style.width = `${Math.round(this.breathStamina * 100)}%`;
      this.el.breathLabel.textContent = this.holdingBreath ? 'STABILIZED · 已屏息稳镜' : 'HOLD SHIFT · 屏息稳镜';
      this.el.breathLabel.classList.toggle('holding', this.holdingBreath);
    }

    this.camera.position.set(
      this.pos.x + shakeX,
      this.pos.y + eyeY + bobOffset - this.landingDip + shakeY,
      this.pos.z
    );
    this.camera.rotation.set(this.pitch + sniperSwayPitch, this.yaw + sniperSwayYaw, this.cameraRoll, 'YXZ');

    // 半藏风暴弓蓄力进度更新（按住左键 0.72 秒拉满 100%，满蓄力清脆提示音）
    if (this.currentWeapon === 'bow' && this.bowCharging) {
      this.bowCharge = Math.min(1, this.bowCharge + dt / 0.72);
      if (this.bowCharge >= 1 && !this.bowFullNotified) {
        this.bowFullNotified = true;
        this.sound.playBowFullCharge();
      }
    } else if (this.currentWeapon !== 'bow') {
      this.bowCharging = false;
      this.bowCharge = 0;
      this.bowFullNotified = false;
    }
    const showBowHud = this.currentWeapon === 'bow';
    this.el.bowChargeWrap.classList.toggle('hidden', !showBowHud);
    if (showBowHud) {
      this.el.bowChargeFill.style.width = `${Math.round(this.bowCharge * 100)}%`;
    }

    // 复活 15 秒内 B 键军火库提示
    const armoryRem = Math.ceil((this.armoryWindowUntil - now) / 1000);
    if (armoryRem > 0 && !this.armoryOpen) {
      this.el.armoryHint.classList.remove('hidden');
      this.el.armoryTimer.textContent = String(armoryRem);
    } else {
      this.el.armoryHint.classList.add('hidden');
    }

    // ADS FOV 平滑缩放与狙击镜/红点镜显示（半藏拉弓时自动聚焦拉近视野！）
    const spec = WEAPONS[this.currentWeapon];
    const targetAds =
      this.currentWeapon === 'bow'
        ? this.bowCharge
        : this.isAds && this.reloadingUntil === 0
        ? 1
        : 0;
    this.adsBlend = THREE.MathUtils.lerp(this.adsBlend, targetAds, Math.min(1, dt * spec.adsSpeed));
    const targetFov = THREE.MathUtils.lerp(isSprinting ? 82 : 76, spec.adsFov, this.adsBlend);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    const useM4Optic = this.currentWeapon === 'm4a1' && this.adsBlend > 0.62;
    this.el.sniperScope.classList.toggle('active', useSniperScope);
    this.el.m4a1Optic.classList.toggle('active', useM4Optic);
    if (useM4Optic) {
      const kickPx = Math.round(this.recoilKickZ * 180);
      this.el.m4a1Optic.style.transform = `translateY(${-kickPx}px) scale(${1 + this.recoilKickZ * 0.4})`;
    }
    this.el.crosshair.style.opacity = this.adsBlend > 0.55 ? '0' : '1';
    this.crosshairSpread = Math.max(0, this.crosshairSpread - dt * 38);
    const gap = Math.round(7 + this.crosshairSpread + (horizSpeed > 2 ? 4 : 0));
    this.el.crosshair.style.setProperty('--ch-gap', `${gap}px`);

    // 更新第一人称武器程序化动画
    const vm = this.viewModels[this.currentWeapon];
    if (vm) {
      vm.root.visible = !useSniperScope && !useM4Optic;
      this.recoilKickZ = THREE.MathUtils.lerp(this.recoilKickZ, 0, Math.min(1, dt * 16));
      this.recoilPitchOffset = THREE.MathUtils.lerp(this.recoilPitchOffset, 0, Math.min(1, dt * 14));
      this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 10));
      this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 10));

      const basePos = new THREE.Vector3().lerpVectors(vm.hipPos, vm.adsPos, this.adsBlend);
      const bobX = (1 - this.adsBlend) * Math.cos(this.bobTime * 0.5) * 0.012 * Math.min(1, horizSpeed / 5);
      const bobY = (1 - this.adsBlend) * Math.abs(Math.sin(this.bobTime * 0.5)) * 0.014 * Math.min(1, horizSpeed / 5);

      vm.root.position.set(
        basePos.x + this.swayX * (1 - this.adsBlend * 0.7) + bobX,
        basePos.y + this.swayY * (1 - this.adsBlend * 0.7) - bobY,
        basePos.z + this.recoilKickZ
      );

      // 换弹倾斜 / 战术冲刺上举
      let rx = this.recoilPitchOffset;
      let ry = 0;
      let rz = 0;
      if (this.reloadingUntil > now) {
        rx -= 0.45;
        rz += 0.55;
      } else if (isSprinting) {
        rx += 0.28;
        ry += 0.42;
      }
      vm.root.rotation.set(rx, ry, rz);

      const flashActive = now < this.muzzleFlashUntil;
      vm.muzzleFlash.visible = flashActive;
      if (flashActive) {
        vm.muzzleFlash.rotation.z = Math.random() * Math.PI;
        vm.muzzleLight.intensity = 10;
      } else {
        vm.muzzleLight.intensity = 0;
      }

      // 真实 3D 高精枪机（Bolt Carrier）随开火高速往复后坐复进！
      if (vm.boltNode && vm.boltRestX !== undefined) {
        const boltTravel = Math.min(0.075, this.recoilKickZ * 1.15);
        vm.boltNode.position.x = vm.boltRestX - boltTravel;
      }

      // 半藏风暴弓：真实动态 V 字能量弓弦 + 搭箭动画 + 满蓄力耀眼青白电光！
      if (this.currentWeapon === 'bow' && vm.arrowNode) {
        const nocking = now < this.bowNockUntil;
        vm.arrowNode.visible = !nocking;
        const pull = nocking ? 0 : this.bowCharge * 0.24;
        vm.arrowNode.position.z = -0.34 + pull;
        if (vm.bowTipGlow) {
          (vm.bowTipGlow.material as THREE.MeshBasicMaterial).color.setHex(
            this.bowCharge >= 0.99 ? 0xffffff : 0x38e8ff
          );
          vm.bowTipGlow.scale.setScalar(1 + this.bowCharge * 0.45);
        }
        if (vm.bowStringLine && vm.bowStringPositions) {
          // 中点严格锁死在箭尾 (x=0.025, y=0.02, z=-0.29 + pull)
          vm.bowStringPositions[5] = -0.29 + pull;
          (vm.bowStringLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        }
      }
    }

    // 技能与跳跃状态 HUD
    const scanRem = Math.max(0, (this.scanCooldownUntil - now) / 1000);
    this.el.scanCd.textContent = scanRem > 0 ? `${scanRem.toFixed(1)}s` : 'RDY';
    const slideRem = Math.max(0, (this.slideCooldownUntil - now) / 1000);
    this.el.slideCd.textContent = slideRem > 0 ? `${slideRem.toFixed(1)}s` : 'RDY';
    const grenRem = Math.max(0, (this.grenadeCooldownUntil - now) / 1000);
    this.el.grenadeCd.textContent = grenRem > 0 ? `${grenRem.toFixed(1)}s` : 'RDY';
    const flashRem = Math.max(0, (this.flashCooldownUntil - now) / 1000);
    this.el.flashCd.textContent = flashRem > 0 ? `${flashRem.toFixed(1)}s` : 'RDY';
    const smokeRem = Math.max(0, (this.smokeCooldownUntil - now) / 1000);
    this.el.smokeCd.textContent = smokeRem > 0 ? `${smokeRem.toFixed(1)}s` : 'RDY';
    const shRem = Math.max(0, (this.shieldCooldownUntil - now) / 1000);
    this.el.shieldCd.textContent = shRem > 0 ? `${shRem.toFixed(1)}s` : 'RDY';
    this.el.jumpStatus.textContent = this.grounded ? 'RDY' : 'AIR';
    this.el.abilityJump.classList.toggle('active-state', !this.grounded);

    // 以 30Hz 向权威服务器发送本地状态
    if (this.connected && now - this.lastStateSendAt >= 33) {
      this.lastStateSendAt = now;
      this.sendWs({
        type: 'state',
        x: this.pos.x,
        y: this.pos.y,
        z: this.pos.z,
        yaw: this.yaw,
        pitch: this.pitch,
        vx: this.vel.x,
        vy: this.vel.y,
        vz: this.vel.z,
        crouching: isCrouching,
        sliding: isSliding,
        weapon: this.currentWeapon,
      });
    }
  }

  private updateRemoteAndFx(dt: number, now: number): void {
    const scanOn = now < this.scanActiveUntil;

    for (const ent of this.remoteEntities.values()) {
      const grp = ent.avatar.group;
      const prevX = grp.position.x;
      const prevZ = grp.position.z;
      grp.position.lerp(ent.targetPos, Math.min(1, dt * 14));
      grp.rotation.y = ent.targetYaw;

      const moved = Math.hypot(grp.position.x - prevX, grp.position.z - prevZ);
      if (moved > 0.005) {
        ent.walkPhase += dt * 12;
        ent.avatar.leftLeg.rotation.x = Math.sin(ent.walkPhase) * 0.55;
        ent.avatar.rightLeg.rotation.x = -Math.sin(ent.walkPhase) * 0.55;
      } else {
        ent.avatar.leftLeg.rotation.x *= 0.85;
        ent.avatar.rightLeg.rotation.x *= 0.85;
      }

      // 脉冲扫描透视敌方轮廓
      const isEnemy = ent.snapshot.team !== this.myTeam;
      const dist = grp.position.distanceTo(this.pos);
      ent.avatar.scanOutline.visible = scanOn && isEnemy && ent.snapshot.alive && dist < 32;
    }

    // 清理过期弹道曳光
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      if (now >= this.tracers[i].expiresAt) {
        this.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        (this.tracers[i].line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // 更新火花粒子
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      if (now >= sp.expiresAt) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      } else {
        sp.vel.y -= 16 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
      }
    }

    // 平滑插值手雷飞行轨迹与旋转（狂鼠榴弹自带亮橙火焰火星拖尾！）
    for (const ent of this.grenadeEntities.values()) {
      ent.mesh.position.lerp(ent.targetPos, Math.min(1, dt * 22));
      ent.mesh.rotation.x += dt * 12;
      ent.mesh.rotation.z += dt * 9;
      if (ent.kind === 'launcher' && now - ent.lastTrailAt > 36) {
        ent.lastTrailAt = now;
        this.spawnSparks(
          { x: ent.mesh.position.x, y: ent.mesh.position.y, z: ent.mesh.position.z },
          0xff7a1a,
          2
        );
      }
    }

    // 平滑移动 3D 悬浮运载车与 3D 飞行箭矢
    if (this.payloadMesh && this.payloadMesh.visible) {
      this.payloadMesh.position.lerp(this.payloadTargetPos, Math.min(1, dt * 8));
      let dyaw = this.payloadTargetYaw - this.payloadMesh.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      this.payloadMesh.rotation.y += dyaw * Math.min(1, dt * 6);
    }
    for (const ent of this.arrowMeshes.values()) {
      ent.mesh.position.lerp(ent.targetPos, Math.min(1, dt * 26));
    }

    // 步进本地零延迟实体飞行箭矢 + 青蓝龙魂拖尾 + 扎墙滞留效果
    for (let i = this.localArrows.length - 1; i >= 0; i--) {
      const ar = this.localArrows[i];
      if (now >= ar.expiresAt) {
        this.scene.remove(ar.mesh);
        this.scene.remove(ar.trailLine);
        ar.trailLine.geometry.dispose();
        (ar.trailLine.material as THREE.Material).dispose();
        this.localArrows.splice(i, 1);
        continue;
      }
      if (!ar.stuck) {
        const prev = ar.mesh.position.clone();
        ar.vel.y -= 15.5 * dt;
        const step = ar.vel.clone().multiplyScalar(dt);
        const len = step.length();
        if (len > 0.001) {
          const dir = step.clone().divideScalar(len);
          const hit = raycastMap(prev, dir, len, this.myMap);
          if (hit.hit) {
            ar.mesh.position.set(hit.point.x, hit.point.y, hit.point.z);
            ar.stuck = true;
            this.spawnSparks(hit.point, 0x38e8ff, 8);
          } else {
            ar.mesh.position.add(step);
            ar.mesh.lookAt(ar.mesh.position.clone().add(ar.vel));
          }
          ar.trailPoints.push(ar.mesh.position.clone());
          if (ar.trailPoints.length > 14) ar.trailPoints.shift();
          ar.trailLine.geometry.setFromPoints(ar.trailPoints);
        }
      } else {
        const mat = ar.trailLine.material as THREE.LineBasicMaterial;
        mat.opacity = Math.max(0, mat.opacity - dt * 1.8);
      }
    }

    // 烟雾膨胀翻滚动画 + 检测玩家是否身处烟雾内部
    let inSmoke = false;
    for (const ent of this.smokeGroups.values()) {
      const age = (now - ent.createdAt) / 1000;
      const grow = Math.min(1, 0.15 + age * 1.45);
      ent.group.scale.setScalar(grow);
      ent.group.rotation.y += dt * 0.22;
      if (this.deployed && grow > 0.5) {
        const d = Math.hypot(
          this.pos.x - ent.snap.x,
          this.pos.y + 1.2 - (ent.snap.y + 1.8),
          this.pos.z - ent.snap.z
        );
        if (d < ent.snap.radius * 0.85) inSmoke = true;
      }
    }
    this.el.smokeOverlay.style.opacity = inSmoke ? '1' : '0';

    // 闪光弹白屏自然衰减
    if (this.flashBlindOpacity > 0) {
      if (now > this.flashHoldUntil) {
        this.flashBlindOpacity = Math.max(0, this.flashBlindOpacity - dt * 0.55);
      }
      this.el.flashOverlay.style.opacity = this.flashBlindOpacity.toFixed(3);
    }

    // 衰减常驻爆炸光源
    if (this.explosionLightUntil > now) {
      const rem = (this.explosionLightUntil - now) / 460;
      this.explosionLight.intensity = rem * 34;
    } else if (this.explosionLight.intensity > 0) {
      this.explosionLight.intensity = 0;
    }

    // 更新爆炸冲击波球体
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      const t = (now - ex.createdAt) / ex.duration;
      if (t >= 1) {
        this.scene.remove(ex.mesh);
        (ex.mesh.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      } else {
        const s = 1 + t * ex.maxScale;
        ex.mesh.scale.setScalar(s);
        (ex.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }
    }

    // 热点光圈缓慢旋转
    this.hardpointVisual.ring.rotation.z += dt * 0.6;
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.prevFrameTime) / 1000);
    this.prevFrameTime = now;

    this.fpsFrames++;
    if (now - this.fpsLastCheck >= 500) {
      this.currentFps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastCheck));
      this.fpsFrames = 0;
      this.fpsLastCheck = now;
      this.el.netInfo.textContent = `PING ${this.pingMs}ms · ${this.currentFps} FPS`;
    }

    this.updateLocalPlayer(dt, now);
    this.updateRemoteAndFx(dt, now);
    if (this.deployed) {
      this.renderMinimap(now);
    }

    // 渲染主世界（可选 UnrealBloom 后处理）+ 独立深度层渲染第一人称武器（绝不穿墙）
    this.renderer.clear();
    if (this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    if (this.deployed && this.alive) {
      this.renderer.clearDepth();
      this.renderer.render(this.weaponScene, this.weaponCamera);
    }
  };

  private renderMinimap(now: number): void {
    const ctx = this.el.minimap.getContext('2d');
    if (!ctx) return;
    const w = this.el.minimap.width;
    const h = this.el.minimap.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = getMapDef(this.myMap).halfSize > 60 ? 1.15 : 2.0;

    ctx.clearRect(0, 0, w, h);

    // 雷达同心圆网格
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.14)';
    ctx.lineWidth = 1;
    for (const r of [24, 48, 72]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 相对坐标转换（让玩家朝向永远指向上方）
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    const toRadar = (wx: number, wz: number) => {
      const dx = wx - this.pos.x;
      const dz = wz - this.pos.z;
      const rx = dx * cosY - dz * sinY;
      const rz = dx * sinY + dz * cosY;
      return { x: cx + rx * scale, y: cy + rz * scale };
    };

    // 绘制当前地图建筑与掩体雷达轮廓（在沙漠灰上可一眼看清 A大/中门/A小/B通 经典结构！）
    const boxes = getMapDef(this.myMap).boxes;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.yaw);
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.id.includes('roof') || b.id.includes('top') || b.id.includes('bnd_')) continue;
      const bx = (b.x - this.pos.x) * scale;
      const bz = (b.z - this.pos.z) * scale;
      const bw = b.w * scale;
      const bd = b.d * scale;
      if (Math.abs(bx) > 110 && Math.abs(bz) > 110) continue;
      ctx.fillStyle = b.rampDir
        ? 'rgba(240, 180, 76, 0.28)'
        : b.mat === 'neon_pink' || b.mat === 'neon_cyan'
        ? 'rgba(255, 42, 133, 0.45)'
        : 'rgba(140, 175, 210, 0.24)';
      ctx.fillRect(bx - bw * 0.5, bz - bd * 0.5, bw, bd);
    }
    ctx.restore();

    // 绘制热点圈
    const hpPt = toRadar(this.lastHardpointPos.x, this.lastHardpointPos.z);
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.75)';
    ctx.fillStyle = 'rgba(56, 232, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(hpPt.x, hpPt.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 绘制队友（常亮）与脉冲扫描/近距离敌人
    const scanOn = now < this.scanActiveUntil;
    for (const ent of this.remoteEntities.values()) {
      const p = ent.snapshot;
      if (!p.alive) continue;
      const isMate = p.team === this.myTeam;
      if (!isMate && !scanOn && ent.avatar.group.position.distanceTo(this.pos) > 16) continue;
      const pt = toRadar(ent.avatar.group.position.x, ent.avatar.group.position.z);
      ctx.fillStyle = isMate ? '#38d9ff' : '#ff3b58';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isMate ? 3.5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 玩家视野扇形 + 中心三角箭头
    ctx.fillStyle = 'rgba(56, 232, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 42, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx - 4.5, cy + 5);
    ctx.lineTo(cx + 4.5, cy + 5);
    ctx.closePath();
    ctx.fill();
  }
}

new VanguardGame();
