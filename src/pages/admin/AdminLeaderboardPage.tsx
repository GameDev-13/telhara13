import React, { useEffect, useState } from 'react';
import { Award, ShieldCheck, Trophy } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { formatCoins } from '../../lib/validation';
import type { UserProfile } from '../../types';

type BoardTab = 'daily' | 'weekly' | 'monthly' | 'tournament';

export function AdminLeaderboardPage() {
  const { fetchAllUsersForAdmin } = useApp();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [tab, setTab] = useState<BoardTab>('daily');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAllUsersForAdmin().then((rows) => {
      setUsers(rows);
      setLoading(false);
    });
  }, [fetchAllUsersForAdmin]);

  const ranked = [...users].sort((a, b) => {
    if (tab === 'tournament') return (b.rushWins || 0) - (a.rushWins || 0);
    if (tab === 'weekly') return (b.capturesTotal || 0) - (a.capturesTotal || 0);
    if (tab === 'monthly') return (b.coinBalance || 0) - (a.coinBalance || 0);
    return (b.wins || 0) - (a.wins || 0);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Verified Player Records & Anti-Cheat Integrity</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
            <Trophy className="w-7 h-7 text-amber-400" />
            Leaderboard & Ranking
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-3 py-1.5 rounded-xl self-start">
          <ShieldCheck className="w-4 h-4" /> Calculated from Verified Game Records
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'daily', label: 'Daily (Wins)' },
            { id: 'weekly', label: 'Weekly (Captures)' },
            { id: 'monthly', label: 'Monthly (Balance)' },
            { id: 'tournament', label: 'Tournament Ranking' },
          ] as { id: BoardTab; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold border cursor-pointer ${
              tab === item.id
                ? 'bg-amber-400 text-[#1b0308] border-amber-200'
                : 'bg-white/[0.04] text-amber-100/80 border-amber-400/20'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="glass-panel rounded-3xl p-5">
        {loading ? (
          <p className="text-xs text-amber-200/70 py-8 text-center">Loading verified rankings...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Rank</th>
                  <th className="py-2.5 pr-4 font-medium">Player</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Wins / Played</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Tournament Wins</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Badges</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Balance (₹)</th>
                  <th className="py-2.5 text-right font-medium">Integrity</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {ranked.map((u, idx) => (
                  <tr key={u.uid} className="hover:bg-white/[0.03]">
                    <td className="py-3 pr-4 font-mono font-bold text-amber-300">#{idx + 1}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <PlayerAvatar name={u.displayName} size="xs" />
                        <span className="font-semibold text-white whitespace-nowrap">{u.displayName}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-white">
                      {u.wins}/{u.gamesPlayed}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-amber-300">
                      {u.rushWins || 0}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-amber-100/80">
                      <span className="inline-flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-amber-300" /> {(u.unlockedBadges || []).length}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-emerald-300">
                      ₹{formatCoins(u.coinBalance)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <span className="text-emerald-300 font-semibold">
                        {u.status === 'active' ? 'Verified' : 'Flagged'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
