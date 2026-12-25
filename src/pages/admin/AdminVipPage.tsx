import React, { useState } from 'react';
import { Crown, Save } from 'lucide-react';
import {
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type VipTierConfig,
} from '../../lib/adminStore';
import { useApp } from '../../contexts/AppContext';

export function AdminVipPage() {
  const { pushToast } = useApp();
  const [tiers, setTiers] = useState<VipTierConfig[]>(
    () => loadEnterpriseAdminStore().vipTiers
  );

  const updateTier = (level: number, patch: Partial<VipTierConfig>) => {
    setTiers((prev) => prev.map((t) => (t.level === level ? { ...t, ...patch } : t)));
  };

  const handleSave = () => {
    patchEnterpriseAdminStore((curr) => ({ ...curr, vipTiers: tiers }));
    pushToast('Saved VIP 0 to VIP 10 membership matrix!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">VIP 0 – VIP 10 Progression, Exclusive Themes & Perks</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
            <Crown className="w-7 h-7 text-amber-400" />
            VIP Management
          </h1>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Save className="w-4 h-4" /> Save VIP Tiers
        </button>
      </div>

      <div className="glass-panel rounded-3xl p-5 overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[780px]">
          <thead className="border-b">
            <tr>
              <th className="py-2.5 pr-4 font-medium">Level</th>
              <th className="py-2.5 pr-4 font-medium">Tier Name</th>
              <th className="py-2.5 pr-4 font-medium">Min Bet (₹)</th>
              <th className="py-2.5 pr-4 font-medium">Daily Reward (₹)</th>
              <th className="py-2.5 pr-4 font-medium">Exclusive Theme</th>
              <th className="py-2.5 text-center font-medium">Tournaments</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {tiers.map((tier) => (
              <tr key={tier.level} className="hover:bg-white/[0.03]">
                <td className="py-2.5 pr-4 font-mono font-bold text-amber-300 whitespace-nowrap">
                  {tier.badgeLabel}
                </td>
                <td className="py-2.5 pr-4">
                  <input
                    type="text"
                    value={tier.name}
                    onChange={(e) => updateTier(tier.level, { name: e.target.value })}
                    className="w-36 border rounded-lg px-2.5 py-1 text-xs outline-none"
                  />
                </td>
                <td className="py-2.5 pr-4">
                  <input
                    type="number"
                    min={0}
                    value={tier.minBetCoins}
                    onChange={(e) => updateTier(tier.level, { minBetCoins: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-28 border rounded-lg px-2.5 py-1 font-mono text-xs outline-none"
                  />
                </td>
                <td className="py-2.5 pr-4">
                  <input
                    type="number"
                    min={0}
                    value={tier.dailyRewardCoins}
                    onChange={(e) => updateTier(tier.level, { dailyRewardCoins: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-24 border rounded-lg px-2.5 py-1 font-mono text-xs outline-none"
                  />
                </td>
                <td className="py-2.5 pr-4">
                  <input
                    type="text"
                    value={tier.exclusiveTheme}
                    onChange={(e) => updateTier(tier.level, { exclusiveTheme: e.target.value })}
                    className="w-36 border rounded-lg px-2.5 py-1 text-xs outline-none"
                  />
                </td>
                <td className="py-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => updateTier(tier.level, { tournamentAccess: !tier.tournamentAccess })}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      tier.tournamentAccess
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                        : 'bg-rose-500/15 text-rose-200 border border-rose-400/30'
                    }`}
                  >
                    {tier.tournamentAccess ? 'Allowed' : 'Locked'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
