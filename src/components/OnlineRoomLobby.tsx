import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crown,
  Loader2,
  LogOut,
  Play,
  RefreshCw,
  Share2,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Soldier3D } from './Soldier3D';
import {
  createOnlineRoom,
  getMultiplayerClientId,
  joinOnlineRoom,
  kickOnlinePlayer,
  leaveOnlineRoom,
  regenerateRoomCode,
  startOnlineRoom,
  updateOnlineRoomSettings,
  type MpGameMode,
  type MultiplayerRoomSnapshot,
} from '../lib/multiplayer';
import { formatCoins } from '../lib/validation';
import { BOARD_THEMES } from '../lib/constants';
import { useApp } from '../contexts/AppContext';

const INVITE_TTL_SEC = 10 * 60;

function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

interface OnlineRoomLobbyProps {
  mode: MpGameMode;
  modeTitle: string;
  initialJoinCode?: string;
  defaultBet?: number;
  maxBalance: number;
  room: MultiplayerRoomSnapshot | null;
  onRoomChange: (room: MultiplayerRoomSnapshot | null) => void;
}

export function OnlineRoomLobby({
  mode,
  modeTitle,
  initialJoinCode = '',
  defaultBet = 0,
  maxBalance,
  room,
  onRoomChange,
}: OnlineRoomLobbyProps) {
  const { profile, pushToast } = useApp();
  const myClientId = getMultiplayerClientId();

  const [joinCode, setJoinCode] = useState(initialJoinCode.toUpperCase());
  const [joinError, setJoinError] = useState('');
  const [fillBotsDraft, setFillBotsDraft] = useState(false);
  const [busy, setBusy] = useState(false);
  const [regenBusy, setRegenBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(INVITE_TTL_SEC);

  const playerName = (profile.displayName || 'Player').trim().slice(0, 22);
  const isSnake = mode === 'snake-ladder';

  // Sync live 10:00 expiry countdown with server expiresAt timestamp
  useEffect(() => {
    if (!room || !room.expiresAt) return;
    const offset = typeof room.serverNow === 'number' ? room.serverNow - Date.now() : 0;

    const tick = () => {
      const serverNowEst = Date.now() + offset;
      const rem = Math.max(0, Math.ceil((room.expiresAt - serverNowEst) / 1000));
      setSecondsLeft(rem);
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [room?.code, room?.expiresAt, room?.serverNow]);

  const handleCreate = async () => {
    setBusy(true);
    const res = await createOnlineRoom({
      mode,
      playerName,
      betAmount: 0,
      fillBots: fillBotsDraft,
    });
    setBusy(false);

    if (!res.ok || !res.room) {
      pushToast(res.error || 'Invitation Code generate nahi ho saka.', 'error');
      return;
    }
    setJoinError('');
    onRoomChange(res.room);
    pushToast(`Room Code ${res.room.code} generated! 10:00 timer start.`, 'success');
  };

  const handleRegenerateCode = async () => {
    if (!room || regenBusy) return;
    setRegenBusy(true);
    const res = await regenerateRoomCode(room.code);
    setRegenBusy(false);
    if (!res.ok || !res.room) {
      pushToast(res.error || 'Naya Room Code generate nahi ho saka.', 'error');
      return;
    }
    onRoomChange(res.room);
    pushToast(`Naya Room Code: ${res.room.code} (10:00 timer reset)!`, 'success');
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!cleaned || cleaned.length < 4) {
      const msg = 'Invitation / Room Code zaroori hai (e.g. JL-4829).';
      setJoinError(msg);
      pushToast(msg, 'warning');
      return;
    }
    setJoinError('');
    setBusy(true);
    const res = await joinOnlineRoom({
      code: cleaned,
      playerName,
    });
    setBusy(false);

    if (!res.ok || !res.room) {
      const errText = res.error || 'Room join nahi ho saka.';
      setJoinError(errText);
      pushToast(errText, 'error');
      return;
    }
    onRoomChange(res.room);
    pushToast(`Room ${res.room.code} joined!`, 'success');
  };

  const handleLeave = () => {
    if (!room) return;
    leaveOnlineRoom(room.code);
    onRoomChange(null);
    pushToast('Room leave kar diya.', 'info');
  };

  const handleStart = async () => {
    if (!room) return;
    if (secondsLeft <= 0) {
      pushToast('Room Code expire ho gaya hai (10 min). Naya code generate karein!', 'warning');
      return;
    }
    setBusy(true);
    const res = await startOnlineRoom(room.code);
    setBusy(false);
    if (!res.ok) {
      pushToast(res.error || 'Match start nahi ho saka.', 'warning');
    }
  };

  const shareUrl = room
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/play/${room.mode}?mp=1&room=${encodeURIComponent(room.code)}`
    : '';

  const copyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    pushToast(`Invitation Code ${room.code} copied!`, 'success');
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = () => {
    if (!room) return;
    const text = `Join my ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ ${modeTitle} match!\nInvitation Code: ${room.code} (Expires in ${formatTimer(secondsLeft)})\n${
      room.betAmount > 0 ? `Bet: ₹${formatCoins(room.betAmount)} each\n` : 'Free Match\n'
    }${shareUrl}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedLink(true);
    pushToast('Invite link copied!', 'success');
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const whatsappUrl = room
    ? `https://wa.me/?text=${encodeURIComponent(
        `Aao ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ (${modeTitle}) online saath mein khelte hain!\nInvitation Code: ${room.code}\nValid For: ${formatTimer(secondsLeft)}\nPlayers: ${room.players.length}/4\n${
          room.betAmount > 0 ? `Stake: ₹${formatCoins(room.betAmount)} each\n` : 'Free Match\n'
        }${shareUrl}`
      )}`
    : '#';

  // ---------------- LOBBY VIEW (ONCE CODE IS GENERATED OR JOINED) ----------------
  if (room) {
    const isHost = room.hostClientId === myClientId;
    const humanCount = room.players.filter((p) => !p.isBot).length;
    const isExpired = secondsLeft <= 0;
    const isUrgent = !isExpired && secondsLeft <= 60;
    const pctLeft = Math.max(0, Math.min(100, (secondsLeft / INVITE_TTL_SEC) * 100));
    const canStart = isHost && !isExpired && (room.fillBots ? humanCount >= 1 : humanCount >= 2);

    return (
      <div className="rounded-3xl bg-[#0a090f]/95 border border-amber-400/40 p-4 sm:p-6 space-y-5 shadow-[0_0_32px_rgba(245,184,46,0.16)]">
        {/* Top Invitation Code + Live 10:00 Expiry Countdown */}
        <div className="space-y-3 pb-4 border-b border-amber-400/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Invitation Code Active · {humanCount}/4
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg font-mono text-xs font-extrabold tabular-nums border ${
                    isExpired
                      ? 'bg-rose-500/20 border-rose-400/60 text-rose-300'
                      : isUrgent
                      ? 'bg-rose-500/15 border-rose-400/50 text-rose-200 animate-pulse'
                      : 'bg-amber-400/15 border-amber-400/45 text-amber-300'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {isExpired ? 'EXPIRED 00:00' : `Expires ${formatTimer(secondsLeft)}`}
                </span>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <span className={`font-mono text-3xl sm:text-4xl font-extrabold tracking-[0.14em] select-all ${isExpired ? 'text-slate-500 line-through' : 'text-amber-300'}`}>
                  {room.code}
                </span>
                <button
                  type="button"
                  disabled={isExpired}
                  onClick={copyCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-xs font-bold cursor-pointer disabled:opacity-40"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
                {isHost && (
                  <button
                    type="button"
                    disabled={regenBusy}
                    onClick={handleRegenerateCode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-amber-400/20 border border-amber-400/35 text-amber-100 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${regenBusy ? 'animate-spin' : ''}`} />
                    New Code
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isExpired}
                onClick={copyInviteLink}
                className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                Link
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 ${
                  isExpired ? 'pointer-events-none opacity-40' : ''
                }`}
              >
                <Share2 className="w-3.5 h-3.5" />
                WhatsApp
              </a>
              <button
                type="button"
                onClick={handleLeave}
                className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Leave
              </button>
            </div>
          </div>

          {/* Live Expiry Progress Bar */}
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${
                isExpired || isUrgent
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-r from-[#b87c08] via-[#f5b82e] to-[#ffe27a]'
              }`}
              style={{ width: `${pctLeft}%` }}
            />
          </div>

          {isExpired && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-400/45 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-rose-100">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <p>
                  10 minute khatam! Yeh Invitation Code expire ho gaya hai.
                  {isHost ? ' Naya code generate karein taaki friends join kar sakein.' : ' Host ke naye code ka intezar karein.'}
                </p>
              </div>
              {isHost && (
                <button
                  type="button"
                  disabled={regenBusy}
                  onClick={handleRegenerateCode}
                  className="btn-3d-gold px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${regenBusy ? 'animate-spin' : ''}`} />
                  Generate New (10:00)
                </button>
              )}
            </div>
          )}
        </div>

        {/* 4 Player Live Seat Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((slotIdx) => {
            const p = room.players[slotIdx];
            if (!p) {
              return (
                <div
                  key={`empty_${slotIdx}`}
                  className="rounded-2xl border border-dashed border-amber-400/25 bg-black/35 p-3.5 flex items-center gap-3"
                >
                  <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center shrink-0">
                    {room.fillBots ? (
                      <Bot className="w-5 h-5 text-amber-300/60" />
                    ) : (
                      <UserPlus className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-400">
                      {room.fillBots ? `Computer ${slotIdx + 1} (Auto)` : `Seat ${slotIdx + 1} Empty`}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {room.fillBots ? 'Starts automatically with bot' : `Code ${room.code} share karein`}
                    </p>
                  </div>
                </div>
              );
            }

            const isMe = p.clientId === myClientId;
            return (
              <div
                key={p.clientId}
                className={`rounded-2xl border p-3.5 flex items-center gap-3 transition-all ${
                  isMe
                    ? 'bg-amber-400/12 border-amber-400/55 shadow-[0_0_16px_rgba(245,184,46,0.18)]'
                    : 'bg-black/45 border-white/15'
                }`}
              >
                <div className="w-11 h-12 shrink-0 flex items-center justify-center">
                  {isSnake ? (
                    <Soldier3D variant={p.soldier} seatNumber={slotIdx + 1} compact />
                  ) : (
                    <span
                      className="w-9 h-9 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-xs font-extrabold text-black"
                      style={{ backgroundColor: BOARD_THEMES.obsidian.colors[p.color] }}
                    >
                      {slotIdx + 1}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-white truncate max-w-[140px]">
                      {p.name}
                      {isMe ? ' (You)' : ''}
                    </span>
                    {p.isHost && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-300 bg-amber-400/15 px-1.5 py-0.5 rounded">
                        <Crown className="w-2.5 h-2.5" />
                        HOST
                      </span>
                    )}
                    {room.mode === 'team' && p.teamId && (
                      <span className="text-[10px] font-mono font-bold text-sky-300 bg-sky-500/15 px-1.5 py-0.5 rounded">
                        Team {p.teamId}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px]">
                    {p.connected ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Wifi className="w-3 h-3" />
                        Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-300">
                        <WifiOff className="w-3 h-3" />
                        Reconnecting...
                      </span>
                    )}
                  </div>
                </div>

                {isHost && !isMe && (
                  <button
                    type="button"
                    onClick={() => kickOnlinePlayer(room.code, p.clientId)}
                    title="Remove player"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Host Settings Bar */}
        <div className="rounded-2xl bg-black/45 border border-amber-400/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Match Type</p>
              <p className="font-display text-sm font-bold text-emerald-300 mt-0.5">
                Free Online Match (No Bet)
              </p>
            </div>

            {isHost && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={room.fillBots}
                  onChange={(e) => updateOnlineRoomSettings({ code: room.code, fillBots: e.target.checked })}
                  className="accent-amber-400 w-4 h-4 rounded"
                />
                Fill empty seats with Computer (4P)
              </label>
            )}
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={!canStart || busy}
              onClick={handleStart}
              className="btn-3d-gold px-7 py-3 rounded-xl text-sm font-display font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
              {isExpired ? 'Code Expired' : `Start Match (${room.fillBots ? 4 : humanCount}P)`}
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-200/90 px-4 py-2.5 rounded-xl bg-amber-400/10 border border-amber-400/25">
              <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
              Waiting for Host to start...
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------- SIDE-BY-SIDE: JOIN ROOM (REQUIRED CODE) & GENERATE ROOM CODE (10:00) ----------------
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#0a090f]/95 border border-amber-400/25">
        <div className="flex -space-x-2 shrink-0">
          {isSnake ? (
            <>
              <Soldier3D variant="gold" compact />
              <Soldier3D variant="crimson" compact />
              <Soldier3D variant="emerald" compact />
              <Soldier3D variant="royal" compact />
            </>
          ) : (
            (['red', 'green', 'yellow', 'blue'] as const).map((c, i) => (
              <span
                key={c}
                className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-bold text-black"
                style={{ backgroundColor: BOARD_THEMES.obsidian.colors[c] }}
              >
                {i + 1}
              </span>
            ))
          )}
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-bold text-white">Invitation Code Required (4 Players Online)</p>
          <p className="text-[11px] text-slate-400">
            Online match ke liye valid Invitation Code zaroori hai. Har Room Code sirf <strong className="text-amber-300">10:00 min</strong> tak valid rahega.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* JOIN ROOM CARD (MANDATORY INVITATION CODE) */}
        <form
          onSubmit={handleJoin}
          className="rounded-3xl bg-[#0a090f]/95 border border-amber-400/35 p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-sky-300" />
                Join Room
              </h3>
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300 bg-rose-500/15 border border-rose-400/35 px-2 py-0.5 rounded-lg">
                Code Required *
              </span>
            </div>

            <div>
              <label htmlFor="mp-join-code" className="block text-xs font-semibold text-amber-200 mb-1.5">
                Invitation / Room Code *
              </label>
              <input
                id="mp-join-code"
                type="text"
                required
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
                  if (joinError) setJoinError('');
                }}
                maxLength={12}
                placeholder="e.g. JL-4829"
                className="w-full rounded-xl bg-black/60 border border-amber-400/40 focus:border-amber-400 px-4 py-3 font-mono text-lg font-extrabold tracking-widest text-amber-200 text-center uppercase outline-none"
              />
              {joinError && (
                <p className="mt-1.5 text-[11px] text-rose-300 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {joinError}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy || joinCode.trim().length < 4}
            className="btn-3d-blue w-full py-3 rounded-xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            Join Room
          </button>
        </form>

        {/* GENERATE ROOM CODE CARD (RIGHT BESIDE JOIN ROOM WITH 10:00 EXPIRY) */}
        <div className="rounded-3xl bg-[#0a090f]/95 border border-amber-400/45 p-5 flex flex-col justify-between gap-4 shadow-[0_0_24px_rgba(245,184,46,0.12)]">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-300" />
                Generate Room Code
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-300 bg-amber-400/15 border border-amber-400/40 px-2 py-0.5 rounded-lg">
                <Clock className="w-3 h-3" />
                10:00
              </span>
            </div>

            <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3.5 py-2.5 font-medium">
              Friend Online Rooms bilkul <strong>Free</strong> hain — bet sirf Tournament Bot Mode mein lagti hai.
            </p>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={fillBotsDraft}
                onChange={(e) => setFillBotsDraft(e.target.checked)}
                className="accent-amber-400 w-4 h-4 rounded"
              />
              Empty seats Computer se fill karein
            </label>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleCreate}
            className="btn-3d-gold w-full py-3 rounded-xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Generate Room Code (10:00)
          </button>
        </div>
      </div>

      {/* Step-by-Step Online Multiplayer Rules */}
      <div className="rounded-2xl bg-[#0a090f]/95 border border-amber-400/25 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-display font-bold text-amber-200">
            <BookOpen className="w-4 h-4 text-amber-300" />
            Online Multiplayer Kaise Khelein — Step-by-Step Rules
          </span>
          {showRules ? (
            <ChevronUp className="w-4 h-4 text-amber-300 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-amber-300 shrink-0" />
          )}
        </button>

        {showRules && (
          <ol className="px-5 pb-4 pt-1 space-y-2 text-xs text-slate-300 leading-relaxed list-decimal list-inside border-t border-white/10">
            <li><strong className="text-white">Room Code Generate Karein:</strong> Host player apna game mode kholein (Ludo ya Snake &amp; Ladder), <em>Online Team Code (4P)</em> choose karein, aur <strong>Generate Room Code (10:00)</strong> par click karein. Online Friend rooms free hain.</li>
            <li><strong className="text-white">10 Minute Expiry Timer:</strong> Jaise hi code generate hoga (e.g. <span className="font-mono text-amber-300">JL-4829</span>), 10:00 ka live countdown shuru hoga. Friends ko isi time ke andar join karna zaroori hai.</li>
            <li><strong className="text-white">Friends Ko Share Karein:</strong> <strong>Copy</strong>, <strong>Link</strong>, ya <strong>WhatsApp</strong> button se invitation code baki 1–3 friends ko bhejein (total 2 se 4 players).</li>
            <li><strong className="text-white">Friends Join Room Karein:</strong> Sabhi friends apna account login karke <strong>Join Room</strong> box mein exact Invitation Code daalein (code mandatory hai) aur Join dabayein.</li>
            <li><strong className="text-white">Live Start &amp; Fair Play:</strong> Sab players Ready dikhne par Host <strong>Start Match</strong> dabayein. Sabhi screens ek saath start hongi — fair server dice se apni turn par dice tap karein aur live chat/emojis bhejein.</li>
            <li><strong className="text-white">Code Expire / Rematch:</strong> 10 min ke baad agar match start na hua ho to Host <strong>New Code</strong> se fresh 10:00 timer bana sakta hai.</li>
          </ol>
        )}
      </div>
    </div>
  );
}
