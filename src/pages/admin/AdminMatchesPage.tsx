import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Crown,
  Eye,
  Globe,
  History,
  RefreshCcw,
  ShieldCheck,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useAdminAuth, type MpAdminConfig, type MpRoomSummary } from '../../contexts/AdminAuthContext';
import {
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type EnterpriseAdminStore,
} from '../../lib/adminStore';
import { formatCoins } from '../../lib/validation';
import type { MatchRecord } from '../../types';

type MatchFilter = 'all' | 'live' | 'completed' | 'abandoned' | 'reconciled';

function formatCountdown(expiresAt: number, now: number): string {
  const diffSec = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function AdminMatchesPage() {
  const { matches, platformSettings, adminAdjustUserCoins, profile, pushToast } = useApp();
  const { hasPasswordSession, fetchMpAdminOverview, closeMpAdminRoom } = useAdminAuth();
  const [store, setStore] = useState<EnterpriseAdminStore>(() => loadEnterpriseAdminStore());
  const [filter, setFilter] = useState<MatchFilter>('all');
  const [replayTarget, setReplayTarget] = useState<MatchRecord | null>(null);
  const [reconcileTarget, setReconcileTarget] = useState<{ matchId: string; label: string } | null>(null);
  const [reconcileReason, setReconcileReason] = useState('Technical disconnect — virtual credit reconciled');
  const [refundCoins, setRefundCoins] = useState('50');
  const [liveRooms, setLiveRooms] = useState<MpRoomSummary[]>([]);
  const [mpConfig, setMpConfig] = useState<MpAdminConfig | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [closeTarget, setCloseTarget] = useState<MpRoomSummary | null>(null);
  const [closingCode, setClosingCode] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const loadLiveRooms = useCallback(async () => {
    if (!hasPasswordSession) return;
    setLiveLoading(true);
    const res = await fetchMpAdminOverview();
    setLiveLoading(false);
    if (res.ok && res.data) {
      setLiveRooms(res.data.rooms || []);
      setMpConfig(res.data.config || null);
      setNowTick(Date.now());
    }
  }, [fetchMpAdminOverview, hasPasswordSession]);

  useEffect(() => {
    loadLiveRooms();
  }, [loadLiveRooms]);

  useEffect(() => {
    if (liveRooms.length === 0) return;
    const t = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [liveRooms.length]);

  const handleCloseLiveRoom = async () => {
    if (!closeTarget) return;
    setClosingCode(closeTarget.code);
    const res = await closeMpAdminRoom(closeTarget.code);
    setClosingCode(null);
    if (!res.ok) {
      pushToast(res.error || 'Could not close live room.', 'error');
      return;
    }
    pushToast(`Room ${closeTarget.code} closed.`, 'success');
    setCloseTarget(null);
    loadLiveRooms();
  };

  const reconciledMap = useMemo(() => {
    const map = new Map<string, EnterpriseAdminStore['reconciledMatches'][number]>();
    store.reconciledMatches.forEach((r) => map.set(r.matchId, r));
    return map;
  }, [store.reconciledMatches]);

  const rows = useMemo(() => {
    return matches.filter((m) => {
      const rec = reconciledMap.get(m.id);
      if (filter === 'reconciled') return Boolean(rec);
      if (filter === 'live') return false;
      if (filter === 'abandoned') return m.durationSec < 12;
      if (filter === 'completed') return !rec && m.durationSec >= 12;
      return true;
    });
  }, [filter, matches, reconciledMap]);

  const handleReconcile = async (action: 'cancelled' | 'reconciled') => {
    if (!reconcileTarget) return;
    const amt = Math.max(0, Math.floor(Number(refundCoins) || 0));
    const next = patchEnterpriseAdminStore((curr) => ({
      ...curr,
      reconciledMatches: [
        {
          matchId: reconcileTarget.matchId,
          action,
          reason: reconcileReason.trim() || 'Resolved by admin',
          refundedCoins: amt,
          at: Date.now(),
        },
        ...curr.reconciledMatches.filter((x) => x.matchId !== reconcileTarget.matchId),
      ],
    }));
    setStore(next);

    if (amt > 0 && profile.uid) {
      await adminAdjustUserCoins(
        profile.uid,
        profile.displayName,
        amt,
        `Match ${action} (${reconcileTarget.matchId.slice(0, 8)}): ${reconcileReason}`
      );
    } else {
      pushToast(`Match marked as ${action}`, 'success');
    }
    setReconcileTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Technical Resolution & Replay Integrity</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            Live Match Control Center
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-semibold text-emerald-200 self-start">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          Fair RNG Verified · Zero Dice / Move Rigging
        </div>
      </div>

      {/* Fair-Play Operational Notice */}
      <div className="glass-panel rounded-2xl p-4 border border-amber-400/35 flex items-start gap-3">
        <Activity className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-100/90 leading-relaxed">
          All dice outcomes and player moves are generated independently using cryptographically fair RNG.
          Admins can monitor match records, review move replays, cancel stuck matches, and reconcile affected players&apos; virtual credits — never alter dice rolls, moves, or winners.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Total Recorded</p>
          <p className="font-mono text-2xl font-bold text-white mt-1 tabular-nums">{matches.length}</p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Active Live Rooms</p>
          <p className="font-mono text-2xl font-bold text-emerald-300 mt-1 tabular-nums">{liveRooms.length}</p>
          <p className="text-[11px] text-amber-100/55 mt-0.5">
            {liveRooms.length === 0
              ? 'No active online rooms'
              : `${liveRooms.filter((r) => r.status === 'waiting').length} waiting · ${liveRooms.filter((r) => r.status !== 'waiting').length} playing`}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Abandoned / Short</p>
          <p className="font-mono text-2xl font-bold text-amber-300 mt-1 tabular-nums">
            {matches.filter((m) => m.durationSec < 12).length}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Reconciled Cases</p>
          <p className="font-mono text-2xl font-bold text-rose-300 mt-1 tabular-nums">
            {store.reconciledMatches.length}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: 'All Matches' },
            { id: 'live', label: 'Live' },
            { id: 'completed', label: 'Completed' },
            { id: 'abandoned', label: 'Abandoned / Short' },
            { id: 'reconciled', label: 'Reconciled' },
          ] as { id: MatchFilter; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-display font-bold border cursor-pointer transition-colors ${
              filter === item.id
                ? 'bg-amber-400 text-[#1b0308] border-amber-200'
                : 'bg-white/[0.04] text-amber-100/80 border-amber-400/20 hover:bg-white/[0.08]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Live Online Multiplayer Rooms */}
      <div className="glass-panel rounded-3xl p-5 space-y-4 border border-amber-400/25">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-400" />
              Live Online Multiplayer Rooms
            </h2>
            <p className="text-[11px] text-amber-100/65 mt-0.5">
              {mpConfig
                ? `Online: ${mpConfig.onlineEnabled ? 'ON' : 'OFF'} · Bet Rooms: ${mpConfig.allowBetMatches ? 'ON' : 'OFF'} · Expiry: ${mpConfig.inviteExpiryMinutes}m · Max ${mpConfig.maxPlayers} Players`
                : 'Inspect live room codes, active players, expiry countdowns, and close stuck rooms.'}
            </p>
          </div>
          <button
            type="button"
            disabled={liveLoading || !hasPasswordSession}
            onClick={loadLiveRooms}
            className="px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-amber-400/25 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 self-start cursor-pointer disabled:opacity-50"
          >
            <RefreshCcw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
            Refresh Live
          </button>
        </div>

        {!hasPasswordSession ? (
          <p className="text-xs text-amber-200/80 bg-amber-500/10 border border-amber-400/25 rounded-xl px-4 py-3">
            Sign in with your Admin ID &amp; Passcode to inspect and close active multiplayer rooms.
          </p>
        ) : liveRooms.length === 0 ? (
          <p className="text-xs text-amber-100/70 py-4 text-center">
            No live online rooms open right now.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b">
                <tr>
                  <th className="py-2 pr-4 font-medium">Invite Code</th>
                  <th className="py-2 pr-4 font-medium">Mode</th>
                  <th className="py-2 pr-4 font-medium">Players</th>
                  <th className="py-2 pr-4 font-medium">Stake</th>
                  <th className="py-2 pr-4 font-medium">Code Expiry</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {liveRooms.map((room) => (
                  <tr key={room.code} className="hover:bg-white/[0.03]">
                    <td className="py-3 pr-4 font-mono font-bold text-amber-300 whitespace-nowrap">
                      {room.code}
                    </td>
                    <td className="py-3 pr-4 text-white whitespace-nowrap">
                      {platformSettings.modes[room.mode as keyof typeof platformSettings.modes]?.shortName || room.mode}
                    </td>
                    <td className="py-3 pr-4 text-amber-100/85">
                      <span className="font-mono text-emerald-300 mr-1.5">
                        {room.humanCount}/{mpConfig?.maxPlayers || 4}
                      </span>
                      <span className="inline-flex flex-wrap gap-1.5 align-middle">
                        {room.players.map((p, idx) => (
                          <span key={idx} className="inline-flex items-center gap-0.5 text-[11px]">
                            {p.isHost && <Crown className="w-3 h-3 text-amber-300" />}
                            <span className={p.connected ? 'text-white' : 'text-amber-100/45'}>
                              {p.name}{p.isBot ? ' (Bot)' : ''}
                            </span>
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-amber-200 whitespace-nowrap">
                      {room.betAmount > 0 ? `₹${room.betAmount}` : 'Free'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-amber-200 whitespace-nowrap">
                      {room.status === 'waiting' ? formatCountdown(room.expiresAt, nowTick) : 'In Match'}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap capitalize">
                      <span className={room.status === 'waiting' ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                        {room.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setCloseTarget(room)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Close Room
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Matches Table */}
      <div className="glass-panel rounded-3xl p-5">
        {rows.length === 0 ? (
          <div className="text-center py-10 space-y-2">
            <History className="w-10 h-10 text-amber-300/40 mx-auto" />
            <p className="text-sm text-amber-100/80">
              {filter === 'live'
                ? 'Active online rooms are shown in the Live Online Multiplayer Rooms table above.'
                : 'No matches found for this filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Match ID</th>
                  <th className="py-2.5 pr-4 font-medium">Mode</th>
                  <th className="py-2.5 pr-4 font-medium">Players</th>
                  <th className="py-2.5 pr-4 font-medium">Winner</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Entry / Reward</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((m) => {
                  const rec = reconciledMap.get(m.id);
                  const modeInfo = platformSettings.modes[m.mode];
                  const isShort = m.durationSec < 12;
                  return (
                    <tr key={m.id} className="hover:bg-white/[0.03]">
                      <td className="py-3 pr-4 font-mono text-amber-200 whitespace-nowrap">
                        #{m.id.slice(0, 10)}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap text-white font-medium">
                        {modeInfo?.shortName || m.mode}
                      </td>
                      <td className="py-3 pr-4 text-amber-100/80 max-w-[180px] truncate">
                        {m.playerNames.join(', ')}
                      </td>
                      <td className="py-3 pr-4 text-emerald-300 font-semibold whitespace-nowrap">
                        {m.winnerName}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-amber-300">
                          {m.coinsDelta >= 0 ? `+${formatCoins(m.coinsDelta)}` : formatCoins(m.coinsDelta)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {rec ? (
                          <span className="inline-flex items-center gap-1 text-rose-300 font-semibold capitalize">
                            <RefreshCcw className="w-3 h-3" /> {rec.action}
                          </span>
                        ) : isShort ? (
                          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                            <WifiOff className="w-3 h-3" /> Short/Disconnect
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Completed
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setReplayTarget(m)}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-amber-100 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" /> Replay
                        </button>
                        <button
                          type="button"
                          onClick={() => setReconcileTarget({ matchId: m.id, label: `${modeInfo?.shortName || m.mode} · ${m.winnerName}` })}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Ban className="w-3 h-3" /> Reconcile
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Move Replay Modal */}
      {replayTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-white">
                  Fair-Play Move Replay
                </h2>
                <p className="text-xs font-mono text-amber-200/75">
                  Match #{replayTarget.id.slice(0, 12)} · Duration {replayTarget.durationSec}s · Captures {replayTarget.captures}
                </p>
              </div>
              <button type="button" onClick={() => setReplayTarget(null)} className="p-1.5 text-amber-200 hover:bg-white/10 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-2 pr-1 flex-1">
              {replayTarget.replay.length === 0 ? (
                <p className="text-xs text-amber-100/70 py-6 text-center">No individual move log entries recorded.</p>
              ) : (
                replayTarget.replay.map((ev, i) => (
                  <div key={i} className="rounded-xl bg-black/40 border border-amber-400/15 px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-mono text-amber-300 mr-2">T{ev.turn}</span>
                      <span className="font-semibold text-white">{ev.player}</span>
                      <span className="text-amber-100/70 ml-2">{ev.action}</span>
                    </div>
                    <span className="font-mono font-bold text-emerald-300 shrink-0">Rolled {ev.roll}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cancel / Reconcile Modal */}
      {reconcileTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4 border border-amber-400/35">
            <h2 className="font-display font-bold text-lg text-white">Reconcile Match Credits</h2>
            <p className="text-xs text-amber-200/80 font-mono">
              #{reconcileTarget.matchId.slice(0, 12)} · {reconcileTarget.label}
            </p>
            <div>
              <label className="block text-xs text-amber-200/80 mb-1">Virtual Coin Reconciliation (+₹)</label>
              <input
                type="number"
                min={0}
                value={refundCoins}
                onChange={(e) => setRefundCoins(e.target.value)}
                className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-amber-200/80 mb-1">Audit Reason</label>
              <input
                type="text"
                value={reconcileReason}
                onChange={(e) => setReconcileReason(e.target.value)}
                maxLength={140}
                className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <button type="button" onClick={() => setReconcileTarget(null)} className="flex-1 glass-panel py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer">
                Close
              </button>
              <button type="button" onClick={() => handleReconcile('cancelled')} className="flex-1 btn-3d-coral py-2.5 rounded-xl text-xs font-bold cursor-pointer">
                Cancel Match
              </button>
              <button type="button" onClick={() => handleReconcile('reconciled')} className="flex-1 btn-3d-gold py-2.5 rounded-xl text-xs font-bold cursor-pointer">
                Reconcile
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Close Live Room Confirmation Modal */}
      {closeTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-sm w-full p-6 space-y-4 border border-rose-400/35">
            <h2 className="font-display font-bold text-lg text-white">Close Live Room?</h2>
            <p className="text-xs text-amber-100/85 leading-relaxed">
              This will immediately disconnect all players in room <span className="font-mono font-bold text-amber-300">{closeTarget.code}</span> and invalidate its invitation code.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCloseTarget(null)}
                className="flex-1 glass-panel py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={closingCode === closeTarget.code}
                onClick={handleCloseLiveRoom}
                className="flex-1 btn-3d-coral py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {closingCode === closeTarget.code ? 'Closing...' : 'Close Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
