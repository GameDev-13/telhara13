import React from 'react';
import { AlertTriangle, LogOut, Play, RotateCcw } from 'lucide-react';
import { formatCoins } from '../lib/validation';

interface MatchExitModalProps {
  open: boolean;
  gameTitle: string;
  betAmount: number;
  busy?: boolean;
  onContinue: () => void;
  onRestart: () => void;
  onQuit: () => void;
}

export function MatchExitModal({
  open,
  gameTitle,
  betAmount,
  busy = false,
  onContinue,
  onRestart,
  onQuit,
}: MatchExitModalProps) {
  if (!open) return null;

  const hasBet = betAmount > 0;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-exit-title"
    >
      <div className="glass-panel rounded-3xl max-w-sm w-full p-6 border border-amber-400/45 shadow-[0_24px_80px_rgba(0,0,0,0.9),0_0_32px_rgba(245,184,46,0.18)] space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/45 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-amber-300" />
          </div>
          <h2 id="match-exit-title" className="font-display font-bold text-xl text-white">
            Leave {gameTitle}?
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Chalte hue match ko aap continue, restart ya quit kar sakte hain.
          </p>
        </div>

        {hasBet && (
          <div className="rounded-2xl bg-rose-500/12 border border-rose-400/40 px-4 py-3 text-center space-y-1">
            <p className="text-xs font-bold text-rose-200">
              Active Bet: ₹{formatCoins(betAmount)}
            </p>
            <p className="text-[11px] text-rose-100/85 leading-snug">
              Agar aap <strong>Quit</strong> karte hain to <strong>₹{formatCoins(betAmount)}</strong> cut ho jayega (refund nahi milega).{' '}
              <strong>Restart</strong> karne par current bet cut hokar naya bet lagega.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onContinue}
            className="btn-3d-gold w-full py-3 rounded-xl font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-current" />
            Continue Playing
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onRestart}
            className="btn-3d-blue w-full py-2.5 rounded-xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            {hasBet ? `Restart Match (New ₹${formatCoins(betAmount)} Bet)` : 'Restart Match'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onQuit}
            className="w-full py-2.5 rounded-xl border border-rose-400/45 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
            {hasBet ? `Quit & Cut ₹${formatCoins(betAmount)}` : 'Quit Game'}
          </button>
        </div>
      </div>
    </div>
  );
}
