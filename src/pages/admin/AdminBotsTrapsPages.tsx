import React, { useState } from 'react';
import { Bot, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type BotControlConfig,
} from '../../lib/adminStore';
import type { BotDifficulty, TrapConfig } from '../../types';

export function AdminBotsPage() {
  const { platformSettings, savePlatformSettings, matches } = useApp();
  const [difficulty, setDifficulty] = useState<BotDifficulty>(platformSettings.defaultBotDifficulty);
  const [thinkingMs, setThinkingMs] = useState(platformSettings.botThinkingMs);
  const [botCfg, setBotCfg] = useState<BotControlConfig>(() => loadEnterpriseAdminStore().botControl);
  const [saving, setSaving] = useState(false);

  const botMatches = matches.filter((m) => m.playerNames.some((n) => /bot|computer/i.test(n)));
  const botWins = botMatches.filter((m) => /bot|computer/i.test(m.winnerName)).length;

  const handleSave = async () => {
    setSaving(true);
    patchEnterpriseAdminStore((curr) => ({ ...curr, botControl: botCfg }));
    await savePlatformSettings(
      { defaultBotDifficulty: difficulty, botThinkingMs: thinkingMs },
      'Grandmaster Bot',
      `Set bot skill to ${difficulty} (${thinkingMs}ms pacing, enabled: ${botCfg.enabled})`
    );
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Genuine Tactical AI Skill · Fair Dice Guarantee</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
            <Bot className="w-7 h-7 text-amber-400" />
            Grandmaster Bot Management
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setBotCfg((prev) => ({ ...prev, enabled: !prev.enabled }))}
          className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer self-start ${
            botCfg.enabled ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-rose-500/20 border-rose-400 text-rose-200'
          }`}
        >
          Bots {botCfg.enabled ? 'Enabled' : 'Disabled'}
        </button>
      </div>

      {/* Explicit Fair Play Guarantee */}
      <div className="glass-panel rounded-2xl p-4 border border-emerald-400/35 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-xs text-emerald-100/90 leading-relaxed">
          <strong>Fair-Play AI Policy:</strong> Bot difficulty represents genuine gameplay heuristics (captures, star-square safety, home-stretch prioritization). Bots never cheat or manipulate dice outcomes.
        </p>
      </div>

      {/* Performance Analytics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Bot Matches Logged</p>
          <p className="font-mono text-2xl font-bold text-white mt-1 tabular-nums">{botMatches.length}</p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Bot Wins</p>
          <p className="font-mono text-2xl font-bold text-amber-300 mt-1 tabular-nums">{botWins}</p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Bot Win Rate</p>
          <p className="font-mono text-2xl font-bold text-emerald-300 mt-1 tabular-nums">
            {botMatches.length > 0 ? `${Math.round((botWins / botMatches.length) * 100)}%` : '0%'}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Response Delay</p>
          <p className="font-mono text-2xl font-bold text-white mt-1 tabular-nums">{thinkingMs} ms</p>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-6 space-y-6">
        <div>
          <p className="text-xs font-semibold text-amber-200 mb-3">AI Skill Level</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { id: 'easy', title: 'Beginner', desc: 'Friendly random-leaning moves ideal for newcomers.' },
              { id: 'balanced', title: 'Intermediate', desc: 'Spots visible captures while keeping matches balanced.' },
              { id: 'tactical', title: 'Advanced', desc: 'Prioritizes safe star tiles, home stretches, and smart captures.' },
              { id: 'grandmaster', title: 'Grandmaster', desc: 'Maximum tactical lookahead & threat avoidance using 100% fair dice.' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDifficulty(item.id as BotDifficulty)}
                className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                  difficulty === item.id
                    ? 'bg-amber-400/20 border-amber-400 shadow-[0_0_16px_rgba(245,184,46,0.2)]'
                    : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.07]'
                }`}
              >
                <p className="font-display font-bold text-sm text-white">{item.title}</p>
                <p className="text-xs text-amber-100/70 mt-1">{item.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-amber-400/15">
          <div>
            <label className="block text-xs font-semibold text-amber-200 mb-1.5">Move Style Heuristic</label>
            <select
              value={botCfg.moveStyle}
              onChange={(e) => setBotCfg({ ...botCfg, moveStyle: e.target.value as BotControlConfig['moveStyle'] })}
              className="w-full border rounded-xl px-3.5 py-2 text-sm outline-none capitalize"
            >
              <option value="balanced">Balanced</option>
              <option value="aggressive">Aggressive (Capture Focused)</option>
              <option value="defensive">Defensive (Safe Star Priority)</option>
              <option value="optimal">Optimal Grandmaster</option>
            </select>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-200">Bot Response Delay</span>
              <span className="font-mono text-amber-300 tabular-nums">{thinkingMs} ms</span>
            </div>
            <input
              type="range"
              min={350}
              max={2000}
              step={50}
              value={thinkingMs}
              onChange={(e) => setThinkingMs(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="btn-3d-gold px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Syncing...' : 'Save Bot Settings'}
        </button>
      </div>
    </div>
  );
}

export function AdminTrapsPage() {
  const { platformSettings, savePlatformSettings } = useApp();
  const [enabled, setEnabled] = useState(platformSettings.trapConfig.enabled);
  const [traps, setTraps] = useState<TrapConfig['traps']>(platformSettings.trapConfig.traps);
  const [newTile, setNewTile] = useState('12');
  const [newEffect, setNewEffect] = useState<TrapConfig['traps'][number]['effect']>('back_3');
  const [saving, setSaving] = useState(false);

  const EFFECT_LABELS: Record<TrapConfig['traps'][number]['effect'], string> = {
    back_3: 'Slip -3',
    back_6: 'Slip -6',
    skip_turn: 'Freeze',
    to_base: 'To Base',
    hop_4: 'Boost +4',
  };

  const addTrap = () => {
    const idx = Math.min(51, Math.max(1, Number(newTile) || 1));
    setTraps((prev) => [
      ...prev,
      { id: `t_${Date.now()}`, trackIndex: idx, label: EFFECT_LABELS[newEffect], effect: newEffect },
    ]);
  };

  const handleSave = async () => {
    setSaving(true);
    await savePlatformSettings(
      { trapConfig: { enabled, traps } },
      'Trap Configuration',
      `Saved ${traps.length} trap tiles (enabled: ${enabled})`
    );
    setSaving(false);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-extrabold text-white">Trap Configuration</h1>
          <p className="text-xs text-amber-200/75 mt-1">Customize hazard squares synced live to Trap Mode boards.</p>
        </div>
        <button
          type="button"
          onClick={() => setEnabled((e) => !e)}
          className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer self-start ${
            enabled ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-rose-500/15 border-rose-400 text-rose-200'
          }`}
        >
          Traps {enabled ? 'Enabled' : 'Disabled'}
        </button>
      </div>

      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-end gap-3 pb-4 border-b border-amber-400/15">
          <div>
            <label className="block text-[11px] text-amber-200/75 mb-1">Track Index (1-51)</label>
            <input
              type="number"
              min={1}
              max={51}
              value={newTile}
              onChange={(e) => setNewTile(e.target.value)}
              className="w-28 border rounded-xl px-3 py-2 font-mono text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/75 mb-1">Effect</label>
            <select
              value={newEffect}
              onChange={(e) => setNewEffect(e.target.value as typeof newEffect)}
              className="border rounded-xl px-3 py-2 text-sm outline-none"
            >
              <option value="back_3">Slip Back 3</option>
              <option value="back_6">Slip Back 6</option>
              <option value="skip_turn">Freeze (Skip Turn)</option>
              <option value="to_base">Bounce to Base</option>
              <option value="hop_4">Bonus Boost +4</option>
            </select>
          </div>
          <button
            type="button"
            onClick={addTrap}
            className="btn-3d-blue px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Tile
          </button>
        </div>

        <div className="space-y-2">
          {traps.map((t) => (
            <div key={t.id} className="rounded-xl bg-white/[0.04] border border-amber-400/15 px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <span className="font-mono text-xs text-amber-200/75 mr-3">Tile #{t.trackIndex}</span>
                <span className={`text-sm font-semibold ${t.effect === 'hop_4' ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {t.label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTraps((prev) => prev.filter((x) => x.id !== t.id))}
                className="p-1.5 rounded-lg text-amber-200/60 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                aria-label={`Remove trap at tile ${t.trackIndex}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="btn-3d-gold px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Syncing...' : 'Save Trap Configuration'}
        </button>
      </div>
    </div>
  );
}
