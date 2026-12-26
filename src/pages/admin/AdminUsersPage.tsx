import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Crown,
  Eye,
  KeyRound,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useAdminAuth, type ServerRegisteredUser } from '../../contexts/AdminAuthContext';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import {
  computeVipLevel,
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type EnterpriseAdminStore,
} from '../../lib/adminStore';
import { formatCoins } from '../../lib/validation';
import { useDebounce } from '../../hooks/useDebounce';
import type { UserProfile } from '../../types';

interface UnifiedAdminUser extends UserProfile {
  source: 'server' | 'firestore';
  mobile?: string;
  email?: string;
  deviceLabel?: string;
  registeredAtMs?: number;
}

function mapServerUser(u: ServerRegisteredUser): UnifiedAdminUser {
  return {
    uid: u.uid,
    displayName: u.displayName,
    avatarId: 'av1',
    frameId: 'fr1',
    bio: '',
    referralCode: u.referralCode,
    referredBy: u.referredBy,
    inviteCount: u.inviteCount || 0,
    coinBalance: u.coinBalance || 0,
    wins: u.wins || 0,
    losses: u.losses || 0,
    gamesPlayed: u.gamesPlayed || 0,
    rushWins: u.rushWins || 0,
    snakeWins: u.snakeWins || 0,
    teamWins: u.teamWins || 0,
    capturesTotal: u.capturesTotal || 0,
    streakDays: u.streakDays || 0,
    lastClaimDate: null,
    claimedMissions: [],
    unlockedBadges: [],
    status: u.status,
    onlineStatus: u.onlineStatus || 'online',
    preferences: {
      soundEnabled: true,
      soundVolume: 0.7,
      ambienceEnabled: true,
      fastAnimations: false,
      defaultTheme: 'obsidian',
      reducedMotion: false,
      notificationsEnabled: true,
    },
    source: 'server',
    mobile: u.mobile,
    email: u.email,
    deviceLabel: u.deviceLabel,
    registeredAtMs: u.createdAt,
  };
}

