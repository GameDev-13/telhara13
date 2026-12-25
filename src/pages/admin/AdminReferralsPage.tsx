import React, { useEffect, useState } from 'react';
import { Copy, Check, Link2, Save, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCoins } from '../../lib/validation';
import type { UserProfile } from '../../types';

export function AdminReferralsPage() {
  const { platformSettings, savePlatformSettings, fetchAllUsersForAdmin, pushToast } = useApp();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rewardCoins, setRewardCoins] = useState(platformSettings.referralRewardCoins);
  const [saving, setSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    fetchAllUsersForAdmin().then(setUsers).catch(console.warn);
  }, [fetchAllUsersForAdmin]);

  const handleSave = async () => {
    setSaving(true);
    await savePlatformSettings(
      { referralRewardCoins: Math.max(0, Number(rewardCoins) || 0) },
      'Referral & Agency',
      `Updated referral bonus payout to ₹${rewardCoins} per verified invite`
    );
    setSaving(false);
  };

  const totalReferrals = users.reduce((s, u) => s + (u.inviteCount || 0), 0);
  const topReferrers = [...users].sort((a, b) => (b.inviteCount || 0) - (a.inviteCount || 0));

  const copyInviteLink = (code: string) => {
    const url = `${window.location.origin}/login?ref=${code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedCode(code);
    pushToast('Invite link copied!', 'success');
    window.setTimeout(() => setCopiedCode(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Direct Invites, Agency Codes & Bonus Distribution</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
            <Link2 className="w-7 h-7 text-amber-400" />
            Referral & Agency Management
          </h1>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Bonus Rule'}
        </button>
      </div>

      {/* KPIs + Rule Input */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-amber-200/70">Total Direct Referrals</p>
          <p className="font-mono text-3xl font-bold text-white mt-1 tabular-nums">{totalReferrals}</p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-amber-200/70">Total Bonus Distributed</p>
          <p className="font-mono text-3xl font-bold text-amber-300 mt-1 tabular-nums">
            ₹{formatCoins(totalReferrals * platformSettings.referralRewardCoins)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <label className="block text-xs text-amber-200/70 mb-1.5">Reward per Verified Invite (₹)</label>
          <input
            type="number"
            min={0}
            value={rewardCoins}
            onChange={(e) => setRewardCoins(Number(e.target.value))}
            className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none"
          />
        </div>
      </div>

      {/* Agency / Referral Table */}
      <div className="glass-panel rounded-3xl p-5">
        <h2 className="font-display font-bold text-base text-white mb-4 flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" />
          Active Referral Codes & Report
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b">
              <tr>
                <th className="py-2.5 pr-4 font-medium">Player / Agent</th>
                <th className="py-2.5 pr-4 font-medium">Referral Code</th>
                <th className="py-2.5 pr-4 font-medium text-right">Direct Invites</th>
                <th className="py-2.5 pr-4 font-medium text-right">Bonus Earned (₹)</th>
                <th className="py-2.5 text-right font-medium">Invitation Link</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {topReferrers.map((u) => (
                <tr key={u.uid} className="hover:bg-white/[0.03]">
                  <td className="py-3 pr-4 font-semibold text-white whitespace-nowrap">{u.displayName}</td>
                  <td className="py-3 pr-4 font-mono text-amber-300">{u.referralCode}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-white">{u.inviteCount || 0}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-emerald-300">
                    ₹{formatCoins((u.inviteCount || 0) * platformSettings.referralRewardCoins)}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => copyInviteLink(u.referralCode)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCode === u.referralCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      Copy Link
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
