import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bot, Coins, RotateCcw, Trophy, Wifi } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BOARD_THEMES } from '../lib/constants';
import { soundEngine } from '../lib/sound';
import { rollFairDice } from '../lib/adminStore';
import { formatCoins } from '../lib/validation';
import {
  emitOnlineLudoMove,
  emitOnlineRoll,
  getMultiplayerClientId,
  leaveOnlineRoom,
  restartOnlineRoom,
  type MultiplayerRoomSnapshot,
} from '../lib/multiplayer';
import { AudioControls } from '../components/AudioControls';
import { Dice3D } from '../components/Dice3D';
import { Soldier3D } from '../components/Soldier3D';
import { MatchExitModal } from '../components/MatchExitModal';
import { PassCelebrationOverlay, VictoryCelebrationBackdrop } from '../components/CelebrationEffects';
import { QuickChat } from '../components/QuickChat';
import {
  calcPlayerProgressPct,
  getTokenCoord,
  getTrackIndex,
  getValidTokenIndices,
  HOME_STRETCH,
  MAX_STEP,
  OUTER_TRACK,
  pickBotMove,
  SAFE_TRACK_INDICES,
  STAR_TRACK_INDICES,
  TEAM_PARTNER,
  type LudoPlayerState,
} from './ludoData';
import type { BoardThemeId, BotDifficulty, GameModeId, PlayerColor, ReplayEvent } from '../types';

export interface LudoLaunchConfig {
  mode: GameModeId;
  theme: BoardThemeId;
  difficulty: BotDifficulty;
  betAmount?: number;
  isCustomBet?: boolean;
  roomCode?: string;
  players: { color: PlayerColor; name: string; isBot: boolean; teamId?: 'A' | 'B' }[];
}

interface FloatingReaction {
  id: string;
  color: PlayerColor;
  emoji: string;
}

interface LudoGameProps {
  config: LudoLaunchConfig;
  onlineRoom?: MultiplayerRoomSnapshot | null;
  exitRequestCount?: number;
  onExit: () => void;
}

const COLOR_LABELS: Record<PlayerColor, string> = {
  red: 'Red',
  green: 'Green',
  yellow: 'Yellow',
  blue: 'Blue',
};

const COLOR_TO_SOLDIER: Record<PlayerColor, 'crimson' | 'emerald' | 'gold' | 'royal'> = {
  red: 'crimson',
  green: 'emerald',
  yellow: 'gold',
  blue: 'royal',
};

const EMPTY_TRAPS = new Set<number>();

