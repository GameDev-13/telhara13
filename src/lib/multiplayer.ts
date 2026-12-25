import { io, type Socket } from 'socket.io-client';
import type { PlayerColor } from '../types';

export type MpGameMode = 'snake-ladder' | 'classic' | 'tournament' | 'team';
export type SnakeSoldierId = 'gold' | 'crimson' | 'emerald' | 'royal';

export interface MpPlayerSnapshot {
  clientId: string;
  name: string;
  seatIndex: number;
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
  positions: number[];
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
  tokens: number[][];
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

export interface MultiplayerRoomSnapshot {
  code: string;
  mode: MpGameMode;
  status: 'LOBBY' | 'PLAYING' | 'FINISHED';
  hostClientId: string;
  betAmount: number;
  fillBots: boolean;
  matchSeq: number;
  players: MpPlayerSnapshot[];
  snakeState: SnakeGameState | null;
  ludoState: LudoGameState | null;
  updatedAt: number;
  expiresAt: number;
  serverNow?: number;
}

export interface MpChatPayload {
  id: string;
  senderClientId: string;
  senderName: string;
  text: string;
  time: string;
}

export interface MpEmojiPayload {
  clientId: string;
  seatIndex: number;
  emoji: string;
}

const CLIENT_ID_KEY = 'jl_mp_client_id_v1';
let socketInstance: Socket | null = null;

export function getMultiplayerClientId(): string {
  try {
    let id = window.sessionStorage.getItem(CLIENT_ID_KEY);
    if (!id || id.length < 8) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '')
          : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      id = `mp_${rand.slice(0, 28)}`;
      window.sessionStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return `mp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function getMpSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      path: '/api/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 4000,
    });
  } else if (!socketInstance.connected) {
    socketInstance.connect();
  }
  return socketInstance;
}

export interface RoomActionResult {
  ok: boolean;
  error?: string;
  room?: MultiplayerRoomSnapshot;
}

export function createOnlineRoom(params: {
  mode: MpGameMode;
  playerName: string;
  betAmount: number;
  fillBots?: boolean;
  preferredCode?: string;
}): Promise<RoomActionResult> {
  const socket = getMpSocket();
  const clientId = getMultiplayerClientId();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      resolve({ ok: false, error: 'Server response timeout. Please try again.' });
    }, 8000);
    socket.emit(
      'room:create',
      {
        mode: params.mode,
        playerName: params.playerName,
        clientId,
        betAmount: params.betAmount,
        fillBots: params.fillBots ?? false,
        preferredCode: params.preferredCode,
      },
      (res: RoomActionResult) => {
        window.clearTimeout(timer);
        resolve(res || { ok: false, error: 'Failed to create room.' });
      }
    );
  });
}

export function joinOnlineRoom(params: {
  code: string;
  playerName: string;
}): Promise<RoomActionResult> {
  const socket = getMpSocket();
  const clientId = getMultiplayerClientId();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      resolve({ ok: false, error: 'Server response timeout. Please try again.' });
    }, 8000);
    socket.emit(
      'room:join',
      {
        code: params.code,
        playerName: params.playerName,
        clientId,
      },
      (res: RoomActionResult) => {
        window.clearTimeout(timer);
        resolve(res || { ok: false, error: 'Failed to join room.' });
      }
    );
  });
}

export function syncOnlineRoom(code: string): Promise<RoomActionResult> {
  const socket = getMpSocket();
  const clientId = getMultiplayerClientId();
  return new Promise((resolve) => {
    socket.emit('room:sync', { code, clientId }, (res: RoomActionResult) => {
      resolve(res || { ok: false });
    });
  });
}

export function updateOnlineRoomSettings(params: {
  code: string;
  betAmount?: number;
  fillBots?: boolean;
}): void {
  const socket = getMpSocket();
  socket.emit('room:settings', {
    code: params.code,
    clientId: getMultiplayerClientId(),
    betAmount: params.betAmount,
    fillBots: params.fillBots,
  });
}

export function regenerateRoomCode(code: string): Promise<RoomActionResult> {
  const socket = getMpSocket();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      resolve({ ok: false, error: 'Server response timeout. Please try again.' });
    }, 8000);
    socket.emit(
      'room:regenerate',
      { code, clientId: getMultiplayerClientId() },
      (res: RoomActionResult) => {
        window.clearTimeout(timer);
        resolve(res || { ok: false, error: 'Failed to generate new room code.' });
      }
    );
  });
}

export function kickOnlinePlayer(code: string, targetClientId: string): void {
  const socket = getMpSocket();
  socket.emit('room:kick', {
    code,
    clientId: getMultiplayerClientId(),
    targetClientId,
  });
}

export function leaveOnlineRoom(code: string): void {
  if (!code) return;
  const socket = getMpSocket();
  socket.emit('room:leave', {
    code,
    clientId: getMultiplayerClientId(),
  });
}

export function startOnlineRoom(code: string): Promise<{ ok: boolean; error?: string }> {
  const socket = getMpSocket();
  return new Promise((resolve) => {
    socket.emit('room:start', { code, clientId: getMultiplayerClientId() }, (res: { ok: boolean; error?: string }) => {
      resolve(res || { ok: false, error: 'Failed to start match.' });
    });
  });
}

export function restartOnlineRoom(code: string): Promise<{ ok: boolean; error?: string }> {
  const socket = getMpSocket();
  return new Promise((resolve) => {
    socket.emit('game:restart', { code, clientId: getMultiplayerClientId() }, (res: { ok: boolean; error?: string }) => {
      resolve(res || { ok: false, error: 'Failed to restart match.' });
    });
  });
}

export function emitOnlineRoll(code: string): Promise<{ ok: boolean; error?: string }> {
  const socket = getMpSocket();
  return new Promise((resolve) => {
    socket.emit('game:roll', { code, clientId: getMultiplayerClientId() }, (res: { ok: boolean; error?: string }) => {
      resolve(res || { ok: false, error: 'Roll rejected.' });
    });
  });
}

export function emitOnlineLudoMove(code: string, tokenIdx: number): Promise<{ ok: boolean; error?: string }> {
  const socket = getMpSocket();
  return new Promise((resolve) => {
    socket.emit(
      'game:move',
      { code, clientId: getMultiplayerClientId(), tokenIdx },
      (res: { ok: boolean; error?: string }) => {
        resolve(res || { ok: false, error: 'Move rejected.' });
      }
    );
  });
}

export function emitOnlineChat(code: string, sender: string, text: string): void {
  const socket = getMpSocket();
  socket.emit('chat:send', {
    code,
    clientId: getMultiplayerClientId(),
    sender,
    text,
  });
}

export function emitOnlineEmoji(code: string, seatIndex: number, emoji: string): void {
  const socket = getMpSocket();
  socket.emit('emoji:send', {
    code,
    clientId: getMultiplayerClientId(),
    seatIndex,
    emoji,
  });
}
