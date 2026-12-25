import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { ArrowLeft, Bot, Crown, RotateCcw, Trophy, User } from 'lucide-react';
import { AudioControls } from '../components/AudioControls';
import { ChessPiece3D } from '../components/ChessPiece3D';
import { MatchExitModal } from '../components/MatchExitModal';
import { VictoryCelebrationBackdrop } from '../components/CelebrationEffects';
import { useApp } from '../contexts/AppContext';
import { soundEngine } from '../lib/sound';
import { formatCoins } from '../lib/validation';
import type { BotDifficulty } from '../types';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 920,
  k: 20000,
};

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

function sqToCoords(sq: Square): { r: number; c: number } {
  const c = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const r = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
  return { r, c };
}

function coordsToSq(r: number, c: number): Square {
  return `${FILES[c]}${RANKS[r]}` as Square;
}

/**
 * Builds the box-by-box square path from `from` to `to`
 * so the piece visibly steps one square at a time with sound.
 */
function buildSquarePath(from: Square, to: Square, pieceType: PieceSymbol): Square[] {
  const start = sqToCoords(from);
  const end = sqToCoords(to);
  const dr = end.r - start.r;
  const dc = end.c - start.c;

  if (pieceType === 'n') {
    // Knight L-shape step-by-step: move along the longer axis first, then turn
    const path: Square[] = [];
    let cr = start.r;
    let cc = start.c;
    const stepR = Math.sign(dr);
    const stepC = Math.sign(dc);
    if (Math.abs(dr) >= Math.abs(dc)) {
      for (let i = 0; i < Math.abs(dr); i++) {
        cr += stepR;
        path.push(coordsToSq(cr, cc));
      }
      for (let j = 0; j < Math.abs(dc); j++) {
        cc += stepC;
        path.push(coordsToSq(cr, cc));
      }
    } else {
      for (let j = 0; j < Math.abs(dc); j++) {
        cc += stepC;
        path.push(coordsToSq(cr, cc));
      }
      for (let i = 0; i < Math.abs(dr); i++) {
        cr += stepR;
        path.push(coordsToSq(cr, cc));
      }
    }
    return path;
  }

  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  if (steps <= 0) return [to];
  const sr = Math.sign(dr);
  const sc = Math.sign(dc);
  const path: Square[] = [];
  for (let i = 1; i <= steps; i++) {
    path.push(coordsToSq(start.r + sr * i, start.c + sc * i));
  }
  return path;
}

function evaluateBoard(game: Chess): number {
  const board = game.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const base = PIECE_VALUES[p.type];
      const centerDist = Math.abs(c - 3.5) + Math.abs(r - 3.5);
      const centerBonus = p.type === 'k' ? 0 : (7 - centerDist) * 8;
      // Encourage piece development and pawn advancement
      const pawnPush = p.type === 'p' ? (p.color === 'b' ? r * 14 : (7 - r) * 14) : 0;
      const devBonus =
        (p.type === 'n' || p.type === 'b') && ((p.color === 'b' && r >= 2) || (p.color === 'w' && r <= 5))
          ? 18
          : 0;
      // Slight castling / king safety bonus in opening/midgame
      const kingSafe =
        p.type === 'k' && ((p.color === 'b' && r === 0 && (c <= 2 || c >= 6)) || (p.color === 'w' && r === 7 && (c <= 2 || c >= 6)))
          ? 28
          : 0;
      const val = base + centerBonus + pawnPush + devBonus + kingSafe;
      score += p.color === 'b' ? val : -val;
    }
  }
  return score;
}

const VARIED_OPENING_REPLIES: Record<string, string[]> = {
  e4: ['c5', 'e6', 'c6', 'd5', 'g6', 'e5', 'Nf6'],
  d4: ['Nf6', 'd5', 'e6', 'f5', 'g6', 'c5'],
  c4: ['e5', 'Nf6', 'c5', 'e6', 'g6'],
  Nf3: ['d5', 'Nf6', 'c5', 'g6', 'e6'],
  g3: ['d5', 'e5', 'Nf6', 'c5'],
  b3: ['e5', 'd5', 'Nf6'],
  f4: ['d5', 'e5', 'Nf6'],
};

