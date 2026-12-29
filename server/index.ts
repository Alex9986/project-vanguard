import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { WebSocketServer, WebSocket } from 'ws';
import {
  WEAPONS,
  type ArrowSnapshot,
  type ClientMessage,
  type GameMode,
  type GrenadeSnapshot,
  type GrenadeType,
  type HardpointState,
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
import { getMapDef, raycastMap, samplePayloadPath } from '../shared/mapData.ts';

const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const MATCH_TARGET_SCORE = 250;

interface ServerPlayer extends PlayerSnapshot {
  ws?: WebSocket;
  respawnAt: number;
  lastShotAt: number;
  lastScanAt: number;
  lastGrenadeAt: number;
  lastFlashAt: number;
  lastSmokeAt: number;
  lastShieldAt: number;
  botTargetPos?: Vec3;
  botNextThinkAt?: number;
  botStrafeDir?: number;
  botAlertUntil?: number;
  botAlertYaw?: number;
  botSpottedAt?: number;
  botLastTargetId?: string;
  botBlindedUntil?: number;
}

interface ServerGrenade extends GrenadeSnapshot {
  vx: number;
  vy: number;
  vz: number;
  explodeAt: number;
}

interface ServerSmoke extends SmokeCloudSnapshot {
  expiresAt: number;
}

interface ServerArrow extends ArrowSnapshot {
  ownerId: string;
  charge: number;
  expiresAt: number;
}

interface ServerShield extends ShieldSnapshot {
  expiresAt: number;
}

interface RoomState {
  id: string;
  mapId: MapId;
  mode: GameMode;
  players: Map<string, ServerPlayer>;
  grenades: ServerGrenade[];
  arrows: ServerArrow[];
  smokes: ServerSmoke[];
  shields: ServerShield[];
  scoreBlue: number;
  scoreRed: number;
  hardpointIndex: number;
  hardpointTimer: number;
  hardpointOwner: Team | 'contested' | 'neutral';
  // 守望先锋护送推车状态
  payloadProgress: number;
  payloadCheckpoint: number;
  payloadIdleTime: number;
  payloadTimeLeft: number;
  payloadOvertime: boolean;
  payloadOvertimeBar: number;
  payloadState: PayloadState;
  botsEnabled: boolean;
  matchEndUntil: number;
  lastTickAt: number;
}

const rooms = new Map<string, RoomState>();

const BOT_NAMES_BLUE = ['GHOST-01', 'VALKYRIE', 'SPECTRE', 'TITAN-7'];
const BOT_NAMES_RED = ['VIPER-X', 'REAPER', 'KRAKEN', 'PHANTOM-9'];

function getLanIps(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

function getOrCreateRoom(roomId: string, botsEnabled: boolean, mapId: MapId, mode: GameMode): RoomState {
  const key = (roomId || 'ALPHA-1').trim().toUpperCase().slice(0, 16) || 'ALPHA-1';
  let room = rooms.get(key);
  if (!room) {
    const validMap: MapId = mapId === 'neoncity' || mapId === 'orbital' ? mapId : 'frostbite';
    const validMode: GameMode = mode === 'escort' ? 'escort' : 'hardpoint';
    const p0 = samplePayloadPath(getMapDef(validMap).payloadPath, 0);
    room = {
      id: key,
      mapId: validMap,
      mode: validMode,
      players: new Map(),
      grenades: [],
      arrows: [],
      smokes: [],
      shields: [],
      scoreBlue: 0,
      scoreRed: 0,
      hardpointIndex: 0,
      hardpointTimer: 60,
      hardpointOwner: 'neutral',
      payloadProgress: 0,
      payloadCheckpoint: 0,
      payloadIdleTime: 0,
      payloadTimeLeft: 180,
      payloadOvertime: false,
      payloadOvertimeBar: 1,
      payloadState: {
        progress: 0,
        checkpoint: 0,
        x: p0.x,
        y: p0.y,
        z: p0.z,
        yaw: p0.yaw,
        attackers: 0,
        contested: false,
        rollingBack: false,
        timeLeft: 180,
        overtime: false,
        overtimeBar: 1,
      },
      botsEnabled,
      matchEndUntil: 0,
      lastTickAt: Date.now(),
    };
    rooms.set(key, room);
  }
  return room;
}

function pickSpawn(team: Team, mapId: MapId): { pos: Vec3; yaw: number } {
  const list = getMapDef(mapId).spawns[team];
  const pick = list[Math.floor(Math.random() * list.length)];
  return {
    pos: {
      x: pick.pos.x + (Math.random() - 0.5) * 2.5,
      y: pick.pos.y,
      z: pick.pos.z + (Math.random() - 0.5) * 2.5,
    },
    yaw: pick.yaw,
  };
}

function sendMsg(ws: WebSocket | undefined, msg: ServerMessage): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: RoomState, msg: ServerMessage, excludeId?: string): void {
  const raw = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.id === excludeId) continue;
    if (p.ws && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function syncBots(room: RoomState): void {
  const humansBlue = [...room.players.values()].filter((p) => !p.isBot && p.team === 'blue').length;
  const humansRed = [...room.players.values()].filter((p) => !p.isBot && p.team === 'red').length;

  const targetBlueBots = room.botsEnabled ? Math.max(0, 4 - humansBlue) : 0;
  const targetRedBots = room.botsEnabled ? Math.max(0, 4 - humansRed) : 0;

  const adjustTeam = (team: Team, targetBots: number, names: string[]) => {
    const existing = [...room.players.values()].filter((p) => p.isBot && p.team === team);
    while (existing.length > targetBots) {
      const rem = existing.pop()!;
      room.players.delete(rem.id);
    }
    let idx = existing.length;
    while (existing.length < targetBots) {
      const id = `bot_${team}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const spawn = pickSpawn(team, room.mapId);
      const weapons: WeaponId[] = ['ak47', 'm4a1', 'an94', 'awm'];
      const bot: ServerPlayer = {
        id,
        name: names[idx % names.length],
        team,
        isBot: true,
        x: spawn.pos.x,
        y: spawn.pos.y,
        z: spawn.pos.z,
        yaw: spawn.yaw,
        pitch: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        hp: 100,
        armor: 50,
        alive: true,
        crouching: false,
        sliding: false,
        weapon: weapons[idx % weapons.length],
        kills: 0,
        deaths: 0,
        score: 0,
        respawnAt: 0,
        lastShotAt: 0,
        lastScanAt: 0,
        lastGrenadeAt: 0,
        lastFlashAt: 0,
        lastSmokeAt: 0,
        lastShieldAt: 0,
        botStrafeDir: Math.random() > 0.5 ? 1 : -1,
        botNextThinkAt: 0,
      };
      room.players.set(id, bot);
      existing.push(bot);
      idx++;
    }
  };

  adjustTeam('blue', targetBlueBots, BOT_NAMES_BLUE);
  adjustTeam('red', targetRedBots, BOT_NAMES_RED);
}

function applyDamage(
  room: RoomState,
  attacker: ServerPlayer,
  victim: ServerPlayer,
  weapon: WeaponId | 'frag',
  headshot: boolean,
  customDamage?: number,
  hitPoint?: Vec3
): void {
  if (!victim.alive || room.matchEndUntil > 0) return;
  if (attacker.id !== victim.id && attacker.team === victim.team) return;

  const rawDmg =
    customDamage ??
    Math.round(WEAPONS[weapon as WeaponId].damage * (headshot ? WEAPONS[weapon as WeaponId].headshotMult : 1));

  // AI 警觉机制：如果受害者是 AI，立刻警觉并转向攻击者方向
  if (victim.isBot && attacker.id !== victim.id) {
    victim.botAlertUntil = Date.now() + 2600;
    victim.botAlertYaw = Math.atan2(-(attacker.x - victim.x), -(attacker.z - victim.z));
  }

  let remaining = rawDmg;
  let armorBroken = false;
  const hitArmor = victim.armor > 0;
  if (victim.armor > 0) {
    const absorbed = Math.min(victim.armor, Math.ceil(remaining * 0.65));
    victim.armor -= absorbed;
    remaining -= absorbed;
    if (victim.armor === 0) armorBroken = true;
  }
  victim.hp = Math.max(0, victim.hp - remaining);

  const killed = victim.hp <= 0;

  if (attacker.id !== victim.id) {
    sendMsg(attacker.ws, {
      type: 'hitConfirm',
      targetId: victim.id,
      damage: rawDmg,
      headshot,
      killed,
      armorBroken,
      hitArmor,
      hitPoint: hitPoint ?? { x: victim.x, y: victim.y + (headshot ? 1.65 : 1.15), z: victim.z },
    });
  }

  sendMsg(victim.ws, {
    type: 'damaged',
    attackerId: attacker.id,
    attackerPos: { x: attacker.x, y: attacker.y, z: attacker.z },
    damage: rawDmg,
    hp: victim.hp,
    armor: victim.armor,
  });

  if (killed) {
    victim.alive = false;
    victim.deaths += 1;
    victim.respawnAt = Date.now() + 3000;
    if (attacker.id !== victim.id) {
      attacker.kills += 1;
      attacker.score += headshot ? 150 : weapon === 'frag' ? 125 : 100;
      if (attacker.team === 'blue') room.scoreBlue += 2;
      else room.scoreRed += 2;
    }

    sendMsg(victim.ws, {
      type: 'killed',
      killerName: attacker.name,
      weapon,
      respawnSeconds: 3,
    });

    broadcast(room, {
      type: 'killFeed',
      event: {
        killerId: attacker.id,
        killerName: attacker.name,
        killerTeam: attacker.team,
        victimId: victim.id,
        victimName: victim.name,
        victimTeam: victim.team,
        weapon,
        headshot,
        timestamp: Date.now(),
      },
    });
  }
}

/**
 * 检测子弹射线 (a -> b) 是否被敌方全息能量护盾拦截
 */
function findBlockingShield(
  a: Vec3,
  b: Vec3,
  shooterTeam: Team,
  shields: ServerShield[]
): { shield: ServerShield; hitPoint: Vec3 } | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  let bestT = 1.0;
  let bestShield: ServerShield | null = null;
  let bestPt: Vec3 | null = null;

  for (let i = 0; i < shields.length; i++) {
    const s = shields[i];
    if (s.team === shooterTeam || s.hp <= 0) continue;
    // 将线段转换到护盾本地坐标系（护盾宽 4.4m，高 2.5m，法线沿本地 Z 轴）
    const cosY = Math.cos(-s.yaw);
    const sinY = Math.sin(-s.yaw);
    const ax = a.x - s.x;
    const az = a.z - s.z;
    const laX = ax * cosY - az * sinY;
    const laZ = ax * sinY + az * cosY;
    const laY = a.y - s.y;

    const ldX = dx * cosY - dz * sinY;
    const ldZ = dx * sinY + dz * cosY;
    const ldY = dy;

    if (Math.abs(ldZ) < 1e-5) continue;
    const t = -laZ / ldZ;
    if (t <= 0.01 || t >= bestT) continue;

    const hx = laX + ldX * t;
    const hy = laY + ldY * t;
    if (Math.abs(hx) <= 2.25 && hy >= -0.1 && hy <= 2.55) {
      bestT = t;
      bestShield = s;
      bestPt = { x: a.x + dx * t, y: a.y + dy * t, z: a.z + dz * t };
    }
  }

  return bestShield && bestPt ? { shield: bestShield, hitPoint: bestPt } : null;
}

function hasLineOfSight(a: Vec3, b: Vec3, mapId: MapId, smokes: ServerSmoke[] = []): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.01) return true;
  const dir = { x: dx / dist, y: dy / dist, z: dz / dist };

  // 检查视线是否被烟雾弹阻挡（AI 不会隔烟透视锁头！）
  for (let i = 0; i < smokes.length; i++) {
    const s = smokes[i];
    const ox = a.x - s.x;
    const oy = a.y - (s.y + 1.8);
    const oz = a.z - s.z;
    const proj = -(ox * dir.x + oy * dir.y + oz * dir.z);
    const clamped = Math.max(0, Math.min(dist, proj));
    const cx = a.x + dir.x * clamped - s.x;
    const cy = a.y + dir.y * clamped - (s.y + 1.8);
    const cz = a.z + dir.z * clamped - s.z;
    if (cx * cx + cy * cy + cz * cz < s.radius * s.radius * 0.82) {
      return false;
    }
  }

  const hit = raycastMap(a, dir, dist, mapId);
  return !hit.hit || hit.dist >= dist - 0.35;
}

function isBlockedXZ(x: number, z: number, mapId: MapId, radius = 0.55): boolean {
  const def = getMapDef(mapId);
  if (Math.abs(x) > def.halfSize - 1.2 || Math.abs(z) > def.halfSize - 1.2) return true;
  for (const b of def.boxes) {
    if (b.rampDir) continue;
    const minY = b.y - b.h * 0.5;
    const maxY = b.y + b.h * 0.5;
    if (minY > 1.7 || maxY < 0.3) continue;
    if (
      x > b.x - b.w * 0.5 - radius &&
      x < b.x + b.w * 0.5 + radius &&
      z > b.z - b.d * 0.5 - radius &&
      z < b.z + b.d * 0.5 + radius
    ) {
      return true;
    }
  }
  return false;
}

function isGrenadeBlocked3D(x: number, y: number, z: number, mapId: MapId, radius = 0.16): boolean {
  const def = getMapDef(mapId);
  if (Math.abs(x) > def.halfSize - 0.6 || Math.abs(z) > def.halfSize - 0.6) return true;
  for (const b of def.boxes) {
    if (b.rampDir) continue;
    const minY = b.y - b.h * 0.5 - radius;
    const maxY = b.y + b.h * 0.5 + radius;
    if (y < minY || y > maxY) continue;
    if (
      x > b.x - b.w * 0.5 - radius &&
      x < b.x + b.w * 0.5 + radius &&
      z > b.z - b.d * 0.5 - radius &&
      z < b.z + b.d * 0.5 + radius
    ) {
      return true;
    }
  }
  return false;
}

function updateGrenades(room: RoomState, dt: number, now: number): void {
  const gravity = 20;
  for (let i = room.grenades.length - 1; i >= 0; i--) {
    const g = room.grenades[i];
    const isLauncher = g.kind === 'launcher';
    const bounceXZ = isLauncher ? 0.68 : 0.45;
    const bounceY = isLauncher ? 0.62 : 0.42;

    g.vy -= gravity * dt;

    const nx = g.x + g.vx * dt;
    const nz = g.z + g.vz * dt;
    if (isGrenadeBlocked3D(nx, g.y, g.z, room.mapId)) {
      g.vx = -g.vx * bounceXZ;
    } else {
      g.x = nx;
    }
    if (isGrenadeBlocked3D(g.x, g.y, nz, room.mapId)) {
      g.vz = -g.vz * bounceXZ;
    } else {
      g.z = nz;
    }

    const ny = g.y + g.vy * dt;
    if (ny < 0.18) {
      g.y = 0.18;
      g.vy = Math.abs(g.vy) > 1.8 ? -g.vy * bounceY : 0;
      g.vx *= isLauncher ? 0.86 : 0.72;
      g.vz *= isLauncher ? 0.86 : 0.72;
    } else if (isGrenadeBlocked3D(g.x, ny, g.z, room.mapId)) {
      g.vy = -g.vy * 0.45;
      g.vx *= 0.8;
      g.vz *= 0.8;
    } else {
      g.y = ny;
    }

    // 狂鼠式榴弹直击判定：碰到敌方干员或敌方能量盾瞬间引爆！
    let directImpact = false;
    if (isLauncher) {
      for (const p of room.players.values()) {
        if (!p.alive || p.team === g.team) continue;
        const d = Math.hypot(p.x - g.x, p.y + 1.0 - g.y, p.z - g.z);
        if (d < 1.15) {
          directImpact = true;
          break;
        }
      }
      if (!directImpact) {
        for (const s of room.shields) {
          if (s.team === g.team || s.hp <= 0) continue;
          const d = Math.hypot(s.x - g.x, s.z - g.z);
          if (d < 2.2 && g.y >= s.y && g.y <= s.y + 2.5) {
            directImpact = true;
            break;
          }
        }
      }
    }

    if (directImpact || now >= g.explodeAt) {
      const pos: Vec3 = { x: g.x, y: g.y, z: g.z };

      if (g.kind === 'flash') {
        broadcast(room, { type: 'flashbang', pos });
        for (const p of room.players.values()) {
          if (!p.isBot || !p.alive) continue;
          const dist = Math.hypot(p.x - g.x, p.y + 1.4 - g.y, p.z - g.z);
          if (dist < 24 && hasLineOfSight({ x: p.x, y: p.y + 1.5, z: p.z }, pos, room.mapId)) {
            p.botBlindedUntil = now + 3200;
          }
        }
      } else if (g.kind === 'smoke') {
        broadcast(room, { type: 'smokePop', pos });
        room.smokes.push({
          id: `sm_${now}_${Math.random().toString(36).slice(2, 5)}`,
          x: g.x,
          y: g.y,
          z: g.z,
          radius: 5.8,
          expiresAt: now + 13000,
        });
      } else {
        const radius = isLauncher ? 5.8 : 8.5;
        broadcast(room, { type: 'explosion', pos, radius });

        const owner = room.players.get(g.ownerId);
        if (owner) {
          for (const p of room.players.values()) {
            if (!p.alive) continue;
            if (p.team === owner.team && p.id !== owner.id) continue;
            const dist = Math.hypot(p.x - g.x, p.y + 0.9 - g.y, p.z - g.z);
            if (dist <= radius) {
              const blockedByShield = findBlockingShield(pos, { x: p.x, y: p.y + 1.0, z: p.z }, owner.team, room.shields);
              const falloff = 1 - dist / radius;
              const rawDmg = isLauncher
                ? dist < 1.35
                  ? 110
                  : Math.round(30 + falloff * 72)
                : Math.round(35 + falloff * 110);
              let dmg = owner.isBot ? Math.round(rawDmg * 0.45) : rawDmg;
              // 狂鼠风格：自己炸自己只受 35% 自伤（支持炸脚跳！）
              if (isLauncher && p.id === owner.id) dmg = Math.round(dmg * 0.35);
              if (blockedByShield && p.id !== owner.id) dmg = Math.round(dmg * 0.2);
              applyDamage(
                room,
                owner,
                p,
                isLauncher ? 'launcher' : 'frag',
                false,
                dmg,
                { x: p.x, y: p.y + 1.1, z: p.z }
              );
            }
          }
        }

        for (let s = room.shields.length - 1; s >= 0; s--) {
          const sh = room.shields[s];
          if (sh.team === g.team) continue;
          const dist = Math.hypot(sh.x - g.x, sh.z - g.z);
          if (dist <= radius) {
            sh.hp -= isLauncher ? 130 : 160;
            if (sh.hp <= 0) room.shields.splice(s, 1);
          }
        }
      }

      room.grenades.splice(i, 1);
    }
  }
}

/**
 * 步进半藏风暴弓实体 3D 抛物线箭矢（支持墙体/护盾阻挡与精确爆头/躯干命中！）
 */
function updateArrows(room: RoomState, dt: number, now: number): void {
  const gravity = 15.5;
  for (let i = room.arrows.length - 1; i >= 0; i--) {
    const a = room.arrows[i];
    if (now >= a.expiresAt) {
      room.arrows.splice(i, 1);
      continue;
    }

    const prev: Vec3 = { x: a.x, y: a.y, z: a.z };
    a.vy -= gravity * dt;
    const next: Vec3 = {
      x: a.x + a.vx * dt,
      y: a.y + a.vy * dt,
      z: a.z + a.vz * dt,
    };

    const segDx = next.x - prev.x;
    const segDy = next.y - prev.y;
    const segDz = next.z - prev.z;
    const segLen = Math.hypot(segDx, segDy, segDz);
    if (segLen < 1e-4) continue;
    const dir: Vec3 = { x: segDx / segLen, y: segDy / segLen, z: segDz / segLen };

    // 1. 检测是否撞墙/地面
    const wallHit = raycastMap(prev, dir, segLen, room.mapId);
    const maxDist = wallHit.hit ? wallHit.dist : segLen;

    // 2. 检测是否被敌方能量盾拦截
    const endPt: Vec3 = {
      x: prev.x + dir.x * maxDist,
      y: prev.y + dir.y * maxDist,
      z: prev.z + dir.z * maxDist,
    };
    const shieldHit = findBlockingShield(prev, endPt, a.team, room.shields);
    if (shieldHit) {
      const dmg = Math.round(45 + a.charge * 80);
      shieldHit.shield.hp -= dmg;
      if (shieldHit.shield.hp <= 0) {
        room.shields = room.shields.filter((s) => s.id !== shieldHit.shield.id);
      }
      room.arrows.splice(i, 1);
      continue;
    }

    // 3. 检测是否命中敌方干员（胶囊体线段距离判定，区分爆头与躯干）
    const owner = room.players.get(a.ownerId);
    let hitVictim: ServerPlayer | null = null;
    let isHead = false;
    let hitPos: Vec3 = endPt;

    if (owner) {
      for (const p of room.players.values()) {
        if (!p.alive || p.team === a.team) continue;
        // 计算玩家中心到箭矢线段最近点
        const px = p.x - prev.x;
        const py = p.y + 1.05 - prev.y;
        const pz = p.z - prev.z;
        const proj = Math.max(0, Math.min(maxDist, px * dir.x + py * dir.y + pz * dir.z));
        const cx = prev.x + dir.x * proj;
        const cy = prev.y + dir.y * proj;
        const cz = prev.z + dir.z * proj;
        const horizDist = Math.hypot(cx - p.x, cz - p.z);
        if (horizDist < 0.62 && cy >= p.y && cy <= p.y + 1.95) {
          hitVictim = p;
          isHead = cy >= p.y + 1.42;
          hitPos = { x: cx, y: cy, z: cz };
          break;
        }
      }
    }

    if (hitVictim && owner) {
      const baseDmg = Math.round(40 + a.charge * 80); // 满蓄力 120，爆头 264 一箭秒杀！
      const finalDmg = Math.round(baseDmg * (isHead ? 2.2 : 1));
      applyDamage(room, owner, hitVictim, 'bow', isHead, finalDmg, hitPos);
      room.arrows.splice(i, 1);
      continue;
    }

    if (wallHit.hit || next.y <= 0.05) {
      room.arrows.splice(i, 1);
      continue;
    }

    a.x = next.x;
    a.y = next.y;
    a.z = next.z;
  }
}

function getBotSupportHeight(x: number, z: number, currentY: number, mapId: MapId): number {
  const boxes = getMapDef(mapId).boxes;
  let maxGround = 0;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (
      x < b.x - b.w * 0.5 - 0.3 ||
      x > b.x + b.w * 0.5 + 0.3 ||
      z < b.z - b.d * 0.5 - 0.3 ||
      z > b.z + b.d * 0.5 + 0.3
    ) {
      continue;
    }
    if (b.rampDir) {
      const baseBottom = b.y - b.h * 0.5;
      let t = 0;
      if (b.rampDir === '+x') t = (x - (b.x - b.w * 0.5)) / b.w;
      else if (b.rampDir === '-x') t = (b.x + b.w * 0.5 - x) / b.w;
      else if (b.rampDir === '+z') t = (z - (b.z - b.d * 0.5)) / b.d;
      else t = (b.z + b.d * 0.5 - z) / b.d;
      t = Math.max(0, Math.min(1, t));
      const rampY = baseBottom + t * b.h;
      if (rampY <= currentY + 1.0 && rampY > maxGround) maxGround = rampY;
    } else {
      const topY = b.y + b.h * 0.5;
      if (topY <= currentY + 0.65 && topY > maxGround) maxGround = topY;
    }
  }
  return maxGround;
}

function isBlockedForBot(x: number, y: number, z: number, mapId: MapId, radius = 0.55): boolean {
  const def = getMapDef(mapId);
  if (Math.abs(x) > def.halfSize - 1.2 || Math.abs(z) > def.halfSize - 1.2) return true;
  for (const b of def.boxes) {
    if (b.rampDir) continue;
    const minY = b.y - b.h * 0.5;
    const maxY = b.y + b.h * 0.5;
    if (y + 0.65 >= maxY || y + 1.7 <= minY) continue;
    if (
      x > b.x - b.w * 0.5 - radius &&
      x < b.x + b.w * 0.5 + radius &&
      z > b.z - b.d * 0.5 - radius &&
      z < b.z + b.d * 0.5 + radius
    ) {
      return true;
    }
  }
  return false;
}

function moveBotSmart(bot: ServerPlayer, vx: number, vz: number, dt: number, mapId: MapId): boolean {
  const nx = bot.x + vx * dt;
  const nz = bot.z + vz * dt;
  let moved = false;
  if (!isBlockedForBot(nx, bot.y, bot.z, mapId)) {
    bot.x = nx;
    moved = true;
  }
  if (!isBlockedForBot(bot.x, bot.y, nz, mapId)) {
    bot.z = nz;
    moved = true;
  }
  // 贴合斜坡与高台高度（AI 可以顺畅爬上雷达高台与空中天桥！）
  const targetY = getBotSupportHeight(bot.x, bot.z, bot.y, mapId);
  bot.y += (targetY - bot.y) * Math.min(1, dt * 12);
  if (Math.abs(bot.y - targetY) < 0.03) bot.y = targetY;
  return moved;
}

function updateBots(room: RoomState, dt: number, now: number): void {
  const mapDef = getMapDef(room.mapId);
  const hpDef = mapDef.hardpoints[room.hardpointIndex % mapDef.hardpoints.length];
  // 推车模式下 AI 自动围绕运载车推进与拦截！
  const objPos: Vec3 =
    room.mode === 'escort'
      ? { x: room.payloadState.x, y: room.payloadState.y, z: room.payloadState.z }
      : { x: hpDef.x, y: hpDef.y, z: hpDef.z };
  const players = [...room.players.values()];
  const half = mapDef.halfSize;

  for (const bot of players) {
    if (!bot.isBot || !bot.alive) continue;

    // 被闪光弹致盲时原地乱晃无法开火
    if (bot.botBlindedUntil && now < bot.botBlindedUntil) {
      bot.yaw += dt * 3.5;
      moveBotSmart(bot, Math.cos(bot.yaw) * 2.0, -Math.sin(bot.yaw) * 2.0, dt, room.mapId);
      continue;
    }

    let closestEnemy: ServerPlayer | null = null;
    let closestDist = half > 60 ? 74 : 40;
    const botEye: Vec3 = { x: bot.x, y: bot.y + 1.55, z: bot.z };

    for (const other of players) {
      if (!other.alive || other.team === bot.team) continue;
      const dist = Math.hypot(other.x - bot.x, other.y - bot.y, other.z - bot.z);
      if (dist < closestDist) {
        const enemyEye: Vec3 = { x: other.x, y: other.y + 1.4, z: other.z };
        if (hasLineOfSight(botEye, enemyEye, room.mapId, room.smokes)) {
          closestDist = dist;
          closestEnemy = other;
        }
      }
    }

    if (closestEnemy) {
      // 记录首次发现目标时间（模拟真实人类 360ms 反应时间，避免露头瞬间被锁）
      if (bot.botLastTargetId !== closestEnemy.id) {
        bot.botLastTargetId = closestEnemy.id;
        bot.botSpottedAt = now;
      }

      const dx = closestEnemy.x - bot.x;
      const dz = closestEnemy.z - bot.z;
      const dy = closestEnemy.y - bot.y;
      const desiredYaw = Math.atan2(-dx, -dz);
      // 平滑转身瞄准（更像真人操作）
      let diff = desiredYaw - bot.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      bot.yaw += diff * Math.min(1, dt * 10);
      bot.pitch = Math.atan2(dy, Math.hypot(dx, dz));

      if (!bot.botNextThinkAt || now > bot.botNextThinkAt) {
        bot.botStrafeDir = Math.random() > 0.5 ? 1 : -1;
        bot.crouching = bot.hp < 55 && Math.random() < 0.45;
        bot.botNextThinkAt = now + 650 + Math.random() * 850;
      }

      // 残血（< 38 HP）战术撤退 + 部署全息护盾保命！
      const distXZ = Math.hypot(dx, dz) || 1;
      let moveVx = 0;
      let moveVz = 0;
      if (bot.hp < 38) {
        // 残血后撤拉扯
        moveVx = -(dx / distXZ) * 4.4 + Math.cos(bot.yaw) * (bot.botStrafeDir || 1) * 2.2;
        moveVz = -(dz / distXZ) * 4.4 - Math.sin(bot.yaw) * (bot.botStrafeDir || 1) * 2.2;
        if (now - bot.lastShieldAt > 18000) {
          bot.lastShieldAt = now;
          const sx = bot.x + (dx / distXZ) * 2.2;
          const sz = bot.z + (dz / distXZ) * 2.2;
          room.shields = room.shields.filter((s) => s.ownerId !== bot.id);
          room.shields.push({
            id: `sh_bot_${now}_${Math.random().toString(36).slice(2, 5)}`,
            ownerId: bot.id,
            team: bot.team,
            x: Math.max(-half + 2, Math.min(half - 2, sx)),
            y: bot.y,
            z: Math.max(-half + 2, Math.min(half - 2, sz)),
            yaw: bot.yaw,
            hp: 200,
            maxHp: 200,
            expiresAt: now + 12000,
          });
        }
      } else {
        // 按武器偏好控制理想交战距离（AWM 保持远距，步枪中距横移，冲锋枪压进）
        const idealDist = bot.weapon === 'awm' ? 38 : bot.weapon === 'vx9' ? 10 : 20;
        const pushFactor = distXZ > idealDist + 6 ? 0.55 : distXZ < idealDist - 6 ? -0.45 : 0;
        const strafeSpeed = bot.crouching ? 2.4 : 4.0;
        moveVx = Math.cos(bot.yaw) * (bot.botStrafeDir || 1) * strafeSpeed + (dx / distXZ) * pushFactor * 3.5;
        moveVz = -Math.sin(bot.yaw) * (bot.botStrafeDir || 1) * strafeSpeed + (dz / distXZ) * pushFactor * 3.5;
      }
      moveBotSmart(bot, moveVx, moveVz, dt, room.mapId);

      // 中距离偶尔丢破片手雷压制敌人走位（低伤害，增加战场临场感）
      if (distXZ > 10 && distXZ < 26 && now - bot.lastGrenadeAt > 16000 && Math.random() < 0.015) {
        bot.lastGrenadeAt = now;
        const speed = 17.5;
        room.grenades.push({
          id: `gr_bot_${now}_${Math.random().toString(36).slice(2, 5)}`,
          ownerId: bot.id,
          team: bot.team,
          kind: 'frag',
          x: botEye.x,
          y: botEye.y,
          z: botEye.z,
          vx: (dx / distXZ) * speed,
          vy: 5.5,
          vz: (dz / distXZ) * speed,
          explodeAt: now + 2200,
        });
      }

      // 超过 360ms 反应时间后再开火，且调低 AI 伤害，防止瞬间秒杀玩家
      const fireInterval = bot.weapon === 'awm' ? 1650 : 340;
      if (now - (bot.botSpottedAt || 0) > 360 && now - bot.lastShotAt > fireInterval + Math.random() * 180) {
        bot.lastShotAt = now;
        const spread = 0.095;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const dir: Vec3 = {
          x: dx / dist + (Math.random() - 0.5) * spread,
          y: (closestEnemy.y + 1.35 - botEye.y) / dist + (Math.random() - 0.5) * spread,
          z: dz / dist + (Math.random() - 0.5) * spread,
        };
        const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
        dir.x /= len;
        dir.y /= len;
        dir.z /= len;

        const hitChance = Math.max(0.12, 0.36 - closestDist * 0.005);
        const didHit = Math.random() < hitChance;
        const isHead = didHit && Math.random() < 0.1;

        let hitPoint: Vec3 = didHit
          ? {
              x: closestEnemy.x,
              y: closestEnemy.y + (isHead ? 1.62 : 1.15),
              z: closestEnemy.z,
            }
          : raycastMap(botEye, dir, 75, room.mapId).point;

        // 权威检测：AI 子弹如果撞到敌方全息能量护盾，100% 被护盾拦截！
        const shieldHit = findBlockingShield(botEye, hitPoint, bot.team, room.shields);
        if (shieldHit) {
          hitPoint = shieldHit.hitPoint;
          const spec = WEAPONS[bot.weapon];
          shieldHit.shield.hp -= Math.max(10, Math.round(spec.damage * 0.55));
          if (shieldHit.shield.hp <= 0) {
            room.shields = room.shields.filter((s) => s.id !== shieldHit.shield.id);
          }
          broadcast(room, {
            type: 'shotFx',
            shooterId: bot.id,
            weapon: bot.weapon,
            origin: botEye,
            hitPoint,
            hitPlayer: false,
          });
        } else {
          broadcast(room, {
            type: 'shotFx',
            shooterId: bot.id,
            weapon: bot.weapon,
            origin: botEye,
            hitPoint,
            hitPlayer: didHit,
          });

          if (didHit) {
            const spec = WEAPONS[bot.weapon];
            const baseBotDmg = Math.min(46, Math.max(8, Math.round(spec.damage * 0.42)));
            const finalBotDmg = Math.round(baseBotDmg * (isHead ? 1.35 : 1));
            applyDamage(room, bot, closestEnemy, bot.weapon, isHead, finalBotDmg, hitPoint);
          }
        }
      }
    } else {
      bot.botLastTargetId = undefined;
      bot.crouching = false;

      // 如果刚挨了黑枪，立刻警觉回头搜索攻击方向
      if (bot.botAlertUntil && now < bot.botAlertUntil && bot.botAlertYaw !== undefined) {
        let diff = bot.botAlertYaw - bot.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        bot.yaw += diff * Math.min(1, dt * 12);
      }

      // 智能向当前热点集结或侧翼包抄（会顺着斜坡上高台！）
      if (!bot.botTargetPos || Math.hypot(bot.botTargetPos.x - bot.x, bot.botTargetPos.z - bot.z) < 2.8) {
        const flank = Math.random() < 0.35;
        bot.botTargetPos = flank
          ? {
              x: Math.max(-half + 6, Math.min(half - 6, objPos.x + (Math.random() - 0.5) * 44)),
              y: objPos.y,
              z: Math.max(-half + 6, Math.min(half - 6, objPos.z + (Math.random() - 0.5) * 44)),
            }
          : {
              x: objPos.x + (Math.random() - 0.5) * 8,
              y: objPos.y,
              z: objPos.z + (Math.random() - 0.5) * 8,
            };
      }
      const dx = bot.botTargetPos.x - bot.x;
      const dz = bot.botTargetPos.z - bot.z;
      const dist = Math.hypot(dx, dz) || 1;
      const speed = 4.7;
      const vx = (dx / dist) * speed;
      const vz = (dz / dist) * speed;
      if (!bot.botAlertUntil || now >= bot.botAlertUntil) {
        bot.yaw = Math.atan2(-dx, -dz);
      }
      bot.pitch = 0;

      const moved = moveBotSmart(bot, vx, vz, dt, room.mapId);
      if (!moved) {
        // 沿墙切线智能绕障，而不是原地卡死
        const side = bot.botStrafeDir || 1;
        const detourMoved = moveBotSmart(bot, -vz * side, vx * side, dt, room.mapId);
        if (!detourMoved) {
          bot.botStrafeDir = -side;
          const span = half * 1.4;
          bot.botTargetPos = {
            x: (Math.random() - 0.5) * span,
            y: 0,
            z: (Math.random() - 0.5) * span,
          };
        }
      }
    }
  }
}

function triggerMatchOver(room: RoomState, winner: Team, now: number): void {
  room.matchEndUntil = now + 8000;
  const sorted = [...room.players.values()].sort((a, b) => b.score - a.score || b.kills - a.kills);
  const top = sorted[0] || { name: 'VANGUARD', team: winner, kills: 0, deaths: 0, score: 0 };
  const data: MatchOverData = {
    winner,
    scoreBlue: Math.floor(room.scoreBlue),
    scoreRed: Math.floor(room.scoreRed),
    nextMatchSeconds: 8,
    mvp: {
      name: top.name,
      team: top.team,
      kills: top.kills,
      deaths: top.deaths,
      score: top.score,
    },
    topPlayers: sorted.slice(0, 6).map((p) => ({
      name: p.name,
      team: p.team,
      kills: p.kills,
      deaths: p.deaths,
      score: p.score,
    })),
  };
  broadcast(room, { type: 'matchOver', data });
}

function resetMatch(room: RoomState): void {
  room.scoreBlue = 0;
  room.scoreRed = 0;
  room.hardpointIndex = 0;
  room.hardpointTimer = 60;
  room.hardpointOwner = 'neutral';
  room.payloadProgress = 0;
  room.payloadCheckpoint = 0;
  room.payloadIdleTime = 0;
  room.payloadTimeLeft = 180;
  room.payloadOvertime = false;
  room.payloadOvertimeBar = 1;
  room.grenades = [];
  room.arrows = [];
  room.smokes = [];
  room.shields = [];
  room.matchEndUntil = 0;

  for (const p of room.players.values()) {
    const sp = pickSpawn(p.team, room.mapId);
    p.x = sp.pos.x;
    p.y = sp.pos.y;
    p.z = sp.pos.z;
    p.yaw = sp.yaw;
    p.pitch = 0;
    p.hp = 100;
    p.armor = 50;
    p.alive = true;
    p.kills = 0;
    p.deaths = 0;
    p.score = 0;
    sendMsg(p.ws, { type: 'respawn', pos: sp.pos, yaw: sp.yaw });
  }
  broadcast(room, { type: 'matchReset' });
}

function tickRooms(): void {
  const now = Date.now();
  for (const [roomId, room] of rooms.entries()) {
    const dt = Math.min(0.1, (now - room.lastTickAt) / 1000);
    room.lastTickAt = now;

    const hasHuman = [...room.players.values()].some((p) => !p.isBot);
    if (!hasHuman) {
      rooms.delete(roomId);
      continue;
    }

    // 处理对局结束结算倒计时
    if (room.matchEndUntil > 0) {
      if (now >= room.matchEndUntil) {
        resetMatch(room);
      }
      continue;
    }

    // 清理过期烟雾团
    for (let i = room.smokes.length - 1; i >= 0; i--) {
      if (now >= room.smokes[i].expiresAt) {
        room.smokes.splice(i, 1);
      }
    }

    // 清理过期能量盾，并为护盾周围 4.5m 内的己方干员提供护甲恢复光环 (+5/s)
    for (let i = room.shields.length - 1; i >= 0; i--) {
      if (now >= room.shields[i].expiresAt || room.shields[i].hp <= 0) {
        room.shields.splice(i, 1);
      }
    }
    if (room.shields.length > 0) {
      for (const p of room.players.values()) {
        if (!p.alive || p.armor >= 50) continue;
        for (const s of room.shields) {
          if (s.team !== p.team) continue;
          if (Math.hypot(p.x - s.x, p.z - s.z) < 4.8 && Math.abs(p.y - s.y) < 2.2) {
            p.armor = Math.min(50, p.armor + dt * 5);
            break;
          }
        }
      }
    }

    // 复活处理
    for (const p of room.players.values()) {
      if (!p.alive && now >= p.respawnAt) {
        const sp = pickSpawn(p.team, room.mapId);
        p.x = sp.pos.x;
        p.y = sp.pos.y;
        p.z = sp.pos.z;
        p.yaw = sp.yaw;
        p.pitch = 0;
        p.hp = 100;
        p.armor = 50;
        p.alive = true;
        sendMsg(p.ws, { type: 'respawn', pos: sp.pos, yaw: sp.yaw });
      }
    }

    // ===== 模式逻辑：热点争夺 vs 守望先锋护送推车 =====
    const mapDef = getMapDef(room.mapId);
    const mapHardpoints = mapDef.hardpoints;
    const hpDef = mapHardpoints[room.hardpointIndex % mapHardpoints.length];

    if (room.mode === 'escort') {
      const pPos = samplePayloadPath(mapDef.payloadPath, room.payloadProgress);
      let blueNear = 0;
      let redNear = 0;
      for (const p of room.players.values()) {
        if (!p.alive) continue;
        const d = Math.hypot(p.x - pPos.x, p.z - pPos.z);
        if (d <= 6.8 && Math.abs(p.y - pPos.y) < 3.5) {
          if (p.team === 'blue') {
            blueNear++;
            // 守望先锋特色：进攻方贴车每秒回复 10 HP！
            if (p.hp < 100) p.hp = Math.min(100, p.hp + dt * 10);
          } else {
            redNear++;
          }
        }
      }

      const contested = blueNear > 0 && redNear > 0;
      let rollingBack = false;
      const floorProgress = room.payloadCheckpoint === 2 ? 0.66 : room.payloadCheckpoint === 1 ? 0.33 : 0;

      if (blueNear > 0 && !contested) {
        // 1/2/3 人推车加速（3人达最大 1.33x 速度）
        const mult = blueNear >= 3 ? 1.33 : blueNear === 2 ? 1.18 : 1.0;
        room.payloadProgress = Math.min(1, room.payloadProgress + dt * 0.0115 * mult);
        room.payloadIdleTime = 0;
      } else if (blueNear === 0 && redNear === 0) {
        room.payloadIdleTime += dt;
        if (room.payloadIdleTime > 5 && room.payloadProgress > floorProgress) {
          rollingBack = true;
          room.payloadProgress = Math.max(floorProgress, room.payloadProgress - dt * 0.0045);
        }
      } else {
        room.payloadIdleTime = 0;
      }

      // 检查点锁定与加时奖励 (+60s)
      if (room.payloadCheckpoint < 1 && room.payloadProgress >= 0.33) {
        room.payloadCheckpoint = 1;
        room.payloadTimeLeft += 60;
      } else if (room.payloadCheckpoint < 2 && room.payloadProgress >= 0.66) {
        room.payloadCheckpoint = 2;
        room.payloadTimeLeft += 60;
      }

      // 倒计时与加时赛 (Overtime)
      if (!room.payloadOvertime) {
        room.payloadTimeLeft = Math.max(0, room.payloadTimeLeft - dt);
        if (room.payloadTimeLeft <= 0) {
          if (blueNear > 0) {
            room.payloadOvertime = true;
            room.payloadOvertimeBar = 1;
          } else {
            triggerMatchOver(room, 'red', now);
            continue;
          }
        }
      } else {
        if (blueNear > 0) {
          room.payloadOvertimeBar = 1;
        } else {
          room.payloadOvertimeBar = Math.max(0, room.payloadOvertimeBar - dt * 0.32);
          if (room.payloadOvertimeBar <= 0) {
            triggerMatchOver(room, 'red', now);
            continue;
          }
        }
      }

      const updatedPos = samplePayloadPath(mapDef.payloadPath, room.payloadProgress);
      room.payloadState = {
        progress: Number(room.payloadProgress.toFixed(4)),
        checkpoint: room.payloadCheckpoint,
        x: Number(updatedPos.x.toFixed(2)),
        y: Number(updatedPos.y.toFixed(2)),
        z: Number(updatedPos.z.toFixed(2)),
        yaw: Number(updatedPos.yaw.toFixed(3)),
        attackers: blueNear,
        contested,
        rollingBack,
        timeLeft: Math.ceil(room.payloadTimeLeft),
        overtime: room.payloadOvertime,
        overtimeBar: Number(room.payloadOvertimeBar.toFixed(3)),
      };

      room.scoreBlue = Math.round(room.payloadProgress * 100);
      room.scoreRed = Math.max(0, 100 - room.scoreBlue);

      if (room.payloadProgress >= 1) {
        triggerMatchOver(room, 'blue', now);
        continue;
      }
    } else {
      room.hardpointTimer -= dt;
      if (room.hardpointTimer <= 0) {
        room.hardpointIndex = (room.hardpointIndex + 1) % mapHardpoints.length;
        room.hardpointTimer = 60;
      }

      let blueIn = 0;
      let redIn = 0;
      for (const p of room.players.values()) {
        if (!p.alive) continue;
        const d = Math.hypot(p.x - hpDef.x, p.z - hpDef.z);
        const dy = Math.abs(p.y - hpDef.y);
        if (d <= hpDef.radius && dy < 2.8) {
          if (p.team === 'blue') blueIn++;
          else redIn++;
        }
      }
      if (blueIn > 0 && redIn > 0) {
        room.hardpointOwner = 'contested';
      } else if (blueIn > 0) {
        room.hardpointOwner = 'blue';
        room.scoreBlue += dt * 3;
      } else if (redIn > 0) {
        room.hardpointOwner = 'red';
        room.scoreRed += dt * 3;
      } else {
        room.hardpointOwner = 'neutral';
      }
    }

    updateGrenades(room, dt, now);
    updateArrows(room, dt, now);
    updateBots(room, dt, now);

    // 热点模式胜利判定
    if (room.mode === 'hardpoint') {
      if (room.scoreBlue >= MATCH_TARGET_SCORE) {
        triggerMatchOver(room, 'blue', now);
        continue;
      }
      if (room.scoreRed >= MATCH_TARGET_SCORE) {
        triggerMatchOver(room, 'red', now);
        continue;
      }
    }

    const hpState: HardpointState = {
      index: room.hardpointIndex,
      name: hpDef.name,
      x: hpDef.x,
      y: hpDef.y,
      z: hpDef.z,
      radius: hpDef.radius,
      owner: room.hardpointOwner,
      timeLeft: Math.ceil(room.hardpointTimer),
    };

    const snapshots: PlayerSnapshot[] = [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      isBot: p.isBot,
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      yaw: Number(p.yaw.toFixed(3)),
      pitch: Number(p.pitch.toFixed(3)),
      vx: Number(p.vx.toFixed(2)),
      vy: Number(p.vy.toFixed(2)),
      vz: Number(p.vz.toFixed(2)),
      hp: p.hp,
      armor: p.armor,
      alive: p.alive,
      crouching: p.crouching,
      sliding: p.sliding,
      weapon: p.weapon,
      kills: p.kills,
      deaths: p.deaths,
      score: p.score,
    }));

    broadcast(room, {
      type: 'snapshot',
      mapId: room.mapId,
      mode: room.mode,
      players: snapshots,
      grenades: room.grenades.map((g) => ({
        id: g.id,
        ownerId: g.ownerId,
        team: g.team,
        kind: g.kind,
        x: Number(g.x.toFixed(2)),
        y: Number(g.y.toFixed(2)),
        z: Number(g.z.toFixed(2)),
      })),
      arrows: room.arrows.map((a) => ({
        id: a.id,
        x: Number(a.x.toFixed(2)),
        y: Number(a.y.toFixed(2)),
        z: Number(a.z.toFixed(2)),
        vx: Number(a.vx.toFixed(1)),
        vy: Number(a.vy.toFixed(1)),
        vz: Number(a.vz.toFixed(1)),
        team: a.team,
      })),
      smokes: room.smokes.map((s) => ({
        id: s.id,
        x: Number(s.x.toFixed(2)),
        y: Number(s.y.toFixed(2)),
        z: Number(s.z.toFixed(2)),
        radius: s.radius,
      })),
      shields: room.shields.map((s) => ({
        id: s.id,
        ownerId: s.ownerId,
        team: s.team,
        x: Number(s.x.toFixed(2)),
        y: Number(s.y.toFixed(2)),
        z: Number(s.z.toFixed(2)),
        yaw: Number(s.yaw.toFixed(3)),
        hp: s.hp,
        maxHp: s.maxHp,
      })),
      scoreBlue: Math.floor(room.scoreBlue),
      scoreRed: Math.floor(room.scoreRed),
      hardpoint: hpState,
      payload: room.mode === 'escort' ? room.payloadState : undefined,
      botsEnabled: room.botsEnabled,
    });
  }
}

setInterval(tickRooms, 50);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        port: PORT,
        lanIps: getLanIps(),
        activeRooms: rooms.size,
      })
    );
    return;
  }

  let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Frontend not built yet. Run npm run build.');
    return;
  }

  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  let currentRoom: RoomState | null = null;
  let playerId = '';

  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString()) as ClientMessage;
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      sendMsg(ws, { type: 'pong', t: msg.t });
      return;
    }

    if (msg.type === 'join') {
      if (currentRoom && playerId) {
        currentRoom.players.delete(playerId);
        syncBots(currentRoom);
      }
      const room = getOrCreateRoom(msg.room, msg.botsEnabled, msg.mapId || 'frostbite', msg.mode || 'hardpoint');
      room.botsEnabled = msg.botsEnabled;
      currentRoom = room;
      playerId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const spawn = pickSpawn(msg.team, room.mapId);
      const cleanName = (msg.name || 'OPERATOR').trim().slice(0, 14) || 'OPERATOR';

      const player: ServerPlayer = {
        id: playerId,
        name: cleanName,
        team: msg.team,
        isBot: false,
        ws,
        x: spawn.pos.x,
        y: spawn.pos.y,
        z: spawn.pos.z,
        yaw: spawn.yaw,
        pitch: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        hp: 100,
        armor: 50,
        alive: true,
        crouching: false,
        sliding: false,
        weapon: 'ak47',
        kills: 0,
        deaths: 0,
        score: 0,
        respawnAt: 0,
        lastShotAt: 0,
        lastScanAt: 0,
        lastGrenadeAt: 0,
        lastFlashAt: 0,
        lastSmokeAt: 0,
        lastShieldAt: 0,
      };
      room.players.set(playerId, player);
      syncBots(room);

      sendMsg(ws, {
        type: 'welcome',
        id: playerId,
        room: room.id,
        mapId: room.mapId,
        mode: room.mode,
        spawn: spawn.pos,
        yaw: spawn.yaw,
      });
      return;
    }

    if (!currentRoom || !playerId) return;
    const player = currentRoom.players.get(playerId);
    if (!player) return;

    if (msg.type === 'toggleBots') {
      currentRoom.botsEnabled = msg.enabled;
      syncBots(currentRoom);
      return;
    }

    if (msg.type === 'state') {
      if (!player.alive) return;
      const half = getMapDef(currentRoom.mapId).halfSize;
      player.x = Math.max(-half + 0.6, Math.min(half - 0.6, msg.x));
      player.y = Math.max(0, Math.min(12, msg.y));
      player.z = Math.max(-half + 0.6, Math.min(half - 0.6, msg.z));
      player.yaw = msg.yaw;
      player.pitch = msg.pitch;
      player.vx = msg.vx;
      player.vy = msg.vy;
      player.vz = msg.vz;
      player.crouching = msg.crouching;
      player.sliding = msg.sliding;
      player.weapon = msg.weapon;
      return;
    }

    if (msg.type === 'scan') {
      const now = Date.now();
      if (now - player.lastScanAt < 10000) return;
      player.lastScanAt = now;
      broadcast(currentRoom, {
        type: 'scanPulse',
        casterId: player.id,
        team: player.team,
        origin: { x: player.x, y: player.y + 1.2, z: player.z },
      });
      return;
    }

    if (msg.type === 'throwGrenade') {
      if (!player.alive || currentRoom.matchEndUntil > 0) return;
      const now = Date.now();
      const kind: GrenadeType = msg.kind === 'flash' || msg.kind === 'smoke' ? msg.kind : 'frag';
      if (kind === 'frag') {
        if (now - player.lastGrenadeAt < 7500) return;
        player.lastGrenadeAt = now;
      } else if (kind === 'flash') {
        if (now - player.lastFlashAt < 8500) return;
        player.lastFlashAt = now;
      } else {
        if (now - player.lastSmokeAt < 12000) return;
        player.lastSmokeAt = now;
      }

      const speed = kind === 'flash' ? 21.5 : 19.5;
      const fuseMs = kind === 'flash' ? 1350 : kind === 'smoke' ? 1600 : 2100;
      currentRoom.grenades.push({
        id: `gr_${kind}_${now}_${Math.random().toString(36).slice(2, 5)}`,
        ownerId: player.id,
        team: player.team,
        kind,
        x: msg.origin.x,
        y: msg.origin.y,
        z: msg.origin.z,
        vx: msg.dir.x * speed,
        vy: msg.dir.y * speed + 4.8,
        vz: msg.dir.z * speed,
        explodeAt: now + fuseMs,
      });
      return;
    }

    if (msg.type === 'deployShield') {
      if (!player.alive || currentRoom.matchEndUntil > 0) return;
      const now = Date.now();
      if (now - player.lastShieldAt < 14000) return;
      player.lastShieldAt = now;
      // 每名干员最多同时保留 1 面能量盾
      currentRoom.shields = currentRoom.shields.filter((s) => s.ownerId !== player.id);
      const half = getMapDef(currentRoom.mapId).halfSize;
      currentRoom.shields.push({
        id: `sh_${now}_${Math.random().toString(36).slice(2, 5)}`,
        ownerId: player.id,
        team: player.team,
        x: Math.max(-half + 2, Math.min(half - 2, msg.pos.x)),
        y: Math.max(0, Math.min(8, msg.pos.y)),
        z: Math.max(-half + 2, Math.min(half - 2, msg.pos.z)),
        yaw: msg.yaw,
        hp: 420,
        maxHp: 420,
        expiresAt: now + 18000,
      });
      return;
    }

    if (msg.type === 'shootArrow') {
      if (!player.alive || currentRoom.matchEndUntil > 0) return;
      const now = Date.now();
      if (now - player.lastShotAt < 260) return;
      player.lastShotAt = now;
      const charge = Math.max(0.05, Math.min(1, msg.charge));
      const speed = 28 + charge * 46; // 满蓄力 74 m/s 极速利箭！
      currentRoom.arrows.push({
        id: `ar_${now}_${Math.random().toString(36).slice(2, 5)}`,
        ownerId: player.id,
        team: player.team,
        x: msg.origin.x + msg.dir.x * 0.45,
        y: msg.origin.y + msg.dir.y * 0.45,
        z: msg.origin.z + msg.dir.z * 0.45,
        vx: msg.dir.x * speed,
        vy: msg.dir.y * speed + (1 - charge) * 1.5,
        vz: msg.dir.z * speed,
        charge,
        expiresAt: now + 3500,
      });
      return;
    }

    if (msg.type === 'shoot') {
      if (!player.alive || currentRoom.matchEndUntil > 0) return;
      const spec = WEAPONS[msg.weapon];
      if (!spec) return;
      const now = Date.now();
      const minInterval = (60000 / spec.rpm) * 0.78;
      if (now - player.lastShotAt < minInterval) return;
      player.lastShotAt = now;

      // 狂鼠式榴弹发射器：发射高速高弹性 3D 抛物线榴弹！
      if (msg.weapon === 'launcher') {
        const speed = 25.5;
        currentRoom.grenades.push({
          id: `ln_${now}_${Math.random().toString(36).slice(2, 5)}`,
          ownerId: player.id,
          team: player.team,
          kind: 'launcher',
          x: msg.origin.x + msg.dir.x * 0.45,
          y: msg.origin.y + msg.dir.y * 0.45,
          z: msg.origin.z + msg.dir.z * 0.45,
          vx: msg.dir.x * speed,
          vy: msg.dir.y * speed + 3.4,
          vz: msg.dir.z * speed,
          explodeAt: now + 1250,
        });
        broadcast(
          currentRoom,
          {
            type: 'shotFx',
            shooterId: player.id,
            weapon: 'launcher',
            origin: msg.origin,
            hitPoint: msg.origin,
            hitPlayer: false,
          },
          player.id
        );
        return;
      }

      let confirmedHitPlayer = false;
      if (msg.hitShieldId) {
        const shield = currentRoom.shields.find((s) => s.id === msg.hitShieldId);
        if (shield && shield.team !== player.team) {
          shield.hp -= spec.damage;
          if (shield.hp <= 0) {
            currentRoom.shields = currentRoom.shields.filter((s) => s.id !== shield.id);
          }
        }
      } else if (msg.hitTargetId) {
        const victim = currentRoom.players.get(msg.hitTargetId);
        if (victim && victim.alive && victim.team !== player.team) {
          const dist = Math.hypot(victim.x - player.x, victim.z - player.z);
          if (dist <= spec.range + 4) {
            applyDamage(currentRoom, player, victim, msg.weapon, Boolean(msg.headshot), undefined, msg.hitPoint);
            confirmedHitPlayer = true;
          }
        }
      }

      broadcast(
        currentRoom,
        {
          type: 'shotFx',
          shooterId: player.id,
          weapon: msg.weapon,
          origin: msg.origin,
          hitPoint: msg.hitPoint,
          hitPlayer: confirmedHitPlayer,
        },
        player.id
      );
    }
  });

  ws.on('close', () => {
    if (currentRoom && playerId) {
      currentRoom.players.delete(playerId);
      syncBots(currentRoom);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLanIps();
  console.log(`\n🚀 PROJECT VANGUARD 权威多人服务器已启动！`);
  console.log(`   本机游玩: http://localhost:${PORT}`);
  for (const ip of ips) {
    console.log(`   同事联机: http://${ip}:${PORT}`);
  }
  console.log('');
});
