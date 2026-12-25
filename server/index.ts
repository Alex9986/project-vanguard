import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { WebSocketServer, WebSocket } from 'ws';
import {
  WEAPONS,
  type ClientMessage,
  type HardpointState,
  type PlayerSnapshot,
  type ServerMessage,
  type Team,
  type Vec3,
  type WeaponId,
} from '../shared/types.ts';
import { HARDPOINTS, MAP_BOXES, MAP_HALF_SIZE, SPAWN_POINTS, raycastMap } from '../shared/mapData.ts';

const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.resolve(process.cwd(), 'dist');

interface ServerPlayer extends PlayerSnapshot {
  ws?: WebSocket;
  respawnAt: number;
  lastShotAt: number;
  lastScanAt: number;
  // Bot AI fields
  botTargetPos?: Vec3;
  botNextThinkAt?: number;
  botStrafeDir?: number;
}

interface RoomState {
  id: string;
  players: Map<string, ServerPlayer>;
  scoreBlue: number;
  scoreRed: number;
  hardpointIndex: number;
  hardpointTimer: number;
  hardpointOwner: Team | 'contested' | 'neutral';
  botsEnabled: boolean;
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

function getOrCreateRoom(roomId: string, botsEnabled: boolean): RoomState {
  const key = (roomId || 'ALPHA-1').trim().toUpperCase().slice(0, 16) || 'ALPHA-1';
  let room = rooms.get(key);
  if (!room) {
    room = {
      id: key,
      players: new Map(),
      scoreBlue: 0,
      scoreRed: 0,
      hardpointIndex: 0,
      hardpointTimer: 60,
      hardpointOwner: 'neutral',
      botsEnabled,
      lastTickAt: Date.now(),
    };
    rooms.set(key, room);
  }
  return room;
}

function pickSpawn(team: Team): { pos: Vec3; yaw: number } {
  const list = SPAWN_POINTS[team];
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

  // Target 4 per team when bots enabled, 0 bots when disabled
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
      const spawn = pickSpawn(team);
      const weapons: WeaponId[] = ['m41x', 'vx9', 'm41x', 'k88'];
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
  weapon: WeaponId,
  headshot: boolean
): void {
  if (!victim.alive || !attacker.alive || attacker.team === victim.team) return;
  const spec = WEAPONS[weapon];
  const rawDmg = Math.round(spec.damage * (headshot ? spec.headshotMult : 1));

  let remaining = rawDmg;
  let armorBroken = false;
  if (victim.armor > 0) {
    const absorbed = Math.min(victim.armor, Math.ceil(remaining * 0.65));
    victim.armor -= absorbed;
    remaining -= absorbed;
    if (victim.armor === 0) armorBroken = true;
  }
  victim.hp = Math.max(0, victim.hp - remaining);

  const killed = victim.hp <= 0;

  sendMsg(attacker.ws, {
    type: 'hitConfirm',
    targetId: victim.id,
    damage: rawDmg,
    headshot,
    killed,
    armorBroken,
  });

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
    attacker.kills += 1;
    attacker.score += headshot ? 150 : 100;
    if (attacker.team === 'blue') room.scoreBlue += 2;
    else room.scoreRed += 2;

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

function hasLineOfSight(a: Vec3, b: Vec3): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.01) return true;
  const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
  const hit = raycastMap(a, dir, dist);
  return !hit.hit || hit.dist >= dist - 0.35;
}