/**
 * Counts how many high-value enemy pieces are threatened right after a move (fork/trap pressure).
 */
function countTrapThreats(game: Chess, movingColor: Color): number {
  const enemy: Color = movingColor === 'b' ? 'w' : 'b';
  const board = game.board();
  let threats = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== enemy || p.type === 'p') continue;
      const sq = coordsToSq(r, c);
      if (game.isAttacked(sq, movingColor)) {
        threats += p.type === 'q' ? 3 : p.type === 'r' ? 2 : 1;
      }
    }
  }
  return threats;
}

/**
 * Tournament Bet match (`isBetMatch === true`): Very Hard varied trap-setting tactical AI (~20% user win rate).
 * Free / Classic match (`isBetMatch === false`): Relaxed casual AI (~80% user win rate in free Tournament).
 */
function pickBotMove(game: Chess, difficulty: BotDifficulty, isBetMatch: boolean): Move | null {
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return null;

  // Free / no-bet mode: relaxed play so user wins roughly 80% of matches
  if (!isBetMatch) {
    const scored = moves.map((m) => {
      game.move(m);
      let s = evaluateBoard(game);
      if (game.isCheckmate()) s += 50000;
      game.undo();
      return { m, s };
    });
    scored.sort((a, b) => a.s - b.s);
    const keepQuiet = Math.random() < (difficulty === 'tactical' ? 0.45 : 0.78);
    if (keepQuiet) {
      const pool = scored.slice(0, Math.max(1, Math.ceil(scored.length * 0.65)));
      return pool[Math.floor(Math.random() * pool.length)].m;
    }
    const topPool = scored.slice(-Math.min(3, scored.length));
    return topPool[Math.floor(Math.random() * topPool.length)].m;
  }

  // Varied opening book replies so every match uses different pieces & setups
  const hist = game.history();
  if (hist.length === 1) {
    const firstWhite = hist[0];
    const book = VARIED_OPENING_REPLIES[firstWhite] || ['Nf6', 'd5', 'e6', 'c5', 'g6'];
    const legalBook = moves.filter((m) => book.includes(m.san));
    if (legalBook.length > 0) {
      return legalBook[Math.floor(Math.random() * legalBook.length)];
    }
  } else if (hist.length === 3 && Math.random() < 0.75) {
    // Prefer developing a different minor piece/center pawn early (avoid repeating Queen blunders)
    const devMoves = moves.filter(
      (m) => (m.piece === 'n' || m.piece === 'b' || m.piece === 'p') && !m.from.startsWith('h') && !m.from.startsWith('a')
    );
    if (devMoves.length >= 2) {
      const candidateSet = devMoves.slice(0, Math.min(devMoves.length, 6));
      // Filter through quick 1-ply safety check before picking randomly
      const safe = candidateSet.filter((m) => {
        game.move(m);
        const bad = game.moves({ verbose: true }).some((r) => {
          game.move(r);
          const swing = evaluateBoard(game);
          game.undo();
          return swing < -90;
        });
        game.undo();
        return !bad;
      });
      if (safe.length > 0) {
        return safe[Math.floor(Math.random() * safe.length)];
      }
    }
  }

  // Very Hard Tournament Bet AI: 2-ply deep tactical trap-setting evaluation
  const recentPiece = hist.length >= 2 ? game.history({ verbose: true }).slice(-2)[0]?.piece : null;
  const scoredMoves: { m: Move; score: number }[] = [];

  for (const m of moves) {
    game.move(m);
    let score = evaluateBoard(game);

    if (game.isCheckmate()) {
      score += 95000;
    } else if (game.isDraw()) {
      score -= 180;
    } else {
      // Tactical trap bonus: forks, checks, hanging piece threats, promotion, slight piece variety
      const traps = countTrapThreats(game, 'b');
      let tacticalBonus = traps * 16;
      if (game.inCheck()) tacticalBonus += 62;
      if (m.captured) tacticalBonus += PIECE_VALUES[m.captured] * 0.2 + 30;
      if (m.promotion) tacticalBonus += 800;
      if (m.flags.includes('k') || m.flags.includes('q')) tacticalBonus += 55; // castling safety
      // Slight variety bonus so bot maneuvers different pieces smartly instead of repeating one piece
      if (recentPiece && m.piece !== recentPiece && m.piece !== 'q') tacticalBonus += 14;

      const replies = game.moves({ verbose: true });
      if (replies.length > 0) {
        let worstReply = Infinity;
        replies.sort((a, b) => (b.captured ? 12 : 0) + (b.san.includes('+') ? 8 : 0) - ((a.captured ? 12 : 0) + (a.san.includes('+') ? 8 : 0)));
        for (let i = 0; i < replies.length; i++) {
          const rep = replies[i];
          game.move(rep);
          let rScore = evaluateBoard(game);
          if (game.isCheckmate()) {
            rScore = -90000;
          } else if (game.isDraw()) {
            rScore = -120;
          } else {
            if (game.inCheck()) rScore -= 48;
            // Detect whether White's reply leaves a tactical counter-capture for Black
            const blackCounter = game.moves({ verbose: true }).filter((bm) => bm.captured || bm.san.includes('+'));
            if (blackCounter.length > 0 && blackCounter.length <= 8) {
              let bestCounter = rScore;
              for (const bc of blackCounter) {
                game.move(bc);
                const cVal = game.isCheckmate() ? 88000 : evaluateBoard(game);
                if (cVal > bestCounter) bestCounter = cVal;
                game.undo();
              }
              rScore = rScore * 0.65 + bestCounter * 0.35;
            }
          }
          if (rScore < worstReply) worstReply = rScore;
          game.undo();
        }
        score = worstReply + tacticalBonus;
      } else {
        score += tacticalBonus;
      }
    }
    game.undo();
    scoredMoves.push({ m, score });
  }

  scoredMoves.sort((a, b) => b.score - a.score);
  const topScore = scoredMoves[0].score;
  // Pick dynamically among near-optimal top moves (within 18 cp) for fresh variety without blundering
  const nearTop = scoredMoves.filter((x) => topScore - x.score <= 18);
  const pickPool = topScore > 50000 ? [scoredMoves[0]] : nearTop.slice(0, 3);
  return pickPool[Math.floor(Math.random() * pickPool.length)].m;
}

