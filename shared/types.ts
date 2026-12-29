export type Team = 'blue' | 'red';

export type MapId = 'frostbite' | 'neoncity' | 'orbital';

export type GameMode = 'hardpoint' | 'escort';

export type WeaponId = 'ak47' | 'm4a1' | 'an94' | 'awm' | 'vx9' | 'p22' | 'launcher' | 'bow';

export interface WeaponSpec {
  id: WeaponId;
  slot: number;
  name: string;
  shortName: string;
  category: 'rifle' | 'smg' | 'dmr' | 'pistol';
  damage: number;
  headshotMult: number;
  rpm: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  automatic: boolean;
  spreadHip: number;
  spreadAds: number;
  recoilPitch: number;
  recoilYaw: number;
  recoilKickZ: number;
  adsFov: number;
  adsSpeed: number;
  range: number;
  tracerColor: number;
  accentColor: string;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  ak47: {
    id: 'ak47',
    slot: 0,
    name: 'AK-47 KALASHNIKOV',
    shortName: 'AK-47',
    category: 'rifle',
    damage: 36,
    headshotMult: 2.8,
    rpm: 600,
    magSize: 30,
    reserveMax: 120,
    reloadTime: 2.0,
    automatic: true,
    spreadHip: 0.02,
    spreadAds: 0.0024,
    recoilPitch: 0.019,
    recoilYaw: 0.008,
    recoilKickZ: 0.068,
    adsFov: 56,
    adsSpeed: 11,
    range: 200,
    tracerColor: 0xffc04d,
    accentColor: '#ffc04d',
  },
  m4a1: {
    id: 'm4a1',
    slot: 1,
    name: 'M4A1 CARBINE',
    shortName: 'M4A1',
    category: 'rifle',
    damage: 30,
    headshotMult: 2.2,
    rpm: 666,
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.75,
    automatic: true,
    spreadHip: 0.015,
    spreadAds: 0.0016,
    recoilPitch: 0.013,
    recoilYaw: 0.0045,
    recoilKickZ: 0.05,
    adsFov: 50,
    adsSpeed: 13,
    range: 210,
    tracerColor: 0x38e8ff,
    accentColor: '#38e8ff',
  },
  an94: {
    id: 'an94',
    slot: 2,
    name: 'AN-94 ABAKAN',
    shortName: 'AN-94',
    category: 'rifle',
    damage: 31,
    headshotMult: 2.1,
    rpm: 800,
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.85,
    automatic: true,
    spreadHip: 0.015,
    spreadAds: 0.0014,
    recoilPitch: 0.012,
    recoilYaw: 0.0038,
    recoilKickZ: 0.048,
    adsFov: 54,
    adsSpeed: 13,
    range: 220,
    tracerColor: 0x6ef7c8,
    accentColor: '#6ef7c8',
  },
  awm: {
    id: 'awm',
    slot: 3,
    name: 'AWM .338 MAGNUM',
    shortName: 'AWM',
    category: 'dmr',
    damage: 115,
    headshotMult: 2.4,
    rpm: 48,
    magSize: 5,
    reserveMax: 35,
    reloadTime: 2.5,
    automatic: false,
    spreadHip: 0.055,
    spreadAds: 0.0002,
    recoilPitch: 0.068,
    recoilYaw: 0.004,
    recoilKickZ: 0.13,
    adsFov: 20,
    adsSpeed: 8.5,
    range: 340,
    tracerColor: 0xffe066,
    accentColor: '#ffe066',
  },
  vx9: {
    id: 'vx9',
    slot: 4,
    name: 'VX-9 VECTOR SMG',
    shortName: 'VX-9',
    category: 'smg',
    damage: 21,
    headshotMult: 1.65,
    rpm: 960,
    magSize: 36,
    reserveMax: 180,
    reloadTime: 1.45,
    automatic: true,
    spreadHip: 0.012,
    spreadAds: 0.0045,
    recoilPitch: 0.011,
    recoilYaw: 0.008,
    recoilKickZ: 0.042,
    adsFov: 62,
    adsSpeed: 16,
    range: 85,
    tracerColor: 0xffb347,
    accentColor: '#ffb347',
  },
  p22: {
    id: 'p22',
    slot: 5,
    name: 'P-22 TACTICAL PISTOL',
    shortName: 'P-22',
    category: 'pistol',
    damage: 30,
    headshotMult: 1.9,
    rpm: 420,
    magSize: 15,
    reserveMax: 90,
    reloadTime: 1.2,
    automatic: false,
    spreadHip: 0.014,
    spreadAds: 0.003,
    recoilPitch: 0.018,
    recoilYaw: 0.004,
    recoilKickZ: 0.048,
    adsFov: 64,
    adsSpeed: 18,
    range: 95,
    tracerColor: 0xffd166,
    accentColor: '#ffd166',
  },
  launcher: {
    id: 'launcher',
    slot: 6,
    name: 'M32-R FRAG LAUNCHER',
    shortName: 'M32-R',
    category: 'rifle',
    damage: 105,
    headshotMult: 1.0,
    rpm: 95,
    magSize: 5,
    reserveMax: 35,
    reloadTime: 1.55,
    automatic: true,
    spreadHip: 0.01,
    spreadAds: 0.005,
    recoilPitch: 0.052,
    recoilYaw: 0.006,
    recoilKickZ: 0.11,
    adsFov: 64,
    adsSpeed: 12,
    range: 90,
    tracerColor: 0xff6b1a,
    accentColor: '#ff6b1a',
  },
  bow: {
    id: 'bow',
    slot: 7,
    name: 'STORM BOW · 风暴战弓',
    shortName: 'BOW',
    category: 'dmr',
    damage: 115,
    headshotMult: 2.2,
    rpm: 90,
    magSize: 1,
    reserveMax: 999,
    reloadTime: 0.4,
    automatic: false,
    spreadHip: 0.001,
    spreadAds: 0.0005,
    recoilPitch: 0.022,
    recoilYaw: 0.002,
    recoilKickZ: 0.04,
    adsFov: 56,
    adsSpeed: 8,
    range: 260,
    tracerColor: 0x38e8ff,
    accentColor: '#38e8ff',
  },
};

