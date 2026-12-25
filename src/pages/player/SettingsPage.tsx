import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, LogOut, Palette, Users, Volume2, Zap } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { soundEngine } from '../../lib/sound';
import { ThemeToggle } from '../../components/ThemeToggle';
import { isInvitePopupDisabled, setInvitePopupDisabled } from '../../components/InviteFriendsPopup';

export function SettingsPage() {
  const navigate = useNavigate();
  const { profile, updatePreferences, signOutUser, pushToast } = useApp();
  const prefs = profile.preferences;
  const [invitePopupOn, setInvitePopupOn] = useState<boolean>(() => !isInvitePopupDisabled());

  const handleLogout = async () => {
    await signOutUser();
    navigate('/login', { replace: true });
  };

  const [musicOn, setMusicOn] = useState<boolean>(() => soundEngine.musicEnabled);

  const toggle = (key: keyof typeof prefs, value: boolean) => {
    updatePreferences({ [key]: value });
    if (key === 'soundEnabled') {
      soundEngine.setSoundEnabled(value);
      if (value) soundEngine.click();
    }
    pushToast('Preference saved.', 'info');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-xs text-slate-400 mb-1">Audio, Visual Theme & Account Controls</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          Account Settings
        </h1>
      </div>

      {/* Audio */}
      <section className="glass-panel rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-amber-300" />
          Sound & Audio Effects
        </h2>

        <div className="flex items-center justify-between py-2">
          <div>
            <p className="text-sm font-medium text-white">Game Sound Effects</p>
            <p className="text-xs text-slate-400">Dice rattle, token hops, captures, ladder climbs, and fanfare.</p>
          </div>
          <button
            type="button"
            onClick={() => toggle('soundEnabled', !prefs.soundEnabled)}
            className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
              prefs.soundEnabled ? 'bg-emerald-500' : 'bg-white/15'
            }`}
            aria-label="Toggle sound effects"
          >
            <div className={`w-5 h-5 rounded-full bg-white transition-transform ${prefs.soundEnabled ? 'translate-x-5' : ''}`} />
          </button>
        </div>

        <div className="flex items-center justify-between py-2 pt-3 border-t border-white/10">
          <div>
            <p className="text-sm font-medium text-white">Background Music</p>
            <p className="text-xs text-slate-400">Play royal ambient music during Ludo, Snake &amp; Ladder, and 3D Chess matches.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !musicOn;
              setMusicOn(next);
              soundEngine.setMusicEnabled(next);
              pushToast(next ? 'Background music ON.' : 'Background music OFF.', 'info');
            }}
            className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
              musicOn ? 'bg-emerald-500' : 'bg-white/15'
            }`}
            aria-label="Toggle background music"
          >
            <div className={`w-5 h-5 rounded-full bg-white transition-transform ${musicOn ? 'translate-x-5' : ''}`} />
          </button>
        </div>

        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">Effects Volume</span>
            <span className="font-mono text-amber-300 tabular-nums">{Math.round(prefs.soundVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={prefs.soundVolume}
            onChange={(e) => updatePreferences({ soundVolume: Number(e.target.value) })}
            className="w-full accent-amber-400"
          />
          <button
            type="button"
            onClick={() => soundEngine.coin()}
            className="text-xs font-semibold text-amber-300 hover:underline cursor-pointer"
          >
            Test Sound
          </button>
        </div>
      </section>

      {/* Visuals & Motion */}
      <section className="glass-panel rounded-3xl p-6 space-y-5">
        <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
          <Palette className="w-4 h-4 text-amber-400" />
          App Theme (Dark &amp; Light Mode)
        </h2>

        <div className="space-y-2 pb-3 border-b border-white/10">
          <p className="text-xs text-slate-400">
            Dark Mode = <strong className="text-amber-300">Black &amp; Golden</strong> · Light Mode = <strong className="text-amber-300">Royal Maroon &amp; Golden</strong>
          </p>
          <ThemeToggle />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Zap className="w-4 h-4 text-amber-300" />
            <div>
              <p className="text-sm font-medium text-white">Reduced Motion</p>
              <p className="text-xs text-slate-400">Minimize dice spin and pulsing highlights.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggle('reducedMotion', !prefs.reducedMotion)}
            className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
              prefs.reducedMotion ? 'bg-emerald-500' : 'bg-white/15'
            }`}
            aria-label="Toggle reduced motion"
          >
            <div className={`w-5 h-5 rounded-full bg-white transition-transform ${prefs.reducedMotion ? 'translate-x-5' : ''}`} />
          </button>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-white/10">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-emerald-400" />
            <div>
              <p className="text-sm font-medium text-white">In-App Notifications</p>
              <p className="text-xs text-slate-400">Receive wallet approval, reward, and system alerts.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggle('notificationsEnabled', !prefs.notificationsEnabled)}
            className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
              prefs.notificationsEnabled ? 'bg-emerald-500' : 'bg-white/15'
            }`}
            aria-label="Toggle notifications"
          >
            <div className={`w-5 h-5 rounded-full bg-white transition-transform ${prefs.notificationsEnabled ? 'translate-x-5' : ''}`} />
          </button>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-white/10">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-amber-300" />
            <div>
              <p className="text-sm font-medium text-white">Invite Friend Startup Popup</p>
              <p className="text-xs text-slate-400">Show the Invite &amp; Earn ₹70 popup every time you open your ID.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !invitePopupOn;
              setInvitePopupOn(next);
              setInvitePopupDisabled(!next);
              pushToast(next ? 'Invite popup enabled.' : 'Invite popup disabled.', 'info');
            }}
            className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
              invitePopupOn ? 'bg-emerald-500' : 'bg-white/15'
            }`}
            aria-label="Toggle invite friend startup popup"
          >
            <div className={`w-5 h-5 rounded-full bg-white transition-transform ${invitePopupOn ? 'translate-x-5' : ''}`} />
          </button>
        </div>
      </section>

      {/* Logout */}
      <section className="glass-panel rounded-3xl p-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full py-3 rounded-xl border border-rose-400/45 bg-rose-500/15 hover:bg-rose-500/25 text-sm font-display font-bold text-rose-200 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </section>
    </div>
  );
}
