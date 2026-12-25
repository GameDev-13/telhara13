import React, { useState } from 'react';
import { Gift, Sparkles, UserCheck, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { formatCoins } from '../lib/validation';

export function InvitationBonusPopup() {
  const { claimableReferralBonuses, claimInvitationBonus, profile } = useApp();
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [claiming, setClaiming] = useState(false);

  const visible = claimableReferralBonuses.filter((r) => !dismissedIds.includes(r.id));
  if (visible.length === 0) return null;

  const current = visible[0];
  const bonusAmount = Math.max(1, Math.floor(current.rewardCoins || 70));

  const handleClaim = async () => {
    setClaiming(true);
    await claimInvitationBonus(current.id);
    setClaiming(false);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-page-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-bonus-title"
    >
      <div className="relative max-w-sm w-full rounded-3xl bg-gradient-to-b from-[#1f190a] via-[#0c0a06] to-[#080705] border border-amber-400/60 shadow-[0_0_50px_rgba(245,184,46,0.35)] p-6 sm:p-7 text-center space-y-5">
        <button
          type="button"
          onClick={() => setDismissedIds((prev) => [...prev, current.id])}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-xl text-amber-200/70 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Claim later"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative mx-auto w-20 h-20 rounded-3xl bg-gradient-to-br from-[#FFD54F] to-[#B87C08] flex items-center justify-center shadow-[0_0_32px_rgba(255,213,79,0.5)]">
          <Gift className="w-10 h-10 text-[#090702]" />
          <Sparkles className="w-5 h-5 text-white absolute -top-1.5 -right-1.5 animate-pulse" />
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300 font-bold">
            Invitation Completed!
          </p>
          <h2 id="invite-bonus-title" className="text-2xl font-display font-extrabold text-white">
            Claim ₹{formatCoins(bonusAmount)} Bonus
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400 inline mr-1 -mt-0.5" />
            <strong className="text-white">{current.referredName}</strong> joined with your code and completed a minimum ₹200 deposit.
          </p>
        </div>

        <div className="rounded-2xl bg-black/55 border border-amber-400/25 px-4 py-3 flex items-center justify-between text-xs font-mono tabular-nums">
          <span className="text-slate-400">Current Balance</span>
          <span className="text-amber-300 font-bold">
            ₹{formatCoins(profile.coinBalance)} → ₹{formatCoins(profile.coinBalance + bonusAmount)}
          </span>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            disabled={claiming}
            onClick={handleClaim}
            className="btn-3d-gold w-full py-3.5 rounded-2xl font-display font-extrabold text-sm cursor-pointer disabled:opacity-60"
          >
            {claiming ? 'Adding to Balance...' : `Claim ₹${formatCoins(bonusAmount)} to Balance`}
          </button>
          <button
            type="button"
            onClick={() => setDismissedIds((prev) => [...prev, current.id])}
            className="w-full py-2 text-xs text-slate-400 hover:text-amber-200 cursor-pointer"
          >
            Claim later from Rewards → Invitation
            {visible.length > 1 ? ` (${visible.length} bonuses waiting)` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