export const WEAPON_ORDER: WeaponId[] = ['ak47', 'm4a1', 'an94', 'awm', 'vx9', 'p22', 'launcher', 'bow'];

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  team: Team;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vy: number;
  vz: number;
  hp: number;
  armor: number;
  alive: boolean;
  crouching: boolean;
  sliding: boolean;
  weapon: WeaponId;
  kills: number;
  deaths: number;
  score: number;
}

export interface HardpointState {
  index: number;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  owner: Team | 'contested' | 'neutral';
  timeLeft: number;
}

export interface PayloadState {
  progress: number; // 0..1
  checkpoint: number; // 0, 1 (0.33), 2 (0.66)
  x: number;
  y: number;
  z: number;
  yaw: number;
  attackers: number;
  contested: boolean;
  rollingBack: boolean;
  timeLeft: number;
  overtime: boolean;
  overtimeBar: number; // 0..1
}

export type GrenadeType = 'frag' | 'flash' | 'smoke' | 'launcher';

export interface GrenadeSnapshot {
  id: string;
  ownerId: string;
  team: Team;
  kind: GrenadeType;
  x: number;
  y: number;
  z: number;
}

export interface SmokeCloudSnapshot {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface ArrowSnapshot {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  team: Team;
}

export interface ShieldSnapshot {
  id: string;
  ownerId: string;
  team: Team;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
}

export interface KillFeedEvent {
  killerId: string;
  killerName: string;
  killerTeam: Team;
  victimId: string;
  victimName: string;
  victimTeam: Team;
  weapon: WeaponId | 'frag';
  headshot: boolean;
  timestamp: number;
}

export interface MatchOverData {
  winner: Team;
  scoreBlue: number;
  scoreRed: number;
  nextMatchSeconds: number;
  mvp: {
    name: string;
    team: Team;
    kills: number;
    deaths: number;
    score: number;
  };
  topPlayers: Array<{
    name: string;
    team: Team;
    kills: number;
    deaths: number;
    score: number;
  }>;
}

// Client -> Server messages
export type ClientMessage =
  | {
      type: 'join';
      name: string;
      team: Team;
      room: string;
      mapId: MapId;
      mode: GameMode;
      botsEnabled: boolean;
    }
  | {
      type: 'state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      vx: number;
      vy: number;
      vz: number;
      crouching: boolean;
      sliding: boolean;
      weapon: WeaponId;
    }
  | {
      type: 'shoot';
      origin: Vec3;
      dir: Vec3;
      weapon: WeaponId;
      hitTargetId?: string;
      hitShieldId?: string;
      headshot?: boolean;
      hitPoint: Vec3;
    }
  | {
      type: 'throwGrenade';
      kind: GrenadeType;
      origin: Vec3;
      dir: Vec3;
    }
  | {
      type: 'shootArrow';
      origin: Vec3;
      dir: Vec3;
      charge: number; // 0..1
    }
  | {
      type: 'deployShield';
      pos: Vec3;
      yaw: number;
    }
  | {
      type: 'scan';
    }
  | {
      type: 'ping';
      t: number;
    }
  | {
      type: 'toggleBots';
      enabled: boolean;
    };

// Server -> Client messages
export type ServerMessage =
  | {
      type: 'welcome';
      id: string;
      room: string;
      mapId: MapId;
      mode: GameMode;
      spawn: Vec3;
      yaw: number;
    }
  | {
      type: 'snapshot';
      mapId: MapId;
      mode: GameMode;
      players: PlayerSnapshot[];
      grenades: GrenadeSnapshot[];
      arrows: ArrowSnapshot[];
      smokes: SmokeCloudSnapshot[];
      shields: ShieldSnapshot[];
      scoreBlue: number;
      scoreRed: number;
      hardpoint: HardpointState;
      payload?: PayloadState;
      botsEnabled: boolean;
    }
  | {
      type: 'shotFx';
      shooterId: string;
      weapon: WeaponId;
      origin: Vec3;
      hitPoint: Vec3;
      hitPlayer: boolean;
    }
  | {
      type: 'explosion';
      pos: Vec3;
      radius: number;
    }
  | {
      type: 'flashbang';
      pos: Vec3;
    }
  | {
      type: 'smokePop';
      pos: Vec3;
    }
  | {
      type: 'hitConfirm';
      targetId: string;
      damage: number;
      headshot: boolean;
      killed: boolean;
      armorBroken: boolean;
      hitArmor: boolean;
      hitPoint: Vec3;
    }
  | {
      type: 'damaged';
      attackerId: string;
      attackerPos: Vec3;
      damage: number;
      hp: number;
      armor: number;
    }
  | {
      type: 'killed';
      killerName: string;
      weapon: WeaponId | 'frag';
      respawnSeconds: number;
    }
  | {
      type: 'respawn';
      pos: Vec3;
      yaw: number;
    }
  | {
      type: 'killFeed';
      event: KillFeedEvent;
    }
  | {
      type: 'matchOver';
      data: MatchOverData;
    }
  | {
      type: 'matchReset';
    }
  | {
      type: 'scanPulse';
      casterId: string;
      team: Team;
      origin: Vec3;
    }
  | {
      type: 'pong';
      t: number;
    };
