import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Search, Trophy, Users } from 'lucide-react';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import {
  buildDailyTop100,
  formatCountdown,
  getLeaderboardDayIndex,
  getMsUntilNextRefresh,
} from '../../lib/leaderboardRoster';
import { formatCoins } from '../../lib/validation';

type SortKey = 'winnerAmount' | 'inviteCount';

export function LeaderboardPage() {
  const [dayIndex, setDayIndex] = useState<number>(() => getLeaderboardDayIndex());
  const [msLeft, setMsLeft] = useState<number>(() => getMsUntilNextRefresh());
  const [sortBy, setSortBy] = useState<SortKey>('winnerAmount');
  const [search, setSearch] = useState('');

  // Auto-tick countdown and rotate names + winner amounts automatically every 24 hours
  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextDay = getLeaderboardDayIndex();
      setDayIndex((prev) => (prev !== nextDay ? nextDay : prev));
      setMsLeft(getMsUntilNextRefresh());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Strictly Top 100 rotating roster ONLY (registered players never appear)
  const roster = useMemo(() => buildDailyTop100(dayIndex), [dayIndex]);

  const sortedAll = useMemo(() => {
    return [...roster].sort((a, b) => b[sortBy] - a[sortBy]);
  }, [roster, sortBy]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedAll;
    return sortedAll.filter((p) => p.displayName.toLowerCase().includes(q));
  }, [sortedAll, search]);

  const topThree = sortedAll.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <p className="text-xs text-slate-400">Daily Top 100 Winners</p>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400/12 border border-amber-400/35 font-mono text-[11px] text-amber-300 tabular-nums">
              <Clock className="w-3 h-3" />
              Refreshes in {formatCountdown(msLeft)}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            Leaderboard
          </h1>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-white/[0.06] border border-white/10 self-start">
          {[
            { id: 'winnerAmount', label: 'Winner Amount (₹)' },
            { id: 'inviteCount', label: 'Friends Added' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSortBy(tab.id as SortKey)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                sortBy === tab.id ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-amber-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top 3 Highlight Cards with Gender-Matched Avatars & Winner Amount */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {topThree.map((p, idx) => (
          <div
            key={p.uid}
            className={`glass-panel rounded-2xl p-4 flex items-center gap-3 border ${
              idx === 0
                ? 'border-amber-400/55 bg-amber-400/[0.08]'
                : idx === 1
                ? 'border-slate-300/35'
                : 'border-amber-600/35'
            }`}
          >
            <div className="flex flex-col items-center justify-center w-9 shrink-0">
              <Trophy
                className={`w-5 h-5 ${
                  idx === 0 ? 'text-amber-300' : idx === 1 ? 'text-slate-200' : 'text-amber-500'
                }`}
              />
              <span className="font-mono text-[11px] font-bold text-slate-300">#{idx + 1}</span>
            </div>
            <PlayerAvatar
              avatarId={p.avatarId}
              frameId={p.frameId}
              name={p.displayName}
              gender={p.gender}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="font-display font-bold text-sm text-white truncate">{p.displayName}</p>
              <p className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                ₹{formatCoins(p.winnerAmount)}
              </p>
              <p className="text-[11px] font-mono text-emerald-300/90 tabular-nums">
                {p.inviteCount} friends added
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Search + Top 100 Table (ONLY Rank, Player, Friends Added, Winner Amount) */}
      <div className="glass-panel rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search winner name..."
              className="w-full bg-[#09090d] border border-white/15 focus:border-amber-400 rounded-xl pl-9 pr-3.5 py-2 text-xs text-white outline-none"
            />
          </div>
          <p className="text-xs font-mono text-slate-400 tabular-nums flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-amber-300" />
            Top {visibleRows.length} Winners
          </p>
        </div>

        <div className="overflow-x-auto max-h-[68vh] overflow-y-auto">
          <table className="w-full text-left text-sm min-w-[420px]">
            <thead className="sticky top-0 z-10 bg-[#0b0a0e] text-xs text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-3 pr-3 font-medium w-16">Rank</th>
                <th className="py-3 pr-3 font-medium">Player</th>
                <th className="py-3 pr-3 font-medium text-right">Friends Added</th>
                <th className="py-3 text-right font-medium">Winner Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {visibleRows.map((p, idx) => (
                <tr key={p.uid} className="hover:bg-white/[0.03]">
                  <td className="py-3 pr-3 font-mono font-bold tabular-nums">
                    {idx === 0 && !search ? (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Trophy className="w-4 h-4" /> 1
                      </span>
                    ) : (
                      <span className="text-slate-300">#{idx + 1}</span>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        avatarId={p.avatarId}
                        frameId={p.frameId}
                        name={p.displayName}
                        gender={p.gender}
                        size="xs"
                      />
                      <span className="font-semibold text-white whitespace-nowrap">{p.displayName}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-emerald-300 font-semibold tabular-nums">
                    {p.inviteCount}
                  </td>
                  <td className="py-3 text-right font-mono text-amber-300 font-bold tabular-nums">
                    ₹{formatCoins(p.winnerAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
