import React, { useState } from 'react';
import { Check, Copy, Send, Share2, ShieldCheck, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCoins } from '../../lib/validation';

export function InvitePage() {
  const { profile, referrals, claimInvitationBonus, pushToast } = useApp();
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const inviteLink = `${window.location.origin}/login?ref=${profile.referralCode}`;
  const shareMessage = `Join me on ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ for Classic Ludo, Tournament Mode, 3D Chess, and Snake & Ladder! Use my Invitation Code ${profile.referralCode}: ${inviteLink}`;

  const copyText = (text: string, type: 'code' | 'link') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(type);
    pushToast('Direct invite link copied!', 'success');
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Invite', text: shareMessage, url: inviteLink });
      } catch {
        // cancelled
      }
    } else {
      copyText(shareMessage, 'link');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-400 mb-1">
          Invitation Reward · Get <strong className="text-amber-300">₹70</strong> when your friend adds minimum ₹200
        </p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          Invite Friends
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Share your unique code — jab aapka friend ID bana kar ₹200+ add karega, aapki screen par ₹70 Claim popup aayega.
        </p>
      </div>

      {/* Share Hub */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs font-medium text-slate-400 mb-2">Your Unique Invitation Code</p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px] bg-slate-950/60 border border-amber-400/35 rounded-2xl px-5 py-3.5 font-mono text-2xl font-bold tracking-[0.2em] text-amber-300">
              {profile.referralCode}
            </div>
            <button
              type="button"
              onClick={() => copyText(inviteLink, 'code')}
              className="btn-3d-gold px-5 py-3.5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {copied === 'code' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied === 'code' ? 'Link Copied' : 'Copy Code'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
            target="_blank"
            rel="noreferrer"
            className="btn-3d-emerald px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            Share on WhatsApp
          </a>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(shareMessage)}`}
            target="_blank"
            rel="noreferrer"
            className="btn-3d-blue px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            Share on Telegram
          </a>
          <button
            type="button"
            onClick={handleNativeShare}
            className="glass-panel px-5 py-2.5 rounded-xl text-xs font-semibold text-white hover:bg-white/10 inline-flex items-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            More Options
          </button>
        </div>
      </div>

      {/* Invited Friends List + Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-panel rounded-2xl p-6">
          <h2 className="font-display font-bold text-base text-white mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-300" />
            Invited Friends & Reward History
          </h2>
          {referrals.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-slate-300">No invitations recorded yet</p>
              <p className="text-xs text-slate-400 mt-1">Share your Invitation Code above to invite friends.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Friend</th>
                    <th className="py-2.5 pr-4 font-medium">Code</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 text-right font-medium">Reward</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {referrals.map((ref) => {
                    const claimed = (profile.claimedMissions || []).includes(`invite_claim_${ref.id}`);
                    return (
                    <tr key={ref.id}>
                      <td className="py-3 pr-4 text-white font-medium">{ref.referredName}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-300">{ref.referralCode}</td>
                      <td className="py-3 pr-4">
                        <span className={`text-xs font-medium capitalize ${ref.status === 'completed' ? 'text-emerald-300' : 'text-amber-300'}`}>
                          {ref.status === 'completed' ? (claimed ? 'Claimed' : 'Ready') : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono text-xs text-amber-300 tabular-nums">
                        {ref.status === 'completed' && !claimed ? (
                          <button
                            type="button"
                            onClick={() => claimInvitationBonus(ref.id)}
                            className="btn-3d-gold px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Claim ₹{formatCoins(ref.rewardCoins || 70)}
                          </button>
                        ) : (
                          `+₹${formatCoins(ref.rewardCoins || 70)}`
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6 space-y-3">
          <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Invitation Rules
          </h2>
          <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
            <li>1. Invite your friend using your unique Invitation Code or link (mandatory for registration).</li>
            <li>2. When they create an ID and complete a minimum <strong className="text-amber-300">₹200</strong> Add Fund deposit, the invitation completes.</li>
            <li>3. A <strong className="text-emerald-300">₹70 Bonus Claim Popup</strong> appears on your screen immediately.</li>
            <li>4. Click Claim to add ₹70 straight into your Current Balance.</li>
            <li>5. Duplicate or fake accounts are ineligible for invitation rewards.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
