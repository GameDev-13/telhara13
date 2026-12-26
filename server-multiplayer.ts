import crypto from 'crypto';
import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type Socket } from 'socket.io';

export type MpGameMode = 'snake-ladder' | 'classic' | 'tournament' | 'team';
export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';
export type SnakeSoldierId = 'gold' | 'crimson' | 'emerald' | 'royal';

export interface MpPlayer {
  clientId: string;
  socketId: string | null;
  name: string;
  seatIndex: number; // 0..3
  color: PlayerColor;
  soldier: SnakeSoldierId;
  teamId?: 'A' | 'B';
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  joinedAt: number;
}

export interface SnakeBoardLayout {
  ladders: Record<number, number>;
  snakes: Record<number, number>;
}

export interface SnakeGameState {
  boardLayout: SnakeBoardLayout;
  positions: number[]; // indexed by seat
  turnIdx: number;
  diceValue: number;
  turnCount: number;
  winnerSeat: number | null;
  lastActionId: number;
  lastRoll?: {
    actionId: number;
    seatIndex: number;
    roll: number;
    fromPos: number;
    walkTarget: number;
    finalPos: number;
    kind: 'normal' | 'ladder' | 'snake' | 'overshoot' | 'win';
    bonusRoll: boolean;
    nextTurnIdx: number;
  };
}

export interface LudoGameState {
  tokens: number[][]; // [seatIndex][0..3] => -1..56
  turnIdx: number;
  diceValue: number;
  phase: 'ROLL' | 'MOVE' | 'VICTORY';
  consecutiveSixes: number;
  validTokens: number[];
  turnCount: number;
  winnerSeat: number | null;
  winnerLabel: string;
  capturesBySeat: number[];
  lastActionId: number;
  lastRoll?: {
    actionId: number;
    seatIndex: number;
    roll: number;
    validTokens: number[];
    tripleSix: boolean;
    nextTurnIdx: number;
  };
  lastMove?: {
    actionId: number;
    seatIndex: number;
    tokenIdx: number;
    rollUsed: number;
    fromStep: number;
    targetStep: number;
    finishedToken: boolean;
    capturedTargets: { seatIndex: number; tokenIdx: number; startStep: number }[];
    bonusRoll: boolean;
    nextTurnIdx: number;
  };
}

export interface MpChatMessage {
  id: string;
  senderClientId: string;
  senderName: string;
  text: string;
  time: string;
}

export interface MultiplayerRoom {
  code: string;
  mode: MpGameMode;
  status: 'LOBBY' | 'PLAYING' | 'FINISHED';
  hostClientId: string;
  betAmount: number;
  fillBots: boolean;
  matchSeq: number;
  players: MpPlayer[];
  snakeState: SnakeGameState | null;
  ludoState: LudoGameState | null;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}

export interface MultiplayerRoomSnapshot {
  code: string;
  mode: MpGameMode;
  status: 'LOBBY' | 'PLAYING' | 'FINISHED';
  hostClientId: string;
  betAmount: number;
  fillBots: boolean;
  matchSeq: number;
  players: Omit<MpPlayer, 'socketId'>[];
  snakeState: SnakeGameState | null;
  ludoState: LudoGameState | null;
  updatedAt: number;
  expiresAt: number;
  serverNow: number;
}

export interface MpAdminConfig {
  onlineEnabled: boolean;
  inviteExpiryMinutes: number;
  maxPlayers: number;
  allowBetMatches: boolean;
}

export interface MpRoomSummary {
  code: string;
  mode: MpGameMode;
  status: 'LOBBY' | 'PLAYING' | 'FINISHED';
  playerCount: number;
  humanCount: number;
  players: { name: string; isHost: boolean; isBot: boolean; connected: boolean }[];
  betAmount: number;
  expiresAt: number;
  createdAt: number;
  updatedAt: number;
}

const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000;
const SEAT_COLORS: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];
const SNAKE_SOLDIERS: SnakeSoldierId[] = ['gold', 'crimson', 'emerald', 'royal'];

let mpConfig: MpAdminConfig = {
  onlineEnabled: true,
  inviteExpiryMinutes: 10,
  maxPlayers: 4,
  allowBetMatches: true,
};

let ioRef: SocketIOServer | null = null;

function getInviteTtlMs(): number {
  return Math.max(1, Math.min(60, mpConfig.inviteExpiryMinutes)) * 60 * 1000;
}

export function getMpConfig(): MpAdminConfig {
  return { ...mpConfig };
}