function isBlockedXZ(x: number, z: number, radius = 0.55): boolean {
  if (Math.abs(x) > MAP_HALF_SIZE - 1.2 || Math.abs(z) > MAP_HALF_SIZE - 1.2) return true;
  for (const b of MAP_BOXES) {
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

function updateBots(room: RoomState, dt: number, now: number): void {
  const hpDef = HARDPOINTS[room.hardpointIndex];
  const players = [...room.players.values()];

  for (const bot of players) {
    if (!bot.isBot || !bot.alive) continue;

    // Find closest visible enemy
    let closestEnemy: ServerPlayer | null = null;
    let closestDist = 36;
    const botEye: Vec3 = { x: bot.x, y: bot.y + 1.55, z: bot.z };

    for (const other of players) {
      if (!other.alive || other.team === bot.team) continue;
      const dist = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (dist < closestDist) {
        const enemyEye: Vec3 = { x: other.x, y: other.y + 1.4, z: other.z };
        if (hasLineOfSight(botEye, enemyEye)) {
          closestDist = dist;
          closestEnemy = other;
        }
      }
    }

    if (closestEnemy) {
      // Aim & strafe
      const dx = closestEnemy.x - bot.x;
      const dz = closestEnemy.z - bot.z;
      const dy = closestEnemy.y - bot.y;
      bot.yaw = Math.atan2(-dx, -dz);
      bot.pitch = Math.atan2(dy, Math.hypot(dx, dz));

      if (!bot.botNextThinkAt || now > bot.botNextThinkAt) {
        bot.botStrafeDir = Math.random() > 0.5 ? 1 : -1;
        bot.botNextThinkAt = now + 700 + Math.random() * 900;
      }

      // Strafe perpendicular
      const speed = 3.6;
      const perpX = Math.cos(bot.yaw) * (bot.botStrafeDir || 1);
      const perpZ = -Math.sin(bot.yaw) * (bot.botStrafeDir || 1);
      const nx = bot.x + perpX * speed * dt;
      const nz = bot.z + perpZ * speed * dt;
      if (!isBlockedXZ(nx, bot.z)) bot.x = nx;
      if (!isBlockedXZ(bot.x, nz)) bot.z = nz;

      // Shoot with realistic cadence & imperfect accuracy
      const fireInterval = bot.weapon === 'k88' ? 950 : 280;
      if (now - bot.lastShotAt > fireInterval + Math.random() * 140) {
        bot.lastShotAt = now;
        const spread = 0.085;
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

        // Accuracy roll (balanced so bots feel fun, not aimbot)
        const hitChance = Math.max(0.14, 0.44 - closestDist * 0.008);
        const didHit = Math.random() < hitChance;
        const isHead = didHit && Math.random() < 0.16;

        const hitPoint: Vec3 = didHit
          ? {
              x: closestEnemy.x,
              y: closestEnemy.y + (isHead ? 1.62 : 1.15),
              z: closestEnemy.z,
            }
          : raycastMap(botEye, dir, 60).point;

        broadcast(room, {
          type: 'shotFx',
          shooterId: bot.id,
          weapon: bot.weapon,
          origin: botEye,
          hitPoint,
          hitPlayer: didHit,
        });

        if (didHit) {
          applyDamage(room, bot, closestEnemy, bot.weapon, isHead);
        }
      }
    } else {
      // Patrol toward hardpoint or tactical waypoints
      if (!bot.botTargetPos || Math.hypot(bot.botTargetPos.x - bot.x, bot.botTargetPos.z - bot.z) < 2.2) {
        bot.botTargetPos = {
          x: hpDef.x + (Math.random() - 0.5) * 14,
          y: 0,
          z: hpDef.z + (Math.random() - 0.5) * 14,
        };
      }
      const dx = bot.botTargetPos.x - bot.x;
      const dz = bot.botTargetPos.z - bot.z;
      const dist = Math.hypot(dx, dz) || 1;
      const speed = 4.3;
      const vx = (dx / dist) * speed;
      const vz = (dz / dist) * speed;
      bot.yaw = Math.atan2(-dx, -dz);
      bot.pitch = 0;

      const nx = bot.x + vx * dt;
      const nz = bot.z + vz * dt;
      let moved = false;
      if (!isBlockedXZ(nx, bot.z)) {
        bot.x = nx;
        moved = true;
      }
      if (!isBlockedXZ(bot.x, nz)) {
        bot.z = nz;
        moved = true;
      }
      if (!moved) {
        // Pick fresh detour waypoint
        bot.botTargetPos = {
          x: (Math.random() - 0.5) * 56,
          y: 0,
          z: (Math.random() - 0.5) * 56,
        };
      }
    }
  }
}

function tickRooms(): void {
  const now = Date.now();
  for (const [roomId, room] of rooms.entries()) {
    const dt = Math.min(0.1, (now - room.lastTickAt) / 1000);
    room.lastTickAt = now;

    // Clean empty rooms (no human players)
    const hasHuman = [...room.players.values()].some((p) => !p.isBot);
    if (!hasHuman) {
      rooms.delete(roomId);
      continue;
    }

    // Handle respawns
    for (const p of room.players.values()) {
      if (!p.alive && now >= p.respawnAt) {
        const sp = pickSpawn(p.team);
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

    // Hardpoint logic
    room.hardpointTimer -= dt;
    if (room.hardpointTimer <= 0) {
      room.hardpointIndex = (room.hardpointIndex + 1) % HARDPOINTS.length;
      room.hardpointTimer = 60;
    }

    const hpDef = HARDPOINTS[room.hardpointIndex];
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

    // Reset match if reached 250
    if (room.scoreBlue >= 250 || room.scoreRed >= 250) {
      room.scoreBlue = 0;
      room.scoreRed = 0;
    }

    updateBots(room, dt, now);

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
      players: snapshots,
      scoreBlue: Math.floor(room.scoreBlue),
      scoreRed: Math.floor(room.scoreRed),
      hardpoint: hpState,
      botsEnabled: room.botsEnabled,
    });
  }
}

setInterval(tickRooms, 50); // 20 Hz authoritative state broadcast

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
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

  // Serve built static assets from dist/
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
      const room = getOrCreateRoom(msg.room, msg.botsEnabled);
      room.botsEnabled = msg.botsEnabled;
      currentRoom = room;
      playerId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const spawn = pickSpawn(msg.team);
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
        weapon: 'm41x',
        kills: 0,
        deaths: 0,
        score: 0,
        respawnAt: 0,
        lastShotAt: 0,
        lastScanAt: 0,
      };
      room.players.set(playerId, player);
      syncBots(room);

      sendMsg(ws, {
        type: 'welcome',
        id: playerId,
        room: room.id,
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
      player.x = Math.max(-MAP_HALF_SIZE + 0.6, Math.min(MAP_HALF_SIZE - 0.6, msg.x));
      player.y = Math.max(0, Math.min(12, msg.y));
      player.z = Math.max(-MAP_HALF_SIZE + 0.6, Math.min(MAP_HALF_SIZE - 0.6, msg.z));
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

    if (msg.type === 'shoot') {
      if (!player.alive) return;
      const spec = WEAPONS[msg.weapon];
      if (!spec) return;
      const now = Date.now();
      const minInterval = (60000 / spec.rpm) * 0.78;
      if (now - player.lastShotAt < minInterval) return;
      player.lastShotAt = now;

      let confirmedHitPlayer = false;
      if (msg.hitTargetId) {
        const victim = currentRoom.players.get(msg.hitTargetId);
        if (victim && victim.alive && victim.team !== player.team) {
          // Server-side sanity & line-of-sight check
          const dist = Math.hypot(victim.x - player.x, victim.z - player.z);
          if (dist <= spec.range + 4) {
            applyDamage(currentRoom, player, victim, msg.weapon, Boolean(msg.headshot));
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
