import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  Crown,
  Dices,
  Gamepad2,
  Lock,
  Play,
  Share2,
  Trash2,
  Trophy,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCoins } from '../../lib/validation';
import { LudoGame, type LudoLaunchConfig } from '../../game/LudoGame';
import { SnakeLadderGame } from '../../game/SnakeLadderGame';
import { ChessGame } from '../../game/ChessGame';
import { Dice3D } from '../../components/Dice3D';
import { Soldier3D } from '../../components/Soldier3D';
import { OnlineRoomLobby } from '../../components/OnlineRoomLobby';
import {
  getMpSocket,
  leaveOnlineRoom,
  type MpGameMode,
  type MultiplayerRoomSnapshot,
  type SnakeSoldierId,
} from '../../lib/multiplayer';
import type { BotDifficulty, GameModeId, PlayerColor } from '../../types';

const QUICK_BETS = [20, 100, 500, 1000, 5000];
const LOCKED_THEME = 'obsidian' as const;
const COLOR_TO_SOLDIER: Record<PlayerColor, SnakeSoldierId> = {
  red: 'crimson',
  green: 'emerald',
  yellow: 'gold',
  blue: 'royal',
};

function makeRoomCode() {
  return `JL-${Math.floor(1000 + Math.random() * 9000)}`;
}