export function updateMpConfig(patch: Partial<MpAdminConfig>): MpAdminConfig {
  if (typeof patch.onlineEnabled === 'boolean') mpConfig.onlineEnabled = patch.onlineEnabled;
  if (typeof patch.allowBetMatches === 'boolean') mpConfig.allowBetMatches = patch.allowBetMatches;
  if (typeof patch.inviteExpiryMinutes === 'number' && Number.isFinite(patch.inviteExpiryMinutes)) {
    mpConfig.inviteExpiryMinutes = Math.max(1, Math.min(60, Math.floor(patch.inviteExpiryMinutes)));
  }
  if (typeof patch.maxPlayers === 'number' && Number.isFinite(patch.maxPlayers)) {
    mpConfig.maxPlayers = Math.max(2, Math.min(4, Math.floor(patch.maxPlayers)));
  }
  return getMpConfig();
}

export function listActiveRooms(): MpRoomSummary[] {
  return Array.from(rooms.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((r) => ({
      code: r.code,
      mode: r.mode,
      status: r.status,
      playerCount: r.players.length,
      humanCount: r.players.filter((p) => !p.isBot).length,
      players: r.players.map((p) => ({
        name: p.name,
        isHost: p.isHost,
        isBot: p.isBot,
        connected: p.connected,
      })),
      betAmount: r.betAmount,
      expiresAt: r.expiresAt,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
}

export function closeActiveRoom(rawCode: string): boolean {
  const code = sanitizeCode(rawCode);
  const room = rooms.get(code);
  if (!room) return false;
  if (ioRef) {
    ioRef.to(code).emit('room:closed', { code, reason: 'Room closed by Admin.' });
  }
  for (const p of room.players) {
    if (p.socketId) {
      socketMeta.delete(p.socketId);
      ioRef?.sockets.sockets.get(p.socketId)?.leave(code);
    }
  }
  rooms.delete(code);
  return true;
}

// Ludo board geometry mirroring src/game/ludoData.ts
const START_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};
const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const TEAM_PARTNER: Record<PlayerColor, PlayerColor> = {
  red: 'yellow',
  yellow: 'red',
  green: 'blue',
  blue: 'green',
};
const MAX_STEP = 56;

const rooms = new Map<string, MultiplayerRoom>();
const socketMeta = new Map<string, { roomCode: string; clientId: string }>();

function sanitizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12);
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 22);
  return cleaned || 'Player';
}

