import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Gift,
  Lock,
  Percent,
  ShieldCheck,
  Sparkles,
  Target,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { BADGES, BET_BADGES, DAILY_MISSIONS } from '../../lib/constants';
import { formatCoins } from '../../lib/validation';
import { loadBonusProgramMeta, subscribeBonusProgramMeta, type BonusProgramMeta } from '../../lib/adminStore';
import type { GameModeId } from '../../types';

type RewardsTab = 'bonus' | 'invitation' | 'redeem' | 'missions' | 'achievements' | 'rules';

const TAB_ITEMS: { id: RewardsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'bonus', label: 'Bonus', icon: Percent },
  { id: 'invitation', label: 'Invitation', icon: Users },
  { id: 'redeem', label: 'Gift Code', icon: Ticket },
  { id: 'missions', label: 'Missions', icon: Target },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
  { id: 'rules', label: 'Rules', icon: BookOpen },
];

export function RewardsPage() {
  const {
    profile,
    referrals,
    claimableReferralBonuses,
    platformSettings,
    totalBetCoins,
    claimDailyReward,
    claimMissionReward,
    claimInvitationBonus,
    redeemPromoCode,
    pushToast,
  } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<RewardsTab>(
    initialTab === 'bonus' ||
      initialTab === 'invitation' ||
      initialTab === 'redeem' ||
      initialTab === 'missions' ||
      initialTab === 'achievements' ||
      initialTab === 'rules'
      ? initialTab
      : 'bonus'
  );
  const [bonusMeta, setBonusMeta] = useState<BonusProgramMeta>(() => loadBonusProgramMeta());
  const [customFundAmount, setCustomFundAmount] = useState<string>('300');
  const [promoInput, setPromoInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [claimingRefId, setClaimingRefId] = useState<string | null>(null);

  useEffect(() => {
    return subscribeBonusProgramMeta(setBonusMeta);
  }, []);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'bonus' || t === 'invitation' || t === 'redeem' || t === 'missions' || t === 'achievements' || t === 'rules') {
      setActiveTab(t);
    }
  }, [searchParams]);

  const selectTab = (tab: RewardsTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const today = new Date().toISOString().slice(0, 10);
  const weekCompleted = (profile.streakDays || 0) >= 7;
  const alreadyClaimed = profile.lastClaimDate === today || weekCompleted;

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    setRedeeming(true);
    const ok = await redeemPromoCode(promoInput);
    if (ok) setPromoInput('');
    setRedeeming(false);
  };

  const handleCopyInviteCode = () => {
    const inviteLink = `${window.location.origin}/login?ref=${profile.referralCode}`;
    navigator.clipboard?.writeText(inviteLink).catch(() => {});
    setCopiedCode(true);
    pushToast('Direct invite link copied!', 'success');
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleClaimInvite = async (refId: string) => {
    setClaimingRefId(refId);
    await claimInvitationBonus(refId);
    setClaimingRefId(null);
  };

  const modeList = (Object.keys(platformSettings.modes) as GameModeId[]).map((id) => platformSettings.modes[id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <p className="text-xs text-slate-400 mb-1">
            Balance: <strong className="text-amber-300 font-mono">₹{formatCoins(profile.coinBalance)}</strong> · Streak: {Math.min(7, profile.streakDays || 0)}/7 days
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            Rewards Center
          </h1>
        </div>
        <div className="font-mono text-xs text-amber-300 tabular-nums">
          Total Bet: ₹{formatCoins(totalBetCoins)}
        </div>
      </div>

      {/* 6 Dedicated Buttons: Bonus / Invitation / Gift Code / Missions / Achievements / Rules */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 p-1.5 rounded-2xl bg-[#0a0a0f] border border-amber-400/20">
        {TAB_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const badgeCount = item.id === 'invitation' ? claimableReferralBonuses.length : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`relative py-3 px-2.5 rounded-xl text-xs sm:text-[13px] font-display font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-b from-[#FFD54F] to-[#D99B16] text-[#090702] shadow-[0_0_20px_rgba(245,184,46,0.4)]'
                  : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
              {badgeCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-emerald-500 text-black text-[10px] font-mono font-extrabold">
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 0: ADD FUND BONUS */}
      {activeTab === 'bonus' && (
        <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6 border border-amber-400/30">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                Add Fund &amp; Bet Bonus Offers
              </h2>
              <p className="text-xs text-slate-400 mt-1">Minimum Add Fund ₹200 · New users get ₹11 Welcome Bonus only; extra bonuses unlock after betting.</p>
            </div>
            <Link
              to="/profile?tab=add"
              className="btn-3d-gold px-5 py-2.5 rounded-xl font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 self-start sm:self-auto whitespace-nowrap"
            >
              Add Fund Now
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {!bonusMeta.enabled || !platformSettings.paymentsEnabled ? (
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-amber-200">Add Fund Bonus offers are currently paused</p>
              <p className="text-xs text-slate-400">
                The host administrator can activate or customize deposit bonus tiers anytime from the Admin Panel.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* 4 Bonus Tiers in 2 compact rows (2x2) */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {platformSettings.coinBundles.map((bundle) => {
                  const displayPrice = Math.max(200, bundle.priceInr);
                  const bonus = 0;
                  const totalCredit = displayPrice;
                  const bonusPct = 0;
                  return (
                    <div
                      key={bundle.id}
                      className={`rounded-2xl p-3.5 sm:p-5 border flex flex-col justify-between gap-3 transition-all ${
                        bundle.popular
                          ? 'bg-gradient-to-b from-amber-400/18 to-black/75 border-amber-400/70 shadow-[0_0_24px_rgba(245,184,46,0.2)]'
                          : 'bg-[#09090d]/90 border-amber-400/25 hover:border-amber-400/55'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-display font-bold text-xs sm:text-sm text-white truncate">{bundle.label}</span>
                          {bonus > 0 ? (
                            <span className="font-mono text-[10px] sm:text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-1.5 sm:px-2 py-0.5 rounded-lg whitespace-nowrap shrink-0">
                              +{bonusPct}%
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 shrink-0">Std</span>
                          )}
                        </div>

                        <div>
                          <p className="text-[10px] text-slate-400">Add Fund</p>
                          <p className="font-mono text-xl sm:text-2xl font-extrabold text-white tabular-nums">
                            ₹{formatCoins(displayPrice)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-black/55 border border-white/10 p-2.5 space-y-1 text-[11px] font-mono tabular-nums">
                          <div className="flex justify-between text-emerald-300 font-bold">
                            <span>Bonus</span>
                            <span>+₹{formatCoins(bonus)}</span>
                          </div>
                          <div className="flex justify-between text-amber-300 font-bold pt-1 border-t border-white/10">
                            <span>Total</span>
                            <span>₹{formatCoins(totalCredit)}</span>
                          </div>
                        </div>
                      </div>

                      <Link
                        to={`/profile?tab=add&amount=${displayPrice}&step=pay`}
                        className="btn-3d-blue w-full py-2 sm:py-2.5 rounded-xl font-display font-bold text-[11px] sm:text-xs text-center inline-flex items-center justify-center gap-1.5"
                      >
                        Add Fund
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  );
                })}
              </div>

              {/* Custom Amount Add Fund Section (Min ₹200) */}
              {(() => {
                const parsedCustom = Math.max(0, Math.floor(Number(customFundAmount) || 0));
                const validAmt = parsedCustom >= 200;
                const estBonus = 0;
                const estTotal = parsedCustom;
                return (
                  <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-amber-400/12 via-black/75 to-black/90 border border-amber-400/45 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-sm sm:text-base text-white">
                          Custom Add Fund Amount (Min ₹200)
                        </h3>
                        <p className="text-[11px] text-amber-200/75">
                          Apne man ka amount enter karein (minimum ₹200) — exact usi amount ka UPI QR generate hoga.
                        </p>
                      </div>
                      {validAmt && (
                        <span className="font-mono text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 rounded-lg tabular-nums">
                          {estBonus > 0 ? `+₹${formatCoins(estBonus)} Bonus · Total ₹${formatCoins(estTotal)}` : `Total ₹${formatCoins(estTotal)}`}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {[200, 500, 1000, 2000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCustomFundAmount(String(preset))}
                          className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-amber-400/20 border border-amber-400/25 text-xs font-mono font-bold text-amber-200 cursor-pointer"
                        >
                          ₹{preset}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-amber-300">₹</span>
                        <input
                          type="number"
                          min={200}
                          max={100000}
                          value={customFundAmount}
                          onChange={(e) => setCustomFundAmount(e.target.value)}
                          placeholder="Enter amount (min ₹200)"
                          className="w-full bg-[#09090d] border border-amber-400/35 focus:border-amber-400 rounded-xl pl-8 pr-4 py-3 font-mono text-base font-bold text-white outline-none"
                        />
                      </div>
                      <Link
                        to={`/profile?tab=add&amount=${Math.max(200, parsedCustom || 200)}&step=pay`}
                        className="btn-3d-gold px-6 py-3 rounded-xl font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        Generate ₹{formatCoins(Math.max(200, parsedCustom || 200))} QR
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                    {!validAmt && (
                      <p className="text-[11px] text-rose-300">Minimum Add Fund amount is ₹200.</p>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          <div className="pt-4 border-t border-white/10 text-xs text-slate-400 space-y-1">
            <p className="font-semibold text-amber-200/90">Bonus Terms (Rs / ₹)</p>
            <p>
              All approved deposits and bonus Rs are credited directly to your Current Balance.
            </p>
          </div>
        </section>
      )}

      {/* TAB 1: INVITATION REWARD (₹70 bonus popup & claim after friend adds ₹200+) */}
      {activeTab === 'invitation' && (
        <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6 border border-amber-400/30">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-xl text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                Invitation Reward (₹70 per Friend)
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Friend ko invite karein — jab wo ID bana kar minimum <strong className="text-amber-300">₹200</strong> add karega, aapki screen par <strong className="text-emerald-300">₹70 Bonus Claim Popup</strong> aayega!
              </p>
            </div>
            <Link
              to="/invite"
              className="btn-3d-gold px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
            >
              Share Invite Link
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="rounded-2xl bg-black/55 border border-amber-400/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-slate-400">Your Invitation Code</p>
              <p className="font-mono text-2xl font-extrabold tracking-[0.18em] text-amber-300">{profile.referralCode}</p>
            </div>
            <button
              type="button"
              onClick={handleCopyInviteCode}
              className="btn-3d-blue px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedCode ? 'Link Copied' : 'Copy Code'}
            </button>
          </div>

          {/* Ready-to-Claim Invitation Bonuses */}
          {claimableReferralBonuses.length > 0 && (
            <div className="rounded-2xl bg-gradient-to-r from-emerald-500/20 via-amber-400/15 to-transparent border border-emerald-400/50 p-4 space-y-3">
              <p className="text-xs font-display font-bold text-emerald-300 uppercase tracking-wider">
                Ready to Claim ({claimableReferralBonuses.length})
              </p>
              <div className="space-y-2">
                {claimableReferralBonuses.map((ref) => (
                  <div
                    key={ref.id}
                    className="rounded-xl bg-black/55 border border-emerald-400/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">{ref.referredName}</p>
                      <p className="text-[11px] text-emerald-200/80">₹200+ deposit completed · Invitation verified</p>
                    </div>
                    <button
                      type="button"
                      disabled={claimingRefId === ref.id}
                      onClick={() => handleClaimInvite(ref.id)}
                      className="btn-3d-emerald px-5 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {claimingRefId === ref.id ? 'Claiming...' : `Claim ₹${formatCoins(ref.rewardCoins || 70)}`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Invitations List */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-sm text-white">Invitation Status History ({referrals.length})</h3>
            {referrals.length === 0 ? (
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-6 text-center text-xs text-slate-400">
                Abhi tak koi invitation record nahi hai. Apna code share karke ₹70 per friend earn karein!
              </div>
            ) : (
              <div className="divide-y divide-white/10 rounded-2xl bg-black/40 border border-white/10 px-4">
                {referrals.map((ref) => {
                  const isClaimed = (profile.claimedMissions || []).includes(`invite_claim_${ref.id}`);
                  const canClaim = ref.status === 'completed' && !isClaimed;
                  return (
                    <div key={ref.id} className="py-3.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{ref.referredName}</p>
                        <p className="text-[11px] text-slate-400">
                          {ref.status === 'pending'
                            ? 'Waiting for friend to add minimum ₹200'
                            : isClaimed
                            ? '₹70 bonus added to Current Balance'
                            : 'Completed — ready to claim!'}
                        </p>
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        {canClaim ? (
                          <button
                            type="button"
                            disabled={claimingRefId === ref.id}
                            onClick={() => handleClaimInvite(ref.id)}
                            className="btn-3d-gold px-3.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Claim ₹{formatCoins(ref.rewardCoins || 70)}
                          </button>
                        ) : isClaimed ? (
                          <span className="text-emerald-300 font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Claimed ₹{formatCoins(ref.rewardCoins || 70)}
                          </span>
                        ) : (
                          <span className="font-mono text-amber-300">Pending (₹70)</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: GIFT CODE */}
      {activeTab === 'redeem' && (
        <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6 border border-amber-400/30">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-xl text-white flex items-center gap-2">
                <Ticket className="w-5 h-5 text-amber-400" />
                Gift Code
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Enter your ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ gift code to add instant Rs to your Current Balance.
              </p>
            </div>
            {(profile.redeemedCodes || []).length > 0 && (
              <span className="text-xs font-mono text-emerald-300">
                {(profile.redeemedCodes || []).length} claimed
              </span>
            )}
          </div>

          <form onSubmit={handleRedeem} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              maxLength={24}
              placeholder="Enter gift code (e.g. JOKER100)"
              className="flex-1 bg-[#09090d] border border-amber-400/30 focus:border-amber-400 rounded-xl px-4 py-3.5 font-mono text-sm uppercase tracking-wider text-amber-200 placeholder:text-slate-500 outline-none"
            />
            <button
              type="submit"
              disabled={redeeming || promoInput.trim().length < 3}
              className="btn-3d-gold px-8 py-3.5 rounded-xl font-display font-bold text-sm whitespace-nowrap cursor-pointer disabled:opacity-45"
            >
              {redeeming ? 'Claiming...' : 'Claim Gift Code'}
            </button>
          </form>

          {(profile.redeemedCodes || []).length > 0 && (
            <div className="pt-4 border-t border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-300">Your Claimed Gift Codes</p>
              <div className="flex flex-wrap gap-2">
                {(profile.redeemedCodes || []).map((code) => (
                  <span
                    key={code}
                    className="font-mono text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 px-3 py-1 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {code}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-white/10 text-xs text-slate-400 space-y-1.5">
            <p className="font-semibold text-amber-200/90">How Gift Codes work</p>
            <p>Each gift code can be claimed once per player account and adds Rs straight to your Current Balance.</p>
          </div>
        </section>
      )}

      {/* TAB 3: DAILY STREAK (₹10/day for 1 Week Only) + TOURNAMENT-ONLY MISSIONS */}
      {activeTab === 'missions' && (
        <div className="space-y-6">
          {/* 7-Day Streak Calendar */}
          <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                  <Gift className="w-5 h-5 text-slate-400" />
                  Daily Login Bonus (Disabled)
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Kisi bhi user ko Daily Login Bonus nahi milega. Naye users ko sirf ₹11 Welcome Bonus milta hai, aur extra bonuses bet lagane ke baad milte hain.
                </p>
              </div>
              <button
                type="button"
                disabled
                className="px-6 py-2.5 rounded-xl font-display font-bold text-sm whitespace-nowrap bg-white/10 text-slate-400 cursor-not-allowed"
              >
                Login Bonus Disabled
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {Array.from({ length: 7 }, (_, i) => {
                const day = i + 1;
                const amount = 10;
                const completed = day <= (profile.streakDays || 0);
                const isNext = !weekCompleted && day === (profile.streakDays || 0) + 1 && !alreadyClaimed;
                return (
                  <div
                    key={day}
                    className={`rounded-2xl p-3.5 text-center border ${
                      completed
                        ? 'bg-emerald-500/15 border-emerald-400/40'
                        : isNext
                        ? 'bg-amber-500/15 border-amber-400'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    <p className="text-[11px] text-slate-400 mb-1">Day {day}</p>
                    <p className="font-mono text-base font-bold text-slate-400 tabular-nums">₹0</p>
                    <p className="text-[11px] mt-1 font-medium text-slate-500">
                      Disabled
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Tournament-Only Active Missions */}
          <section className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Target className="w-5 h-5 text-amber-300" />
                Active Missions (Tournament Only)
              </h2>
              <span className="text-[11px] font-mono text-amber-300">
                Tournament Wins: {profile.rushWins || 0}
              </span>
            </div>
            <p className="text-xs text-slate-400 -mt-2">
              Sirf <strong className="text-amber-200">Tournament Mode</strong> ke jeete hue matches count honge — Classic matches count nahi honge.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DAILY_MISSIONS.map((m) => {
                const currentVal = profile.rushWins || 0;
                const pct = Math.min(100, Math.round((currentVal / m.target) * 100));
                const claimed = profile.claimedMissions.includes(m.id);
                const ready = currentVal >= m.target && !claimed;

                return (
                  <div key={m.id} className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display font-bold text-sm text-white">{m.title}</h3>
                          <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-amber-300 whitespace-nowrap tabular-nums">
                          +₹{m.rewardCoins}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-[#B87C08] to-[#FFD54F] transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                          {Math.min(currentVal, m.target)}/{m.target}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      {claimed ? (
                        <span className="text-xs text-emerald-300 inline-flex items-center gap-1 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Claimed
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => claimMissionReward(m.id)}
                          className={`px-4 py-1.5 rounded-xl text-xs font-bold ${
                            ready ? 'btn-3d-emerald cursor-pointer' : 'bg-white/10 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {ready ? `Claim ₹${m.rewardCoins}` : 'In Progress'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: ACHIEVEMENTS */}
      {activeTab === 'achievements' && (
        <div className="space-y-6">
          <section className="glass-panel rounded-3xl p-6 space-y-4 border border-amber-400/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-400" />
                Bet Milestone Badges
              </h2>
              <span className="font-mono text-xs text-amber-300 tabular-nums">
                Total Bet: ₹{formatCoins(totalBetCoins)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {BET_BADGES.map((b) => {
                const unlocked = profile.unlockedBadges.includes(b.id) || totalBetCoins >= b.targetBet;
                const pct = Math.min(100, Math.round((totalBetCoins / b.targetBet) * 100));
                return (
                  <div
                    key={b.id}
                    className={`rounded-2xl p-4 border space-y-3 ${
                      unlocked ? 'bg-amber-400/10 border-amber-400/45' : 'bg-white/[0.03] border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{
                          background: unlocked ? `radial-gradient(circle at 35% 30%, ${b.accent}, #18140d)` : 'rgba(255,255,255,0.06)',
                        }}
                      >
                        {unlocked ? <Award className="w-5 h-5 text-white" /> : <Lock className="w-4 h-4 text-slate-500" />}
                      </div>
                      <span className="font-mono text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 px-2 py-0.5 rounded-lg">
                        +₹{formatCoins(b.rewardCoins)}
                      </span>
                    </div>
                    <div>
                      <p className="font-display font-bold text-sm text-white">{b.name}</p>
                      <p className="text-[11px] text-slate-400">{b.rarity} · Bet ₹{formatCoins(b.targetBet)}</p>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#b87c08] to-[#ffd54f] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono text-slate-400 flex justify-between tabular-nums">
                        <span>₹{formatCoins(Math.min(totalBetCoins, b.targetBet))} / ₹{formatCoins(b.targetBet)}</span>
                        <span className={unlocked ? 'text-amber-300 font-semibold' : ''}>{unlocked ? 'Unlocked' : `${pct}%`}</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              Match Achievement Badges
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {BADGES.map((badge) => {
                const unlocked = profile.unlockedBadges.includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`rounded-2xl p-5 border flex items-center gap-4 ${
                      unlocked ? 'bg-white/[0.06] border-amber-400/35' : 'bg-white/[0.02] border-white/10 opacity-65'
                    }`}
                  >
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
                      style={{
                        background: unlocked
                          ? `radial-gradient(circle at 35% 30%, ${badge.accent}, #18140d)`
                          : 'rgba(255,255,255,0.06)',
                      }}
                    >
                      {unlocked ? <Award className="w-7 h-7 text-white" /> : <Lock className="w-5 h-5 text-slate-500" />}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-sm text-white">{badge.name}</h3>
                      <p className="text-[11px] text-slate-400">{badge.rarity} · {badge.criteriaText}</p>
                      <p className="text-xs text-slate-300 mt-1">{badge.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: RULES */}
      {activeTab === 'rules' && (
        <div className="space-y-5">
          <section className="glass-panel rounded-3xl p-6 space-y-5 border border-amber-400/20">
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
              Game Mode Rules
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {modeList.map((m) => (
                <div key={m.id} className="rounded-2xl bg-black/40 border border-white/10 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-base text-white">{m.name}</h3>
                    <span className="text-[11px] font-mono text-amber-300">{m.playersLabel}</span>
                  </div>
                  <ul className="space-y-1.5">
                    {m.rules.map((rule, idx) => (
                      <li key={idx} className="text-xs text-slate-300 leading-relaxed flex gap-2">
                        <span className="text-amber-300 font-mono shrink-0">{idx + 1}.</span>
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section className="glass-panel rounded-3xl p-6 space-y-3 border border-amber-400/25">
            <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              Online Multiplayer (4 Players) — Step-by-Step Rules
            </h2>
            <ol className="space-y-2 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
              <li><strong className="text-white">Mode Choose Karein:</strong> Play area se <em>Ludo</em> ya <em>Snake &amp; Ladder</em> open karein aur upar <strong>Online Team Code (4P)</strong> select karein.</li>
              <li><strong className="text-white">Room Code Generate Karein:</strong> Host <strong>Generate Room Code (10:00)</strong> dabayein. Online Friend rooms bilkul Free hain (bet sirf Tournament Bot Mode mein lagti hai).</li>
              <li><strong className="text-white">10-Minute Expiry Timer:</strong> Har Invitation Code ke saath live 10:00 countdown chalta hai. Code expire hone par Host <strong>New Code</strong> se fresh 10-minute code bana sakta hai.</li>
              <li><strong className="text-white">Friends Join Karein:</strong> Invitation Code mandatory hai. Baaki 1–3 friends apne phone/browser par <strong>Join Room</strong> mein wahi code daal kar judenge.</li>
              <li><strong className="text-white">Ek Saath Live Match Start:</strong> Sabhi players (2–4) judne par Host <strong>Start Match</strong> dabayein. Sabhi screens par ek saath match, same 3D board, fair server dice aur live friend chat start hota hai.</li>
              <li><strong className="text-white">Quit / Bet Rule:</strong> Chalte hue bet match se beech mein back/quit karne par lagaya hua bet amount cut (forfeit) ho jata hai.</li>
            </ol>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="glass-panel rounded-3xl p-6 space-y-3">
              <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-400" />
                Wallet (Rs / ₹) Rules
              </h2>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>1. All balances, bets, bonuses, and rewards are displayed directly in Rs (₹).</li>
                <li>2. Minimum Add Fund is <strong>₹200</strong> via the live exact-amount QR code or UPI ID with UTR verification.</li>
                <li>3. Minimum withdrawal is <strong>₹150</strong>. Save your bank account number, IFSC code, bank name, and optional UPI ID.</li>
                <li>4. Rejected withdrawals are refunded back to your Current Balance automatically.</li>
              </ul>
            </section>

            <section className="glass-panel rounded-3xl p-6 space-y-3">
              <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                Streak, Missions & Invitation Rules
              </h2>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>1. Naye users ko register karne par <strong>₹11 Welcome Bonus</strong> milta hai. Baaki saare bonuses sirf <strong>bet lagane ke baad</strong> milte hain (First Bet +₹5 &amp; Milestone Badges). First recharge ke baad Tournament Mode permanently unlock ho jata hai.</li>
                <li>2. Active Missions count <strong>Tournament Mode wins only</strong>: 1 win = ₹10, 10 wins = ₹100, 50 wins = ₹300, 100 wins = ₹500.</li>
                <li>3. Invite a friend — when they create an ID and add minimum <strong>₹200</strong>, you get a <strong>₹70 bonus popup</strong> to claim to your balance.</li>
                <li>4. Unlock Bet Milestone Badges at ₹100 (+₹50), ₹500 (+₹150), ₹1,000 (+₹300), and ₹5,000 (+₹1,000).</li>
              </ul>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
