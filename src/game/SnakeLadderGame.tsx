import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bot, Coins, RotateCcw, Trophy, Wifi } from 'lucide-react';
import { AudioControls } from '../components/AudioControls';
import { Dice3D } from '../components/Dice3D';
import { Soldier3D, SOLDIER_ORDER, SOLDIER_PALETTES } from '../components/Soldier3D';
import { MatchExitModal } from '../components/MatchExitModal';
import { VictoryCelebrationBackdrop } from '../components/CelebrationEffects';
import { QuickChat } from '../components/QuickChat';
import { useApp } from '../contexts/AppContext';
import { soundEngine } from '../lib/sound';
import { rollFairDice } from '../lib/adminStore';
import { formatCoins } from '../lib/validation';
import {
  emitOnlineRoll,
  getMultiplayerClientId,
  leaveOnlineRoom,
  restartOnlineRoom,
  type MultiplayerRoomSnapshot,
  type SnakeSoldierId,
} from '../lib/multiplayer';
import type { BotDifficulty, ReplayEvent } from '../types';

function generateRandomBoard(): {
  ladders: Record<number, number>;
  snakes: Record<number, number>;
} {
  const used = new Set<number>([1, 100]);
  const ladders: Record<number, number> = {};
  const snakes: Record<number, number> = {};

  const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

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

interface SnakePlayer {
  id: string;
  clientId?: string;
  name: string;
  soldier: SnakeSoldierId;
  color: string;
  pos: number;
  isBot: boolean;
  connected?: boolean;
}

function getSquareCenter(sq: number): { x: number; y: number } {
  const clamped = Math.min(100, Math.max(1, sq));
  const rowFromBottom = Math.floor((clamped - 1) / 10);
  const colInRow = (clamped - 1) % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  const row = 9 - rowFromBottom;
  return { x: (col + 0.5) * 10, y: (row + 0.5) * 10 };
}

function getClusterOffset(idxInGroup: number, groupSize: number): { dx: number; dy: number } {
  if (groupSize <= 1) return { dx: 0, dy: 0 };
  if (groupSize === 2) {
    return idxInGroup === 0 ? { dx: -2.1, dy: -0.6 } : { dx: 2.1, dy: 0.9 };
  }
  if (groupSize === 3) {
    const offsets = [
      { dx: 0, dy: -2.0 },
      { dx: -2.2, dy: 1.5 },
      { dx: 2.2, dy: 1.5 },
    ];
    return offsets[idxInGroup] || { dx: 0, dy: 0 };
  }
  const offsets = [
    { dx: -2.1, dy: -1.6 },
    { dx: 2.1, dy: -1.6 },
    { dx: -2.1, dy: 1.7 },
    { dx: 2.1, dy: 1.7 },
  ];
  return offsets[idxInGroup] || { dx: 0, dy: 0 };
}

interface SnakeLadderGameProps {
  playerName: string;
  includeBot: boolean;
  playerCount?: 2 | 3 | 4;
  difficulty: BotDifficulty;
  betAmount?: number;
  isTournament?: boolean;
  roomCode?: string;
  onlineRoom?: MultiplayerRoomSnapshot | null;
  exitRequestCount?: number;
  onExit: () => void;
}

export function SnakeLadderGame({
  playerName,
  includeBot,
  playerCount = 2,
  betAmount = 0,
  isTournament = false,
  roomCode,
  onlineRoom = null,
  exitRequestCount = 0,
  onExit,
}: SnakeLadderGameProps) {
  const { recordMatchOutcome, placeBetCoins, pushToast, platformSettings } = useApp();
  const isOnline = Boolean(onlineRoom);
  const myClientId = useMemo(() => getMultiplayerClientId(), []);

  const isHost = onlineRoom ? onlineRoom.hostClientId === myClientId : true;
  const mySeatIdx = useMemo(() => {
    if (!onlineRoom) return 0;
    const idx = onlineRoom.players.findIndex((p) => p.clientId === myClientId);
    return idx >= 0 ? idx : 0;
  }, [myClientId, onlineRoom]);

  const effectiveBet = isOnline ? (onlineRoom?.betAmount || 0) : betAmount;
  const safeBet = effectiveBet >= 20 ? Math.floor(effectiveBet) : 0;

  const makeInitialLocal = useCallback((): SnakePlayer[] => {
    const count = Math.min(4, Math.max(2, playerCount));
    const list: SnakePlayer[] = [
      {
        id: 'p1',
        name: playerName || 'You',
        soldier: SOLDIER_ORDER[0],
        color: SOLDIER_PALETTES[SOLDIER_ORDER[0]].primary,
        pos: 1,
        isBot: false,
      },
    ];
    for (let i = 1; i < count; i++) {
      const soldier = SOLDIER_ORDER[i % 4];
      list.push({
        id: `p${i + 1}`,
        name: includeBot ? (count === 2 ? 'Computer' : `Computer ${i}`) : `Friend ${i + 1}`,
        soldier,
        color: SOLDIER_PALETTES[soldier].primary,
        pos: 1,
        isBot: includeBot,
      });
    }
    return list;
  }, [includeBot, playerCount, playerName]);

  const [boardLayout, setBoardLayout] = useState<{
    ladders: Record<number, number>;
    snakes: Record<number, number>;
  }>(() => onlineRoom?.snakeState?.boardLayout || generateRandomBoard());

  const [players, setPlayers] = useState<SnakePlayer[]>(() => {
    if (onlineRoom?.snakeState) {
      return onlineRoom.players.map((p, idx) => ({
        id: p.clientId,
        clientId: p.clientId,
        name: p.name,
        soldier: p.soldier,
        color: SOLDIER_PALETTES[p.soldier]?.primary || '#FFD54F',
        pos: onlineRoom.snakeState!.positions[idx] ?? 1,
        isBot: p.isBot,
        connected: p.connected,
      }));
    }
    return makeInitialLocal();
  });

  const [turnIdx, setTurnIdx] = useState(onlineRoom?.snakeState?.turnIdx ?? 0);
  const [diceValue, setDiceValue] = useState(onlineRoom?.snakeState?.diceValue ?? 4);
  const [rolling, setRolling] = useState(false);
  const [hoppingSeat, setHoppingSeat] = useState<number | null>(null);
  const [winner, setWinner] = useState<SnakePlayer | null>(null);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [reactions, setReactions] = useState<{ id: string; side: 'left' | 'right'; emoji: string }[]>([]);
  const [turnCount, setTurnCount] = useState(onlineRoom?.snakeState?.turnCount ?? 1);
  const [showExitModal, setShowExitModal] = useState(false);
  const [exitBusy, setExitBusy] = useState(false);
  const [animating, setAnimating] = useState(false);

  const replayRef = useRef<ReplayEvent[]>([]);
  const startTimeRef = useRef<number>(Date.now());
  const savedRef = useRef(false);
  const lastProcessedActionRef = useRef<number>(onlineRoom?.snakeState?.lastActionId ?? 0);
  const lastMatchSeqRef = useRef<number>(onlineRoom?.matchSeq ?? 0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const totalPot = safeBet * players.length;
  const current = players[turnIdx] || players[0];

  const triggerEmoji = useCallback((side: 'left' | 'right', emoji: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setReactions((prev) => [...prev.slice(-5), { id, side, emoji }]);
    const t = window.setTimeout(() => setReactions((prev) => prev.filter((r) => r.id !== id)), 2000);
    timersRef.current.push(t);
  }, []);

  const recordOutcomeOnce = useCallback(
    async (actor: SnakePlayer, allPlayers: SnakePlayer[]) => {
      if (savedRef.current) return;
      savedRef.current = true;
      const didIWin = isOnline ? actor.clientId === myClientId : !actor.isBot;
      const res = await recordMatchOutcome({
        mode: 'snake-ladder',
        theme: 'obsidian',
        outcome: didIWin ? 'win' : 'loss',
        winnerName: actor.name,
        playerNames: allPlayers.map((p) => p.name),
        captures: 0,
        trapsTriggered: 0,
        durationSec: Math.max(5, Math.round((Date.now() - startTimeRef.current) / 1000)),
        replay: replayRef.current,
        potRewardOverride: safeBet > 0 ? safeBet * allPlayers.length : undefined,
      });
      setEarnedCoins(res.coinsDelta);
    },
    [isOnline, myClientId, recordMatchOutcome, safeBet]
  );

  // Sync ONLINE multiplayer room snapshots and play animated rolls across all devices
  useEffect(() => {
    if (!onlineRoom || !onlineRoom.snakeState) return;
    const st = onlineRoom.snakeState;

    // Fresh rematch started by Host
    if (onlineRoom.matchSeq !== lastMatchSeqRef.current) {
      lastMatchSeqRef.current = onlineRoom.matchSeq;
      lastProcessedActionRef.current = 0;
      clearTimers();
      savedRef.current = false;
      replayRef.current = [];
      startTimeRef.current = Date.now();
      setBoardLayout(st.boardLayout);
      setPlayers(
        onlineRoom.players.map((p, idx) => ({
          id: p.clientId,
          clientId: p.clientId,
          name: p.name,
          soldier: p.soldier,
          color: SOLDIER_PALETTES[p.soldier]?.primary || '#FFD54F',
          pos: st.positions[idx] ?? 1,
          isBot: p.isBot,
          connected: p.connected,
        }))
      );
      setTurnIdx(st.turnIdx);
      setDiceValue(st.diceValue);
      setTurnCount(st.turnCount);
      setRolling(false);
      setAnimating(false);
      setHoppingSeat(null);
      setWinner(null);
      setEarnedCoins(0);
      return;
    }

    // Keep player connection status synced
    setPlayers((prev) =>
      onlineRoom.players.map((p, idx) => ({
        id: p.clientId,
        clientId: p.clientId,
        name: p.name,
        soldier: p.soldier,
        color: SOLDIER_PALETTES[p.soldier]?.primary || '#FFD54F',
        pos: prev[idx]?.pos ?? st.positions[idx] ?? 1,
        isBot: p.isBot,
        connected: p.connected,
      }))
    );

    const lr = st.lastRoll;
    if (!lr || lr.actionId <= lastProcessedActionRef.current) return;
    lastProcessedActionRef.current = lr.actionId;

    setRolling(true);
    setAnimating(true);
    soundEngine.diceRoll();

    const rollTimer = window.setTimeout(() => {
      setRolling(false);
      setDiceValue(lr.roll);

      const finishOnlineRoll = () => {
        setHoppingSeat(null);
        setAnimating(false);
        setPlayers(
          onlineRoom.players.map((p, idx) => ({
            id: p.clientId,
            clientId: p.clientId,
            name: p.name,
            soldier: p.soldier,
            color: SOLDIER_PALETTES[p.soldier]?.primary || '#FFD54F',
            pos: st.positions[idx] ?? 1,
            isBot: p.isBot,
            connected: p.connected,
          }))
        );
        setTurnIdx(st.turnIdx);
        setTurnCount(st.turnCount);

        if (st.winnerSeat !== null) {
          const mpWin = onlineRoom.players[st.winnerSeat];
          if (mpWin) {
            const winObj: SnakePlayer = {
              id: mpWin.clientId,
              clientId: mpWin.clientId,
              name: mpWin.name,
              soldier: mpWin.soldier,
              color: SOLDIER_PALETTES[mpWin.soldier]?.primary || '#FFD54F',
              pos: 100,
              isBot: mpWin.isBot,
            };
            setWinner(winObj);
            soundEngine.victory();
            recordOutcomeOnce(
              winObj,
              onlineRoom.players.map((p, i) => ({
                id: p.clientId,
                clientId: p.clientId,
                name: p.name,
                soldier: p.soldier,
                color: SOLDIER_PALETTES[p.soldier]?.primary || '#FFD54F',
                pos: st.positions[i] ?? 1,
                isBot: p.isBot,
              }))
            );
          }
        }
      };

      if (lr.kind === 'overshoot') {
        const t = window.setTimeout(finishOnlineRoll, 260);
        timersRef.current.push(t);
        return;
      }

      let stepped = 0;
      const stepNext = () => {
        stepped += 1;
        const posNow = lr.fromPos + stepped;
        setHoppingSeat(lr.seatIndex);
        soundEngine.tokenStep(stepped, lr.roll);
        setPlayers((prev) =>
          prev.map((p, idx) => (idx === lr.seatIndex ? { ...p, pos: posNow } : p))
        );
        if (stepped < lr.roll) {
          const t = window.setTimeout(stepNext, 115);
          timersRef.current.push(t);
          return;
        }
        const postTimer = window.setTimeout(() => {
          if (lr.kind === 'ladder') {
            soundEngine.ladderClimb();
            triggerEmoji(lr.seatIndex % 2 === 0 ? 'left' : 'right', '🚀');
            setPlayers((prev) =>
              prev.map((p, idx) => (idx === lr.seatIndex ? { ...p, pos: lr.finalPos } : p))
            );
            const t2 = window.setTimeout(finishOnlineRoll, 340);
            timersRef.current.push(t2);
          } else if (lr.kind === 'snake') {
            soundEngine.snakeSlide();
            triggerEmoji(lr.seatIndex % 2 === 0 ? 'left' : 'right', '😭');
            setPlayers((prev) =>
              prev.map((p, idx) => (idx === lr.seatIndex ? { ...p, pos: lr.finalPos } : p))
            );
            const t2 = window.setTimeout(finishOnlineRoll, 360);
            timersRef.current.push(t2);
          } else {
            finishOnlineRoll();
          }
        }, 120);
        timersRef.current.push(postTimer);
      };
      stepNext();
    }, 380);
    timersRef.current.push(rollTimer);
  }, [clearTimers, onlineRoom, recordOutcomeOnce, triggerEmoji]);

  // Start background music during gameplay
  useEffect(() => {
    soundEngine.startMusic();
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  const rollLocal = useCallback(() => {
    if (rolling || animating || winner) return;
    soundEngine.diceRoll();
    setRolling(true);
    setAnimating(true);

    const t0 = window.setTimeout(() => {
      const actorCur = players[turnIdx];
      const startPos = actorCur.pos;
      const hasBots = players.some((p) => p.isBot);
      const isBetMatch = Boolean(isTournament && betAmount > 0 && hasBots);
      let baseRoll = rollFairDice();

      // Difficulty probability tuning vs Computer Bots:
      // Bet ON: ~20% user win chance (Bot hunts ladders, avoids snakes).
      // Bet OFF (Free): ~80% user win chance (User gets smoother climbs).
      if (!isOnline && hasBots) {
        const candidates = [1, 2, 3, 4, 5, 6].filter((r) => startPos + r <= 100);
        if (candidates.length > 0) {
          if (actorCur.isBot && isBetMatch && Math.random() < 0.45) {
            const ladderHit = candidates.find((r) => boardLayout.ladders[startPos + r]);
            const safeMax = [...candidates].reverse().find((r) => !boardLayout.snakes[startPos + r]);
            baseRoll = ladderHit || safeMax || baseRoll;
          } else if (actorCur.isBot && !isBetMatch && Math.random() < 0.45) {
            const snakeHit = candidates.find((r) => boardLayout.snakes[startPos + r]);
            const smallSafe = candidates.find((r) => !boardLayout.ladders[startPos + r]);
            baseRoll = snakeHit || smallSafe || baseRoll;
          } else if (!actorCur.isBot && isBetMatch && Math.random() < 0.35) {
            const snakeHit = candidates.find((r) => boardLayout.snakes[startPos + r]);
            if (snakeHit) baseRoll = snakeHit;
            else baseRoll = Math.min(baseRoll, 2);
          } else if (!actorCur.isBot && !isBetMatch && Math.random() < 0.38) {
            const ladderHit = candidates.find((r) => boardLayout.ladders[startPos + r]);
            if (ladderHit) baseRoll = ladderHit;
            else if (boardLayout.snakes[startPos + baseRoll]) {
              const safePick = candidates.find((r) => !boardLayout.snakes[startPos + r]);
              if (safePick) baseRoll = safePick;
            }
          }
        }
      }

      setDiceValue(baseRoll);
      setRolling(false);
      const walkTarget = startPos + baseRoll;

      const finalizeTurn = async (finalPos: number) => {
        const nextPlayers = players.map((p, idx) =>
          idx === turnIdx ? { ...p, pos: finalPos } : { ...p }
        );
        const actor = nextPlayers[turnIdx];
        setPlayers(nextPlayers);
        setHoppingSeat(null);
        setAnimating(false);

        replayRef.current.push({
          turn: turnCount,
          player: actor.name,
          color: turnIdx === 0 ? 'yellow' : turnIdx === 1 ? 'red' : turnIdx === 2 ? 'green' : 'blue',
          roll: baseRoll,
          action: `Moved to ${finalPos}`,
        });

        if (finalPos === 100) {
          setWinner(actor);
          soundEngine.victory();
          await recordOutcomeOnce(actor, nextPlayers);
          return;
        }

        if (baseRoll !== 6) {
          setTurnIdx((idx) => (idx + 1) % nextPlayers.length);
          setTurnCount((t) => t + 1);
        }
      };

      if (walkTarget > 100) {
        finalizeTurn(startPos);
        return;
      }

      let stepped = 0;
      const stepNext = () => {
        stepped += 1;
        const posNow = startPos + stepped;
        setHoppingSeat(turnIdx);
        soundEngine.tokenStep(stepped, baseRoll);
        setPlayers((prev) =>
          prev.map((p, idx) => (idx === turnIdx ? { ...p, pos: posNow } : p))
        );
        if (stepped < baseRoll) {
          const t = window.setTimeout(stepNext, 115);
          timersRef.current.push(t);
          return;
        }
        const t1 = window.setTimeout(() => {
          let finalPos = walkTarget;
          if (boardLayout.ladders[walkTarget]) {
            finalPos = boardLayout.ladders[walkTarget];
            soundEngine.ladderClimb();
            triggerEmoji(turnIdx % 2 === 0 ? 'left' : 'right', '🚀');
          } else if (boardLayout.snakes[walkTarget]) {
            finalPos = boardLayout.snakes[walkTarget];
            soundEngine.snakeSlide();
            triggerEmoji(turnIdx % 2 === 0 ? 'left' : 'right', '😭');
          }
          finalizeTurn(finalPos);
        }, 120);
        timersRef.current.push(t1);
      };
      stepNext();
    }, 380);
    timersRef.current.push(t0);
  }, [animating, betAmount, boardLayout.ladders, boardLayout.snakes, isOnline, players, recordOutcomeOnce, rolling, triggerEmoji, turnCount, turnIdx, winner]);

  const handleRoll = useCallback(() => {
    if (rolling || animating || winner) return;
    if (isOnline && onlineRoom) {
      emitOnlineRoll(onlineRoom.code).then((res) => {
        if (!res.ok && res.error) pushToast(res.error, 'warning');
      });
      return;
    }
    rollLocal();
  }, [animating, isOnline, onlineRoom, pushToast, rollLocal, rolling, winner]);

  // Bot automation with 2-4 sec realistic thinking (Host drives bots in online mode)
  useEffect(() => {
    if (winner || rolling || animating || !current?.isBot) return;
    if (isOnline && !isHost) return;
    const delay = 2000 + Math.floor(Math.random() * 2000);
    const timer = window.setTimeout(() => handleRoll(), delay);
    return () => window.clearTimeout(timer);
  }, [animating, current?.isBot, handleRoll, isHost, isOnline, rolling, winner]);

  // Open Quit / Restart modal when device/browser Back is pressed mid-match
  useEffect(() => {
    if (exitRequestCount > 0 && !winner) {
      setShowExitModal(true);
    }
  }, [exitRequestCount, winner]);

  const forfeitCurrentMatch = useCallback(
    async (reason: 'quit' | 'restart') => {
      if (savedRef.current) return;
      savedRef.current = true;
      await recordMatchOutcome({
        mode: 'snake-ladder',
        theme: 'obsidian',
        outcome: 'loss',
        winnerName: reason === 'quit' ? 'Forfeited' : 'Restarted',
        playerNames: players.map((p) => p.name),
        captures: 0,
        trapsTriggered: 0,
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        replay: replayRef.current,
        potRewardOverride: 0,
      });
    },
    [players, recordMatchOutcome]
  );

  const handleConfirmQuit = async () => {
    if (exitBusy) return;
    setExitBusy(true);
    clearTimers();
    if (!winner && !savedRef.current) {
      await forfeitCurrentMatch('quit');
      if (safeBet > 0) {
        pushToast(`Match quit. ₹${formatCoins(safeBet)} bet cut (forfeited).`, 'warning');
      } else {
        pushToast('Match quit.', 'info');
      }
    }
    if (isOnline && onlineRoom) {
      leaveOnlineRoom(onlineRoom.code);
    }
    setExitBusy(false);
    setShowExitModal(false);
    onExit();
  };

  const handleRestart = async () => {
    if (exitBusy) return;
    if (isOnline && onlineRoom) {
      if (!isHost) {
        pushToast('Sirf Host rematch start kar sakta hai.', 'info');
        return;
      }
      setExitBusy(true);
      const res = await restartOnlineRoom(onlineRoom.code);
      setExitBusy(false);
      setShowExitModal(false);
      if (!res.ok) pushToast(res.error || 'Rematch start nahi ho saka.', 'warning');
      return;
    }

    setExitBusy(true);
    clearTimers();
    if (!winner && !savedRef.current) {
      await forfeitCurrentMatch('restart');
      if (safeBet > 0) {
        pushToast(`Current ₹${formatCoins(safeBet)} bet cut for restart.`, 'warning');
      }
    }
    if (safeBet > 0) {
      const ok = await placeBetCoins(safeBet, `Snake & Ladder Re-entry (${formatCoins(safeBet)} Rs)`);
      if (!ok) {
        pushToast('Insufficient balance to restart this bet match.', 'warning');
        setExitBusy(false);
        setShowExitModal(false);
        onExit();
        return;
      }
    }
    setShowExitModal(false);
    setExitBusy(false);
    savedRef.current = false;
    replayRef.current = [];
    startTimeRef.current = Date.now();
    setBoardLayout(generateRandomBoard());
    setPlayers(makeInitialLocal());
    setTurnIdx(0);
    setDiceValue(4);
    setRolling(false);
    setAnimating(false);
    setHoppingSeat(null);
    setWinner(null);
    setEarnedCoins(0);
    setTurnCount(1);
  };

  // Build 100 squares in top-to-bottom render order
  const rows: number[][] = [];
  for (let r = 9; r >= 0; r--) {
    const start = r * 10 + 1;
    const row = Array.from({ length: 10 }, (_, i) => start + i);
    rows.push(r % 2 === 0 ? row : row.reverse());
  }

  // Compute smart 3D soldier offsets so 2–4 soldiers on the same square never hide each other
  const soldierPositions = useMemo(() => {
    const bySquare = new Map<number, number[]>();
    players.forEach((p, idx) => {
      const arr = bySquare.get(p.pos) || [];
      arr.push(idx);
      bySquare.set(p.pos, arr);
    });
    return players.map((p, idx) => {
      const group = bySquare.get(p.pos) || [idx];
      const idxInGroup = group.indexOf(idx);
      const { dx, dy } = getClusterOffset(idxInGroup, group.length);
      const c = getSquareCenter(p.pos);
      const scale = group.length >= 3 ? 0.78 : group.length === 2 ? 0.88 : 1;
      return { x: c.x + dx, y: c.y + dy, scale };
    });
  }, [players]);

  const winnerIsMe = winner ? (isOnline ? winner.clientId === myClientId : !winner.isBot) : false;

  const renderPod = (p: SnakePlayer, idx: number, alignRight: boolean) => {
    const isActive = turnIdx === idx && !winner;
    const isMyTurn = isOnline ? p.clientId === myClientId && !p.isBot : !p.isBot;
    const canRoll = isActive && isMyTurn && !rolling && !animating;
    const dice = (
      <Dice3D
        value={isActive ? diceValue : 4}
        rolling={isActive && rolling}
        activeGlow={isActive}
        disabled={!canRoll}
        size="xs"
        ariaLabel={`Roll dice for ${p.name}`}
        onClick={canRoll ? handleRoll : undefined}
      />
    );
    const info = (
      <div className={`min-w-0 flex items-center gap-1.5 ${alignRight ? 'flex-row-reverse text-right' : 'text-left'}`}>
        <div className="w-6 h-7 shrink-0">
          <Soldier3D variant={p.soldier} active={isActive} compact />
        </div>
        <div className="min-w-0">
          <div className={`flex items-center gap-1 ${alignRight ? 'justify-end' : 'justify-start'}`}>
            <span className="text-xs sm:text-sm font-semibold text-white truncate max-w-[92px] sm:max-w-[120px]">
              {p.name}
            </span>
            {p.isBot && <Bot className="w-3 h-3 text-amber-300 shrink-0" />}
          </div>
          <p className="text-[11px] font-mono text-amber-300/90 tabular-nums mt-0.5 leading-tight">
            Sq {p.pos}/100{isOnline && p.clientId === myClientId ? ' · You' : ''}
          </p>
        </div>
      </div>
    );

    return (
      <div
        key={p.id}
        className={`flex items-center gap-2 px-2 py-1.5 rounded-2xl border transition-all duration-200 ${
          isActive
            ? 'bg-[#14131a]/95 border-amber-400/75 shadow-[0_0_20px_rgba(255,213,79,0.28)]'
            : 'bg-[#0b0b10]/70 border-amber-400/15 opacity-78'
        } ${alignRight ? 'justify-end' : 'justify-start'}`}
      >
        {alignRight ? (
          <>
            {info}
            {dice}
          </>
        ) : (
          <>
            {dice}
            {info}
          </>
        )}
      </div>
    );
  };

  const hasTopRow = players.length > 2;

  return (
    <div className="w-full max-w-[580px] mx-auto flex flex-col gap-2.5 py-1">
      {/* Compact Top Bar */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <button
          type="button"
          onClick={() => (winner ? onExit() : setShowExitModal(true))}
          aria-label="Back"
          title="Back"
          className="btn-3d-blue w-10 h-10 rounded-xl inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          {isOnline && onlineRoom && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40">
              <Wifi className="w-3.5 h-3.5 text-emerald-300" />
              <span className="font-mono text-xs font-bold text-emerald-200 tracking-wider">
                {onlineRoom.code}
              </span>
            </div>
          )}
          {totalPot > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#121117]/90 border border-amber-400/45 shadow-[0_0_16px_rgba(245,184,46,0.22)]">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-mono text-xs font-bold text-amber-200 tabular-nums whitespace-nowrap">
                Pot {formatCoins(totalPot)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <AudioControls compact />
          <QuickChat
            compact
            placement="bottom"
            senderName={players[mySeatIdx]?.name || playerName || 'You'}
            roomCode={onlineRoom?.code || roomCode || 'SNAKE_MATCH'}
            onlineSync={isOnline}
            seatIndex={mySeatIdx}
            onSendEmoji={(emoji) => triggerEmoji(mySeatIdx % 2 === 0 ? 'left' : 'right', emoji)}
          />
          <button
            type="button"
            onClick={() => (winner ? handleRestart() : setShowExitModal(true))}
            aria-label="Restart match"
            title="Restart"
            className="btn-3d-gold w-10 h-10 rounded-xl inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Top 2 Player Pods when playing 3 or 4 players */}
      {hasTopRow && (
        <div className="grid grid-cols-2 gap-2.5 items-center">
          {players[2] ? renderPod(players[2], 2, false) : <div />}
          {players[3] ? renderPod(players[3], 3, true) : <div />}
        </div>
      )}

      {/* 10x10 Black & Gold 3D Snake & Ladder Board */}
      <div className="relative w-full aspect-square rounded-3xl p-2 sm:p-2.5 bg-gradient-to-br from-[#1b1922] via-[#100f16] to-[#060609] border border-amber-400/50 shadow-[0_26px_64px_rgba(0,0,0,0.88),0_0_34px_rgba(245,184,46,0.18)] select-none">
        <div className="relative w-full h-full rounded-2xl overflow-hidden grid grid-cols-10 grid-rows-10 shadow-inner">
          {rows.flat().map((num, idx) => {
            const rowIdx = Math.floor(idx / 10);
            const colIdx = idx % 10;
            const isAlt = (rowIdx + colIdx) % 2 === 0;
            return (
              <div
                key={num}
                className={`flex items-start justify-start p-1 text-[10px] sm:text-xs font-mono font-bold border border-amber-400/15 ${
                  num === 100
                    ? 'bg-gradient-to-br from-[#fff2a6] via-[#f5b82e] to-[#9a6505] text-black shadow-inner'
                    : num === 1
                    ? 'bg-gradient-to-br from-[#2d2515] to-[#17130b] text-amber-200'
                    : isAlt
                    ? 'bg-[#1c1a23] text-amber-300/90'
                    : 'bg-[#0e0d13] text-amber-100/65'
                }`}
              >
                {num}
              </div>
            );
          })}

          {/* Enhanced 3D SVG Overlay for Ladders & Snakes */}
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
            {Object.entries(boardLayout.ladders).map(([fromS, toS]) => {
              const a = getSquareCenter(Number(fromS));
              const b = getSquareCenter(Number(toS));
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy) || 1;
              const nx = (-dy / len) * 1.45;
              const ny = (dx / len) * 1.45;
              const steps = Math.max(4, Math.floor(len / 4.8));
              return (
                <g key={`lad_${fromS}`}>
                  {/* Drop shadow */}
                  <line x1={a.x + nx + 0.5} y1={a.y + ny + 0.7} x2={b.x + nx + 0.5} y2={b.y + ny + 0.7} stroke="rgba(0,0,0,0.55)" strokeWidth="1.6" strokeLinecap="round" />
                  <line x1={a.x - nx + 0.5} y1={a.y - ny + 0.7} x2={b.x - nx + 0.5} y2={b.y - ny + 0.7} stroke="rgba(0,0,0,0.55)" strokeWidth="1.6" strokeLinecap="round" />
                  {/* Golden rails */}
                  <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#D99B16" strokeWidth="1.35" strokeLinecap="round" />
                  <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#D99B16" strokeWidth="1.35" strokeLinecap="round" />
                  <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#FFF0A6" strokeWidth="0.45" strokeLinecap="round" />
                  <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#FFF0A6" strokeWidth="0.45" strokeLinecap="round" />
                  {Array.from({ length: steps - 1 }, (_, i) => {
                    const t = (i + 1) / steps;
                    const mx = a.x + dx * t;
                    const my = a.y + dy * t;
                    return (
                      <g key={i}>
                        <line x1={mx + nx} y1={my + ny + 0.35} x2={mx - nx} y2={my - ny + 0.35} stroke="rgba(0,0,0,0.5)" strokeWidth="1.05" />
                        <line x1={mx + nx} y1={my + ny} x2={mx - nx} y2={my - ny} stroke="#FFE27A" strokeWidth="0.95" strokeLinecap="round" />
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {Object.entries(boardLayout.snakes).map(([fromS, toS], snakeIdx) => {
              const palettes = [
                { id: 'emg', dark: '#064e3b', bodyA: '#10b981', bodyB: '#facc15', scale: '#fde047', rim: '#a7f3d0', eye: '#fef08a', belly: '#6ee7b7' },
                { id: 'rvc', dark: '#3b0764', bodyA: '#a855f7', bodyB: '#06b6d4', scale: '#67e8f9', rim: '#f0abfc', eye: '#fde047', belly: '#c4b5fd' },
                { id: 'cca', dark: '#7c2d12', bodyA: '#f97316', bodyB: '#ec4899', scale: '#fef08a', rim: '#fed7aa', eye: '#a3e635', belly: '#fdba74' },
                { id: 'spl', dark: '#1e3a8a', bodyA: '#3b82f6', bodyB: '#84cc16', scale: '#bef264', rim: '#93c5fd', eye: '#fbbf24', belly: '#60a5fa' },
                { id: 'crg', dark: '#4c0519', bodyA: '#e11d48', bodyB: '#f59e0b', scale: '#fde68a', rim: '#fecdd3', eye: '#fef08a', belly: '#fb7185' },
                { id: 'tlm', dark: '#134e4a', bodyA: '#14b8a6', bodyB: '#f43f5e', scale: '#fda4af', rim: '#99f6e4', eye: '#fde047', belly: '#5eead4' },
                { id: 'ind', dark: '#312e81', bodyA: '#6366f1', bodyB: '#fbbf24', scale: '#fef3c7', rim: '#c7d2fe', eye: '#34d399', belly: '#a5b4fc' },
              ];
              const pal = palettes[snakeIdx % palettes.length];
              const gradId = `snk3d_${fromS}_${pal.id}`;
              const headGradId = `snk3dh_${fromS}_${pal.id}`;

              const head = getSquareCenter(Number(fromS));
              const tail = getSquareCenter(Number(toS));
              const dir = tail.x >= head.x ? 1 : -1;
              const cx1 = head.x + dir * 13;
              const cy1 = (head.y * 2 + tail.y) / 3;
              const cx2 = tail.x - dir * 13;
              const cy2 = (head.y + tail.y * 2) / 3;
              const pathD = `M ${head.x} ${head.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${tail.x} ${tail.y}`;

              // Head orientation pointing away from body curve
              const hx = head.x - cx1;
              const hy = head.y - cy1;
              const headAngle = (Math.atan2(hy, hx) * 180) / Math.PI;

              // Tail curl tip tangent
              const tx = tail.x - cx2;
              const ty = tail.y - cy2;
              const tailLen = Math.hypot(tx, ty) || 1;
              const tipX = tail.x + (tx / tailLen) * 2.1;
              const tipY = tail.y + (ty / tailLen) * 2.1;

              return (
                <g key={`snk_${fromS}`}>
                  <defs>
                    <linearGradient id={gradId} x1={head.x} y1={head.y} x2={tail.x} y2={tail.y} gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor={pal.bodyA} />
                      <stop offset="48%" stopColor={pal.bodyB} />
                      <stop offset="100%" stopColor={pal.bodyA} />
                    </linearGradient>
                    <radialGradient id={headGradId} cx="35%" cy="30%" r="72%">
                      <stop offset="0%" stopColor={pal.rim} />
                      <stop offset="45%" stopColor={pal.bodyA} />
                      <stop offset="100%" stopColor={pal.dark} />
                    </radialGradient>
                  </defs>

                  {/* 3D floating ground shadow */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="rgba(0,0,0,0.62)"
                    strokeWidth="4.4"
                    strokeLinecap="round"
                    transform="translate(0.7 1.0)"
                  />

                  {/* Tapered curling tail tip */}
                  <line
                    x1={tail.x}
                    y1={tail.y}
                    x2={tipX}
                    y2={tipY}
                    stroke={pal.dark}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                  <line
                    x1={tail.x}
                    y1={tail.y}
                    x2={tipX}
                    y2={tipY}
                    stroke={pal.bodyB}
                    strokeWidth="1.15"
                    strokeLinecap="round"
                  />

                  {/* Deep outer cylindrical border */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={pal.dark}
                    strokeWidth="3.9"
                    strokeLinecap="round"
                  />

                  {/* Multicolor 3D main serpent body */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={`url(#${gradId})`}
                    strokeWidth="2.9"
                    strokeLinecap="round"
                  />

                  {/* Belly/mid-tone stripe */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={pal.belly}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    opacity="0.45"
                  />

                  {/* Diamond scale chevron pattern */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={pal.scale}
                    strokeWidth="1.65"
                    strokeDasharray="1.1 2.2"
                    strokeLinecap="round"
                    opacity="0.92"
                  />

                  {/* Glossy 3D top specular highlight */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="0.65"
                    strokeLinecap="round"
                    opacity="0.58"
                    transform="translate(-0.28 -0.34)"
                  />

                  {/* Sculpted 3D Serpent Head oriented along curve tangent */}
                  <g transform={`translate(${head.x} ${head.y}) rotate(${headAngle})`}>
                    {/* Forked tongue */}
                    <path
                      d="M 3.0 0 L 5.0 0 L 6.0 -0.9 M 5.0 0 L 6.0 0.9"
                      fill="none"
                      stroke="#ff2e63"
                      strokeWidth="0.55"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Head shadow */}
                    <ellipse cx="0.6" cy="0.7" rx="3.4" ry="2.65" fill="rgba(0,0,0,0.55)" />
                    {/* Main sculpted cobra head */}
                    <ellipse
                      cx="0.2"
                      cy="0"
                      rx="3.35"
                      ry="2.55"
                      fill={`url(#${headGradId})`}
                      stroke={pal.dark}
                      strokeWidth="0.5"
                    />
                    {/* Crown diamond mark */}
                    <polygon points="-0.8,0 0.3,-0.85 1.4,0 0.3,0.85" fill={pal.scale} opacity="0.85" />
                    {/* Specular sheen on snout */}
                    <ellipse cx="1.0" cy="-0.9" rx="1.4" ry="0.6" fill="#FFFFFF" opacity="0.55" />
                    {/* Left & right 3D glowing golden eyes with slit pupils */}
                    <circle cx="1.1" cy="-1.25" r="0.72" fill={pal.eye} stroke={pal.dark} strokeWidth="0.22" />
                    <circle cx="1.1" cy="1.25" r="0.72" fill={pal.eye} stroke={pal.dark} strokeWidth="0.22" />
                    <ellipse cx="1.22" cy="-1.25" rx="0.2" ry="0.48" fill="#09090d" />
                    <ellipse cx="1.22" cy="1.25" rx="0.2" ry="0.48" fill="#09090d" />
                    <circle cx="0.92" cy="-1.42" r="0.18" fill="#FFFFFF" />
                    <circle cx="0.92" cy="1.08" r="0.18" fill="#FFFFFF" />
                    {/* Nostrils */}
                    <circle cx="2.75" cy="-0.55" r="0.18" fill={pal.dark} />
                    <circle cx="2.75" cy="0.55" r="0.18" fill={pal.dark} />
                  </g>
                </g>
              );
            })}
          </svg>

          {/* Sculpted 3D Player Soldiers */}
          {players.map((p, idx) => {
            const sp = soldierPositions[idx] || { x: 5, y: 95, scale: 1 };
            const isActive = turnIdx === idx && !winner;
            const isHopping = hoppingSeat === idx;
            return (
              <div
                key={p.id}
                style={{
                  left: `${sp.x}%`,
                  top: `${sp.y}%`,
                  width: `${7.2 * sp.scale}%`,
                  height: `${9.2 * sp.scale}%`,
                  transform: 'translate(-50%, -68%)',
                  transition:
                    'left 260ms cubic-bezier(0.22, 1, 0.36, 1), top 260ms cubic-bezier(0.22, 1, 0.36, 1), width 180ms ease, height 180ms ease',
                  zIndex: isHopping ? 35 : isActive ? 28 : 20 + idx,
                }}
                className="absolute pointer-events-none"
                title={`${p.name} (Square ${p.pos})`}
              >
                <Soldier3D
                  variant={p.soldier}
                  seatNumber={idx + 1}
                  active={isActive}
                  hopping={isHopping}
                />
              </div>
            );
          })}

          {reactions.map((r) => (
            <div
              key={r.id}
              style={{ left: r.side === 'left' ? '25%' : '75%', top: '72%' }}
              className="absolute text-4xl pointer-events-none z-40 animate-emoji-float"
            >
              {r.emoji}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom 2 Player Pods */}
      <div className="grid grid-cols-2 gap-2.5 items-center">
        {players[0] && renderPod(players[0], 0, false)}
        {players[1] ? renderPod(players[1], 1, true) : <div />}
      </div>

      {winner && (
        <div className="fixed inset-0 z-[80] bg-black/82 backdrop-blur-md flex items-center justify-center p-4">
          <VictoryCelebrationBackdrop showBurst={winnerIsMe} />
          <div className="relative z-10 glass-panel rounded-3xl max-w-md w-full p-8 text-center border border-amber-400/60 shadow-[0_0_50px_rgba(245,184,46,0.34)] animate-splash-crest">
            <div className="w-20 h-20 mx-auto mb-3 flex items-center justify-center">
              <Soldier3D variant={winner.soldier} seatNumber={players.findIndex((p) => p.id === winner.id) + 1} active />
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 mb-1">
              <Trophy className="w-4 h-4" />
              Victory Celebrated
            </div>
            <h2 className="text-2xl font-display font-extrabold text-white mb-2">{winner.name} Reached 100!</h2>
            <p className="text-sm text-amber-100/80 mb-6">
              {safeBet > 0 ? (
                winnerIsMe ? (
                  <>
                    Won Pot: <span className="font-mono font-bold text-amber-300 tabular-nums">+{formatCoins(earnedCoins)}</span> virtual coins
                  </>
                ) : (
                  <>
                    Bet Lost: <span className="font-mono font-bold text-rose-400 tabular-nums">-{formatCoins(safeBet)}</span> virtual coins
                  </>
                )
              ) : (
                <>
                  Reward: <span className="font-mono font-bold text-amber-300 tabular-nums">+{formatCoins(earnedCoins)}</span> virtual coins
                </>
              )}
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={onExit} className="flex-1 btn-3d-blue py-3 rounded-xl text-sm font-semibold cursor-pointer">
                Menu
              </button>
              <button
                type="button"
                disabled={isOnline && !isHost}
                onClick={handleRestart}
                className="flex-1 btn-3d-gold py-3 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {isOnline && !isHost ? 'Host Rematch...' : 'Play Again'}
              </button>
            </div>
          </div>
        </div>
      )}

      <MatchExitModal
        open={showExitModal}
        gameTitle="Snake & Ladder"
        betAmount={safeBet}
        busy={exitBusy}
        onContinue={() => setShowExitModal(false)}
        onRestart={handleRestart}
        onQuit={handleConfirmQuit}
      />
    </div>
  );
}
