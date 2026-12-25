import React, { useState } from 'react';
import { Check, Copy, Send, Share2, Users, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { formatCoins } from '../lib/validation';

const DISABLE_KEY = 'joker_ludo_invite_popup_disabled_v1';

export function isInvitePopupDisabled(): boolean {
  try {
    return window.localStorage.getItem(DISABLE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setInvitePopupDisabled(disabled: boolean): void {
  try {
    if (disabled) {
      window.localStorage.setItem(DISABLE_KEY, 'true');
    } else {
      window.localStorage.removeItem(DISABLE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function InviteFriendsPopup() {
  const {
    profile,
    referrals,
    claimableReferralBonuses,
    firebaseUser,
    mobileNumber,
    hasAddedFund,
    pushToast,
  } = useApp();

  const isLoggedIn = Boolean(firebaseUser || mobileNumber);
  // Open on every fresh ID open / load unless permanently disabled by the user
  const [open, setOpen] = useState<boolean>(() => !isInvitePopupDisabled());
  const [copied, setCopied] = useState(false);

  if (!isLoggedIn || !hasAddedFund || !open || claimableReferralBonuses.length > 0) {
    return null;
  }

  const inviteLink = `${window.location.origin}/login?ref=${profile.referralCode}`;
  const shareMessage = `Join me on ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ! Use my Invitation Code ${profile.referralCode} to create your ID: ${inviteLink}`;
  const totalInvited = Math.max(profile.inviteCount || 0, referrals.length);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(inviteLink).catch(() => {});
    setCopied(true);
    pushToast('Direct invite link copied!', 'success');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Invite', text: shareMessage, url: inviteLink });
      } catch {
        // cancelled
      }
    } else {
      handleCopyLink();
    }
  };

  const handleDisableForever = () => {
    setInvitePopupDisabled(true);
    setOpen(false);
    pushToast('Invite popup disabled. You can turn it back on from Settings.', 'info');
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-page-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="startup-invite-title"
    >
      <div className="relative max-w-sm w-full rounded-3xl bg-gradient-to-b from-[#1f180a] via-[#0c0a06] to-[#080705] border border-amber-400/55 shadow-[0_0_50px_rgba(245,184,46,0.32)] p-6 text-center space-y-4">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-xl text-amber-200/75 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close invite popup"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#B87C08] flex items-center justify-center shadow-[0_0_28px_rgba(255,213,79,0.45)]">
          <Users className="w-8 h-8 text-[#090702]" />
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300 font-bold">
            Invite &amp; Earn
          </p>
          <h2 id="startup-invite-title" className="text-2xl font-display font-extrabold text-white">
            Invite Friends, Get ₹70
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Apna friend invite karo — jab woh ID bana kar minimum <strong className="text-amber-300">₹200</strong> add karega, aapko turant <strong className="text-emerald-300">₹70</strong> bonus milega.
          </p>
        </div>

        {/* Invitation Code + Copy Link */}
        <div className="rounded-2xl bg-black/60 border border-amber-400/30 p-3 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] px-1">
            <span className="text-slate-400">Your Invitation Code</span>
            <span className="font-mono text-amber-300 font-bold tabular-nums">
              {formatCoins(totalInvited)} Friends Added
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-[#0a0906] border border-amber-400/25 rounded-xl px-3 py-2 font-mono text-lg font-extrabold tracking-[0.18em] text-amber-300 truncate">
              {profile.referralCode}
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="btn-3d-gold px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </div>

        {/* Quick Share Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
            target="_blank"
            rel="noreferrer"
            className="btn-3d-emerald py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1"
          >
            <Send className="w-3.5 h-3.5" />
            WhatsApp
          </a>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(shareMessage)}`}
            target="_blank"
            rel="noreferrer"
            className="btn-3d-blue py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1"
          >
            <Send className="w-3.5 h-3.5" />
            Telegram
          </a>
          <button
            type="button"
            onClick={handleNativeShare}
            className="glass-panel hover:bg-white/10 py-2.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
        </div>

        {/* Dismiss / Disable Controls */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
          <button
            type="button"
            onClick={handleDisableForever}
            className="text-slate-400 hover:text-rose-300 underline-offset-2 hover:underline cursor-pointer"
          >
            Disable popup (Don&apos;t show again)
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
}