export function GameModePage() {
  const { mode: rawMode } = useParams<{ mode: string }>();
  const [searchParams] = useSearchParams();
  const { platformSettings, profile, hasAddedFund, hasUnlockedTournament, placeBetCoins, pushToast, setImmersiveMode } = useApp();

  const modeId = (rawMode && rawMode in platformSettings.modes ? rawMode : 'classic') as GameModeId;
  const modeCfg = platformSettings.modes[modeId];

  const paramKind = searchParams.get('kind') === 'friends' ? 'friends' : 'bot';
  const paramBet = Number(searchParams.get('bet') || '0');
  const paramPlayers = Number(searchParams.get('players') || '0');
  const paramRoom = searchParams.get('room') || '';

  const [stage, setStage] = useState<'SETUP' | 'LOADING' | 'PLAYING'>('SETUP');
  const [selectedGame, setSelectedGame] = useState<'ludo' | 'snake-ladder' | 'chess'>(
    modeId === 'snake-ladder' ? 'snake-ladder' : 'ludo'
  );
  const [difficulty, setDifficulty] = useState<BotDifficulty>(
    modeId === 'tournament' ? 'grandmaster' : 'balanced'
  );
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(
    paramPlayers === 2 || paramPlayers === 3 || paramPlayers === 4
      ? (paramPlayers as 2 | 3 | 4)
      : modeId === 'tournament'
      ? 2
      : 4
  );
  const [tournamentKind, setTournamentKind] = useState<'bot' | 'friends'>(
    modeId === 'tournament' ? paramKind : 'bot'
  );
  const [betInput, setBetInput] = useState<string>(paramBet >= 20 ? String(Math.floor(paramBet)) : '100');
  const [snakeWithBot, setSnakeWithBot] = useState(true);
  const [snakeLocalPlayers, setSnakeLocalPlayers] = useState<2 | 3 | 4>(2);
  const [chessWithBot, setChessWithBot] = useState(true);
  const [lockedBet, setLockedBet] = useState<number>(0);
  const [exitRequestCount, setExitRequestCount] = useState<number>(0);
  const [playScope, setPlayScope] = useState<'local' | 'online'>(
    searchParams.get('mp') === '1' || Boolean(searchParams.get('room')) ? 'online' : 'local'
  );
  const [onlineRoom, setOnlineRoom] = useState<MultiplayerRoomSnapshot | null>(null);
  const deductedMatchKeyRef = React.useRef<string>('');

  // Friend Bet Room state
  const [roomCode, setRoomCode] = useState<string>(() => paramRoom.toUpperCase() || makeRoomCode());
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [friendNameInput, setFriendNameInput] = useState('');

  const [seats, setSeats] = useState<{ color: PlayerColor; name: string; isBot: boolean; teamId: 'A' | 'B' }[]>([
    { color: 'red', name: profile.displayName || 'You', isBot: false, teamId: 'A' },
    { color: 'green', name: modeId === 'team' ? 'Vicky' : 'Friend 2', isBot: modeId !== 'team' && modeId !== 'tournament', teamId: 'B' },
    {
      color: 'yellow',
      name: modeId === 'team' ? 'Partner' : modeId === 'tournament' ? 'Friend 2' : 'Nova',
      isBot: modeId !== 'team' && modeId !== 'tournament',
      teamId: 'A',
    },
    { color: 'blue', name: modeId === 'team' ? 'Katrina' : 'Friend 4', isBot: modeId !== 'team' && modeId !== 'tournament', teamId: 'B' },
  ]);

  // Reset selected game when switching top-level mode
  useEffect(() => {
    setSelectedGame(modeId === 'snake-ladder' ? 'snake-ladder' : 'ludo');
  }, [modeId]);

  // Sync URL query params when navigated from banners/invites
  useEffect(() => {
    if (modeId !== 'tournament') return;
    if (searchParams.get('kind') === 'friends') setTournamentKind('friends');
    const b = Number(searchParams.get('bet') || '0');
    if (b >= 20) setBetInput(String(Math.floor(b)));
    const p = Number(searchParams.get('players') || '0');
    if (p === 2 || p === 3 || p === 4) setPlayerCount(p as 2 | 3 | 4);
    const r = searchParams.get('room');
    if (r) setRoomCode(r.toUpperCase().slice(0, 12));
  }, [modeId, searchParams]);

  // Keep player's own name updated in Seat 0
  useEffect(() => {
    setSeats((prev) =>
      prev.map((s, idx) => (idx === 0 && profile.displayName ? { ...s, name: profile.displayName } : s))
    );
  }, [profile.displayName]);

  // Hide top header, sidebar, and bottom taskbar automatically when match starts
  useEffect(() => {
    setImmersiveMode(stage === 'LOADING' || stage === 'PLAYING');
    return () => setImmersiveMode(false);
  }, [setImmersiveMode, stage]);

  // Intercept browser/device Back while playing so the Quit / Restart modal opens first
  useEffect(() => {
    if (stage !== 'PLAYING') return;
    const handlePopState = () => {
      window.history.pushState({ jlStage: 'playing' }, '');
      setExitRequestCount((c) => c + 1);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [stage]);

  // Subscribe to real-time Socket.IO multiplayer room updates & simultaneous start
  useEffect(() => {
    if (!onlineRoom) return;
    const socket = getMpSocket();

    const handleRoomUpdate = (snapshot: MultiplayerRoomSnapshot) => {
      if (!snapshot || snapshot.code !== onlineRoom.code) return;
      setOnlineRoom(snapshot);
    };

    const handleRoomRegenerated = (payload: { oldCode?: string; room?: MultiplayerRoomSnapshot }) => {
      if (!payload?.room || payload.oldCode !== onlineRoom.code) return;
      setOnlineRoom(payload.room);
      pushToast(`Naya Invitation Code: ${payload.room.code} (10:00 timer reset)!`, 'info');
    };

    const handleRoomStarted = async (snapshot: MultiplayerRoomSnapshot) => {
      if (!snapshot || snapshot.code !== onlineRoom.code) return;
      setOnlineRoom(snapshot);
      // Online Friend rooms are strictly free — no bet deduction
      setLockedBet(0);
      setStage('LOADING');
      window.setTimeout(() => {
        window.history.pushState({ jlStage: 'playing' }, '');
        setStage('PLAYING');
      }, 420);
    };

    const handleKicked = (payload: { code?: string }) => {
      if (payload?.code === onlineRoom.code) {
        pushToast('Host ne aapko room se remove kar diya.', 'warning');
        setOnlineRoom(null);
        setStage('SETUP');
      }
    };

    const handleClosed = (payload: { code?: string; reason?: string }) => {
      if (payload?.code === onlineRoom.code) {
        pushToast(payload.reason || 'Room closed by Admin.', 'warning');
        setOnlineRoom(null);
        setStage('SETUP');
      }
    };

    socket.on('room:update', handleRoomUpdate);
    socket.on('room:regenerated', handleRoomRegenerated);
    socket.on('room:started', handleRoomStarted);
    socket.on('room:kicked', handleKicked);
    socket.on('room:closed', handleClosed);
    return () => {
      socket.off('room:update', handleRoomUpdate);
      socket.off('room:regenerated', handleRoomRegenerated);
      socket.off('room:started', handleRoomStarted);
      socket.off('room:kicked', handleKicked);
      socket.off('room:closed', handleClosed);
    };
  }, [onlineRoom, placeBetCoins, pushToast]);

  const handleBackFromGame = useCallback(() => {
    setExitRequestCount(0);
    setStage('SETUP');
    if (onlineRoom) {
      leaveOnlineRoom(onlineRoom.code);
      setOnlineRoom(null);
    }
    if (window.history.state && window.history.state.jlStage === 'playing') {
      window.history.replaceState(null, '');
    }
  }, [onlineRoom]);

  const parsedTournamentBet = Math.max(0, Math.floor(Number(betInput) || 0));
  const activeGame: 'ludo' | 'snake-ladder' | 'chess' =
    modeId === 'snake-ladder'
      ? 'snake-ladder'
      : modeId === 'classic' || modeId === 'tournament'
      ? selectedGame
      : 'ludo';
  const showGamePicker = modeId === 'classic' || modeId === 'tournament';
  const isTournamentBotBet = modeId === 'tournament' && playScope === 'local' && tournamentKind === 'bot';

  const selectedSeatIndices = useMemo(() => {
    if (modeId === 'team' || playerCount === 4) return [0, 1, 2, 3];
    if (playerCount === 3) return [0, 1, 2];
    return [0, 2];
  }, [modeId, playerCount]);

  const isTournamentFriends = modeId === 'tournament' && tournamentKind === 'friends';

  const activeLaunchConfig = useMemo<LudoLaunchConfig>(() => {
    if (onlineRoom && onlineRoom.mode !== 'snake-ladder') {
      return {
        mode: onlineRoom.mode,
        theme: LOCKED_THEME,
        difficulty,
        betAmount: 0,
        isCustomBet: false,
        roomCode: onlineRoom.code,
        players: onlineRoom.players.map((p) => ({
          color: p.color,
          name: p.name,
          isBot: p.isBot,
          teamId: p.teamId,
        })),
      };
    }
    const chosen = selectedSeatIndices.map((i) => seats[i]);
    const isHardLocked = modeId === 'tournament' && tournamentKind === 'bot';
    return {
      mode: modeId,
      theme: LOCKED_THEME,
      difficulty: isHardLocked ? 'grandmaster' : difficulty,
      betAmount: isHardLocked ? lockedBet : 0,
      isCustomBet: false,
      roomCode,
      players: chosen.map((s, idx) => ({
        color: s.color,
        name: isHardLocked
          ? idx === 0
            ? profile.displayName || 'You'
            : chosen.length === 2
            ? 'Computer'
            : `Computer ${idx}`
          : s.name.trim() || `Friend ${idx + 1}`,
        isBot: isHardLocked ? idx !== 0 : isTournamentFriends ? false : s.isBot,
        teamId: modeId === 'team' ? (s.color === 'red' || s.color === 'yellow' ? 'A' : 'B') : undefined,
      })),
    };
  }, [difficulty, isTournamentFriends, lockedBet, modeId, onlineRoom, profile.displayName, roomCode, seats, selectedSeatIndices, tournamentKind]);

  const roomInviteUrl = useMemo(() => {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    return `${base}/play/tournament?kind=friends&room=${encodeURIComponent(roomCode)}&players=${playerCount}`;
  }, [playerCount, roomCode]);

  const handleCopyRoomInvite = () => {
    const text = `Join my ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ friend match! Room: ${roomCode} (${playerCount} Players · Free)\n${roomInviteUrl}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedRoom(true);
    pushToast(`Room ${roomCode} invite copied!`, 'success');
    window.setTimeout(() => setCopiedRoom(false), 1800);
  };

  const whatsappShareUrl = useMemo(() => {
    const text = `Join my ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Friend Room (Free Match)!\nRoom Code: ${roomCode}\nPlayers: ${playerCount}\n${roomInviteUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [playerCount, roomCode, roomInviteUrl]);

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinRoomInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (cleaned.length < 4) {
      pushToast('Enter a valid Room Code (e.g. JL-4829).', 'warning');
      return;
    }
    setRoomCode(cleaned);
    setJoinRoomInput('');
    pushToast(`Joined Friend Room ${cleaned}! Add friends below & start.`, 'success');
  };

  const handleAddFriendSeat = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = friendNameInput.trim().slice(0, 24);
    if (cleanName.length < 1) {
      pushToast('Enter your friend’s name to add them.', 'warning');
      return;
    }
    if (playerCount < 4) {
      const nextCount = (playerCount + 1) as 2 | 3 | 4;
      const targetSeatIdx = nextCount === 3 ? 1 : 3;
      setSeats((prev) =>
        prev.map((s, i) => (i === targetSeatIdx ? { ...s, name: cleanName, isBot: false } : s))
      );
      setPlayerCount(nextCount);
      setFriendNameInput('');
      pushToast(`${cleanName} added (${nextCount} Players · Free Match)!`, 'success');
    } else {
      // Already 4 players — replace next open friend slot (Seat 2, 1, or 3)
      setSeats((prev) => prev.map((s, i) => (i === 3 ? { ...s, name: cleanName, isBot: false } : s)));
      setFriendNameInput('');
      pushToast(`Updated Friend 4 to ${cleanName}.`, 'info');
    }
  };

  const handleRemoveFriendSeat = (seatIdx: number) => {
    if (playerCount <= 2 || seatIdx === 0) return;
    setPlayerCount((prev) => Math.max(2, prev - 1) as 2 | 3 | 4);
    pushToast('Removed seat from Friend Room.', 'info');
  };

  if (!modeCfg.enabled) {
    return (
      <div className="glass-panel rounded-3xl max-w-lg mx-auto p-10 text-center">
        <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto mb-3" />
        <h1 className="text-xl font-display font-bold text-white mb-2">{modeCfg.name} is temporarily paused</h1>
        <p className="text-sm text-slate-300 mb-6">This mode is currently turned off in Admin Game Mode Controls.</p>
        <Link to="/play" className="btn-3d-blue px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex">
          Browse Active Modes
        </Link>
      </div>
    );
  }

  if (modeId === 'tournament' && stage === 'SETUP' && !hasUnlockedTournament) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <div className="glass-panel rounded-3xl p-8 text-center space-y-5 border border-amber-400/45 shadow-[0_0_40px_rgba(245,184,46,0.2)]">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#B87C08] flex items-center justify-center shadow-[0_0_26px_rgba(255,213,79,0.45)]">
            <Lock className="w-8 h-8 text-[#090702]" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-display font-extrabold text-white">Tournament Mode Locked</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Tournament Mode open karne ke liye apna <strong className="text-amber-300">first recharge</strong> karein. Ek recharge ke baad Tournament Mode <strong className="text-emerald-300">permanently unlock</strong> ho jayega — jab tak account mein balance ho tab tak khel sakte hain!
            </p>
            <p className="font-mono text-sm font-bold text-amber-300 pt-1">
              Current Balance: ₹{formatCoins(profile.coinBalance)}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <Link
              to="/profile?tab=wallet&amount=300"
              className="btn-3d-gold px-6 py-3 rounded-xl text-sm font-display font-extrabold inline-flex items-center justify-center gap-2"
            >
              <Coins className="w-4 h-4" />
              Recharge Now &amp; Unlock
            </Link>
            <Link
              to="/play/classic"
              className="btn-3d-blue px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Play Classic (Free)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleStart = async () => {
    // Strictly allow betting ONLY in Tournament Mode vs Computer Bot
    // Bonus balance is allowed! Min bet is ₹1 when balance < ₹20, else ₹20.
    if (isTournamentBotBet) {
      if (!hasUnlockedTournament) {
        pushToast('Tournament Mode unlock karne ke liye pehle apna first recharge karein.', 'warning');
        return;
      }
      if (profile.coinBalance < 1) {
        pushToast('Balance ₹0 hai! Khelne ke liye Add Fund karein.', 'error');
        return;
      }
      const minBetAllowed = profile.coinBalance < 20 ? 1 : 20;
      if (parsedTournamentBet < minBetAllowed) {
        pushToast(
          minBetAllowed === 1
            ? 'Minimum bet ₹1 hai (jab balance ₹20 se kam ho).'
            : 'Minimum bet ₹20 hona zaroori hai (jab balance ₹20 ya usse zyada ho).',
          'warning'
        );
        return;
      }
      if (parsedTournamentBet > profile.coinBalance) {
        pushToast(`Insufficient balance. You have ₹${formatCoins(profile.coinBalance)}.`, 'error');
        return;
      }
      const gameLabel = activeGame === 'chess' ? '3D Chess' : activeGame === 'snake-ladder' ? 'Snake & Ladder' : 'Ludo';
      const ok = await placeBetCoins(
        parsedTournamentBet,
        `Tournament ${gameLabel} vs Computer (₹${formatCoins(parsedTournamentBet)})`
      );
      if (!ok) return;
      setLockedBet(parsedTournamentBet);
    } else {
      setLockedBet(0);
    }

    setStage('LOADING');
    window.setTimeout(() => {
      window.history.pushState({ jlStage: 'playing' }, '');
      setStage('PLAYING');
    }, 480);
  };

  if (stage === 'LOADING') {
    const gameTitle = activeGame === 'chess' ? '3D Chess' : activeGame === 'snake-ladder' ? 'Snake & Ladder' : 'Ludo';
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center text-center gap-5">
        <Dice3D value={6} rolling activeGlow size="lg" />
        <div>
          <h2 className="text-xl font-display font-bold text-white">Preparing {gameTitle}</h2>
          <p className="text-xs text-amber-200/75 mt-1">
            {lockedBet > 0
              ? `Pot locked: ₹${formatCoins(lockedBet * (activeGame === 'chess' ? 2 : activeGame === 'snake-ladder' ? (modeId === 'tournament' ? 2 : snakeLocalPlayers) : activeLaunchConfig.players.length))}`
              : 'Free Match · Black & Gold Table'}
          </p>
        </div>
      </div>
    );
  }

  if (stage === 'PLAYING') {
    if (activeGame === 'chess') {
      return (
        <ChessGame
          playerName={profile.displayName || 'You'}
          includeBot={modeId === 'tournament' ? tournamentKind === 'bot' : chessWithBot}
          difficulty={modeId === 'tournament' && tournamentKind === 'bot' ? 'grandmaster' : difficulty}
          betAmount={lockedBet}
          isTournament={modeId === 'tournament'}
          exitRequestCount={exitRequestCount}
          onExit={handleBackFromGame}
        />
      );
    }
    if (activeGame === 'snake-ladder') {
      return (
        <SnakeLadderGame
          playerName={profile.displayName || 'You'}
          includeBot={modeId === 'tournament' ? tournamentKind === 'bot' : snakeWithBot}
          playerCount={modeId === 'tournament' && tournamentKind === 'bot' ? 2 : snakeLocalPlayers}
          difficulty={modeId === 'tournament' && tournamentKind === 'bot' ? 'grandmaster' : difficulty}
          betAmount={lockedBet}
          isTournament={modeId === 'tournament'}
          roomCode={onlineRoom?.code || roomCode}
          onlineRoom={onlineRoom && onlineRoom.mode === 'snake-ladder' ? onlineRoom : null}
          exitRequestCount={exitRequestCount}
          onExit={handleBackFromGame}
        />
      );
    }
    return (
      <LudoGame
        config={activeLaunchConfig}
        onlineRoom={onlineRoom && onlineRoom.mode !== 'snake-ladder' ? onlineRoom : null}
        exitRequestCount={exitRequestCount}
        onExit={handleBackFromGame}
      />
    );
  }

  const effectivePlayersCount =
    activeGame === 'chess'
      ? 2
      : activeGame === 'snake-ladder'
      ? modeId === 'tournament' && tournamentKind === 'bot'
        ? 2
        : snakeLocalPlayers
      : selectedSeatIndices.length;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-end gap-3">
        <div className="flex items-center gap-2.5">
          <Link
            to="/rewards?tab=rules"
            className="text-xs font-semibold text-amber-300/85 hover:text-amber-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Rules
          </Link>
          <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-300 text-xs font-mono font-bold tabular-nums">
            <Coins className="w-3.5 h-3.5" />
            ₹{formatCoins(profile.coinBalance)}
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-amber-400/15">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white">{modeCfg.name}</h1>
            <p className="text-sm text-slate-300 mt-1.5 max-w-2xl">{modeCfg.description}</p>
          </div>
          {modeId === 'tournament' && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-400/40 p-3.5 text-center shrink-0">
              <Trophy className="w-6 h-6 text-amber-300 mx-auto mb-1" />
              <p className="text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                {tournamentKind === 'bot' ? 'Very Hard AI · Bet ON' : `Free w/ Friends`}
              </p>
              <p className="text-xs font-mono text-amber-300 tabular-nums">
                {tournamentKind === 'bot' ? `Pot ×${effectivePlayersCount}` : 'No Bet'}
              </p>
            </div>
          )}
        </div>

        {/* Game Picker (Classic & Tournament): Ludo, Snake & Ladder, 3D Chess */}
        {showGamePicker && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-amber-200/85">Select Game</p>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'ludo', label: 'Ludo', sub: '2-4 Players', icon: Gamepad2 },
                  { id: 'snake-ladder', label: 'Snake & Ladder', sub: '3D Snakes', icon: Dices },
                  { id: 'chess', label: '3D Chess', sub: 'Wood Board', icon: Crown },
                ] as const
              ).map((g) => {
                const Icon = g.icon;
                const active = activeGame === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGame(g.id);
                      if (g.id === 'chess' && playScope === 'online') {
                        if (onlineRoom) {
                          leaveOnlineRoom(onlineRoom.code);
                          setOnlineRoom(null);
                        }
                        setPlayScope('local');
                      }
                    }}
                    className={`rounded-2xl p-3 sm:p-3.5 border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      active
                        ? 'bg-gradient-to-b from-amber-400/25 to-amber-600/15 border-amber-300 shadow-[0_0_20px_rgba(245,184,46,0.28)]'
                        : 'bg-black/40 border-white/10 hover:border-amber-400/40'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'text-amber-300' : 'text-slate-300'}`} />
                    <span className="text-xs sm:text-sm font-display font-bold text-white leading-tight">
                      {g.label}
                    </span>
                    <span className="text-[10px] text-amber-200/70">{g.sub}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Local / Computer vs Online Multiplayer (Hidden for 3D Chess since Chess is 2P local/bot) */}
        {activeGame !== 'chess' && (
          <div className="grid grid-cols-2 gap-2.5 p-1.5 rounded-2xl bg-[#09080e] border border-amber-400/25">
            <button
              type="button"
              onClick={() => {
                if (onlineRoom) {
                  leaveOnlineRoom(onlineRoom.code);
                  setOnlineRoom(null);
                }
                setPlayScope('local');
              }}
              className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
                playScope === 'local'
                  ? 'btn-3d-blue'
                  : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04]'
              }`}
            >
              <Bot className="w-4 h-4" />
              Local / Computer
            </button>
            <button
              type="button"
              onClick={() => setPlayScope('online')}
              className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
                playScope === 'online'
                  ? 'btn-3d-gold'
                  : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04]'
              }`}
            >
              <Users className="w-4 h-4" />
              Online Team Code (4P)
            </button>
          </div>
        )}

        {/* REAL-TIME ONLINE MULTIPLAYER LOBBY (Free Match — No Bet) */}
        {playScope === 'online' && activeGame !== 'chess' && (
          <OnlineRoomLobby
            mode={(activeGame === 'snake-ladder' ? 'snake-ladder' : modeId === 'team' ? 'team' : modeId === 'tournament' ? 'tournament' : 'classic') as MpGameMode}
            modeTitle={activeGame === 'snake-ladder' ? 'Snake & Ladder' : modeCfg.name}
            initialJoinCode={paramRoom}
            defaultBet={0}
            maxBalance={profile.coinBalance}
            room={onlineRoom}
            onRoomChange={setOnlineRoom}
          />
        )}

        {/* Tournament Opponent (Computer / Friend) & Coin Bet */}
        {playScope === 'local' && modeId === 'tournament' && (
          <div className="rounded-2xl bg-[#0a090d]/90 border border-amber-400/35 p-5 space-y-5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTournamentKind('bot')}
                className={`py-3 px-4 rounded-xl text-sm font-display font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  tournamentKind === 'bot'
                    ? 'btn-3d-gold'
                    : 'bg-white/[0.04] border border-white/10 text-slate-300 hover:border-amber-400/40'
                }`}
              >
                <Bot className="w-4 h-4" />
                Computer
              </button>
              <button
                type="button"
                onClick={() => setTournamentKind('friends')}
                className={`py-3 px-4 rounded-xl text-sm font-display font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  tournamentKind === 'friends'
                    ? 'btn-3d-gold'
                    : 'bg-white/[0.04] border border-white/10 text-slate-300 hover:border-amber-400/40'
                }`}
              >
                <Users className="w-4 h-4" />
                Friend
              </button>
            </div>

            {/* Friend Bet Room: Create / Share Code / Join / Add 2-4 Friends */}
            {tournamentKind === 'friends' && (
              <div className="space-y-4 pt-3 border-t border-amber-400/15">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Shareable Room Code */}
                  <div className="rounded-xl bg-black/45 border border-amber-400/25 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/80">
                        Your Room Code
                      </span>
                      <button
                        type="button"
                        onClick={() => setRoomCode(makeRoomCode())}
                        className="text-[11px] text-slate-400 hover:text-amber-200 cursor-pointer"
                      >
                        New Code
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-2xl font-extrabold tracking-widest text-amber-300">
                        {roomCode}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCopyRoomInvite}
                          className="p-2 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 cursor-pointer"
                          aria-label="Copy room invite"
                        >
                          {copiedRoom ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                        <a
                          href={whatsappShareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Join with Friend's Code */}
                  <form onSubmit={handleJoinRoom} className="rounded-xl bg-black/45 border border-white/10 p-4 space-y-2.5">
                    <label htmlFor="join-room-input" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Join Friend’s Room Code
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="join-room-input"
                        type="text"
                        value={joinRoomInput}
                        onChange={(e) => setJoinRoomInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                        maxLength={12}
                        placeholder="e.g. JL-4829"
                        className="flex-1 min-w-0 bg-black/60 border border-white/15 focus:border-amber-400 rounded-xl px-3 py-2 font-mono text-sm text-white outline-none"
                      />
                      <button
                        type="submit"
                        className="btn-3d-blue px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Join
                      </button>
                    </div>
                  </form>
                </div>

                {/* Add Friend Form */}
                <form onSubmit={handleAddFriendSeat} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={friendNameInput}
                    onChange={(e) => setFriendNameInput(e.target.value)}
                    maxLength={24}
                    placeholder={
                      playerCount < 4
                        ? `Add Friend #${playerCount + 1} name to join this free match`
                        : 'Replace Friend 4 name'
                    }
                    className="flex-1 bg-black/50 border border-amber-400/25 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                  />
                  <button
                    type="submit"
                    className="btn-3d-emerald px-5 py-2.5 rounded-xl text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Add Friend
                  </button>
                </form>
              </div>
            )}

            {/* Bet Amount ONLY visible when playing Tournament vs Computer Bot */}
            {tournamentKind === 'bot' ? (() => {
              const minBetAllowed = profile.coinBalance > 0 && profile.coinBalance < 20 ? 1 : 20;
              const quickPills = profile.coinBalance > 0 && profile.coinBalance < 20
                ? [1, 5, 10, 15].filter((v) => v <= profile.coinBalance)
                : QUICK_BETS;
              return (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="tournament-bet" className="text-xs font-semibold text-amber-200">
                    Bet Amount vs Computer (Min ₹{minBetAllowed} · Bonus allowed)
                  </label>
                  <span className="font-mono text-xs text-amber-300 tabular-nums">
                    Winner Pot: ₹{formatCoins(parsedTournamentBet * effectivePlayersCount)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {quickPills.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={amt > profile.coinBalance}
                      onClick={() => setBetInput(String(amt))}
                      className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        parsedTournamentBet === amt
                          ? 'bg-amber-400 text-black border-amber-300'
                          : 'bg-white/[0.05] border-amber-400/20 text-amber-200 hover:border-amber-400/60'
                      }`}
                    >
                      ₹{formatCoins(amt)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setBetInput(String(Math.max(minBetAllowed, profile.coinBalance)))}
                    className="px-3 py-1.5 rounded-lg font-mono text-xs font-bold border bg-white/[0.05] border-amber-400/35 text-amber-300 hover:bg-amber-400/15 cursor-pointer"
                  >
                    MAX
                  </button>
                </div>
                <input
                  id="tournament-bet"
                  type="number"
                  min={minBetAllowed}
                  step={1}
                  value={betInput}
                  onChange={(e) => setBetInput(e.target.value)}
                  className="w-full rounded-xl bg-black/50 border border-amber-400/35 focus:border-amber-300 px-4 py-2.5 font-mono text-base font-bold text-amber-200 outline-none"
                  placeholder={`Enter bet amount (min ₹${minBetAllowed})`}
                />
                <p className="text-[11px] text-amber-200/70">
                  {profile.coinBalance < 20
                    ? 'Balance ₹20 se kam hai — aap ₹1 se lekar poore balance tak bet laga sakte hain.'
                    : 'Balance ₹20 ya zyada hone par minimum bet ₹20 zaroori hai.'}
                </p>
              </div>
              );
            })() : (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 px-4 py-3 text-xs text-emerald-200 font-medium">
                Friend Match bilkul <strong className="text-emerald-300">Free</strong> hai — bet option sirf Computer Bot ke saath khelne par milta hai.
              </div>
            )}
          </div>
        )}

        {/* Settings Grid (Shown in Local / Computer mode) */}
        {playScope === 'local' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            {/* Player Count: 2, 3, or 4 Players (Ludo only) */}
            {activeGame === 'ludo' && modeId !== 'team' && (
              <div>
                <label className="block text-xs font-semibold text-amber-200/85 mb-2">
                  {isTournamentFriends ? 'Friends Playing Together' : 'Players'}
                </label>
                <div className="inline-flex p-1 rounded-xl bg-black/45 border border-amber-400/20">
                  {([2, 3, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setPlayerCount(cnt)}
                      className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        playerCount === cnt ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-amber-200'
                      }`}
                    >
                      {cnt} {isTournamentFriends ? 'Friends' : 'Players'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Snake & Ladder Controls (No Bet option here — Bet only in Tournament vs Bot card above) */}
            {activeGame === 'snake-ladder' && !(modeId === 'tournament' && tournamentKind === 'bot') && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-amber-200/85 mb-2">Players (3D Soldiers)</label>
                  <div className="inline-flex p-1 rounded-xl bg-black/45 border border-amber-400/20">
                    {([2, 3, 4] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setSnakeLocalPlayers(cnt)}
                        className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          snakeLocalPlayers === cnt ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-amber-200'
                        }`}
                      >
                        {cnt} Players
                      </button>
                    ))}
                  </div>
                </div>
                {modeId !== 'tournament' && (
                  <div>
                    <label className="block text-xs font-semibold text-amber-200/85 mb-2">Opponent</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSnakeWithBot(true)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          snakeWithBot ? 'bg-amber-400/20 border-amber-400 text-amber-200' : 'bg-white/[0.04] border-white/10 text-slate-300'
                        }`}
                      >
                        Computer
                      </button>
                      <button
                        type="button"
                        onClick={() => setSnakeWithBot(false)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          !snakeWithBot ? 'bg-amber-400/20 border-amber-400 text-amber-200' : 'bg-white/[0.04] border-white/10 text-slate-300'
                        }`}
                      >
                        Friend (Local)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3D Chess Opponent Selector (Classic only; Tournament uses top Computer/Friend switcher) */}
            {activeGame === 'chess' && modeId !== 'tournament' && (
              <div>
                <label className="block text-xs font-semibold text-amber-200/85 mb-2">Opponent (Free Match)</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setChessWithBot(true)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      chessWithBot ? 'bg-amber-400/20 border-amber-400 text-amber-200' : 'bg-white/[0.04] border-white/10 text-slate-300'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    Computer
                  </button>
                  <button
                    type="button"
                    onClick={() => setChessWithBot(false)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      !chessWithBot ? 'bg-amber-400/20 border-amber-400 text-amber-200' : 'bg-white/[0.04] border-white/10 text-slate-300'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    Friend (Local)
                  </button>
                </div>
              </div>
            )}

            {/* Difficulty selector ONLY in Classic / Team */}
            {modeId !== 'tournament' && (
              <div>
                <label className="block text-xs font-semibold text-amber-200/85 mb-2">
                  Computer Difficulty
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['easy', 'balanced', 'tactical'] as BotDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`py-2 px-2 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${
                        difficulty === d
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-white/[0.04] border-white/10 text-slate-300'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Seat Configuration (Ludo only) */}
          {activeGame === 'ludo' && (
            <div>
              <label className="text-xs font-semibold text-amber-200/85 flex items-center gap-1.5 mb-2">
                <Users className="w-3.5 h-3.5 text-amber-300" />
                {modeId === 'team'
                  ? 'Team Lineup (Red+Yellow vs Green+Blue)'
                  : modeId === 'tournament' && tournamentKind === 'bot'
                  ? 'Matchup (vs Hard Computer)'
                  : isTournamentFriends
                  ? `Friends Joined (${playerCount}/4 · Free)`
                  : 'Seats (Toggle Friend / Computer)'}
              </label>
              <div className="space-y-2">
                {selectedSeatIndices.map((idx, pos) => {
                  const seat = seats[idx];
                  const isLockedBot = modeId === 'tournament' && tournamentKind === 'bot';
                  const displayName = isLockedBot
                    ? pos === 0
                      ? profile.displayName || 'You'
                      : selectedSeatIndices.length === 2
                      ? 'Computer'
                      : `Computer ${pos}`
                    : seat.name;
                  const displayIsBot = isLockedBot ? pos !== 0 : isTournamentFriends ? false : seat.isBot;

                  return (
                    <div key={seat.color} className="flex items-center gap-2 bg-black/35 border border-amber-400/20 rounded-xl p-2">
                      <span className="w-7 h-7 flex items-center justify-center shrink-0">
                        <Soldier3D variant={COLOR_TO_SOLDIER[seat.color]} compact />
                      </span>
                      <input
                        type="text"
                        disabled={isLockedBot}
                        value={displayName}
                        maxLength={24}
                        onChange={(e) =>
                          setSeats((prev) => prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)))
                        }
                        className="flex-1 bg-transparent text-sm text-white outline-none min-w-0 disabled:text-amber-100/80"
                        placeholder={`Friend ${pos + 1}`}
                      />
                      {isTournamentFriends ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-semibold text-[11px] text-emerald-300">Free</span>
                          {pos > 0 && playerCount > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveFriendSeat(idx)}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                              aria-label="Remove friend"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ) : !isLockedBot ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSeats((prev) => prev.map((s, i) => (i === idx ? { ...s, isBot: !s.isBot } : s)))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 border transition-colors ${
                            displayIsBot
                              ? 'bg-amber-400/15 border-amber-400/40 text-amber-200'
                              : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                          }`}
                        >
                          {displayIsBot ? <Bot className="w-3 h-3" /> : <User className="w-3 h-3" />}
                          {displayIsBot ? 'Computer' : 'Friend'}
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-400/10 text-amber-300 inline-flex items-center gap-1 shrink-0">
                          {displayIsBot ? <Bot className="w-3 h-3" /> : <User className="w-3 h-3" />}
                          {displayIsBot ? 'Hard' : 'You'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        )}

        {playScope === 'local' && (
          <div className="flex justify-center pt-4 border-t border-amber-400/15">
            <button
              type="button"
              onClick={handleStart}
              className="btn-3d-blue px-10 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current text-amber-300" />
              Start
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

