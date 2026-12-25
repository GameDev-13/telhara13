import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gift, Power, Save, Ticket } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { loadBonusProgramMeta, saveBonusProgramMeta, type BonusProgramMeta } from '../../lib/adminStore';
import { formatCoins } from '../../lib/validation';

export function AdminRewardsPage() {
  const { platformSettings, savePlatformSettings, pushToast } = useApp();
  const [meta, setMeta] = useState<BonusProgramMeta>(() => loadBonusProgramMeta());
  const [dailyBase, setDailyBase] = useState(platformSettings.dailyLoginBaseCoins);
  const [referralCoins, setReferralCoins] = useState(platformSettings.referralRewardCoins);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    saveBonusProgramMeta(meta);
    await savePlatformSettings(
      {
        dailyLoginBaseCoins: Math.max(0, Number(dailyBase) || 0),
        referralRewardCoins: Math.max(0, Number(referralCoins) || 0),
      },
      'Rewards & Bonuses',
      'Updated daily login, streak, welcome, tournament, VIP, expiry, and referral bonus rules'
    );
    setSaving(false);
    pushToast('Rewards & Bonus policy saved!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Daily Login, Streak, Welcome, VIP & Claim Rules</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            Rewards & Bonuses Center
          </h1>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Reward Rules'}
        </button>
      </div>

      {/* Add Fund Bonus Live Toggle */}
      <div className="glass-panel rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
            <Gift className="w-4 h-4 text-amber-400" />
            Add Fund Bonus Program (Rewards → Bonus)
          </h2>
          <p className="text-xs text-amber-200/75 mt-0.5">
            Active bonus tiers are synced live from Coin &amp; Wallet packs.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const updated = saveBonusProgramMeta({ ...meta, enabled: !meta.enabled });
              setMeta(updated);
              pushToast(updated.enabled ? 'Bonus program enabled' : 'Bonus program paused', 'success');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              meta.enabled ? 'btn-3d-gold' : 'glass-panel text-amber-100'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {meta.enabled ? 'Program ON' : 'Program OFF'}
          </button>
          <Link to="/admin/coins" className="btn-3d-blue px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
            <Ticket className="w-3.5 h-3.5" /> Packs & Codes <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Detailed Reward Policy Matrix */}
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Daily Login Base (₹)</label>
            <input type="number" min={0} value={dailyBase} onChange={(e) => setDailyBase(Number(e.target.value))} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Referral Reward (₹)</label>
            <input type="number" min={0} value={referralCoins} onChange={(e) => setReferralCoins(Number(e.target.value))} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Welcome Bonus (₹)</label>
            <input type="number" min={0} value={meta.welcomeBonusCoins} onChange={(e) => setMeta({ ...meta, welcomeBonusCoins: Number(e.target.value) || 0 })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Gift Drop Bonus (₹)</label>
            <input type="number" min={0} value={meta.giftDropCoins} onChange={(e) => setMeta({ ...meta, giftDropCoins: Number(e.target.value) || 0 })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Streak Max Days</label>
            <input type="number" min={1} max={30} value={meta.streakMaxDays} onChange={(e) => setMeta({ ...meta, streakMaxDays: Number(e.target.value) || 7 })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Bonus Expiry (Days)</label>
            <input type="number" min={1} value={meta.expiryDays} onChange={(e) => setMeta({ ...meta, expiryDays: Number(e.target.value) || 30 })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Tournament Bonus (%)</label>
            <input type="number" min={0} max={100} value={meta.tournamentBonusPct} onChange={(e) => setMeta({ ...meta, tournamentBonusPct: Number(e.target.value) || 0 })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">VIP Reward Bonus (%)</label>
            <input type="number" min={0} max={100} value={meta.vipRewardBonusPct} onChange={(e) => setMeta({ ...meta, vipRewardBonusPct: Number(e.target.value) || 0 })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Public Bonus Banner Headline</label>
            <input type="text" value={meta.headline} onChange={(e) => setMeta({ ...meta, headline: e.target.value })} maxLength={120} className="w-full border rounded-xl px-3.5 py-2 text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs text-amber-200/80 mb-1">Reward Eligibility Policy</label>
            <input type="text" value={meta.eligibilityNote} onChange={(e) => setMeta({ ...meta, eligibilityNote: e.target.value })} maxLength={160} className="w-full border rounded-xl px-3.5 py-2 text-sm outline-none" />
          </div>
        </div>
      </div>

      {/* Live Claim Statistics Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Active Gift Codes</p>
          <p className="font-mono text-2xl font-bold text-amber-300 mt-1 tabular-nums">
            {(platformSettings.redeemCodes || []).filter((c) => c.active).length}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Bonus Tiers Live</p>
          <p className="font-mono text-2xl font-bold text-emerald-300 mt-1 tabular-nums">
            {platformSettings.coinBundles.filter((b) => b.bonusCoins > 0).length}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Daily Claim Limit</p>
          <p className="font-mono text-2xl font-bold text-white mt-1 tabular-nums">
            {meta.dailyClaimLimit}/day
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-amber-200/70">Day 7 Streak Payout</p>
          <p className="font-mono text-2xl font-bold text-amber-300 mt-1 tabular-nums">
            ₹{formatCoins(dailyBase + 6 * 25)}
          </p>
        </div>
      </div>
    </div>
  );
}
