import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { History, PlayCircle, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatDuration } from '../../lib/validation';
import type { GameModeId, MatchRecord } from '../../types';

export function HistoryPage() {
  const { matches, platformSettings } = useApp();
  const [filterMode, setFilterMode] = useState<'all' | GameModeId>('all');
  const [selectedReplay, setSelectedReplay] = useState<MatchRecord | null>(null);

  const visible = matches.filter((m) => (filterMode === 'all' ? true : m.mode === filterMode));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400 mb-1">
            {matches.length} completed match{matches.length === 1 ? '' : 'es'} · Replay logs saved automatically
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            Match History
          </h1>
        </div>

        <select
          value={filterMode}
          onChange={(e) => setFilterMode(e.target.value as typeof filterMode)}
          className="bg-[#0e0d12] border border-amber-400/30 rounded-xl px-4 py-2 text-xs font-semibold text-amber-100 outline-none self-start"
          aria-label="Filter by mode"
        >
          <option value="all">All Modes</option>
          {(Object.keys(platformSettings.modes) as GameModeId[]).map((id) => (
            <option key={id} value={id}>
              {platformSettings.modes[id].name}
            </option>
          ))}
        </select>
      </div>

      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        {visible.length === 0 ? (
          <div className="text-center py-12">
            <History className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="text-sm font-medium text-white">No match records yet</p>
            <p className="text-xs text-slate-400 mt-1 mb-5">Finish a match in any mode to see stats and turn-by-turn replay logs.</p>
            <Link to="/play" className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex">
              Play a Match
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-3 pr-4 font-medium">Mode</th>
                  <th className="py-3 pr-4 font-medium">Outcome</th>
                  <th className="py-3 pr-4 font-medium">Winner</th>
                  <th className="py-3 pr-4 font-medium text-right">Duration</th>
                  <th className="py-3 pr-4 font-medium text-right">Rs (₹)</th>
                  <th className="py-3 text-right font-medium">Replay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {visible.map((m) => (
                  <tr key={m.id} className="hover:bg-white/[0.03]">
                    <td className="py-3.5 pr-4 font-semibold text-white">
                      {platformSettings.modes[m.mode]?.name || m.mode}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`text-xs font-semibold capitalize ${
                          m.outcome === 'win' ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {m.outcome}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-slate-300">{m.winnerName}</td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs text-slate-400 tabular-nums">
                      {formatDuration(m.durationSec)}
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs text-amber-300 tabular-nums">
                      +₹{m.coinsDelta}
                    </td>
                    <td className="py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReplay(m)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-white cursor-pointer"
                      >
                        <PlayCircle className="w-4 h-4" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Interactive Replay Timeline Drawer */}
      {selectedReplay && (
        <div className="fixed inset-0 z-50 bg-black/82 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden border border-amber-400/30">
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-lg text-white">
                  {platformSettings.modes[selectedReplay.mode]?.name} Replay
                </h2>
                <p className="text-xs text-slate-400">
                  Winner: {selectedReplay.winnerName} · Captures: {selectedReplay.captures}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReplay(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
                aria-label="Close replay"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2.5">
              {selectedReplay.replay && selectedReplay.replay.length > 0 ? (
                selectedReplay.replay.map((ev, i) => (
                  <div key={i} className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono text-slate-400 mr-2">T{ev.turn}</span>
                      <span className="font-semibold text-white">{ev.player}</span>
                      <span className="text-slate-300 ml-1.5">{ev.action}</span>
                    </div>
                    <span className="font-mono font-bold text-amber-300 shrink-0">Roll {ev.roll}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 text-center py-6">No turn events recorded for this match.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