export function AdminUsersPage() {
  const { fetchAllUsersForAdmin, adminAdjustUserCoins, adminToggleUserStatus, pushToast } = useApp();
  const { registeredUsers, refreshAdminUsers, patchServerUser, hasPasswordSession } = useAdminAuth();
  const [firestoreUsers, setFirestoreUsers] = useState<UserProfile[]>([]);
  const [store, setStore] = useState<EnterpriseAdminStore>(() => loadEnterpriseAdminStore());
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;
  const [copiedUid, setCopiedUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [adjustTarget, setAdjustTarget] = useState<UnifiedAdminUser | null>(null);
  const [delta, setDelta] = useState('100');
  const [reason, setReason] = useState('Admin balance adjustment');

  const [profileTarget, setProfileTarget] = useState<UnifiedAdminUser | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<UnifiedAdminUser | null>(null);
  const [suspendReason, setSuspendReason] = useState('Fair-play policy review');

  const reload = async () => {
    setLoading(true);
    try {
      const [, fsRows] = await Promise.all([
        hasPasswordSession ? refreshAdminUsers() : Promise.resolve([]),
        fetchAllUsersForAdmin().catch(() => [] as UserProfile[]),
      ]);
      setFirestoreUsers(fsRows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPasswordSession]);

  // Merge live permanent server registry + Firestore users (deduplicated by uid, newest first)
  const users = useMemo<UnifiedAdminUser[]>(() => {
    const map = new Map<string, UnifiedAdminUser>();
    for (const u of firestoreUsers) {
      map.set(u.uid, { ...u, source: 'firestore' });
    }
    for (const su of registeredUsers) {
      map.set(su.uid, mapServerUser(su));
    }
    return Array.from(map.values()).sort((a, b) => (b.registeredAtMs || 0) - (a.registeredAtMs || 0));
  }, [firestoreUsers, registeredUsers]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.referralCode.toLowerCase().includes(q) ||
        (u.referredBy || '').toLowerCase().includes(q) ||
        (u.mobile || '').toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, statusFilter, debouncedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  const handleCopyUid = (uid: string) => {
    navigator.clipboard?.writeText(uid).catch(() => {});
    setCopiedUid(uid);
    pushToast('Player ID copied!', 'success');
    window.setTimeout(() => setCopiedUid(null), 1500);
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const n = Number(delta);
    if (!Number.isFinite(n) || n === 0) return;
    if (adjustTarget.source === 'server') {
      const res = await patchServerUser(adjustTarget.uid, { coinDelta: n });
      if (res.ok) {
        pushToast(`Adjusted ${adjustTarget.displayName} by ${n >= 0 ? '+' : ''}₹${n}.`, 'success');
      } else {
        pushToast(res.error || 'Could not update balance.', 'error');
      }
    } else {
      await adminAdjustUserCoins(adjustTarget.uid, adjustTarget.displayName, n, reason);
    }
    setAdjustTarget(null);
    reload();
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    const nextStore = patchEnterpriseAdminStore((curr) => ({
      ...curr,
      suspensionReasons: {
        ...curr.suspensionReasons,
        [suspendTarget.uid]: {
          reason: suspendReason.trim() || 'Suspended by administrator',
          at: Date.now(),
        },
      },
    }));
    setStore(nextStore);
    if (suspendTarget.source === 'server') {
      const res = await patchServerUser(suspendTarget.uid, { status: 'suspended' });
      if (res.ok) pushToast(`${suspendTarget.displayName} suspended.`, 'info');
      else pushToast(res.error || 'Could not suspend user.', 'error');
    } else {
      await adminToggleUserStatus(suspendTarget.uid, suspendTarget.displayName, 'suspended');
    }
    setSuspendTarget(null);
    reload();
  };

  const handleActivateUser = async (u: UnifiedAdminUser) => {
    if (u.source === 'server') {
      const res = await patchServerUser(u.uid, { status: 'active' });
      if (res.ok) pushToast(`${u.displayName} activated.`, 'success');
      else pushToast(res.error || 'Could not activate user.', 'error');
    } else {
      await adminToggleUserStatus(u.uid, u.displayName, 'active');
    }
    reload();
  };

  const handlePasswordResetFlag = (u: UnifiedAdminUser) => {
    const nextStore = patchEnterpriseAdminStore((curr) => ({
      ...curr,
      passwordResetRequests: [
        { uid: u.uid, name: u.displayName, at: Date.now() },
        ...curr.passwordResetRequests.slice(0, 30),
      ],
    }));
    setStore(nextStore);
    pushToast(`Logged secure password reset request for ${u.displayName}`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">
            Live Permanent Registry · Auto-updates instantly on new registration from any device
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            User Management
          </h1>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-amber-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, mobile, UID, invite code..."
              className="w-full border rounded-xl pl-9 pr-3 py-2 text-xs outline-none"
            />
          </div>
          <button
            type="button"
            onClick={reload}
            className="px-3 py-2 rounded-xl border border-amber-400/30 bg-white/[0.05] hover:bg-white/[0.1] text-amber-200 text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            title="Refresh users"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Status Filter Switch */}
      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'active', 'suspended'] as const).map((st) => {
          const count = st === 'all' ? users.length : users.filter((u) => u.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-display font-bold capitalize cursor-pointer border transition-colors ${
                statusFilter === st
                  ? 'bg-amber-400 text-[#1c0308] border-amber-200'
                  : 'bg-white/[0.04] text-amber-100/75 border-amber-400/20 hover:text-white'
              }`}
            >
              {st} ({count})
            </button>
          );
        })}
      </div>

      <div className="glass-panel rounded-3xl p-5">
        {loading && users.length === 0 ? (
          <div className="space-y-3 py-4 animate-pulse" role="status" aria-label="Loading players">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-white/[0.05] border border-white/10" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-xs text-amber-200/70 py-8 text-center">
            No registered players found yet. New registrations from any device appear here instantly.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Player</th>
                  <th className="py-2.5 pr-4 font-medium">Mobile / Device</th>
                  <th className="py-2.5 pr-4 font-medium">User ID (UID)</th>
                  <th className="py-2.5 pr-4 font-medium">VIP</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Balance (₹)</th>
                  <th className="py-2.5 pr-4 font-medium text-right">W / Played</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pagedUsers.map((u) => {
                  const vip = computeVipLevel((u.gamesPlayed || 0) * 50, store.vipTiers);
                  const suspReason = store.suspensionReasons[u.uid]?.reason;
                  return (
                    <tr key={u.uid} className="hover:bg-white/[0.03]">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar name={u.displayName} size="xs" />
                          <div>
                            <span className="font-semibold text-white whitespace-nowrap block">{u.displayName}</span>
                            <span className="text-[10px] font-mono text-amber-200/65">
                              Code: {u.referralCode}
                              {u.referredBy ? ` · Invited: ${u.referredBy}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {u.mobile ? (
                          <div>
                            <span className="font-mono text-[11px] text-amber-100 inline-flex items-center gap-1">
                              <Smartphone className="w-3 h-3 text-amber-300" /> {u.mobile}
                            </span>
                            <p className="text-[10px] text-amber-200/55">
                              {u.deviceLabel || 'Web'}
                              {u.registeredAtMs ? ` · ${new Date(u.registeredAtMs).toLocaleDateString()}` : ''}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[10px] text-amber-200/50">Cloud Profile</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => handleCopyUid(u.uid)}
                          className="inline-flex items-center gap-1.5 font-mono text-[11px] text-amber-100/80 hover:text-amber-300 bg-black/35 px-2 py-1 rounded-lg cursor-pointer"
                        >
                          <span>{u.uid.slice(0, 10)}…</span>
                          {copiedUid === u.uid ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-70" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-300 bg-amber-400/15 px-2 py-0.5 rounded-md">
                          <Crown className="w-3 h-3" /> {vip.badgeLabel}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-amber-300 tabular-nums whitespace-nowrap font-bold">
                        ₹{formatCoins(u.coinBalance)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-amber-100/80 tabular-nums">
                        {u.wins}/{u.gamesPlayed}
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`font-semibold capitalize ${u.status === 'active' ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {u.status}
                        </span>
                        {u.status === 'suspended' && suspReason && (
                          <p className="text-[10px] text-rose-200/75 max-w-[140px] truncate" title={suspReason}>
                            {suspReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setProfileTarget(u)}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-amber-100 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" /> Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => setAdjustTarget(u)}
                          className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Coins className="w-3 h-3" /> Amount
                        </button>
                        {u.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => setSuspendTarget(u)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldAlert className="w-3 h-3" /> Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleActivateUser(u)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldCheck className="w-3 h-3" /> Activate
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div className="mt-4 pt-3 border-t border-amber-400/15 flex items-center justify-between text-xs text-amber-200/80">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-amber-400/30 bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="font-mono text-[11px] text-amber-300">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1 rounded-lg border border-amber-400/30 bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* User Profile Drawer Modal */}
      {profileTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-end p-0 sm:p-4">
          <div className="glass-panel rounded-none sm:rounded-3xl w-full sm:max-w-md h-full sm:h-auto sm:max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <PlayerAvatar name={profileTarget.displayName} size="md" />
                <div>
                  <h2 className="font-display font-bold text-lg text-white">{profileTarget.displayName}</h2>
                  <p className="text-[11px] font-mono text-amber-300">{profileTarget.uid}</p>
                </div>
              </div>
              <button type="button" onClick={() => setProfileTarget(null)} className="p-1.5 text-amber-200 hover:bg-white/10 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-black/35 p-3">
                <p className="text-amber-200/70">Wallet Balance</p>
                <p className="font-mono text-base font-bold text-amber-300 mt-0.5">₹{formatCoins(profileTarget.coinBalance)}</p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <p className="text-amber-200/70">VIP Level</p>
                <p className="font-mono text-base font-bold text-white mt-0.5">
                  {computeVipLevel((profileTarget.gamesPlayed || 0) * 50, store.vipTiers).badgeLabel}
                </p>
              </div>
              {profileTarget.mobile && (
                <div className="rounded-xl bg-black/35 p-3 col-span-2">
                  <p className="text-amber-200/70">Registered Mobile</p>
                  <p className="font-mono text-sm font-bold text-white mt-0.5">{profileTarget.mobile}</p>
                </div>
              )}
              {profileTarget.email && (
                <div className="rounded-xl bg-black/35 p-3 col-span-2">
                  <p className="text-amber-200/70">Email</p>
                  <p className="font-mono text-xs font-semibold text-amber-100 mt-0.5 break-all">{profileTarget.email}</p>
                </div>
              )}
              <div className="rounded-xl bg-black/35 p-3">
                <p className="text-amber-200/70">Matches / Wins</p>
                <p className="font-mono text-sm font-bold text-white mt-0.5">{profileTarget.gamesPlayed} / {profileTarget.wins}</p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <p className="text-amber-200/70">Tournament Wins</p>
                <p className="font-mono text-sm font-bold text-emerald-300 mt-0.5">{profileTarget.rushWins || 0}</p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <p className="text-amber-200/70">Referral Code</p>
                <p className="font-mono text-sm font-bold text-amber-200 mt-0.5">{profileTarget.referralCode}</p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <p className="text-amber-200/70">Direct Referrals</p>
                <p className="font-mono text-sm font-bold text-white mt-0.5">{profileTarget.inviteCount || 0}</p>
              </div>
            </div>

            <div className="rounded-2xl bg-black/35 p-4 space-y-1.5 text-xs">
              <p className="font-semibold text-amber-200">Account Activity &amp; Status</p>
              <p className="text-amber-100/75">Status: <span className="capitalize font-semibold text-white">{profileTarget.status}</span></p>
              {profileTarget.referredBy && (
                <p className="text-amber-100/75">Invite Code Used: <span className="font-mono text-amber-300">{profileTarget.referredBy}</span></p>
              )}
              {profileTarget.deviceLabel && (
                <p className="text-amber-100/75">Device: <span className="font-mono">{profileTarget.deviceLabel}</span></p>
              )}
              {profileTarget.registeredAtMs && (
                <p className="text-amber-100/75">Registered: <span className="font-mono">{new Date(profileTarget.registeredAtMs).toLocaleString()}</span></p>
              )}
              <p className="text-amber-100/75">Source: <span className="font-mono uppercase">{profileTarget.source}</span></p>
            </div>

            <button
              type="button"
              onClick={() => handlePasswordResetFlag(profileTarget)}
              className="btn-3d-blue w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" /> Log Secure Password Reset Request
            </button>
          </div>
        </div>
      )}

      {/* Suspend With Reason Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleConfirmSuspend} className="glass-panel rounded-3xl max-w-sm w-full p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-white">Suspend {suspendTarget.displayName}</h2>
            <div>
              <label className="block text-xs text-amber-200/80 mb-1">Suspension Reason (logged in audit)</label>
              <textarea
                rows={3}
                required
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 text-xs outline-none resize-none"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setSuspendTarget(null)} className="flex-1 glass-panel py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="flex-1 btn-3d-coral py-2.5 rounded-xl text-xs font-bold cursor-pointer">
                Suspend Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Balance Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAdjust} className="glass-panel rounded-3xl max-w-sm w-full p-6 space-y-4">
            <div>
              <h2 className="font-display font-bold text-lg text-white">
                Adjust Balance — {adjustTarget.displayName}
              </h2>
              <p className="text-[11px] font-mono text-amber-200/70 mt-0.5 break-all">
                UID: {adjustTarget.uid} · Current: ₹{formatCoins(adjustTarget.coinBalance)}
              </p>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {['+100', '+500', '+1000', '-100', '-500'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDelta(val.replace('+', ''))}
                  className={`py-1.5 rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
                    val.startsWith('+')
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs text-amber-200/80 mb-1">Amount (+ credit or - deduct)</label>
              <input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-sm font-mono outline-none" />
            </div>
            <div>
              <label className="block text-xs text-amber-200/80 mb-1">Audit Reason</label>
              <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} className="w-full border rounded-xl px-3 py-2 text-sm outline-none" />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setAdjustTarget(null)} className="flex-1 glass-panel py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="flex-1 btn-3d-gold py-2.5 rounded-xl text-xs font-bold cursor-pointer">
                Apply Change
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
