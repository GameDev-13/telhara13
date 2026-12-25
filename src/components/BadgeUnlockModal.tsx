import React from 'react';
import { Award, Coins, X } from 'lucide-react';
import { BADGES, BET_BADGES } from '../lib/constants';
import { useApp } from '../contexts/AppContext';
import { formatCoins } from '../lib/validation';

export function BadgeUnlockModal() {
  const { pendingBadgeUnlock, clearBadgeUnlock } = useApp();
  if (!pendingBadgeUnlock) return null;

  const badge = BADGES.find((b) => b.id === pendingBadgeUnlock);
  const betBadge = BET_BADGES.find((b) => b.id === pendingBadgeUnlock);
  const active = badge || betBadge;
  if (!active) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/82 backdrop-blur-md flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl max-w-sm w-full p-8 text-center border border-amber-400/45 shadow-[0_24px_60px_rgba(0,0,0,0.65)] animate-splash-crest relative">
        <button
          type="button"
          onClick={clearBadgeUnlock}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 cursor-pointer"
          aria-label="Close badge modal"
        >
          <X className="w-5 h-5" />
        </button>

        <p className="font-display font-semibold text-amber-300 text-sm mb-5">Badge Unlocked</p>

        <div
          className="w-28 h-28 mx-auto mb-5 rounded-3xl flex items-center justify-center shadow-[0_0_40px_rgba(245,184,46,0.35)] border border-white/25"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${active.accent}dd 0%, ${active.accent}44 55%, #121016 100%)`,
          }}
        >
          <Award className="w-14 h-14 text-white drop-shadow-lg" />
        </div>

        <h2 className="text-2xl font-display font-bold text-white mb-1">{active.name}</h2>
        <p className="text-xs text-slate-400 mb-3">{active.rarity}</p>
        <p className="text-sm text-slate-200 mb-4">{active.description}</p>
        {betBadge && (
          <div className="mb-6 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 font-mono text-sm font-bold">
            <Coins className="w-4 h-4 text-amber-300" />
            +₹{formatCoins(betBadge.rewardCoins)} Bonus Rs
          </div>
        )}

        <button
          type="button"
          onClick={clearBadgeUnlock}
          className="btn-3d-gold w-full py-3 rounded-xl font-display font-bold text-sm cursor-pointer"
        >
          Awesome
        </button>
      </div>
    </div>
  );
}
