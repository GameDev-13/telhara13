import React, { useEffect, useState } from 'react';
import { Gamepad2, Globe, Save, ShieldCheck, Timer, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useAdminAuth, type MpAdminConfig } from '../../contexts/AdminAuthContext';
import {
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type GameControlConfig,
} from '../../lib/adminStore';
import type { GameModeId } from '../../types';

const DEFAULT_MP_CONFIG: MpAdminConfig = {
  onlineEnabled: true,
  inviteExpiryMinutes: 10,
  maxPlayers: 4,
  allowBetMatches: true,
};

export function AdminModesPage() {
  const { platformSettings, savePlatformSettings, pushToast } = useApp();
  const { hasPasswordSession, fetchMpAdminOverview, updateMpAdminConfig } = useAdminAuth();

  const [modes, setModes] = useState(platformSettings.modes);
  const [announcement, setAnnouncement] = useState(platformSettings.announcement);
  const [gc, setGc] = useState<GameControlConfig>(() => loadEnterpriseAdminStore().gameControl);
  const [mpCfg, setMpCfg] = useState<MpAdminConfig>(DEFAULT_MP_CONFIG);
  const [mpLoaded, setMpLoaded] = useState(false);
  const [mpSaving, setMpSaving] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setModes(platformSettings.modes);
  }, [platformSettings.modes]);

  useEffect(() => {
    setAnnouncement(platformSettings.announcement);
  }, [platformSettings.announcement]);

  useEffect(() => {
    let active = true;
    if (!hasPasswordSession) return;
    fetchMpAdminOverview().then((res) => {
      if (!active) return;
      if (res.ok && res.data?.config) {
        setMpCfg(res.data.config);
        setMpLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchMpAdminOverview, hasPasswordSession]);

  const handleSaveMpOnly = async () => {
    setMpSaving(true);
    const res = await updateMpAdminConfig({
      onlineEnabled: mpCfg.onlineEnabled,
      allowBetMatches: mpCfg.allowBetMatches,
      inviteExpiryMinutes: Math.max(1, Math.min(60, Math.floor(Number(mpCfg.inviteExpiryMinutes) || 10))),
      maxPlayers: Math.max(2, Math.min(4, Math.floor(Number(mpCfg.maxPlayers) || 4))),
    });
    setMpSaving(false);
    if (!res.ok) {
      pushToast(res.error || 'Could not update live online multiplayer controls.', 'error');
      return;
    }
    if (res.data?.config) setMpCfg(res.data.config);
    pushToast('Live Online Multiplayer rules updated!', 'success');
  };

  const handleSave = async () => {
    setSaving(true);
    patchEnterpriseAdminStore((curr) => ({ ...curr, gameControl: gc }));
    await savePlatformSettings(
      { modes, announcement, maintenanceMode: gc.maintenanceMode },
      'Ludo Game Control',
      'Updated game modes, names, descriptions, rules, rewards, turn/match duration, and player limits'
    );

    if (hasPasswordSession) {
      const mpRes = await updateMpAdminConfig({
        onlineEnabled: mpCfg.onlineEnabled,
        allowBetMatches: mpCfg.allowBetMatches,
        inviteExpiryMinutes: Math.max(1, Math.min(60, Math.floor(Number(mpCfg.inviteExpiryMinutes) || 10))),
        maxPlayers: Math.max(2, Math.min(4, Math.floor(Number(mpCfg.maxPlayers) || 4))),
      });
      if (mpRes.ok && mpRes.data?.config) {
        setMpCfg(mpRes.data.config);
      }
    }

    setSaving(false);
    pushToast('All game controls & mode edits saved live!', 'success');
  };

  const toggleFlags: { key: keyof GameControlConfig; label: string; desc: string }[] = [
    { key: 'ludoEnabled', label: 'Enable / Disable Ludo (Global)', desc: 'Master switch for all Ludo tables' },
    { key: 'classicEnabled', label: 'Classic Ludo', desc: 'Standard traditional rule mode' },
    { key: 'quickLudoEnabled', label: 'Quick Ludo', desc: 'Fast-paced shortened matches' },
    { key: 'twoPlayerEnabled', label: '2 Player Mode', desc: 'Head-to-head 1v1 lobbies' },
    { key: 'fourPlayerEnabled', label: '4 Player Mode', desc: 'Full 4-corner board battles' },
    { key: 'team2v2Enabled', label: 'Team Up 2v2', desc: 'Opposite-corner partner mode' },
    { key: 'playWithBotEnabled', label: 'Play with Bot', desc: 'Single-player vs fair AI' },
    { key: 'playWithFriendsEnabled', label: 'Play with Friends', desc: 'Private room & pass-and-play' },
    { key: 'grandmasterBotEnabled', label: 'Grandmaster Bot', desc: 'Maximum skill tactical AI' },
    { key: 'maintenanceMode', label: 'Game Maintenance Mode', desc: 'Pause new match launches safely' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Full Mode Editor, Live Multiplayer Rules & Fair Controls</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
            <Gamepad2 className="w-7 h-7 text-amber-400" />
            Game & Multiplayer Control
          </h1>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Syncing...' : 'Save & Sync Live'}
        </button>
      </div>

      {/* Live Online Multiplayer & Invite Code Control */}
      <div className="glass-panel rounded-3xl p-6 space-y-4 border border-amber-400/35">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-amber-300" />
              Live Online Multiplayer & Invitation Code Control
            </h2>
            <p className="text-xs text-amber-100/70 mt-0.5">
              Controls the real-time Socket.IO room server instantly — invite code expiry timer, max players, and bet rooms.
            </p>
          </div>
          <button
            type="button"
            disabled={mpSaving || !hasPasswordSession}
            onClick={handleSaveMpOnly}
            className="btn-3d-gold px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 self-start cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {mpSaving ? 'Applying...' : 'Apply Live Rules'}
          </button>
        </div>

        {!hasPasswordSession && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-4 py-2.5 text-xs text-amber-200">
            Unlock with your Admin ID &amp; Passcode (or verified Owner session) to edit live online room server settings.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-black/30 border border-amber-400/15 p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="font-display font-bold text-xs text-white">Online Multiplayer</p>
              <p className="text-[11px] text-amber-100/60">Allow room create / join</p>
            </div>
            <button
              type="button"
              onClick={() => setMpCfg((prev) => ({ ...prev, onlineEnabled: !prev.onlineEnabled }))}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                mpCfg.onlineEnabled ? 'bg-emerald-500' : 'bg-white/15'
              }`}
            >
              <div className={`w-5 h-5 rounded-full bg-white transition-transform ${mpCfg.onlineEnabled ? 'translate-x-5' : ''}`} />
            </button>
          </div>

          <div className="rounded-2xl bg-black/30 border border-amber-400/15 p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="font-display font-bold text-xs text-white">Online Bet Matches</p>
              <p className="text-[11px] text-amber-100/60">Allow coin stake rooms</p>
            </div>
            <button
              type="button"
              onClick={() => setMpCfg((prev) => ({ ...prev, allowBetMatches: !prev.allowBetMatches }))}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                mpCfg.allowBetMatches ? 'bg-emerald-500' : 'bg-white/15'
              }`}
            >
              <div className={`w-5 h-5 rounded-full bg-white transition-transform ${mpCfg.allowBetMatches ? 'translate-x-5' : ''}`} />
            </button>
          </div>

          <div className="rounded-2xl bg-black/30 border border-amber-400/15 p-3.5">
            <label className="flex items-center gap-1.5 text-[11px] text-amber-200/80 mb-1.5">
              <Timer className="w-3.5 h-3.5 text-amber-300" />
              Invite Code Expiry (1–60 Min)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={mpCfg.inviteExpiryMinutes}
              onChange={(e) =>
                setMpCfg((prev) => ({
                  ...prev,
                  inviteExpiryMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 10)),
                }))
              }
              className="w-full border rounded-xl px-3 py-1.5 font-mono text-sm outline-none"
            />
          </div>

          <div className="rounded-2xl bg-black/30 border border-amber-400/15 p-3.5">
            <label className="flex items-center gap-1.5 text-[11px] text-amber-200/80 mb-1.5">
              <Users className="w-3.5 h-3.5 text-amber-300" />
              Max Players / Online Room (2–4)
            </label>
            <input
              type="number"
              min={2}
              max={4}
              value={mpCfg.maxPlayers}
              onChange={(e) =>
                setMpCfg((prev) => ({
                  ...prev,
                  maxPlayers: Math.max(2, Math.min(4, Number(e.target.value) || 4)),
                }))
              }
              className="w-full border rounded-xl px-3 py-1.5 font-mono text-sm outline-none"
            />
          </div>
        </div>
        {mpLoaded && (
          <p className="text-[11px] text-emerald-300/85">
            Synced with live multiplayer server · New room codes expire in {mpCfg.inviteExpiryMinutes} minute(s) · Max {mpCfg.maxPlayers} players.
          </p>
        )}
      </div>

      {/* Master Toggles Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {toggleFlags.map((flag) => {
          const on = Boolean(gc[flag.key]);
          return (
            <div key={flag.key} className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-display font-bold text-xs text-white">{flag.label}</p>
                <p className="text-[11px] text-amber-100/65">{flag.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => setGc((prev) => ({ ...prev, [flag.key]: !prev[flag.key] }))}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                  flag.key === 'maintenanceMode'
                    ? on ? 'bg-rose-500' : 'bg-white/15'
                    : on ? 'bg-emerald-500' : 'bg-white/15'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Durations, Limits & Rules */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          Match Timers, Limits &amp; Global Banner
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Turn Duration (Seconds)</label>
            <input
              type="number"
              min={5}
              max={120}
              value={gc.turnDurationSec}
              onChange={(e) => setGc({ ...gc, turnDurationSec: Number(e.target.value) || 20 })}
              className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Match Duration Cap (Minutes)</label>
            <input
              type="number"
              min={5}
              max={180}
              value={gc.matchDurationMin}
              onChange={(e) => setGc({ ...gc, matchDurationMin: Number(e.target.value) || 25 })}
              className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Player Limit per Match</label>
            <input
              type="number"
              min={2}
              max={4}
              value={gc.maxPlayersPerMatch}
              onChange={(e) => setGc({ ...gc, maxPlayersPerMatch: Math.min(4, Math.max(2, Number(e.target.value) || 4)) })}
              className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-amber-200/80 mb-1">Global Dashboard Announcement Banner</label>
          <input
            type="text"
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            maxLength={300}
            className="w-full border rounded-xl px-4 py-2 text-sm outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-amber-200/80 mb-1">Official Game Rules Note</label>
          <textarea
            rows={2}
            value={gc.customRulesNote}
            onChange={(e) => setGc({ ...gc, customRulesNote: e.target.value })}
            className="w-full border rounded-xl px-4 py-2 text-xs outline-none resize-none"
          />
        </div>
      </div>

      {/* Full Editable Mode Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {(Object.keys(modes) as GameModeId[]).map((id) => {
          const mode = modes[id];
          return (
            <div key={id} className="glass-panel rounded-3xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300/80">
                    Mode ID: {id}
                  </span>
                  <h2 className="font-display font-bold text-base text-white">{mode.name}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setModes((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], featured: !prev[id].featured },
                      }))
                    }
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      mode.featured ? 'bg-amber-400/20 border-amber-400 text-amber-200' : 'bg-white/[0.04] border-white/10 text-amber-100/60'
                    }`}
                  >
                    {mode.featured ? 'Featured' : 'Standard'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModes((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], enabled: !prev[id].enabled },
                      }))
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      mode.enabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35' : 'bg-rose-500/15 text-rose-300 border border-rose-400/30'
                    }`}
                  >
                    {mode.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-amber-200/75 mb-1">Display Name</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={mode.name}
                    onChange={(e) =>
                      setModes((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], name: e.target.value },
                      }))
                    }
                    className="w-full border rounded-xl px-3 py-1.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/75 mb-1">Short Label</label>
                  <input
                    type="text"
                    maxLength={28}
                    value={mode.shortName}
                    onChange={(e) =>
                      setModes((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], shortName: e.target.value },
                      }))
                    }
                    className="w-full border rounded-xl px-3 py-1.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-amber-200/75 mb-1">Description</label>
                <input
                  type="text"
                  maxLength={200}
                  value={mode.description}
                  onChange={(e) =>
                    setModes((prev) => ({
                      ...prev,
                      [id]: { ...prev[id], description: e.target.value },
                    }))
                  }
                  className="w-full border rounded-xl px-3 py-1.5 text-xs outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-amber-200/75 mb-1">Players Label</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={mode.playersLabel}
                    onChange={(e) =>
                      setModes((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], playersLabel: e.target.value },
                      }))
                    }
                    className="w-full border rounded-xl px-3 py-1.5 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/75 mb-1">Duration Label</label>
                  <input
                    type="text"
                    maxLength={32}
                    value={mode.durationLabel}
                    onChange={(e) =>
                      setModes((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], durationLabel: e.target.value },
                      }))
                    }
                    className="w-full border rounded-xl px-3 py-1.5 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/75 mb-1">Entry Coins (₹)</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={mode.entryCoins}
                    onChange={(e) =>
                      setModes((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], entryCoins: Math.max(0, Number(e.target.value) || 0) },
                      }))
                    }
                    className="w-full border rounded-xl px-3 py-1.5 font-mono text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/75 mb-1">Win Reward (₹)</label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={mode.rewardCoins}
                    onChange={(e) =>
                      setModes((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], rewardCoins: Math.max(0, Number(e.target.value) || 0) },
                      }))
                    }
                    className="w-full border rounded-xl px-3 py-1.5 font-mono text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-amber-200/75 mb-1">
                  Mode Rules (one rule per line)
                </label>
                <textarea
                  rows={3}
                  value={mode.rules.join('\n')}
                  onChange={(e) =>
                    setModes((prev) => ({
                      ...prev,
                      [id]: {
                        ...prev[id],
                        rules: e.target.value.split('\n').map((line) => line.trim()).filter(Boolean),
                      },
                    }))
                  }
                  className="w-full border rounded-xl px-3 py-2 text-xs outline-none resize-y"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
