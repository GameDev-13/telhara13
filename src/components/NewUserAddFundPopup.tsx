import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Coins, Gift, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { formatCoins } from '../lib/validation';

const SESSION_DISMISS_KEY = 'joker_ludo_add_fund_popup_dismissed_v1';
const QUICK_AMOUNTS = [300, 500, 1000, 2000];

export function NewUserAddFundPopup() {
  const { firebaseUser, mobileNumber, hasAddedFund, immersiveMode } = useApp();
  const navigate = useNavigate();

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(SESSION_DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [selectedAmount, setSelectedAmount] = useState<number>(300);

  const isLoggedIn = Boolean(firebaseUser || mobileNumber);
  if (!isLoggedIn || hasAddedFund || dismissed || immersiveMode) {
    return null;
  }

  const handleClose = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(SESSION_DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleAddFund = () => {
    handleClose();
    navigate(`/profile?tab=wallet&amount=${selectedAmount}`);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-page-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-fund-popup-title"
    >
      <div className="relative max-w-sm w-full rounded-3xl bg-gradient-to-b from-[#211808] via-[#0d0a06] to-[#080705] border border-amber-400/60 shadow-[0_0_55px_rgba(245,184,46,0.35)] p-6 text-center space-y-4">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-xl text-amber-200/75 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close add fund popup"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#B87C08] flex items-center justify-center shadow-[0_0_30px_rgba(255,213,79,0.5)]">
          <Gift className="w-8 h-8 text-[#090702]" />
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300 font-bold">
            ₹11 Welcome Bonus Credited
          </p>
          <h2 id="add-fund-popup-title" className="text-2xl font-display font-extrabold text-white">
            Add Fund &amp; Play
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Apna pehla <strong className="text-amber-300">Recharge</strong> karke{' '}
            <strong className="text-amber-300">Tournament Mode</strong> hamesha ke liye unlock karein!
            Extra bonus rewards sirf <strong className="text-emerald-300">bet lagane ke baad</strong> milte hain.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {QUICK_AMOUNTS.map((amt) => {
            const active = selectedAmount === amt;
            return (
              <button
                key={amt}
                type="button"
                onClick={() => setSelectedAmount(amt)}
                className={`rounded-2xl p-3 border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_18px_rgba(245,184,46,0.28)]'
                    : 'bg-black/50 border-amber-400/20 hover:border-amber-400/45'
                }`}
              >
                <p className="font-mono text-base font-extrabold text-white tabular-nums">₹{formatCoins(amt)}</p>
                <p className="text-[11px] font-semibold text-amber-200/75 mt-0.5">Unlock Tournament</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-black/60 border border-amber-400/30 px-4 py-3 flex items-center justify-between text-xs">
          <span className="text-slate-300 flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-300" />
            Wallet Credit
          </span>
          <span className="font-mono text-base font-extrabold text-amber-300 tabular-nums">
            ₹{formatCoins(selectedAmount)}
          </span>
        </div>

        <p className="text-[11px] text-emerald-200/90 flex items-center justify-center gap-1.5 leading-snug">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          First bet bonus &amp; milestone bonuses unlock after placing bets!
        </p>

        <button
          type="button"
          onClick={handleAddFund}
          className="btn-3d-gold w-full py-3 rounded-xl font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          Add ₹{formatCoins(selectedAmount)} &amp; Unlock
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleClose}
          className="text-xs font-semibold text-slate-400 hover:text-amber-200 cursor-pointer"
        >
          Maybe Later
        </button>
      </div>
    </div>
  );
}