interface ChessGameProps {
  playerName: string;
  includeBot: boolean;
  difficulty: BotDifficulty;
  betAmount?: number;
  isTournament?: boolean;
  exitRequestCount?: number;
  onExit: () => void;
}

interface SlidingAnim {
  piece: PieceSymbol;
  color: Color;
  from: Square;
  to: Square;
  currentSq: Square;
  stepMs: number;
}

export function ChessGame({
  playerName,
  includeBot,
  difficulty,
  betAmount = 0,
  isTournament = false,
  exitRequestCount = 0,
  onExit,
}: ChessGameProps) {
  const { recordMatchOutcome, pushToast } = useApp();
  const chessRef = useRef<Chess>(new Chess());
  const startedAtRef = useRef<number>(Date.now());
  const recordedRef = useRef<boolean>(false);
  const animTimerRef = useRef<number | null>(null);
  const botTimerRef = useRef<number | null>(null);

  const [fen, setFen] = useState(() => chessRef.current.fen());
  const [selectedSq, setSelectedSq] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [capturedByWhite, setCapturedByWhite] = useState<PieceSymbol[]>([]);
  const [capturedByBlack, setCapturedByBlack] = useState<PieceSymbol[]>([]);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string>('');
  const [winner, setWinner] = useState<'w' | 'b' | 'draw' | null>(null);
  const [slidingAnim, setSlidingAnim] = useState<SlidingAnim | null>(null);

  // Start ambient background music while playing
  useEffect(() => {
    soundEngine.startMusic();
    return () => {
      soundEngine.stopMusic();
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, []);

  const lastExitReqRef = useRef(exitRequestCount);
  useEffect(() => {
    if (exitRequestCount !== lastExitReqRef.current) {
      lastExitReqRef.current = exitRequestCount;
      setExitModalOpen(true);
    }
  }, [exitRequestCount]);

  const game = chessRef.current;
  const turn: Color = game.turn();
  const inCheck = game.inCheck();

  const kingInCheckSq = useMemo<Square | null>(() => {
    if (!inCheck) return null;
    const b = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}` as Square;
        }
      }
    }
    return null;
  }, [fen, inCheck, turn, game]);

  const finishGameIfOver = useCallback(() => {
    const g = chessRef.current;
    if (!g.isGameOver()) {
      setStatusBanner(g.inCheck() ? (g.turn() === 'w' ? `${playerName} is in Check!` : 'Black is in Check!') : '');
      return false;
    }

    let result: 'w' | 'b' | 'draw' = 'draw';
    if (g.isCheckmate()) {
      result = g.turn() === 'w' ? 'b' : 'w';
    }
    setWinner(result);

    if (result === 'w') {
      soundEngine.victory();
      setStatusBanner(`Checkmate! ${playerName} Wins!`);
    } else if (result === 'b') {
      soundEngine.tokenCapture();
      setStatusBanner(includeBot ? 'Checkmate! Computer Wins!' : 'Checkmate! Friend (Black) Wins!');
    } else {
      setStatusBanner('Match Draw!');
    }

    if (!recordedRef.current) {
      recordedRef.current = true;
      const durationSec = Math.max(5, Math.floor((Date.now() - startedAtRef.current) / 1000));
      const outcome: 'win' | 'loss' | 'draw' = result === 'w' ? 'win' : result === 'b' ? 'loss' : 'draw';
      const potOverride = betAmount > 0 ? (outcome === 'win' ? betAmount * 2 : outcome === 'draw' ? betAmount : 0) : undefined;

      recordMatchOutcome({
        mode: isTournament ? 'tournament' : 'classic',
        theme: 'obsidian',
        outcome,
        winnerName: result === 'w' ? playerName : result === 'b' ? (includeBot ? 'Computer' : 'Friend (Black)') : 'Draw',
        playerNames: [playerName, includeBot ? 'Computer' : 'Friend'],
        captures: capturedByWhite.length,
        trapsTriggered: 0,
        durationSec,
        replay: g.history({ verbose: true }).slice(-30).map((m, i) => ({
          turn: i + 1,
          player: m.color === 'w' ? playerName : includeBot ? 'Computer' : 'Friend',
          color: m.color === 'w' ? 'white' : 'black',
          roll: 0,
          action: `${m.san}`,
        })),
        potRewardOverride: potOverride,
      });
    }
    return true;
  }, [betAmount, capturedByWhite.length, includeBot, isTournament, playerName, recordMatchOutcome]);

  /**
   * Moves a piece box-by-box (~0.50s feel) with sound on every square before finalizing.
   */
  const animateAndApplyMove = useCallback(
    (from: Square, to: Square, promotion: PieceSymbol = 'q') => {
      const g = chessRef.current;
      const movingPiece = g.get(from);
      if (!movingPiece) return false;

      // Clear selection immediately so interaction locks during slide
      setSelectedSq(null);
      setLegalTargets([]);
      setPendingPromo(null);

      const path = buildSquarePath(from, to, movingPiece.type);
      // Smooth exact 0.30 sec (300ms) per box step with crisp wooden tap sound
      const stepMs = 300;

      let idx = 0;
      setSlidingAnim({
        piece: movingPiece.type,
        color: movingPiece.color,
        from,
        to,
        currentSq: path[0],
        stepMs,
      });
      soundEngine.chessBoxStep();

      const advanceStep = () => {
        idx += 1;
        if (idx < path.length) {
          setSlidingAnim({
            piece: movingPiece.type,
            color: movingPiece.color,
            from,
            to,
            currentSq: path[idx],
            stepMs,
          });
          soundEngine.chessBoxStep();
          animTimerRef.current = window.setTimeout(advanceStep, stepMs);
        } else {
          // Commit the legal move into chess.js once arrived on target square
          try {
            const move = g.move({ from, to, promotion });
            if (move) {
              if (move.captured) {
                soundEngine.tokenCapture();
                if (move.color === 'w') setCapturedByWhite((prev) => [...prev, move.captured!]);
                else setCapturedByBlack((prev) => [...prev, move.captured!]);
              }
              setLastMove({ from: move.from, to: move.to });
              setFen(g.fen());
              setSlidingAnim(null);
              finishGameIfOver();
            } else {
              setSlidingAnim(null);
            }
          } catch {
            setSlidingAnim(null);
          }
        }
      };

      animTimerRef.current = window.setTimeout(advanceStep, stepMs);
      return true;
    },
    [finishGameIfOver]
  );

  // Computer Bot turn with realistic 2 to 4 seconds thinking delay
  useEffect(() => {
    if (!includeBot || winner || turn !== 'b' || slidingAnim) return;
    setBotThinking(true);
    const thinkMs = 2000 + Math.floor(Math.random() * 2000); // 2 to 4 sec real thinking
    botTimerRef.current = window.setTimeout(() => {
      const isBetMatch = isTournament && betAmount > 0;
      const move = pickBotMove(chessRef.current, difficulty, isBetMatch);
      setBotThinking(false);
      if (move) {
        animateAndApplyMove(move.from, move.to, (move.promotion as PieceSymbol) || 'q');
      }
    }, thinkMs);
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, [animateAndApplyMove, betAmount, difficulty, fen, includeBot, isTournament, slidingAnim, turn, winner]);

  const handleSquareClick = (sq: Square) => {
    if (winner || botThinking || pendingPromo || slidingAnim) return;
    if (includeBot && turn === 'b') return;

    const g = chessRef.current;
    if (selectedSq && legalTargets.includes(sq)) {
      const piece = g.get(selectedSq);
      const isPromo =
        piece &&
        piece.type === 'p' &&
        ((piece.color === 'w' && sq.endsWith('8')) || (piece.color === 'b' && sq.endsWith('1')));
      if (isPromo) {
        setPendingPromo({ from: selectedSq, to: sq });
        return;
      }
      animateAndApplyMove(selectedSq, sq);
      return;
    }

    const piece = g.get(sq);
    if (piece && piece.color === turn) {
      if (selectedSq === sq) {
        setSelectedSq(null);
        setLegalTargets([]);
        return;
      }
      soundEngine.click();
      setSelectedSq(sq);
      const moves = g.moves({ square: sq, verbose: true });
      setLegalTargets(moves.map((m) => m.to));
    } else {
      setSelectedSq(null);
      setLegalTargets([]);
    }
  };

  const handleRestart = () => {
    if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    chessRef.current = new Chess();
    startedAtRef.current = Date.now();
    recordedRef.current = false;
    setSlidingAnim(null);
    setBotThinking(false);
    setFen(chessRef.current.fen());
    setSelectedSq(null);
    setLegalTargets([]);
    setLastMove(null);
    setCapturedByWhite([]);
    setCapturedByBlack([]);
    setPendingPromo(null);
    setWinner(null);
    setStatusBanner('');
    setExitModalOpen(false);
    pushToast('New 3D Chess match started!', 'info');
  };

  const board = game.board();
  const animCoords = slidingAnim ? sqToCoords(slidingAnim.currentSq) : null;

  return (
    <div className="min-h-[82vh] flex flex-col items-center justify-center gap-3 px-1.5 py-2 relative">
      {winner === 'w' && <VictoryCelebrationBackdrop showBurst />}

      {/* Top Match Bar with Sound & Music ON/OFF Toggles */}
      <div className="w-full max-w-[520px] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExitModalOpen(true)}
          aria-label="Back"
          title="Back"
          className="btn-3d-blue w-10 h-10 rounded-xl inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          {betAmount > 0 && (
            <span className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/45 text-amber-300 text-xs font-mono font-bold tabular-nums">
              Pot ₹{formatCoins(betAmount * 2)}
            </span>
          )}
          <AudioControls compact />
        </div>
      </div>

      {/* Black Player Header + Dedicated Captured White Pieces Tray */}
      <div className="w-full max-w-[520px] space-y-1.5">
        <div
          className={`w-full rounded-2xl px-3.5 py-2 flex items-center justify-between gap-3 border transition-all ${
            turn === 'b' && !winner
              ? 'bg-[#2a1c12]/95 border-amber-300 shadow-[0_0_20px_rgba(245,184,46,0.3)]'
              : 'bg-[#17110d]/90 border-amber-400/20'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#55555b] to-[#111114] border border-white/20 flex items-center justify-center shrink-0">
              {includeBot ? <Bot className="w-4 h-4 text-amber-200" /> : <User className="w-4 h-4 text-amber-200" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-display font-bold text-white truncate">
                {includeBot ? `Computer ${isTournament && betAmount > 0 ? '(Very Hard)' : '(Casual)'}` : 'Friend (Black)'}
              </p>
              <p className={`text-[10px] font-semibold ${botThinking ? 'text-amber-300 animate-pulse' : 'text-amber-200/70'}`}>
                {botThinking ? 'Thinking (2–4s)...' : turn === 'b' && !winner ? 'Black Turn' : 'Waiting'}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono text-amber-200/75 uppercase tracking-wider shrink-0">
            Captured: {capturedByBlack.length}
          </span>
        </div>

        {/* Dedicated Wooden Graveyard Tray for Captured White Pieces */}
        <div
          className="w-full min-h-[40px] rounded-xl px-3 py-1.5 flex items-center gap-1 flex-wrap border border-amber-700/45 shadow-[inset_0_3px_8px_rgba(0,0,0,0.65)]"
          style={{
            background: 'linear-gradient(180deg, #21130a 0%, #311d10 100%)',
          }}
        >
          {capturedByBlack.length === 0 ? (
            <span className="text-[10px] text-amber-200/40 italic">Captured White pieces yahan dikhengi</span>
          ) : (
            capturedByBlack.map((p, idx) => (
              <div
                key={`cw-${idx}`}
                title={`Captured ${PIECE_NAMES[p]}`}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-black/35 border border-amber-400/20 flex items-center justify-center"
              >
                <ChessPiece3D type={p} color="w" compact />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Perfect Square 3D Wooden Chess Board (NO Coordinate Numbers/Letters) */}
      <div
        className="w-full max-w-[520px] aspect-square rounded-3xl p-2.5 sm:p-4 relative shadow-[0_28px_70px_rgba(0,0,0,0.88)]"
        style={{
          background:
            'repeating-linear-gradient(90deg, rgba(25,14,8,0.45) 0px, rgba(64,38,20,0.28) 2px, rgba(35,20,10,0.42) 6px, rgba(78,48,26,0.22) 14px), linear-gradient(180deg, #4b2f1c 0%, #2e1b0f 55%, #1d1109 100%)',
          border: '1px solid rgba(205, 164, 116, 0.3)',
        }}
      >
        {/* Outer Beveled Wooden Frame — Square 1:1 with rich 3D slab depth */}
        <div
          className="w-full h-full rounded-xl p-2 sm:p-2.5 relative select-none"
          style={{
            background:
              'repeating-linear-gradient(0deg, rgba(140,94,50,0.16) 0px, rgba(210,165,112,0.14) 2px, rgba(170,122,70,0.12) 4px), linear-gradient(145deg, #d7ae7c 0%, #bc8d58 55%, #9c6e3e 100%)',
            boxShadow:
              '0 10px 0 #5b381e, 0 14px 0 #3a2211, 0 22px 35px rgba(0,0,0,0.75), inset 0 2px 3px rgba(255,244,220,0.55), inset 0 -2px 4px rgba(55,30,12,0.55)',
            border: '2px solid #8a5b32',
          }}
        >
          {/* 8x8 Square Walnut & Honey Woodgrain Grid */}
          <div className="relative grid grid-cols-8 grid-rows-8 w-full h-full border-2 border-[#4d2f18] overflow-hidden shadow-[inset_0_0_10px_rgba(0,0,0,0.6)]">
            {RANKS.map((rank, rIdx) =>
              FILES.map((file, cIdx) => {
                const sq = `${file}${rank}` as Square;
                const piece = board[rIdx][cIdx];
                const isLight = (rIdx + cIdx) % 2 === 0;
                const isSelected = selectedSq === sq;
                const isLegal = legalTargets.includes(sq);
                const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
                const isCheckSq = kingInCheckSq === sq;
                const hideOriginPiece = slidingAnim && slidingAnim.from === sq;

                return (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => handleSquareClick(sq)}
                    aria-label={`Chess square`}
                    className="relative flex items-center justify-center cursor-pointer focus:outline-none overflow-visible"
                    style={{
                      background: isCheckSq
                        ? 'radial-gradient(circle, #ef4444 0%, #991b1b 75%)'
                        : isSelected
                        ? 'radial-gradient(circle, #facc15 0%, #b45309 100%)'
                        : isLight
                        ? 'repeating-linear-gradient(92deg, rgba(160,112,62,0.09) 0px, rgba(255,240,210,0.09) 3px, rgba(175,126,72,0.08) 7px), linear-gradient(135deg, #e5c69c 0%, #cfa472 100%)'
                        : 'repeating-linear-gradient(88deg, rgba(28,14,6,0.22) 0px, rgba(105,64,34,0.12) 4px, rgba(42,22,10,0.18) 8px), linear-gradient(135deg, #6c4022 0%, #4d2b15 100%)',
                      boxShadow: isLast
                        ? 'inset 0 0 0 3px rgba(255,213,79,0.78)'
                        : 'inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.2)',
                    }}
                  >
                    {/* Legal Move Dot or Capture Ring */}
                    {isLegal && !piece && (
                      <span className="w-[28%] h-[28%] rounded-full bg-[#ffd54f]/85 shadow-[0_0_8px_rgba(255,213,79,0.9)] pointer-events-none" />
                    )}
                    {isLegal && piece && (
                      <span className="absolute inset-1 rounded-full border-[3px] border-amber-300/95 shadow-[0_0_10px_rgba(255,213,79,0.8)] pointer-events-none" />
                    )}

                    {/* 3D Staunton Piece */}
                    {piece && !hideOriginPiece && (
                      <ChessPiece3D type={piece.type} color={piece.color} selected={isSelected} />
                    )}
                  </button>
                );
              })
            )}

            {/* Animated Floating Piece Stepping Box-by-Box */}
            {slidingAnim && animCoords && (
              <div
                className="absolute w-[12.5%] h-[12.5%] flex items-center justify-center pointer-events-none z-20"
                style={{
                  left: `${animCoords.c * 12.5}%`,
                  top: `${animCoords.r * 12.5}%`,
                  transition: `left ${slidingAnim.stepMs}ms cubic-bezier(0.22, 0.85, 0.35, 1), top ${slidingAnim.stepMs}ms cubic-bezier(0.22, 0.85, 0.35, 1)`,
                }}
              >
                <ChessPiece3D type={slidingAnim.piece} color={slidingAnim.color} selected />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* White Player Footer + Dedicated Captured Black Pieces Tray */}
      <div className="w-full max-w-[520px] space-y-1.5">
        {/* Dedicated Wooden Graveyard Tray for Captured Black Pieces */}
        <div
          className="w-full min-h-[40px] rounded-xl px-3 py-1.5 flex items-center gap-1 flex-wrap border border-amber-700/45 shadow-[inset_0_3px_8px_rgba(0,0,0,0.65)]"
          style={{
            background: 'linear-gradient(180deg, #21130a 0%, #311d10 100%)',
          }}
        >
          {capturedByWhite.length === 0 ? (
            <span className="text-[10px] text-amber-200/40 italic">Captured Black pieces yahan dikhengi</span>
          ) : (
            capturedByWhite.map((p, idx) => (
              <div
                key={`cb-${idx}`}
                title={`Captured ${PIECE_NAMES[p]}`}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-amber-100/15 border border-amber-300/25 flex items-center justify-center"
              >
                <ChessPiece3D type={p} color="b" compact />
              </div>
            ))
          )}
        </div>

        <div
          className={`w-full rounded-2xl px-3.5 py-2 flex items-center justify-between gap-3 border transition-all ${
            turn === 'w' && !winner
              ? 'bg-[#2a1c12]/95 border-amber-300 shadow-[0_0_20px_rgba(245,184,46,0.3)]'
              : 'bg-[#17110d]/90 border-amber-400/20'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#fff5e2] to-[#a98c62] border border-amber-200/70 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-[#2d1a0d]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-display font-bold text-white truncate">{playerName} (White)</p>
              <p className="text-[10px] text-amber-200/75">
                {statusBanner || (turn === 'w' && !winner ? 'Your Turn' : 'Waiting')}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono text-amber-200/75 uppercase tracking-wider shrink-0">
            Captured: {capturedByWhite.length}
          </span>
        </div>
      </div>

      {/* Pawn Promotion Picker */}
      {pendingPromo && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl p-6 max-w-xs w-full text-center space-y-4 border border-amber-400/45">
            <Crown className="w-7 h-7 text-amber-300 mx-auto" />
            <h2 className="font-display font-bold text-lg text-white">Promote Pawn</h2>
            <div className="grid grid-cols-4 gap-2">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => animateAndApplyMove(pendingPromo.from, pendingPromo.to, sym)}
                  className="rounded-xl bg-black/50 border border-amber-400/35 hover:border-amber-300 p-2 aspect-square flex items-center justify-center cursor-pointer"
                >
                  <ChessPiece3D type={sym} color={turn} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Victory / Checkmate Modal */}
      {winner && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl p-7 max-w-sm w-full text-center space-y-4 border border-amber-400/55 shadow-[0_0_50px_rgba(245,184,46,0.3)]">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#B87C08] flex items-center justify-center">
              <Trophy className="w-8 h-8 text-[#090702]" />
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white">
              {winner === 'w' ? 'Victory!' : winner === 'b' ? 'Defeat' : 'Draw'}
            </h2>
            <p className="text-sm text-amber-200">{statusBanner}</p>
            {betAmount > 0 && winner === 'w' && (
              <p className="font-mono text-lg font-extrabold text-emerald-300">+₹{formatCoins(betAmount * 2)} Won!</p>
            )}
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleRestart}
                className="flex-1 btn-3d-gold py-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex-1 btn-3d-blue py-3 rounded-xl text-xs font-bold cursor-pointer"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quit / Restart Exit Modal */}
      <MatchExitModal
        open={exitModalOpen}
        gameTitle="3D Chess"
        betAmount={betAmount}
        onContinue={() => setExitModalOpen(false)}
        onRestart={handleRestart}
        onQuit={() => {
          setExitModalOpen(false);
          onExit();
        }}
      />
    </div>
  );
}