function sanitizeClientId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function generateRoomCode(): string {
  for (let i = 0; i < 40; i++) {
    const num = crypto.randomInt(1000, 10000);
    const code = `JL-${num}`;
    if (!rooms.has(code)) return code;
  }
  return `JL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function rollFairDie(): number {
  return crypto.randomInt(1, 7);
}

function formatNowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function generateSnakeBoard(): SnakeBoardLayout {
  const used = new Set<number>([1, 100]);
  const ladders: Record<number, number> = {};
  const snakes: Record<number, number> = {};
  const randInt = (min: number, max: number) => crypto.randomInt(min, max + 1);

  let attempts = 0;
  while (Object.keys(ladders).length < 8 && attempts < 400) {
    attempts++;
    const from = randInt(3, 82);
    const to = randInt(from + 12, Math.min(98, from + 44));
    const fromRow = Math.floor((from - 1) / 10);
    const toRow = Math.floor((to - 1) / 10);
    if (toRow <= fromRow || used.has(from) || used.has(to)) continue;
    ladders[from] = to;
    used.add(from);
    used.add(to);
  }

  attempts = 0;
  while (Object.keys(snakes).length < 7 && attempts < 400) {
    attempts++;
    const head = randInt(23, 98);
    const tail = randInt(Math.max(2, head - 45), head - 13);
    const headRow = Math.floor((head - 1) / 10);
    const tailRow = Math.floor((tail - 1) / 10);
    if (headRow <= tailRow || used.has(head) || used.has(tail)) continue;
    snakes[head] = tail;
    used.add(head);
    used.add(tail);
  }

  return { ladders, snakes };
}

function assignPlayerVisuals(room: MultiplayerRoom): void {
  const activeCount = room.players.length;
  room.players.forEach((p, idx) => {
    p.seatIndex = idx;
    if (room.mode !== 'snake-ladder' && activeCount === 2 && idx === 1) {
      p.color = 'yellow';
    } else {
      p.color = SEAT_COLORS[idx % 4];
    }
    p.soldier = SNAKE_SOLDIERS[idx % 4];
    p.teamId = room.mode === 'team' ? (p.color === 'red' || p.color === 'yellow' ? 'A' : 'B') : undefined;
    p.isHost = p.clientId === room.hostClientId;
  });
}

function toSnapshot(room: MultiplayerRoom): MultiplayerRoomSnapshot {
  return {
    code: room.code,
    mode: room.mode,
    status: room.status,
    hostClientId: room.hostClientId,
    betAmount: room.betAmount,
    fillBots: room.fillBots,
    matchSeq: room.matchSeq,
    players: room.players.map(({ socketId: _s, ...rest }) => rest),
    snakeState: room.snakeState,
    ludoState: room.ludoState,
    updatedAt: room.updatedAt,
    expiresAt: room.expiresAt,
    serverNow: Date.now(),
  };
}

function getTrackIndex(color: PlayerColor, step: number): number | null {
  if (step < 0 || step > 50) return null;
  return (START_INDEX[color] + step) % 52;
}

function getValidTokens(tokens: number[], roll: number): number[] {
  const out: number[] = [];
  tokens.forEach((step, idx) => {
    if (step === -1) {
      if (roll === 6) out.push(idx);
    } else if (step < MAX_STEP && step + roll <= MAX_STEP) {
      out.push(idx);
    }
  });
  return out;
}

function createInitialMatchState(room: MultiplayerRoom): void {
  // Optionally fill remaining slots up to admin maxPlayers with computer bots
  if (room.fillBots) {
    while (room.players.length < mpConfig.maxPlayers) {
      const botNum = room.players.length + 1;
      room.players.push({
        clientId: `bot_${crypto.randomBytes(4).toString('hex')}`,
        socketId: null,
        name: `Computer ${botNum}`,
        seatIndex: room.players.length,
        color: SEAT_COLORS[room.players.length % 4],
        soldier: SNAKE_SOLDIERS[room.players.length % 4],
        isHost: false,
        isBot: true,
        connected: true,
        joinedAt: Date.now(),
      });
    }
  } else {
    // Strip any leftover bots from a previous match if fillBots is turned off
    room.players = room.players.filter((p) => !p.isBot);
  }

  assignPlayerVisuals(room);
  room.matchSeq += 1;
  room.status = 'PLAYING';
  room.updatedAt = Date.now();

  if (room.mode === 'snake-ladder') {
    room.snakeState = {
      boardLayout: generateSnakeBoard(),
      positions: room.players.map(() => 1),
      turnIdx: 0,
      diceValue: 4,
      turnCount: 1,
      winnerSeat: null,
      lastActionId: 0,
    };
    room.ludoState = null;
  } else {
    room.ludoState = {
      tokens: room.players.map(() => [-1, -1, -1, -1]),
      turnIdx: 0,
      diceValue: 6,
      phase: 'ROLL',
      consecutiveSixes: 0,
      validTokens: [],
      turnCount: 1,
      winnerSeat: null,
      winnerLabel: '',
      capturesBySeat: room.players.map(() => 0),
      lastActionId: 0,
    };
    room.snakeState = null;
  }
}

function isValidMode(mode: unknown): mode is MpGameMode {
  return mode === 'snake-ladder' || mode === 'classic' || mode === 'tournament' || mode === 'team';
}

function cleanupIdleRooms(): void {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const anyOnline = room.players.some((p) => !p.isBot && p.connected);
    if (room.status === 'LOBBY' && now > room.expiresAt + 10 * 60 * 1000) {
      rooms.delete(code);
    } else if (!anyOnline && now - room.updatedAt > 15 * 60 * 1000) {
      rooms.delete(code);
    } else if (now - room.updatedAt > ROOM_IDLE_TTL_MS) {
      rooms.delete(code);
    }
  }
}

const MAX_ACTIVE_ROOMS = 500;
const MAX_TOTAL_SOCKETS = 1000;
const socketCreateHits = new Map<string, number[]>();

function isAllowedSocketOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // same-origin / non-browser clients
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const configured = (process.env.APP_URL || '').trim();
    if (configured) {
      try {
        if (parsed.origin === new URL(configured).origin) return true;
      } catch {
        // ignore invalid APP_URL
      }
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host.endsWith('.run.app') || host.endsWith('.pages.dev')) return true;
    return false;
  } catch {
    return false;
  }
}

export function attachMultiplayerServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    path: '/api/socket.io',
    cors: {
      origin: (origin, cb) => cb(null, isAllowedSocketOrigin(origin)),
      credentials: false,
    },
    maxHttpBufferSize: 16 * 1024,
    transports: ['websocket', 'polling'],
  });
  ioRef = io;

  setInterval(() => {
    cleanupIdleRooms();
    const now = Date.now();
    for (const [sid, hits] of socketCreateHits.entries()) {
      const fresh = hits.filter((t) => now - t < 60_000);
      if (fresh.length === 0) socketCreateHits.delete(sid);
      else socketCreateHits.set(sid, fresh);
    }
  }, 5 * 60 * 1000).unref?.();

  const emitRoom = (room: MultiplayerRoom) => {
    io.to(room.code).emit('room:update', toSnapshot(room));
  };

  const leavePreviousSocketRoom = (socket: Socket) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    socket.leave(meta.roomCode);
    const room = rooms.get(meta.roomCode);
    if (room) {
      const player = room.players.find((p) => p.clientId === meta.clientId);
      if (player && player.socketId === socket.id) {
        player.connected = false;
        player.socketId = null;
        room.updatedAt = Date.now();
        emitRoom(room);
      }
    }
    socketMeta.delete(socket.id);
  };

  io.on('connection', (socket: Socket) => {
    if (io.engine.clientsCount > MAX_TOTAL_SOCKETS) {
      socket.disconnect(true);
      return;
    }

    socket.on('disconnect', () => {
      socketCreateHits.delete(socket.id);
    });

    // CREATE ROOM (Team Code)
    socket.on(
      'room:create',
      (
        payload: {
          mode?: MpGameMode;
          playerName?: string;
          clientId?: string;
          betAmount?: number;
          fillBots?: boolean;
          preferredCode?: string;
        },
        ack?: (res: { ok: boolean; error?: string; room?: MultiplayerRoomSnapshot }) => void
      ) => {
        if (!mpConfig.onlineEnabled) {
          ack?.({ ok: false, error: 'Online Multiplayer abhi Admin ne pause kiya hai.' });
          return;
        }
        const nowHit = Date.now();
        const hits = (socketCreateHits.get(socket.id) || []).filter((t) => nowHit - t < 60_000);
        if (hits.length >= 10) {
          ack?.({ ok: false, error: 'Too many rooms created. Please wait a minute.' });
          return;
        }
        hits.push(nowHit);
        socketCreateHits.set(socket.id, hits);
        if (rooms.size >= MAX_ACTIVE_ROOMS) {
          cleanupIdleRooms();
          if (rooms.size >= MAX_ACTIVE_ROOMS) {
            ack?.({ ok: false, error: 'Server rooms are busy right now. Please retry shortly.' });
            return;
          }
        }
        const clientId = sanitizeClientId(payload?.clientId);
        if (!clientId) {
          ack?.({ ok: false, error: 'Missing client session ID.' });
          return;
        }
        const mode: MpGameMode = isValidMode(payload?.mode) ? payload.mode : 'snake-ladder';
        const playerName = sanitizeName(payload?.playerName);
        const betRaw = Number(payload?.betAmount || 0);
        const betAmount =
          mpConfig.allowBetMatches && Number.isFinite(betRaw) && betRaw >= 20
            ? Math.min(100000, Math.floor(betRaw))
            : 0;

        leavePreviousSocketRoom(socket);

        let code = sanitizeCode(payload?.preferredCode);
        if (code.length < 4 || rooms.has(code)) {
          code = generateRoomCode();
        }

        const now = Date.now();
        const room: MultiplayerRoom = {
          code,
          mode,
          status: 'LOBBY',
          hostClientId: clientId,
          betAmount,
          fillBots: Boolean(payload?.fillBots),
          matchSeq: 0,
          players: [
            {
              clientId,
              socketId: socket.id,
              name: playerName,
              seatIndex: 0,
              color: SEAT_COLORS[0],
              soldier: SNAKE_SOLDIERS[0],
              isHost: true,
              isBot: false,
              connected: true,
              joinedAt: now,
            },
          ],
          snakeState: null,
          ludoState: null,
          createdAt: now,
          updatedAt: now,
          expiresAt: now + getInviteTtlMs(),
        };
        assignPlayerVisuals(room);
        rooms.set(code, room);

        socket.join(code);
        socketMeta.set(socket.id, { roomCode: code, clientId });
        emitRoom(room);
        ack?.({ ok: true, room: toSnapshot(room) });
      }
    );

    // JOIN ROOM (Join Code)
    socket.on(
      'room:join',
      (
        payload: { code?: string; playerName?: string; clientId?: string },
        ack?: (res: { ok: boolean; error?: string; room?: MultiplayerRoomSnapshot }) => void
      ) => {
        const code = sanitizeCode(payload?.code);
        const clientId = sanitizeClientId(payload?.clientId);
        const playerName = sanitizeName(payload?.playerName);

        if (!code || code.length < 4) {
          ack?.({ ok: false, error: 'Invitation / Room Code zaroori hai (e.g. JL-4829).' });
          return;
        }
        if (!clientId) {
          ack?.({ ok: false, error: 'Missing client session ID.' });
          return;
        }

        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: `Invitation Code "${code}" nahi mila ya expire ho chuka hai.` });
          return;
        }

        if (room.status === 'LOBBY' && Date.now() > room.expiresAt) {
          ack?.({ ok: false, error: 'Yeh Invitation Code expire ho gaya hai (10 min limit). Host se naya code generate karwayein.' });
          return;
        }

        leavePreviousSocketRoom(socket);

        const existing = room.players.find((p) => p.clientId === clientId);
        if (existing) {
          existing.connected = true;
          existing.socketId = socket.id;
          existing.name = playerName || existing.name;
          room.updatedAt = Date.now();
          socket.join(code);
          socketMeta.set(socket.id, { roomCode: code, clientId });
          emitRoom(room);
          ack?.({ ok: true, room: toSnapshot(room) });
          return;
        }

        if (room.status !== 'LOBBY') {
          ack?.({ ok: false, error: 'Yeh match pehle hi start ho chuka hai.' });
          return;
        }

        const humanPlayers = room.players.filter((p) => !p.isBot);
        if (humanPlayers.length >= mpConfig.maxPlayers) {
          ack?.({ ok: false, error: `Room full hai (${mpConfig.maxPlayers}/${mpConfig.maxPlayers} players joined).` });
          return;
        }

        room.players.push({
          clientId,
          socketId: socket.id,
          name: playerName,
          seatIndex: room.players.length,
          color: SEAT_COLORS[room.players.length % 4],
          soldier: SNAKE_SOLDIERS[room.players.length % 4],
          isHost: false,
          isBot: false,
          connected: true,
          joinedAt: Date.now(),
        });
        assignPlayerVisuals(room);
        room.updatedAt = Date.now();

        socket.join(code);
        socketMeta.set(socket.id, { roomCode: code, clientId });
        emitRoom(room);
        ack?.({ ok: true, room: toSnapshot(room) });
      }
    );

    // SYNC ROOM (Reconnect / Pull)
    socket.on(
      'room:sync',
      (
        payload: { code?: string; clientId?: string },
        ack?: (res: { ok: boolean; room?: MultiplayerRoomSnapshot; error?: string }) => void
      ) => {
        const code = sanitizeCode(payload?.code);
        const clientId = sanitizeClientId(payload?.clientId);
        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: 'Room not found.' });
          return;
        }
        const player = room.players.find((p) => p.clientId === clientId);
        if (player) {
          player.connected = true;
          player.socketId = socket.id;
          socket.join(code);
          socketMeta.set(socket.id, { roomCode: code, clientId });
          room.updatedAt = Date.now();
          emitRoom(room);
        }
        ack?.({ ok: true, room: toSnapshot(room) });
      }
    );

    // UPDATE SETTINGS (Host Only in Lobby)
    socket.on(
      'room:settings',
      (payload: { code?: string; clientId?: string; betAmount?: number; fillBots?: boolean }) => {
        const code = sanitizeCode(payload?.code);
        const clientId = sanitizeClientId(payload?.clientId);
        const room = rooms.get(code);
        if (!room || room.status !== 'LOBBY' || room.hostClientId !== clientId) return;

        if (typeof payload?.fillBots === 'boolean') {
          room.fillBots = payload.fillBots;
        }
        if (typeof payload?.betAmount === 'number' && Number.isFinite(payload.betAmount)) {
          const b = Math.floor(payload.betAmount);
          room.betAmount = b >= 20 ? Math.min(100000, b) : 0;
        }
        room.updatedAt = Date.now();
        emitRoom(room);
      }
    );

    // REGENERATE INVITATION / ROOM CODE WITH FRESH 10-MINUTE EXPIRY (Host Only in Lobby)
    socket.on(
      'room:regenerate',
      (
        payload: { code?: string; clientId?: string },
        ack?: (res: { ok: boolean; error?: string; room?: MultiplayerRoomSnapshot }) => void
      ) => {
        const oldCode = sanitizeCode(payload?.code);
        const clientId = sanitizeClientId(payload?.clientId);
        const room = rooms.get(oldCode);
        if (!room) {
          ack?.({ ok: false, error: 'Room nahi mila.' });
          return;
        }
        if (room.status !== 'LOBBY') {
          ack?.({ ok: false, error: 'Match chal raha hai, ab code change nahi ho sakta.' });
          return;
        }
        if (room.hostClientId !== clientId) {
          ack?.({ ok: false, error: 'Sirf Host naya Invitation Code generate kar sakta hai.' });
          return;
        }

        const newCode = generateRoomCode();
        rooms.delete(oldCode);
        room.code = newCode;
        room.expiresAt = Date.now() + getInviteTtlMs();
        room.updatedAt = Date.now();
        rooms.set(newCode, room);

        // Move every connected socket in this room to the new code channel
        for (const p of room.players) {
          if (p.socketId) {
            const s = io.sockets.sockets.get(p.socketId);
            if (s) {
              s.leave(oldCode);
              s.join(newCode);
            }
            socketMeta.set(p.socketId, { roomCode: newCode, clientId: p.clientId });
          }
        }

        const snap = toSnapshot(room);
        io.to(newCode).emit('room:regenerated', { oldCode, room: snap });
        ack?.({ ok: true, room: snap });
      }
    );

    // KICK PLAYER (Host Only in Lobby)
    socket.on('room:kick', (payload: { code?: string; clientId?: string; targetClientId?: string }) => {
      const code = sanitizeCode(payload?.code);
      const clientId = sanitizeClientId(payload?.clientId);
      const targetId = sanitizeClientId(payload?.targetClientId);
      const room = rooms.get(code);
      if (!room || room.status !== 'LOBBY' || room.hostClientId !== clientId || targetId === clientId) return;

      const target = room.players.find((p) => p.clientId === targetId);
      if (!target) return;
      if (target.socketId) {
        io.to(target.socketId).emit('room:kicked', { code });
        socketMeta.delete(target.socketId);
      }
      room.players = room.players.filter((p) => p.clientId !== targetId);
      assignPlayerVisuals(room);
      room.updatedAt = Date.now();
      emitRoom(room);
    });

    // LEAVE ROOM
    socket.on('room:leave', (payload: { code?: string; clientId?: string }) => {
      const code = sanitizeCode(payload?.code);
      const clientId = sanitizeClientId(payload?.clientId);
      const room = rooms.get(code);
      if (!room) return;

      socket.leave(code);
      socketMeta.delete(socket.id);

      if (room.status === 'LOBBY') {
        room.players = room.players.filter((p) => p.clientId !== clientId);
        if (room.players.filter((p) => !p.isBot).length === 0) {
          rooms.delete(code);
          return;
        }
        if (room.hostClientId === clientId) {
          const nextHost = room.players.find((p) => !p.isBot);
          if (nextHost) room.hostClientId = nextHost.clientId;
        }
        assignPlayerVisuals(room);
      } else {
        const player = room.players.find((p) => p.clientId === clientId);
        if (player) {
          player.connected = false;
          player.socketId = null;
          if (room.hostClientId === clientId) {
            const nextHost = room.players.find((p) => !p.isBot && p.connected);
            if (nextHost) {
              room.hostClientId = nextHost.clientId;
              assignPlayerVisuals(room);
            }
          }
        }
      }
      room.updatedAt = Date.now();
      emitRoom(room);
    });

    // START MATCH (Host Only)
    socket.on(
      'room:start',
      (
        payload: { code?: string; clientId?: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const code = sanitizeCode(payload?.code);
        const clientId = sanitizeClientId(payload?.clientId);
        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: 'Room nahi mila.' });
          return;
        }
        if (room.hostClientId !== clientId) {
          ack?.({ ok: false, error: 'Sirf Host match start kar sakta hai.' });
          return;
        }
        if (room.status === 'LOBBY' && Date.now() > room.expiresAt) {
          ack?.({ ok: false, error: 'Invitation Code expire ho gaya hai (10 min). Naya code generate karein!' });
          return;
        }
        const humans = room.players.filter((p) => !p.isBot);
        if (!room.fillBots && humans.length < 2) {
          ack?.({ ok: false, error: 'Kam se kam 2 players join hone chahiye (ya Computer Fill on karein).' });
          return;
        }

        createInitialMatchState(room);
        io.to(code).emit('room:started', toSnapshot(room));
        ack?.({ ok: true });
      }
    );

    // RESTART MATCH (Host Only — returns same room players to fresh match)
    socket.on(
      'game:restart',
      (
        payload: { code?: string; clientId?: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const code = sanitizeCode(payload?.code);
        const clientId = sanitizeClientId(payload?.clientId);
        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: 'Room nahi mila.' });
          return;
        }
        if (room.hostClientId !== clientId) {
          ack?.({ ok: false, error: 'Sirf Host rematch start kar sakta hai.' });
          return;
        }
        createInitialMatchState(room);
        io.to(code).emit('room:started', toSnapshot(room));
        ack?.({ ok: true });
      }
    );

    // AUTHORITATIVE DICE ROLL (Both Snake & Ladder and Ludo)
    socket.on(
      'game:roll',
      (
        payload: { code?: string; clientId?: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const code = sanitizeCode(payload?.code);
        const clientId = sanitizeClientId(payload?.clientId);
        const room = rooms.get(code);
        if (!room || room.status !== 'PLAYING') {
          ack?.({ ok: false, error: 'Match active nahi hai.' });
          return;
        }

        if (room.mode === 'snake-ladder' && room.snakeState) {
          const st = room.snakeState;
          if (st.winnerSeat !== null) return;
          const actor = room.players[st.turnIdx];
          if (!actor) return;
          const allowed = actor.isBot ? room.hostClientId === clientId : actor.clientId === clientId;
          if (!allowed) {
            ack?.({ ok: false, error: 'Abhi aapki turn nahi hai.' });
            return;
          }

          const roll = rollFairDie();
          const fromPos = st.positions[st.turnIdx];
          const walkTarget = fromPos + roll;
          let finalPos = fromPos;
          let kind: 'normal' | 'ladder' | 'snake' | 'overshoot' | 'win' = 'normal';

          if (walkTarget > 100) {
            finalPos = fromPos;
            kind = 'overshoot';
          } else {
            finalPos = walkTarget;
            if (finalPos === 100) {
              kind = 'win';
            } else if (st.boardLayout.ladders[walkTarget]) {
              finalPos = st.boardLayout.ladders[walkTarget];
              kind = finalPos === 100 ? 'win' : 'ladder';
            } else if (st.boardLayout.snakes[walkTarget]) {
              finalPos = st.boardLayout.snakes[walkTarget];
              kind = 'snake';
            }
          }

          st.positions[st.turnIdx] = finalPos;
          st.diceValue = roll;
          st.lastActionId += 1;

          const bonusRoll = kind !== 'win' && roll === 6;
          const nextTurnIdx =
            kind === 'win'
              ? st.turnIdx
              : bonusRoll
              ? st.turnIdx
              : (st.turnIdx + 1) % room.players.length;

          st.lastRoll = {
            actionId: st.lastActionId,
            seatIndex: st.turnIdx,
            roll,
            fromPos,
            walkTarget,
            finalPos,
            kind,
            bonusRoll,
            nextTurnIdx,
          };

          if (kind === 'win') {
            st.winnerSeat = st.turnIdx;
            room.status = 'FINISHED';
          } else {
            if (!bonusRoll) st.turnCount += 1;
            st.turnIdx = nextTurnIdx;
          }

          room.updatedAt = Date.now();
          emitRoom(room);
          ack?.({ ok: true });
          return;
        }

        if (room.ludoState) {
          const st = room.ludoState;
          if (st.phase !== 'ROLL' || st.winnerSeat !== null) return;
          const actor = room.players[st.turnIdx];
          if (!actor) return;
          const allowed = actor.isBot ? room.hostClientId === clientId : actor.clientId === clientId;
          if (!allowed) {
            ack?.({ ok: false, error: 'Abhi aapki turn nahi hai.' });
            return;
          }

          const roll = rollFairDie();
          const nextSixes = roll === 6 ? st.consecutiveSixes + 1 : 0;
          st.diceValue = roll;
          st.lastActionId += 1;

          if (nextSixes === 3) {
            const nextTurnIdx = (st.turnIdx + 1) % room.players.length;
            st.consecutiveSixes = 0;
            st.validTokens = [];
            st.phase = 'ROLL';
            st.lastRoll = {
              actionId: st.lastActionId,
              seatIndex: st.turnIdx,
              roll,
              validTokens: [],
              tripleSix: true,
              nextTurnIdx,
            };
            st.turnIdx = nextTurnIdx;
            st.turnCount += 1;
          } else {
            const validTokens = getValidTokens(st.tokens[st.turnIdx], roll);
            if (validTokens.length === 0) {
              const nextTurnIdx = (st.turnIdx + 1) % room.players.length;
              st.consecutiveSixes = 0;
              st.validTokens = [];
              st.phase = 'ROLL';
              st.lastRoll = {
                actionId: st.lastActionId,
                seatIndex: st.turnIdx,
                roll,
                validTokens: [],
                tripleSix: false,
                nextTurnIdx,
              };
              st.turnIdx = nextTurnIdx;
              st.turnCount += 1;
            } else {
              st.consecutiveSixes = nextSixes;
              st.validTokens = validTokens;
              st.phase = 'MOVE';
              st.lastRoll = {
                actionId: st.lastActionId,
                seatIndex: st.turnIdx,
                roll,
                validTokens,
                tripleSix: false,
                nextTurnIdx: st.turnIdx,
              };
            }
          }

          room.updatedAt = Date.now();
          emitRoom(room);
          ack?.({ ok: true });
        }
      }
    );

    // AUTHORITATIVE LUDO MOVE
    socket.on(
      'game:move',
      (
        payload: { code?: string; clientId?: string; tokenIdx?: number },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const code = sanitizeCode(payload?.code);
        const clientId = sanitizeClientId(payload?.clientId);
        const tokenIdx = Number(payload?.tokenIdx);
        const room = rooms.get(code);
        if (!room || room.status !== 'PLAYING' || !room.ludoState) return;
        const st = room.ludoState;
        if (st.phase !== 'MOVE' || st.winnerSeat !== null) return;

        const actorSeat = st.turnIdx;
        const actor = room.players[actorSeat];
        if (!actor) return;
        const allowed = actor.isBot ? room.hostClientId === clientId : actor.clientId === clientId;
        if (!allowed) {
          ack?.({ ok: false, error: 'Abhi aapki turn nahi hai.' });
          return;
        }
        if (!Number.isInteger(tokenIdx) || !st.validTokens.includes(tokenIdx)) {
          ack?.({ ok: false, error: 'Invalid soldier move.' });
          return;
        }

        const fromStep = st.tokens[actorSeat][tokenIdx];
        const rollUsed = st.diceValue;
        const targetStep = fromStep === -1 ? 0 : fromStep + rollUsed;
        st.tokens[actorSeat][tokenIdx] = targetStep;

        const finishedToken = targetStep === MAX_STEP;
        const capturedTargets: { seatIndex: number; tokenIdx: number; startStep: number }[] = [];

        if (targetStep >= 0 && targetStep <= 50) {
          const landTrack = getTrackIndex(actor.color, targetStep);
          if (landTrack !== null && !SAFE_TRACK_INDICES.has(landTrack)) {
            room.players.forEach((opp, oppSeat) => {
              if (oppSeat === actorSeat) return;
              if (room.mode === 'team' && TEAM_PARTNER[actor.color] === opp.color) return;
              st.tokens[oppSeat].forEach((os, oTokIdx) => {
                if (os >= 0 && os <= 50 && getTrackIndex(opp.color, os) === landTrack) {
                  capturedTargets.push({ seatIndex: oppSeat, tokenIdx: oTokIdx, startStep: os });
                }
              });
            });
          }
        }

        capturedTargets.forEach((ct) => {
          st.tokens[ct.seatIndex][ct.tokenIdx] = -1;
        });
        if (capturedTargets.length > 0) {
          st.capturesBySeat[actorSeat] = (st.capturesBySeat[actorSeat] || 0) + capturedTargets.length;
        }

        // Check victory
        const finishedCount = st.tokens[actorSeat].filter((t) => t === MAX_STEP).length;
        let won = false;
        let winnerLabel = '';
        if (room.mode === 'team') {
          const partnerColor = TEAM_PARTNER[actor.color];
          const partnerSeat = room.players.findIndex((p) => p.color === partnerColor);
          const partnerFinished =
            partnerSeat >= 0 ? st.tokens[partnerSeat].filter((t) => t === MAX_STEP).length : 4;
          if (finishedCount === 4 && partnerFinished === 4) {
            won = true;
            winnerLabel = actor.teamId === 'A' ? 'Team A (Red & Yellow) Wins!' : 'Team B (Blue & Green) Wins!';
          }
        } else if (finishedCount === 4) {
          won = true;
          winnerLabel = `${actor.name} Wins!`;
        }

        const bonusRoll = !won && (rollUsed === 6 || capturedTargets.length > 0 || finishedToken);
        const nextTurnIdx = won
          ? actorSeat
          : bonusRoll
          ? actorSeat
          : (actorSeat + 1) % room.players.length;

        st.lastActionId += 1;
        st.lastMove = {
          actionId: st.lastActionId,
          seatIndex: actorSeat,
          tokenIdx,
          rollUsed,
          fromStep,
          targetStep,
          finishedToken,
          capturedTargets,
          bonusRoll,
          nextTurnIdx,
        };

        if (won) {
          st.phase = 'VICTORY';
          st.winnerSeat = actorSeat;
          st.winnerLabel = winnerLabel;
          st.validTokens = [];
          room.status = 'FINISHED';
        } else {
          st.phase = 'ROLL';
          st.validTokens = [];
          if (!bonusRoll) {
            st.consecutiveSixes = 0;
            st.turnIdx = nextTurnIdx;
            st.turnCount += 1;
          }
        }

        room.updatedAt = Date.now();
        emitRoom(room);
        ack?.({ ok: true });
      }
    );

    // LIVE CHAT & EMOJIS INSIDE ROOM
    socket.on('chat:send', (payload: { code?: string; clientId?: string; sender?: string; text?: string }) => {
      const code = sanitizeCode(payload?.code);
      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 120) : '';
      if (!code || !text || !rooms.has(code)) return;
      const msg: MpChatMessage = {
        id: `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        senderClientId: sanitizeClientId(payload?.clientId),
        senderName: sanitizeName(payload?.sender),
        text,
        time: formatNowTime(),
      };
      io.to(code).emit('chat:message', msg);
    });

    socket.on('emoji:send', (payload: { code?: string; clientId?: string; seatIndex?: number; emoji?: string }) => {
      const code = sanitizeCode(payload?.code);
      const emoji = typeof payload?.emoji === 'string' ? payload.emoji.slice(0, 8) : '';
      if (!code || !emoji || !rooms.has(code)) return;
      io.to(code).emit('emoji:burst', {
        clientId: sanitizeClientId(payload?.clientId),
        seatIndex: Number.isInteger(payload?.seatIndex) ? payload.seatIndex : 0,
        emoji,
      });
    });

    socket.on('disconnect', () => {
      leavePreviousSocketRoom(socket);
    });
  });

  return io;
}