export function LudoGame({ config, onlineRoom = null, exitRequestCount = 0, onExit }: LudoGameProps) {
  const { platformSettings, recordMatchOutcome, placeBetCoins, pushToast } = useApp();
  const isOnline = Boolean(onlineRoom);
  const myClientId = useMemo(() => getMultiplayerClientId(), []);
  const isHost = onlineRoom ? onlineRoom.hostClientId === myClientId : true;
  const mySeatIdx = useMemo(() => {
    if (!onlineRoom) return 0;
    const idx = onlineRoom.players.findIndex((p) => p.clientId === myClientId);
    return idx >= 0 ? idx : 0;
  }, [myClientId, onlineRoom]);

  const theme = BOARD_THEMES[config.theme] || BOARD_THEMES.obsidian;
  const isTeam = config.mode === 'team';
  const isObsidian = config.theme === 'obsidian';
  const effectiveBet = isOnline ? (onlineRoom?.betAmount || 0) : (config.betAmount || 0);
  const betAmount = effectiveBet >= 20 ? Math.floor(effectiveBet) : 0;
  const totalPot = betAmount > 0 ? betAmount * config.players.length : 0;

  const createInitialPlayers = useCallback((): LudoPlayerState[] => {
    return config.players.map((p) => ({
      color: p.color,
      name: p.name,
      isBot: p.isBot,
      teamId: p.teamId,
      tokens: [-1, -1, -1, -1],
      powerCharge: 0,
      skipNext: false,
    }));
  }, [config.players]);

  const [players, setPlayers] = useState<LudoPlayerState[]>(createInitialPlayers);
  const [turnIdx, setTurnIdx] = useState(0);
  const [diceValue, setDiceValue] = useState(6);
  const [rolling, setRolling] = useState(false);
  const [phase, setPhase] = useState<'ROLL' | 'MOVE' | 'VICTORY'>('ROLL');
  const [consecutiveSixes, setConsecutiveSixes] = useState(0);
  const [validTokens, setValidTokens] = useState<number[]>([]);
  const [turnCount, setTurnCount] = useState(1);
  const [winnerLabel, setWinnerLabel] = useState('');
  const [winnerIsHuman, setWinnerIsHuman] = useState(true);
  const [showExitModal, setShowExitModal] = useState(false);
  const [exitBusy, setExitBusy] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [passCelebration, setPassCelebration] = useState<{ id: number; label: string; color: string } | null>(null);
  const [returningTokens, setReturningTokens] = useState<boolean>(false);
  const [capturesMade, setCapturesMade] = useState(0);

  const replayRef = useRef<ReplayEvent[]>([]);
  const startTimeRef = useRef<number>(Date.now());
  const matchSavedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const stepTimerRef = useRef<number | null>(null);
  const movingRef = useRef(false);
  const lastOnlineActionRef = useRef<number>(onlineRoom?.ludoState?.lastActionId ?? 0);
  const lastMatchSeqRef = useRef<number>(onlineRoom?.matchSeq ?? 0);
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current) window.clearInterval(stepTimerRef.current);
    };
  }, []);

  const currentPlayer = players[turnIdx];

  const triggerReaction = useCallback((color: PlayerColor, emoji: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setReactions((prev) => [...prev.slice(-6), { id, color, emoji }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2000);
  }, []);

  const finishMatch = useCallback(
    async (winningPlayer: LudoPlayerState, isHumanWin: boolean, label: string) => {
      if (matchSavedRef.current) return;
      matchSavedRef.current = true;
      setPhase('VICTORY');
      setWinnerLabel(label);
      setWinnerIsHuman(isHumanWin);
      soundEngine.victory();

      const durationSec = Math.max(5, Math.round((Date.now() - startTimeRef.current) / 1000));
      const res = await recordMatchOutcome({
        mode: config.mode,
        theme: config.theme,
        outcome: isHumanWin ? 'win' : 'loss',
        winnerName: winningPlayer.name,
        playerNames: config.players.map((p) => p.name),
        captures: capturesMade,
        trapsTriggered: 0,
        durationSec,
        replay: replayRef.current,
        potRewardOverride: betAmount > 0 ? totalPot : undefined,
      });
      setEarnedCoins(res.coinsDelta);
    },
    [betAmount, capturesMade, config, recordMatchOutcome, totalPot]
  );

  const advanceTurn = useCallback(
    (keepTurn: boolean) => {
      if (keepTurn) {
        setValidTokens([]);
        setPhase('ROLL');
        return;
      }
      setConsecutiveSixes(0);
      setTurnIdx((prev) => (prev + 1) % players.length);
      setTurnCount((t) => t + 1);
      setValidTokens([]);
      setPhase('ROLL');
    },
    [players.length]
  );

  const applyMove = useCallback(
    (tokenIdx: number, rollUsed: number) => {
      if (movingRef.current) return;
      const actor = players[turnIdx];
      const currentStep = actor.tokens[tokenIdx];
      const targetStep = currentStep === -1 ? 0 : currentStep + rollUsed;
      const pathSteps: number[] =
        currentStep === -1
          ? [0]
          : Array.from({ length: rollUsed }, (_, idx) => currentStep + idx + 1);

      movingRef.current = true;
      setIsMoving(true);
      setValidTokens([]);

      const finalizeMove = () => {
        let finishedToken = false;
        let extraDesc = '';

        const nextPlayers = players.map((p) => ({ ...p, tokens: [...p.tokens] }));
        const mutableActor = nextPlayers[turnIdx];
        mutableActor.tokens[tokenIdx] = targetStep;

        if (targetStep === MAX_STEP) {
          finishedToken = true;
          extraDesc = 'reached home';
          soundEngine.passCelebration();
          const pId = Date.now();
          setPassCelebration({
            id: pId,
            label: `${mutableActor.name} Soldier Home!`,
            color: theme.colors[mutableActor.color],
          });
          window.setTimeout(() => {
            setPassCelebration((curr) => (curr?.id === pId ? null : curr));
          }, 1800);
        }

        const capturedTargets: { playerIdx: number; tokenIdx: number; startStep: number }[] = [];
        if (targetStep >= 0 && targetStep <= 50) {
          const landTrack = getTrackIndex(mutableActor.color, targetStep)!;
          if (!SAFE_TRACK_INDICES.has(landTrack)) {
            nextPlayers.forEach((opp, oPIdx) => {
              if (opp.color === mutableActor.color) return;
              if (isTeam && TEAM_PARTNER[mutableActor.color] === opp.color) return;
              opp.tokens.forEach((os, oIdx) => {
                if (os >= 0 && os <= 50 && getTrackIndex(opp.color, os) === landTrack) {
                  capturedTargets.push({ playerIdx: oPIdx, tokenIdx: oIdx, startStep: os });
                }
              });
            });
          }
        }

        const finishTurnAfterReturn = (finalPlayers: LudoPlayerState[], didCapture: boolean) => {
          movingRef.current = false;
          setIsMoving(false);
          setReturningTokens(false);

          replayRef.current.push({
            turn: turnCount,
            player: mutableActor.name,
            color: mutableActor.color,
            roll: rollUsed,
            action: currentStep === -1 ? 'Entered board' : `Moved token ${tokenIdx + 1} (${extraDesc || 'stepped'})`,
          });

          setPlayers(finalPlayers);

          const finishedCount = finalPlayers[turnIdx].tokens.filter((t) => t === MAX_STEP).length;
          if (isTeam) {
            const partnerColor = TEAM_PARTNER[mutableActor.color];
            const partner = finalPlayers.find((p) => p.color === partnerColor);
            const partnerFinished = partner ? partner.tokens.filter((t) => t === MAX_STEP).length : 4;
            if (finishedCount === 4 && partnerFinished === 4) {
              const teamLabel = mutableActor.teamId === 'A' ? 'Team A (Red & Yellow)' : 'Team B (Blue & Green)';
              finishMatch(mutableActor, mutableActor.teamId === 'A' || !mutableActor.isBot, `${teamLabel} Wins!`);
              return;
            }
          } else if (finishedCount === 4) {
            finishMatch(mutableActor, !mutableActor.isBot, `${mutableActor.name} Wins!`);
            return;
          }

          const bonusRoll = rollUsed === 6 || didCapture || finishedToken;
          advanceTurn(bonusRoll);
        };

        if (capturedTargets.length > 0) {
          if (!mutableActor.isBot) setCapturesMade((c) => c + 1);
          extraDesc = extraDesc ? `${extraDesc} & captured!` : 'captured an opponent!';
          triggerReaction(mutableActor.color, '😈');
          soundEngine.captureReturn();
          setReturningTokens(true);

          // Place actor on the capture square first while captured tokens retreat in exact reverse over 0.30s
          setPlayers(nextPlayers.map((p) => ({ ...p, tokens: [...p.tokens] })));

          const maxSteps = Math.max(...capturedTargets.map((t) => t.startStep + 1), 1);
          const RETURN_TOTAL_MS = 300;
          const returnStart = performance.now();

          if (stepTimerRef.current) {
            window.clearInterval(stepTimerRef.current);
            stepTimerRef.current = null;
          }

          let lastFrameStep = 0;
          const tickMs = Math.max(12, Math.floor(RETURN_TOTAL_MS / Math.min(maxSteps, 25)));
          stepTimerRef.current = window.setInterval(() => {
            const elapsed = performance.now() - returnStart;
            const progress = Math.min(1, elapsed / RETURN_TOTAL_MS);
            const stepOffset = Math.round(progress * maxSteps);

            if (stepOffset !== lastFrameStep || progress >= 1) {
              lastFrameStep = stepOffset;
              const framePlayers = nextPlayers.map((p) => ({ ...p, tokens: [...p.tokens] }));
              capturedTargets.forEach((ct) => {
                const remaining = ct.startStep - Math.round(progress * (ct.startStep + 1));
                framePlayers[ct.playerIdx].tokens[ct.tokenIdx] = progress >= 1 ? -1 : Math.max(-1, remaining);
              });
              setPlayers(framePlayers);

              if (progress >= 1) {
                if (stepTimerRef.current) {
                  window.clearInterval(stepTimerRef.current);
                  stepTimerRef.current = null;
                }
                capturedTargets.forEach((ct) => {
                  nextPlayers[ct.playerIdx].tokens[ct.tokenIdx] = -1;
                });
                finishTurnAfterReturn(nextPlayers, true);
              }
            }
          }, tickMs);
          return;
        }

        finishTurnAfterReturn(nextPlayers, false);
      };

      // Step box-by-box every 0.10s (100ms) with pitch-mapped sound per box count
      let stepIndex = 0;
      const runStep = () => {
        const nextPos = pathSteps[stepIndex];
        stepIndex += 1;
        soundEngine.tokenStep(stepIndex, pathSteps.length);
        setPlayers((prev) =>
          prev.map((p, pIdx) => {
            if (pIdx !== turnIdx) return p;
            const tokens = [...p.tokens];
            tokens[tokenIdx] = nextPos;
            return { ...p, tokens };
          })
        );
        if (stepIndex >= pathSteps.length) {
          if (stepTimerRef.current) {
            window.clearInterval(stepTimerRef.current);
            stepTimerRef.current = null;
          }
          window.setTimeout(finalizeMove, 100);
        }
      };

      runStep();
      if (pathSteps.length > 1) {
        stepTimerRef.current = window.setInterval(runStep, 100);
      }
    },
    [advanceTurn, finishMatch, isTeam, players, theme.colors, triggerReaction, turnCount, turnIdx]
  );

  // Sync ONLINE multiplayer room snapshots (rolls, step moves, 0.30s reverse captures, pass & victory celebrations)
  useEffect(() => {
    if (!onlineRoom || !onlineRoom.ludoState) return;
    const st = onlineRoom.ludoState;

    // Rematch reset
    if (onlineRoom.matchSeq !== lastMatchSeqRef.current) {
      lastMatchSeqRef.current = onlineRoom.matchSeq;
      lastOnlineActionRef.current = 0;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (stepTimerRef.current) {
        window.clearInterval(stepTimerRef.current);
        stepTimerRef.current = null;
      }
      movingRef.current = false;
      setIsMoving(false);
      setReturningTokens(false);
      setPassCelebration(null);
      matchSavedRef.current = false;
      replayRef.current = [];
      startTimeRef.current = Date.now();
      setPlayers(
        onlineRoom.players.map((p, idx) => ({
          color: p.color,
          name: p.name,
          isBot: p.isBot,
          teamId: p.teamId,
          tokens: [...(st.tokens[idx] || [-1, -1, -1, -1])],
          powerCharge: 0,
          skipNext: false,
        }))
      );
      setTurnIdx(st.turnIdx);
      setDiceValue(st.diceValue);
      setRolling(false);
      setPhase('ROLL');
      setConsecutiveSixes(0);
      setValidTokens([]);
      setTurnCount(1);
      setCapturesMade(0);
      setEarnedCoins(0);
      return;
    }

    if (st.lastActionId <= lastOnlineActionRef.current) return;
    lastOnlineActionRef.current = st.lastActionId;

    const latestRollAction = st.lastRoll?.actionId ?? 0;
    const latestMoveAction = st.lastMove?.actionId ?? 0;

    if (latestRollAction === st.lastActionId && st.lastRoll) {
      const lr = st.lastRoll;
      soundEngine.diceRoll();
      setRolling(true);
      setValidTokens([]);
      window.setTimeout(() => {
        setRolling(false);
        setDiceValue(lr.roll);
        setConsecutiveSixes(st.consecutiveSixes);
        setTurnIdx(st.turnIdx);
        setTurnCount(st.turnCount);
        setValidTokens(st.validTokens);
        setPhase(st.phase);
      }, 360);
      return;
    }

    if (latestMoveAction === st.lastActionId && st.lastMove) {
      const lm = st.lastMove;
      const actorMeta = onlineRoom.players[lm.seatIndex];
      if (!actorMeta) return;
      const pathSteps =
        lm.fromStep === -1
          ? [0]
          : Array.from({ length: lm.rollUsed }, (_, idx) => lm.fromStep + idx + 1);

      movingRef.current = true;
      setIsMoving(true);
      setValidTokens([]);

      const syncFinal = () => {
        movingRef.current = false;
        setIsMoving(false);
        setReturningTokens(false);
        setPlayers(
          onlineRoom.players.map((p, idx) => ({
            color: p.color,
            name: p.name,
            isBot: p.isBot,
            teamId: p.teamId,
            tokens: [...(st.tokens[idx] || [-1, -1, -1, -1])],
            powerCharge: 0,
            skipNext: false,
          }))
        );
        setTurnIdx(st.turnIdx);
        setTurnCount(st.turnCount);
        setConsecutiveSixes(st.consecutiveSixes);
        setValidTokens(st.validTokens);
        setPhase(st.phase);

        if (st.phase === 'VICTORY' && st.winnerSeat !== null) {
          const winMeta = onlineRoom.players[st.winnerSeat];
          if (winMeta) {
            const winObj: LudoPlayerState = {
              color: winMeta.color,
              name: winMeta.name,
              isBot: winMeta.isBot,
              teamId: winMeta.teamId,
              tokens: [...(st.tokens[st.winnerSeat] || [56, 56, 56, 56])],
              powerCharge: 0,
              skipNext: false,
            };
            const isHumanWin =
              isTeam
                ? winMeta.teamId === onlineRoom.players[mySeatIdx]?.teamId
                : winMeta.clientId === myClientId;
            finishMatch(winObj, isHumanWin, st.winnerLabel || `${winMeta.name} Wins!`);
          }
        }
      };

      const afterWalk = () => {
        if (lm.finishedToken) {
          soundEngine.passCelebration();
          const pId = Date.now();
          setPassCelebration({
            id: pId,
            label: `${actorMeta.name} Soldier Home!`,
            color: theme.colors[actorMeta.color],
          });
          window.setTimeout(() => {
            setPassCelebration((curr) => (curr?.id === pId ? null : curr));
          }, 1800);
        }

        if (lm.capturedTargets.length > 0) {
          if (lm.seatIndex === mySeatIdx) {
            setCapturesMade((c) => c + lm.capturedTargets.length);
          }
          triggerReaction(actorMeta.color, '😈');
          soundEngine.captureReturn();
          setReturningTokens(true);

          const basePlayers: LudoPlayerState[] = onlineRoom.players.map((p, idx) => ({
            color: p.color,
            name: p.name,
            isBot: p.isBot,
            teamId: p.teamId,
            tokens: [...(st.tokens[idx] || [-1, -1, -1, -1])],
            powerCharge: 0,
            skipNext: false,
          }));
          lm.capturedTargets.forEach((ct) => {
            basePlayers[ct.seatIndex].tokens[ct.tokenIdx] = ct.startStep;
          });
          setPlayers(basePlayers);

          const maxSteps = Math.max(...lm.capturedTargets.map((t) => t.startStep + 1), 1);
          const RETURN_TOTAL_MS = 300;
          const returnStart = performance.now();
          if (stepTimerRef.current) {
            window.clearInterval(stepTimerRef.current);
            stepTimerRef.current = null;
          }
          const tickMs = Math.max(12, Math.floor(RETURN_TOTAL_MS / Math.min(maxSteps, 25)));
          stepTimerRef.current = window.setInterval(() => {
            const elapsed = performance.now() - returnStart;
            const progress = Math.min(1, elapsed / RETURN_TOTAL_MS);
            const frame = basePlayers.map((p) => ({ ...p, tokens: [...p.tokens] }));
            lm.capturedTargets.forEach((ct) => {
              const remaining = ct.startStep - Math.round(progress * (ct.startStep + 1));
              frame[ct.seatIndex].tokens[ct.tokenIdx] = progress >= 1 ? -1 : Math.max(-1, remaining);
            });
            setPlayers(frame);
            if (progress >= 1) {
              if (stepTimerRef.current) {
                window.clearInterval(stepTimerRef.current);
                stepTimerRef.current = null;
              }
              syncFinal();
            }
          }, tickMs);
          return;
        }

        syncFinal();
      };

      let stepIndex = 0;
      const runStep = () => {
        const nextPos = pathSteps[stepIndex];
        stepIndex += 1;
        soundEngine.tokenStep(stepIndex, pathSteps.length);
        setPlayers((prev) =>
          prev.map((p, pIdx) => {
            if (pIdx !== lm.seatIndex) return p;
            const tokens = [...p.tokens];
            tokens[lm.tokenIdx] = nextPos;
            return { ...p, tokens };
          })
        );
        if (stepIndex >= pathSteps.length) {
          if (stepTimerRef.current) {
            window.clearInterval(stepTimerRef.current);
            stepTimerRef.current = null;
          }
          window.setTimeout(afterWalk, 100);
        }
      };

      runStep();
      if (pathSteps.length > 1) {
        stepTimerRef.current = window.setInterval(runStep, 100);
      }
    }
  }, [finishMatch, isTeam, myClientId, mySeatIdx, onlineRoom, theme.colors, triggerReaction]);

  // Start background music during gameplay
  useEffect(() => {
    soundEngine.startMusic();
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  const performRoll = useCallback(() => {
    if (phase !== 'ROLL' || rolling || movingRef.current) return;
    if (isOnline && onlineRoom) {
      emitOnlineRoll(onlineRoom.code).then((res) => {
        if (!res.ok && res.error) pushToast(res.error, 'warning');
      });
      return;
    }
    soundEngine.diceRoll();
    setRolling(true);

    window.setTimeout(() => {
      const hasBots = players.some((p) => p.isBot);
      const isBetMatch = config.mode === 'tournament' && (config.betAmount || 0) > 0 && hasBots;
      let roll = rollFairDice();

      // Difficulty probability tuning vs Computer Bots:
      // Bet ON: ~20% user win chance (Bot plays ultra-strong).
      // Bet OFF (Free): ~80% user win chance (Bot plays relaxed).
      if (!isOnline && hasBots) {
        if (currentPlayer.isBot) {
          if (isBetMatch && Math.random() < 0.36) {
            roll = Math.random() < 0.65 ? 6 : 5;
          } else if (!isBetMatch && Math.random() < 0.35) {
            roll = Math.random() < 0.55 ? 1 : 2;
          }
        } else {
          if (isBetMatch && Math.random() < 0.34) {
            roll = Math.random() < 0.6 ? 1 : 2;
          } else if (!isBetMatch && Math.random() < 0.34) {
            roll = Math.random() < 0.6 ? 6 : 5;
          }
        }
      }

      setDiceValue(roll);
      setRolling(false);

      const nextSixes = roll === 6 ? consecutiveSixes + 1 : 0;
      if (nextSixes === 3) {
        setConsecutiveSixes(0);
        advanceTurn(false);
        return;
      }
      setConsecutiveSixes(nextSixes);

      const valid = getValidTokenIndices(currentPlayer, roll);
      if (valid.length === 0) {
        window.setTimeout(() => advanceTurn(false), 480);
        return;
      }

      if (valid.length === 1 && !currentPlayer.isBot) {
        setValidTokens(valid);
        setPhase('MOVE');
        window.setTimeout(() => applyMove(valid[0], roll), 260);
        return;
      }

      setValidTokens(valid);
      setPhase('MOVE');
    }, 400);
  }, [advanceTurn, applyMove, config.betAmount, config.mode, consecutiveSixes, currentPlayer, isOnline, onlineRoom, phase, players, pushToast, rolling]);

  const handleTokenClick = useCallback(
    (tokenIdx: number) => {
      if (isOnline && onlineRoom) {
        emitOnlineLudoMove(onlineRoom.code, tokenIdx).then((res) => {
          if (!res.ok && res.error) pushToast(res.error, 'warning');
        });
        return;
      }
      applyMove(tokenIdx, diceValue);
    },
    [applyMove, diceValue, isOnline, onlineRoom, pushToast]
  );

  // Automated smart AI Bot turn handler (2-4s realistic thinking; Host drives bots in online mode)
  useEffect(() => {
    if (phase === 'VICTORY' || !currentPlayer.isBot || isMoving) return;
    if (isOnline && !isHost) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);

    const thinkDelay = 2000 + Math.floor(Math.random() * 2000); // 2 to 4 sec real thinking
    const isBetMatch = config.mode === 'tournament' && (config.betAmount || 0) > 0;
    const cappedClassicDiff: BotDifficulty = config.difficulty === 'grandmaster' ? 'tactical' : config.difficulty;
    const effectiveDifficulty: BotDifficulty = isBetMatch
      ? 'grandmaster'
      : Math.random() < 0.72
      ? 'easy'
      : cappedClassicDiff;

    if (phase === 'ROLL' && !rolling) {
      timerRef.current = window.setTimeout(() => performRoll(), thinkDelay);
    } else if (phase === 'MOVE' && validTokens.length > 0) {
      timerRef.current = window.setTimeout(() => {
        const pick = pickBotMove(
          currentPlayer,
          players,
          diceValue,
          effectiveDifficulty,
          isTeam,
          EMPTY_TRAPS
        );
        if (isOnline && onlineRoom) {
          emitOnlineLudoMove(onlineRoom.code, pick);
        } else {
          applyMove(pick, diceValue);
        }
      }, 950);
    }

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [applyMove, config.betAmount, config.difficulty, currentPlayer, diceValue, isHost, isMoving, isOnline, isTeam, onlineRoom, performRoll, phase, players, rolling, validTokens.length]);

  // Open Quit / Restart modal when device/browser Back is pressed mid-match
  useEffect(() => {
    if (exitRequestCount > 0 && phase !== 'VICTORY') {
      setShowExitModal(true);
    }
  }, [exitRequestCount, phase]);

  const forfeitCurrentMatch = useCallback(
    async (reason: 'quit' | 'restart') => {
      if (matchSavedRef.current) return;
      matchSavedRef.current = true;
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      await recordMatchOutcome({
        mode: config.mode,
        theme: config.theme,
        outcome: 'loss',
        winnerName: reason === 'quit' ? 'Forfeited' : 'Restarted',
        playerNames: config.players.map((p) => p.name),
        captures: capturesMade,
        trapsTriggered: 0,
        durationSec,
        replay: replayRef.current,
        // Always pass override so forfeited bet stays cut (0 refund, 0 consolation bonus).
        potRewardOverride: 0,
      });
    },
    [capturesMade, config, recordMatchOutcome]
  );

  const handleConfirmQuit = async () => {
    if (exitBusy) return;
    setExitBusy(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (stepTimerRef.current) {
      window.clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    movingRef.current = false;
    setReturningTokens(false);
    setPassCelebration(null);
    if (phase !== 'VICTORY' && !matchSavedRef.current) {
      await forfeitCurrentMatch('quit');
      if (betAmount > 0) {
        pushToast(`Match quit. ₹${formatCoins(betAmount)} bet cut (forfeited).`, 'warning');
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
    // If restarting mid-match, forfeit current stake before starting a new bet round
    if (phase !== 'VICTORY' && !matchSavedRef.current) {
      await forfeitCurrentMatch('restart');
      if (betAmount > 0) {
        pushToast(`Current ₹${formatCoins(betAmount)} bet cut for restart.`, 'warning');
      }
    }
    if (betAmount > 0) {
      const ok = await placeBetCoins(
        betAmount,
        `Tournament Re-entry (${formatCoins(betAmount)} Rs)`
      );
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
    setReturningTokens(false);
    setPassCelebration(null);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (stepTimerRef.current) {
      window.clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    movingRef.current = false;
    setIsMoving(false);
    matchSavedRef.current = false;
    replayRef.current = [];
    startTimeRef.current = Date.now();
    setPlayers(createInitialPlayers());
    setTurnIdx(0);
    setDiceValue(6);
    setRolling(false);
    setPhase('ROLL');
    setConsecutiveSixes(0);
    setValidTokens([]);
    setTurnCount(1);
    setCapturesMade(0);
    setEarnedCoins(0);
  };

  // Precompute stacked token coordinates
  const tokenRenderList = useMemo(() => {
    const groups = new Map<string, { color: PlayerColor; tokenIdx: number; step: number; coord: { r: number; c: number } }[]>();
    players.forEach((p) => {
      p.tokens.forEach((step, tokenIdx) => {
        const coord = getTokenCoord(p.color, tokenIdx, step);
        const key = `${coord.r.toFixed(1)}_${coord.c.toFixed(1)}`;
        const arr = groups.get(key) || [];
        arr.push({ color: p.color, tokenIdx, step, coord });
        groups.set(key, arr);
      });
    });

    const flat: {
      key: string;
      color: PlayerColor;
      tokenIdx: number;
      leftPct: number;
      topPct: number;
      selectable: boolean;
    }[] = [];

    groups.forEach((items) => {
      items.forEach((item, idx) => {
        const spread = items.length > 1 ? (idx - (items.length - 1) / 2) * 0.22 : 0;
        const leftPct = ((item.coord.c + 0.5 + spread) / 15) * 100;
        const topPct = ((item.coord.r + 0.5 + (items.length > 2 ? (idx % 2 === 0 ? -0.14 : 0.14) : 0)) / 15) * 100;
        const isCurrent = currentPlayer.color === item.color;
        const isMyTurnSeat = isOnline ? turnIdx === mySeatIdx : true;
        const selectable =
          phase === 'MOVE' && isCurrent && isMyTurnSeat && !currentPlayer.isBot && validTokens.includes(item.tokenIdx);
        flat.push({
          key: `${item.color}_${item.tokenIdx}`,
          color: item.color,
          tokenIdx: item.tokenIdx,
          leftPct,
          topPct,
          selectable,
        });
      });
    });
    return flat;
  }, [currentPlayer.color, currentPlayer.isBot, isOnline, mySeatIdx, phase, players, turnIdx, validTokens]);

  const playerByColor = useMemo(() => {
    const map = new Map<PlayerColor, LudoPlayerState>();
    players.forEach((p) => map.set(p.color, p));
    return map;
  }, [players]);

  const renderCornerPod = (color: PlayerColor, align: 'left' | 'right') => {
    const p = playerByColor.get(color);
    if (!p) {
      return <div className="h-[52px]" aria-hidden="true" />;
    }
    const seatOfColor = players.findIndex((pl) => pl.color === color);
    const isActive = currentPlayer.color === color && phase !== 'VICTORY';
    const isMySeat = isOnline ? seatOfColor === mySeatIdx : true;
    const canRoll = isActive && phase === 'ROLL' && isMySeat && !p.isBot && !rolling && !isMoving;
    const pct = calcPlayerProgressPct(p);

    const diceNode = (
      <Dice3D
        value={isActive ? diceValue : 6}
        rolling={isActive && rolling}
        activeGlow={isActive}
        disabled={!canRoll}
        size="xs"
        ariaLabel={`Roll dice for ${p.name}`}
        onClick={canRoll ? performRoll : undefined}
      />
    );

    const metaNode = (
      <div className={`min-w-0 flex items-center gap-1.5 ${align === 'right' ? 'flex-row-reverse text-right' : 'text-left'}`}>
        <div className="w-6 h-7 shrink-0">
          <Soldier3D variant={COLOR_TO_SOLDIER[color]} active={isActive} compact />
        </div>
        <div className="min-w-0">
          <div className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : 'justify-start'}`}>
            <span className="text-xs sm:text-sm font-semibold text-white truncate max-w-[92px] sm:max-w-[126px]">
              {p.name}
            </span>
            {p.isBot && <Bot className="w-3 h-3 text-amber-300 shrink-0" />}
          </div>
          <p className="text-[11px] font-mono text-amber-300/90 tabular-nums leading-tight mt-0.5">
            {pct}%{isActive && phase === 'MOVE' && !p.isBot ? ' · Move' : ''}
          </p>
        </div>
      </div>
    );

    return (
      <div
        className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl border transition-all duration-200 ${
          isActive
            ? 'bg-[#14131a]/95 border-amber-400/75 shadow-[0_0_20px_rgba(255,213,79,0.28)]'
            : 'bg-[#0b0b10]/70 border-amber-400/15 opacity-75'
        } ${align === 'right' ? 'justify-end' : 'justify-start'}`}
      >
        {align === 'left' ? (
          <>
            {diceNode}
            {metaNode}
          </>
        ) : (
          <>
            {metaNode}
            {diceNode}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="w-full max-w-[580px] mx-auto flex flex-col gap-2.5 py-1">
      {/* Ultra-Clean Top Icon Bar: Menu | Optional Pot | QuickChat + Restart */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <button
          type="button"
          onClick={() => (phase === 'VICTORY' ? onExit() : setShowExitModal(true))}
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
            senderName={players[mySeatIdx]?.name || players[0]?.name || 'You'}
            roomCode={onlineRoom?.code || config.roomCode || `LUDO_${config.mode}`}
            onlineSync={isOnline}
            seatIndex={mySeatIdx}
            onSendEmoji={(emoji) => triggerReaction(players[mySeatIdx]?.color || currentPlayer.color, emoji)}
          />
          <button
            type="button"
            onClick={() => (phase === 'VICTORY' ? handleRestart() : setShowExitModal(true))}
            aria-label="Restart match"
            title="Restart"
            className="btn-3d-gold w-10 h-10 rounded-xl inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Top Corner Dice Row: Red (left) & Green (right) */}
      <div className="grid grid-cols-2 gap-2.5 items-center">
        {renderCornerPod('red', 'left')}
        {renderCornerPod('green', 'right')}
      </div>

      {/* 15x15 Glossy Ludo Board */}
      <div
        className={`relative w-full aspect-square rounded-3xl p-2 sm:p-2.5 bg-gradient-to-br ${theme.frameBg} border border-amber-400/45 shadow-[0_24px_60px_rgba(0,0,0,0.85),0_0_32px_rgba(245,184,46,0.16)] select-none`}
      >
        <div
          className="relative w-full h-full rounded-2xl overflow-hidden shadow-inner"
          style={{ backgroundColor: theme.tileBg }}
        >
          <svg viewBox="0 0 15 15" className="w-full h-full block" role="img" aria-label="Ludo game board">
            <rect x="0" y="0" width="15" height="15" fill={theme.tileBg} />

            {/* Four Home Yards */}
            <rect x="0" y="0" width="6" height="6" fill={theme.colors.red} />
            <rect x="0.7" y="0.7" width="4.6" height="4.6" rx="0.55" fill={isObsidian ? '#121218' : '#ffffff'} />

            <rect x="9" y="0" width="6" height="6" fill={theme.colors.green} />
            <rect x="9.7" y="0.7" width="4.6" height="4.6" rx="0.55" fill={isObsidian ? '#121218' : '#ffffff'} />

            <rect x="9" y="9" width="6" height="6" fill={theme.colors.yellow} />
            <rect x="9.7" y="9.7" width="4.6" height="4.6" rx="0.55" fill={isObsidian ? '#121218' : '#ffffff'} />

            <rect x="0" y="9" width="6" height="6" fill={theme.colors.blue} />
            <rect x="0.7" y="9.7" width="4.6" height="4.6" rx="0.55" fill={isObsidian ? '#121218' : '#ffffff'} />

            {/* Yard Slot Circles */}
            {(['red', 'green', 'yellow', 'blue'] as PlayerColor[]).map((color) => {
              const baseCoords =
                color === 'red'
                  ? [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]]
                  : color === 'green'
                  ? [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]]
                  : color === 'yellow'
                  ? [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]]
                  : [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]];
              return baseCoords.map(([r, c], i) => (
                <circle
                  key={`${color}_slot_${i}`}
                  cx={c + 0.5}
                  cy={r + 0.5}
                  r="0.58"
                  fill={isObsidian ? '#1d1d26' : '#f1f5f9'}
                  stroke={theme.colors[color]}
                  strokeWidth="0.12"
                />
              ));
            })}

            {/* Outer 52 Track Tiles */}
            {OUTER_TRACK.map((cell, idx) => {
              let fill = theme.tileBg;
              if (idx === 0) fill = isObsidian ? `${theme.colors.red}55` : `${theme.colors.red}33`;
              if (idx === 13) fill = isObsidian ? `${theme.colors.green}55` : `${theme.colors.green}33`;
              if (idx === 26) fill = isObsidian ? `${theme.colors.yellow}55` : `${theme.colors.yellow}33`;
              if (idx === 39) fill = isObsidian ? `${theme.colors.blue}55` : `${theme.colors.blue}33`;
              return (
                <g key={`track_${idx}`}>
                  <rect
                    x={cell.c}
                    y={cell.r}
                    width="1"
                    height="1"
                    fill={fill}
                    stroke={theme.tileBorder}
                    strokeWidth="0.06"
                  />
                  {STAR_TRACK_INDICES.has(idx) && (
                    <text
                      x={cell.c + 0.5}
                      y={cell.r + 0.69}
                      textAnchor="middle"
                      fontSize="0.58"
                      fill="#ffd54f"
                    >
                      ★
                    </text>
                  )}
                </g>
              );
            })}

            {/* Home Stretch Lanes */}
            {(['red', 'green', 'yellow', 'blue'] as PlayerColor[]).map((color) =>
              HOME_STRETCH[color].slice(0, 5).map((cell, idx) => (
                <rect
                  key={`hs_${color}_${idx}`}
                  x={cell.c}
                  y={cell.r}
                  width="1"
                  height="1"
                  fill={theme.colors[color]}
                  stroke={isObsidian ? '#09090d' : '#ffffff'}
                  strokeWidth="0.06"
                />
              ))
            )}

            {/* Center Victory Triangles */}
            <polygon points="6,6 7.5,7.5 6,9" fill={theme.colors.red} stroke={isObsidian ? '#ffd54f' : '#fff'} strokeWidth="0.05" />
            <polygon points="6,6 9,6 7.5,7.5" fill={theme.colors.green} stroke={isObsidian ? '#ffd54f' : '#fff'} strokeWidth="0.05" />
            <polygon points="9,6 9,9 7.5,7.5" fill={theme.colors.yellow} stroke={isObsidian ? '#ffd54f' : '#fff'} strokeWidth="0.05" />
            <polygon points="6,9 9,9 7.5,7.5" fill={theme.colors.blue} stroke={isObsidian ? '#ffd54f' : '#fff'} strokeWidth="0.05" />
            <circle cx="7.5" cy="7.5" r="0.62" fill="#07070a" stroke="#ffd54f" strokeWidth="0.1" />
            <text x="7.5" y="7.7" textAnchor="middle" fontSize="0.58" fill="#ffd54f">👑</text>
          </svg>

          {/* Sculpted 3D Soldier Gotis (matching Snake & Ladder 3D miniature pawns) */}
          {tokenRenderList.map((tok) => (
            <button
              key={tok.key}
              type="button"
              disabled={!tok.selectable}
              onClick={() => tok.selectable && handleTokenClick(tok.tokenIdx)}
              style={{
                left: `${tok.leftPct}%`,
                top: `${tok.topPct}%`,
                transform: 'translate(-50%, -68%)',
                transition: returningTokens
                  ? 'left 35ms linear, top 35ms linear'
                  : 'left 220ms cubic-bezier(0.16, 1, 0.3, 1), top 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              aria-label={`${COLOR_LABELS[tok.color]} 3D soldier ${tok.tokenIdx + 1}`}
              className={`absolute w-[6.6%] h-[8.4%] min-w-[22px] min-h-[28px] bg-transparent border-0 p-0 focus:outline-none ${
                tok.selectable ? 'cursor-pointer z-30 scale-110' : 'z-15 cursor-default'
              }`}
            >
              <Soldier3D
                variant={COLOR_TO_SOLDIER[tok.color]}
                seatNumber={tok.tokenIdx + 1}
                active={tok.selectable}
                hopping={tok.selectable}
              />
            </button>
          ))}

          {/* Soldier Passed Celebration Burst */}
          {passCelebration && (
            <PassCelebrationOverlay
              key={passCelebration.id}
              label={passCelebration.label}
              accentColor={passCelebration.color}
            />
          )}

          {/* Floating Quick Chat Emojis */}
          {reactions.map((r) => (
            <div
              key={r.id}
              style={{
                left: r.color === 'red' || r.color === 'blue' ? '22%' : '78%',
                top: r.color === 'red' || r.color === 'green' ? '26%' : '74%',
              }}
              className="absolute text-4xl pointer-events-none z-30 animate-emoji-float drop-shadow-lg"
            >
              {r.emoji}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Corner Dice Row: Blue (left) & Yellow (right) */}
      <div className="grid grid-cols-2 gap-2.5 items-center">
        {renderCornerPod('blue', 'left')}
        {renderCornerPod('yellow', 'right')}
      </div>

      {/* Full-Screen Victory Celebration Overlay */}
      {phase === 'VICTORY' && (
        <div className="fixed inset-0 z-[80] bg-black/82 backdrop-blur-md flex items-center justify-center p-4">
          <VictoryCelebrationBackdrop showBurst={winnerIsHuman} />
          <div className="relative z-10 glass-panel rounded-3xl max-w-md w-full p-8 text-center border border-amber-400/60 shadow-[0_0_50px_rgba(245,184,46,0.34)] animate-splash-crest">
            <div className="w-20 h-20 mx-auto mb-4 rounded-3xl bg-gradient-to-br from-[#ffe27a] via-[#f5b82e] to-[#b87c08] flex items-center justify-center shadow-[0_10px_30px_rgba(245,184,46,0.5)]">
              <Trophy className="w-10 h-10 text-black" />
            </div>
            <p className="text-xs font-semibold text-amber-300 mb-1">
              {winnerIsHuman ? 'Victory Celebrated' : 'Match Complete'}
            </p>
            <h2 className="text-2xl font-display font-extrabold text-white mb-2">{winnerLabel}</h2>
            <p className="text-sm text-amber-100/80 mb-6">
              {totalPot > 0 ? (
                winnerIsHuman ? (
                  <>
                    Won Pot: <span className="font-mono font-bold text-amber-300 tabular-nums">+{formatCoins(earnedCoins)}</span> virtual coins
                  </>
                ) : (
                  <>
                    Bet Lost: <span className="font-mono font-bold text-rose-400 tabular-nums">-{formatCoins(betAmount)}</span> virtual coins
                  </>
                )
              ) : (
                <>
                  Reward: <span className="font-mono font-bold text-amber-300 tabular-nums">+{formatCoins(earnedCoins)}</span> virtual coins
                </>
              )}
              {' '}· Captures <span className="font-mono tabular-nums">{capturesMade}</span>
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onExit}
                className="flex-1 btn-3d-blue py-3 rounded-xl text-sm font-semibold cursor-pointer"
              >
                Menu
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="flex-1 btn-3d-gold py-3 rounded-xl text-sm font-bold cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}

      <MatchExitModal
        open={showExitModal}
        gameTitle="Ludo"
        betAmount={betAmount}
        busy={exitBusy}
        onContinue={() => setShowExitModal(false)}
        onRestart={handleRestart}
        onQuit={handleConfirmQuit}
      />
    </div>
  );
}
