import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Coins, CreditCard, Landmark, Percent, Plus, Power, QrCode, Save, Smartphone, Sparkles, Ticket, Trash2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCoins } from '../../lib/validation';
import {
  generateRandomPromoCode,
  loadBonusProgramMeta,
  saveBonusProgramMeta,
  type BonusProgramMeta,
} from '../../lib/adminStore';
import type { CoinBundle, CoinRequest, RedeemCode, WithdrawalRequest } from '../../types';

export function AdminCoinsPage() {
  const {
    firebaseUser,
    isAdmin,
    signInWithGoogle,
    platformSettings,
    savePlatformSettings,
    fetchAllCoinRequestsForAdmin,
    adminReviewCoinRequest,
    fetchAllWithdrawalRequestsForAdmin,
    adminReviewWithdrawalRequest,
    pushToast,
  } = useApp();
  const [bundles, setBundles] = useState<CoinBundle[]>(platformSettings.coinBundles);
  const [bonusMeta, setBonusMeta] = useState<BonusProgramMeta>(() => loadBonusProgramMeta());
  const [referralReward, setReferralReward] = useState(platformSettings.referralRewardCoins);
  const [dailyBase, setDailyBase] = useState(platformSettings.dailyLoginBaseCoins);
  const [redeemCodes, setRedeemCodes] = useState<RedeemCode[]>(platformSettings.redeemCodes || []);
  const [newCode, setNewCode] = useState('');
  const [newCodeCoins, setNewCodeCoins] = useState(200);
  const [newCodeLabel, setNewCodeLabel] = useState('Admin Promo Drop');
  const [requests, setRequests] = useState<CoinRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [saving, setSaving] = useState(false);

  const reloadRequests = () => {
    fetchAllCoinRequestsForAdmin().then(setRequests).catch(console.warn);
    fetchAllWithdrawalRequestsForAdmin().then(setWithdrawals).catch(console.warn);
  };

  useEffect(() => {
    reloadRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async () => {
    setSaving(true);
    saveBonusProgramMeta(bonusMeta);
    await savePlatformSettings(
      {
        coinBundles: bundles,
        referralRewardCoins: Math.max(0, Number(referralReward) || 0),
        dailyLoginBaseCoins: Math.max(0, Number(dailyBase) || 0),
        redeemCodes,
      },
      'Bonuses, Coins & Gift Codes',
      'Updated Add Fund tiers, gift codes, daily login base, and referral reward rate'
    );
    setSaving(false);
  };

  const applyBonusPercent = (pct: number) => {
    setBundles((prev) =>
      prev.map((b) => ({
        ...b,
        bonusCoins: pct === 0 ? 0 : Math.round((b.priceInr * pct) / 100),
      }))
    );
    pushToast(pct === 0 ? 'Reset all Add Fund bonuses to ₹0' : `Applied +${pct}% bonus to all tiers — click Save Economy`, 'info');
  };

  const handleAddBundle = () => {
    const id = `pack_${Date.now().toString(36)}`;
    setBundles((prev) => [
      ...prev,
      { id, label: 'VIP Bonus Pack', coins: 2000, bonusCoins: 500, priceInr: 2000 },
    ]);
  };

  const handleGenerateRandomCode = () => {
    const prefixes = ['JOKER', 'GOLD', 'ROYAL', 'VIP'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    setNewCode(generateRandomPromoCode(prefix));
  };

  const handleAddRedeemCode = async (saveNow = false) => {
    const code = (newCode.trim() || generateRandomPromoCode('JOKER')).toUpperCase();
    if (code.length < 3 || newCodeCoins < 1) return;
    if (redeemCodes.some((c) => c.code === code)) {
      pushToast('This gift code already exists.', 'warning');
      return;
    }
    const nextCodes: RedeemCode[] = [
      {
        code,
        coins: Math.floor(newCodeCoins),
        label: newCodeLabel.trim() || 'Admin Promo Drop',
        active: true,
      },
      ...redeemCodes,
    ];
    setRedeemCodes(nextCodes);
    setNewCode('');
    if (saveNow) {
      setSaving(true);
      await savePlatformSettings({ redeemCodes: nextCodes }, 'Gift Codes', `Generated live gift code ${code} (+₹${newCodeCoins})`);
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-extrabold text-white">Bonuses, Coins & Gift Codes</h1>
          <p className="text-xs text-slate-400 mt-1">
            Control Add Fund tiers, gift code generator, coin requests, and host withdrawals.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Economy'}
        </button>
      </div>

      {(!firebaseUser || !isAdmin) && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-amber-100 leading-relaxed">
            Connect your Owner Google account to load and approve live Firestore Add Fund deposits, withdrawals, and balance updates.
          </p>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="btn-3d-gold px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
          >
            Connect Google Cloud
          </button>
        </div>
      )}

      {/* Pending Payment & Withdrawal Quick Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href="#deposits"
          className="glass-panel glass-panel-hover rounded-2xl p-4 flex items-center justify-between border border-amber-400/25"
        >
          <div>
            <p className="text-xs text-slate-300">Pending Add Fund Requests</p>
            <p className="font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
              {requests.filter((r) => r.status === 'pending').length}
            </p>
          </div>
          <span className="text-xs font-semibold text-amber-200">Review →</span>
        </a>
        <a
          href="#withdrawals"
          className="glass-panel glass-panel-hover rounded-2xl p-4 flex items-center justify-between border border-emerald-400/25"
        >
          <div>
            <p className="text-xs text-slate-300">Pending Withdrawal Requests</p>
            <p className="font-mono text-2xl font-extrabold text-emerald-300 tabular-nums">
              {withdrawals.filter((w) => w.status === 'pending').length}
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-200">Review →</span>
        </a>
      </div>

      {/* Quick Wallet & Payment Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link to="/admin/qr" className="glass-panel glass-panel-hover rounded-2xl p-4 flex items-center gap-3">
          <QrCode className="w-5 h-5 text-amber-300" />
          <div>
            <p className="text-xs font-bold text-white">QR Code Settings</p>
            <p className="text-[11px] text-amber-200/70">Syncs live to Wallet</p>
          </div>
        </Link>
        <Link to="/admin/upi" className="glass-panel glass-panel-hover rounded-2xl p-4 flex items-center gap-3">
          <Smartphone className="w-5 h-5 text-amber-300" />
          <div>
            <p className="text-xs font-bold text-white">UPI Settings</p>
            <p className="text-[11px] font-mono text-amber-300 truncate">{platformSettings.upiId}</p>
          </div>
        </Link>
        <Link to="/admin/payments" className="glass-panel glass-panel-hover rounded-2xl p-4 flex items-center gap-3">
          <CreditCard className="w-5 h-5 text-amber-300" />
          <div>
            <p className="text-xs font-bold text-white">Payment Rules</p>
            <p className="text-[11px] text-amber-200/70">{platformSettings.paymentsEnabled ? 'Active' : 'Paused'}</p>
          </div>
        </Link>
      </div>

      {/* Add Fund Bonus Program Toggle & Headline */}
      <div className="glass-panel rounded-3xl p-5 border border-amber-400/25 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Percent className="w-4 h-4 text-amber-400" />
              Add Fund Bonus Program (Rewards → Bonus)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Controls the live Bonus tab shown to all players inside the Rewards Center.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const updated = saveBonusProgramMeta({ ...bonusMeta, enabled: !bonusMeta.enabled });
              setBonusMeta(updated);
              pushToast(updated.enabled ? 'Add Fund Bonus tab enabled' : 'Add Fund Bonus tab paused', 'success');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto ${
              bonusMeta.enabled ? 'btn-3d-gold' : 'glass-panel text-slate-300 border border-white/15'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {bonusMeta.enabled ? 'Bonus ON' : 'Bonus OFF'}
          </button>
        </div>
        <input
          type="text"
          value={bonusMeta.headline}
          onChange={(e) => setBonusMeta((prev) => ({ ...prev, headline: e.target.value }))}
          maxLength={120}
          placeholder="Headline displayed on the Rewards Bonus tab"
          className="w-full bg-slate-950/60 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2 text-xs text-white outline-none"
        />
      </div>

      {/* Reward Rates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-panel rounded-2xl p-5">
          <label className="block text-xs font-semibold text-slate-300 mb-2">Referral Reward Coins (₹)</label>
          <input
            type="number"
            min={0}
            value={referralReward}
            onChange={(e) => setReferralReward(Number(e.target.value))}
            className="w-full bg-slate-950/60 border border-white/15 rounded-xl px-4 py-2 font-mono text-sm text-white outline-none"
          />
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <label className="block text-xs font-semibold text-slate-300 mb-2">Day 1 Daily Login Base Coins (₹)</label>
          <input
            type="number"
            min={0}
            value={dailyBase}
            onChange={(e) => setDailyBase(Number(e.target.value))}
            className="w-full bg-slate-950/60 border border-white/15 rounded-xl px-4 py-2 font-mono text-sm text-white outline-none"
          />
        </div>
      </div>

      {/* Coin Bundles & Add Fund Bonus Editor */}
      <div className="glass-panel rounded-3xl p-6 space-y-4 border border-amber-400/20">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-400" />
            Add Fund Packs & Bonus Tiers
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {[10, 20, 25].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => applyBonusPercent(pct)}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-mono font-bold text-emerald-300 cursor-pointer"
              >
                All +{pct}%
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyBonusPercent(0)}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-mono text-slate-300 cursor-pointer"
            >
              Reset 0%
            </button>
            <button
              type="button"
              onClick={handleAddBundle}
              className="btn-3d-blue px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Tier
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {bundles.map((b, idx) => (
            <div key={b.id} className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={b.label}
                  onChange={(e) => setBundles((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))}
                  placeholder="Tier label"
                  className="flex-1 bg-slate-950/60 border border-white/15 rounded-lg px-3 py-1.5 text-sm font-semibold text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => setBundles((prev) => prev.map((x, i) => (i === idx ? { ...x, popular: !x.popular } : x)))}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    b.popular ? 'bg-amber-400 text-black' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {b.popular ? 'Featured' : 'Normal'}
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${b.label}`}
                  onClick={() => setBundles((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={b.priceInr}
                    onChange={(e) => setBundles((prev) => prev.map((x, i) => (i === idx ? { ...x, priceInr: Math.max(0, Number(e.target.value) || 0) } : x)))}
                    className="w-full bg-slate-950/60 border border-white/15 rounded-lg px-2.5 py-1.5 font-mono text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Base Coins</label>
                  <input
                    type="number"
                    min={0}
                    value={b.coins}
                    onChange={(e) => setBundles((prev) => prev.map((x, i) => (i === idx ? { ...x, coins: Math.max(0, Number(e.target.value) || 0) } : x)))}
                    className="w-full bg-slate-950/60 border border-white/15 rounded-lg px-2.5 py-1.5 font-mono text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-emerald-300 mb-1 font-semibold">Bonus (+₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={b.bonusCoins}
                    onChange={(e) => setBundles((prev) => prev.map((x, i) => (i === idx ? { ...x, bonusCoins: Math.max(0, Number(e.target.value) || 0) } : x)))}
                    className="w-full bg-slate-950/60 border border-emerald-400/35 rounded-lg px-2.5 py-1.5 font-mono text-xs text-emerald-300 font-bold outline-none"
                  />
                </div>
              </div>
              <p className="text-[11px] font-mono text-amber-200/85">
                Total Credited: ₹{formatCoins(b.coins + b.bonusCoins)} ({b.priceInr > 0 ? Math.round((b.bonusCoins / b.priceInr) * 100) : 0}% bonus)
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Gift Codes Manager & Generator */}
      <div className="glass-panel rounded-3xl p-6 space-y-4 border border-amber-400/20">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
            <Ticket className="w-4 h-4 text-amber-400" />
            Gift Code Generator (Live)
          </h2>
          <button
            type="button"
            onClick={handleGenerateRandomCode}
            className="px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-xs font-display font-bold text-amber-300 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Generate Random Code
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
            maxLength={20}
            placeholder="CODE (e.g. ROYAL500)"
            className="sm:col-span-4 bg-slate-950/60 border border-white/15 rounded-xl px-4 py-2 font-mono text-sm uppercase text-white outline-none"
          />
          <input
            type="text"
            value={newCodeLabel}
            onChange={(e) => setNewCodeLabel(e.target.value)}
            maxLength={40}
            placeholder="Label (Promo Drop)"
            className="sm:col-span-3 bg-slate-950/60 border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white outline-none"
          />
          <input
            type="number"
            min={1}
            value={newCodeCoins}
            onChange={(e) => setNewCodeCoins(Number(e.target.value) || 0)}
            placeholder="₹ Coins"
            className="sm:col-span-2 bg-slate-950/60 border border-white/15 rounded-xl px-3.5 py-2 font-mono text-sm text-white outline-none"
          />
          <button
            type="button"
            onClick={() => handleAddRedeemCode(true)}
            disabled={saving}
            className="sm:col-span-3 btn-3d-blue px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Create Live
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {redeemCodes.map((c) => (
            <div key={c.code} className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-sm font-bold text-amber-300 truncate">{c.code}</p>
                <p className="text-[11px] text-slate-400 truncate">
                  +₹{formatCoins(c.coins)} · {c.label} · {c.active ? 'Active' : 'Paused'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setRedeemCodes((prev) => prev.map((x) => (x.code === c.code ? { ...x, active: !x.active } : x)))}
                  className="px-2 py-1 rounded-lg bg-white/10 text-[11px] text-slate-200 cursor-pointer"
                >
                  {c.active ? 'Pause' : 'Enable'}
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${c.code}`}
                  onClick={() => setRedeemCodes((prev) => prev.filter((x) => x.code !== c.code))}
                  className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pending Verification Queue */}
      <div id="deposits" className="glass-panel rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-bold text-base text-white">Add Fund Verification Queue</h2>
        {requests.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No player coin requests submitted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Player</th>
                  <th className="py-2.5 pr-4 font-medium">Bundle / UTR</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Amount</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {requests.map((req) => (
                  <tr key={req.id}>
                    <td className="py-3 pr-4 font-medium text-white">{req.playerName}</td>
                    <td className="py-3 pr-4 text-xs text-slate-300">
                      <div>{req.bundleLabel}</div>
                      <div className="font-mono text-slate-400">UTR: {req.referenceId}</div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">
                      <div className="text-amber-300">₹{formatCoins(req.coins)} credit</div>
                      <div className="text-slate-400">Paid ₹{req.amountInr}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`text-xs font-semibold capitalize ${
                          req.status === 'approved' ? 'text-emerald-300' : req.status === 'rejected' ? 'text-rose-300' : 'text-amber-300'
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-2">
                      {req.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminReviewCoinRequest(req, 'approved', 'Verified by admin');
                              reloadRequests();
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminReviewCoinRequest(req, 'rejected', 'Reference ID not matched');
                              reloadRequests();
                            }}
                            className="px-3 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-500">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Host Withdrawal Requests Queue */}
      <div id="withdrawals" className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
            <Landmark className="w-4 h-4 text-amber-400" />
            Host Withdrawal Requests Queue
          </h2>
          <span className="text-xs font-mono text-amber-300">
            {withdrawals.filter((w) => w.status === 'pending').length} pending
          </span>
        </div>
        {withdrawals.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No withdrawal requests submitted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Player / Mobile</th>
                  <th className="py-2.5 pr-4 font-medium">Bank Details / UPI</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Amount</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {withdrawals.map((req) => (
                  <tr key={req.id}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-white">{req.playerName}</div>
                      <div className="font-mono text-xs text-slate-400">
                        {req.mobileNumber ? `+91 ${req.mobileNumber}` : 'No mobile'}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-300 space-y-0.5">
                      <div className="font-semibold text-white">
                        {req.accountHolder} · {req.bankName}
                      </div>
                      <div className="font-mono text-amber-200/90">
                        A/C: {req.accountNumber} · IFSC: {req.ifscCode}
                      </div>
                      {req.upiNumber && (
                        <div className="font-mono text-slate-400">UPI: {req.upiNumber}</div>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-amber-300 tabular-nums whitespace-nowrap">
                      ₹{formatCoins(req.amount)}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold capitalize ${
                          req.status === 'approved'
                            ? 'text-emerald-300'
                            : req.status === 'rejected'
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {req.status === 'approved' ? 'Paid' : req.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-2">
                      {req.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminReviewWithdrawalRequest(req, 'approved', 'Processed by host');
                              reloadRequests();
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminReviewWithdrawalRequest(req, 'rejected', 'Bank details rejected — coins refunded');
                              reloadRequests();
                            }}
                            className="px-3 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" /> Reject & Refund
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-500">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
