import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Award, Pencil, Save, Wallet, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { WalletSection, type WalletTab } from '../../components/WalletSection';
import { formatCoins } from '../../lib/validation';

export function ProfilePage() {
  const { profile, isDemoAccount, demoAccountInfo, updateProfileFields } = useApp();
  const [searchParams] = useSearchParams();
  const initialTabParam = searchParams.get('tab');

  const [walletTab, setWalletTab] = useState<WalletTab>(
    initialTabParam === 'withdraw' ? 'withdraw' : initialTabParam === 'history' ? 'history' : 'add'
  );
  const [resetFundSignal] = useState(0);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'add' || t === 'withdraw' || t === 'history') {
      setWalletTab(t);
    }
  }, [searchParams]);

  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio || '');
  const [saving, setSaving] = useState(false);

  const handleOpenEdit = () => {
    setDisplayName(profile.displayName);
    setBio(profile.bio || '');
    setEditing((prev) => !prev);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateProfileFields({ displayName, bio });
    setSaving(false);
    setEditing(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            Profile & Wallet
          </h1>
        </div>
        <Link
          to="/rewards?tab=achievements"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:underline"
        >
          <Award className="w-3.5 h-3.5" />
          Bet Milestone Badges →
        </Link>
      </div>

      {/* Unified Profile + Available Balance Card */}
      <div className="glass-panel rounded-3xl p-5 sm:p-8 border border-amber-400/25 shadow-[0_12px_40px_rgba(245,184,46,0.08)]">
        <div className="flex items-center gap-4 sm:gap-5 min-w-0">
          <PlayerAvatar name={profile.displayName} size="xl" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-white truncate">
                {profile.displayName || 'Player'}
              </h2>
              <button
                type="button"
                onClick={handleOpenEdit}
                title={editing ? 'Close edit profile' : 'Edit profile'}
                aria-label={editing ? 'Close edit profile' : 'Edit profile'}
                className="shrink-0 w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-400/12 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {editing ? (
                  <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                ) : (
                  <Pencil className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                )}
              </button>
            </div>
            <p className="font-mono text-base sm:text-xl font-extrabold text-amber-300 tabular-nums leading-tight mt-0.5 flex items-center gap-2 flex-wrap">
              <span>₹{formatCoins(profile.coinBalance)}</span>
              {isDemoAccount && (
                <span className="text-[10px] font-sans font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/45 text-amber-200">
                  Demo · {demoAccountInfo?.loginId}
                </span>
              )}
            </p>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-md break-words">
              {profile.bio || 'Playing in ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ.'}
            </p>
          </div>
        </div>
      </div>

      {/* Edit Profile Form — ONLY Available Balance, Name, and Bio */}
      {editing && (
        <form onSubmit={handleSave} className="glass-panel rounded-3xl p-5 sm:p-7 space-y-5 border border-amber-400/35">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <h2 className="font-display font-bold text-lg text-white">Edit Profile</h2>
            <div className="rounded-xl bg-[#09090d] border border-amber-400/30 px-3.5 py-1.5 flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-mono text-base font-extrabold text-amber-300 tabular-nums">
                ₹{formatCoins(profile.coinBalance)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-semibold text-amber-200/90 mb-1.5">
                Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={60}
                placeholder="Enter your name"
                className="w-full bg-[#09090d] border border-amber-400/25 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
              />
            </div>
            <div>
              <label htmlFor="profile-bio" className="block text-xs font-semibold text-amber-200/90 mb-1.5">
                Bio
              </label>
              <input
                id="profile-bio"
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={200}
                placeholder="Write a short bio"
                className="w-full bg-[#09090d] border border-amber-400/25 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !displayName.trim()}
              className="btn-3d-gold px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Embedded Wallet Section (Add Fund / Withdraw / History) */}
      <WalletSection
        tab={walletTab}
        onTabChange={setWalletTab}
        resetFundSignal={resetFundSignal}
      />
    </div>
  );
}
