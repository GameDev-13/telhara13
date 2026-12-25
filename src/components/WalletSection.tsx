import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  History,
  Landmark,
  MessageCircle,
  QrCode,
  Save,
  Search,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { loadEnterpriseAdminStore } from '../lib/adminStore';
import { INDIAN_BANKS } from '../lib/indianBanks';
import {
  bankNamesMatch,
  formatCoins,
  isValidAccountHolder,
  isValidAccountNumber,
  isValidBankName,
  isValidIfsc,
  maskAccountNumber,
  normalizeAccountNumber,
  normalizeIfsc,
} from '../lib/validation';

export type WalletTab = 'add' | 'withdraw' | 'history';
type FundStep = 'select' | 'pay' | 'status' | 'failed';

function buildWhatsAppHelpUrl(rawPhone: string, message: string): string {
  let digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (!digits) {
    digits = '919000000000';
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

interface WalletSectionProps {
  tab: WalletTab;
  onTabChange: (tab: WalletTab) => void;
  resetFundSignal?: number;
}

export function WalletSection({ tab, onTabChange, resetFundSignal = 0 }: WalletSectionProps) {
  const {
    profile,
    mobileNumber,
    bankDetails,
    platformSettings,
    transactions,
    coinRequests,
    withdrawalRequests,
    submitCoinRequest,
    saveBankDetails,
    submitWithdrawalRequest,
    isDemoAccount,
    demoAccountInfo,
    demoTopUp,
    pushToast,
  } = useApp();

  const [searchParams] = useSearchParams();

  // Add Fund state
  const initialAmountParam = Number(searchParams.get('amount') || 0);
  const initialStepParam = searchParams.get('step');
  const matchingInitialBundle =
    initialAmountParam > 0
      ? platformSettings.coinBundles.find((b) => b.priceInr === initialAmountParam)
      : undefined;

  const [selectedBundleId, setSelectedBundleId] = useState(
    initialAmountParam > 0
      ? matchingInitialBundle?.id || 'custom'
      : platformSettings.coinBundles[1]?.id || platformSettings.coinBundles[0]?.id || ''
  );
  const [customAmount, setCustomAmount] = useState<string>(
    initialAmountParam > 0 ? String(Math.floor(initialAmountParam)) : '300'
  );
  const PAYMENT_WINDOW_SECONDS = 600;
  const [fundStep, setFundStep] = useState<FundStep>(
    initialStepParam === 'pay' && initialAmountParam >= 200 ? 'pay' : 'select'
  );
  const [paySecondsLeft, setPaySecondsLeft] = useState(PAYMENT_WINDOW_SECONDS);
  const [qrMode, setQrMode] = useState<'dynamic' | 'static'>('dynamic');
  const [referenceId, setReferenceId] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submittingFund, setSubmittingFund] = useState(false);
  const [lastSubmittedRef, setLastSubmittedRef] = useState('');
  const [failureReason, setFailureReason] = useState('');

  useEffect(() => {
    if (fundStep !== 'pay') return;
    if (paySecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setPaySecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [fundStep, paySecondsLeft]);

  useEffect(() => {
    if (resetFundSignal > 0) {
      setFundStep('select');
      setFailureReason('');
      setPaySecondsLeft(PAYMENT_WINDOW_SECONDS);
    }
  }, [resetFundSignal]);

  useEffect(() => {
    const rawAmt = Number(searchParams.get('amount') || 0);
    const stepParam = searchParams.get('step');
    if (rawAmt >= 200) {
      const floored = Math.floor(rawAmt);
      setCustomAmount(String(floored));
      const matched = platformSettings.coinBundles.find((b) => b.priceInr === floored);
      setSelectedBundleId(matched ? matched.id : 'custom');
      if (stepParam === 'pay') {
        setFundStep('pay');
        setPaySecondsLeft(PAYMENT_WINDOW_SECONDS);
        setFailureReason('');
      }
    }
  }, [platformSettings.coinBundles, searchParams]);

  // Withdrawal & Indian Bank Selector state
  const [accountHolder, setAccountHolder] = useState(bankDetails?.accountHolder || profile.displayName || '');
  const [bankName, setBankName] = useState(bankDetails?.bankName || '');
  const [bankDropdownOpen, setBankDropdownOpen] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [isOtherBank, setIsOtherBank] = useState(
    Boolean(bankDetails?.bankName && !INDIAN_BANKS.includes(bankDetails.bankName))
  );
  const bankDropdownRef = useRef<HTMLDivElement>(null);
  const [accountNumber, setAccountNumber] = useState(bankDetails?.accountNumber || '');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState(bankDetails?.accountNumber || '');
  const [ifscCode, setIfscCode] = useState(bankDetails?.ifscCode || '');
  const [ifscStatus, setIfscStatus] = useState<{
    state: 'idle' | 'loading' | 'verified' | 'invalid' | 'offline';
    bank?: string;
    branch?: string;
    city?: string;
    stateName?: string;
    message?: string;
  }>({ state: 'idle' });
  const [demoTopUpAmt, setDemoTopUpAmt] = useState<string>('5000');
  const [demoBusy, setDemoBusy] = useState(false);
  const [upiNumber, setUpiNumber] = useState(bankDetails?.upiNumber || '');
  const [withdrawAmount, setWithdrawAmount] = useState<string>('150');
  const [savingBank, setSavingBank] = useState(false);
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (bankDropdownRef.current && !bankDropdownRef.current.contains(e.target as Node)) {
        setBankDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!bankDetails) return;
    if (bankDetails.accountHolder) setAccountHolder(bankDetails.accountHolder);
    if (bankDetails.bankName) {
      setBankName(bankDetails.bankName);
      setIsOtherBank(!INDIAN_BANKS.includes(bankDetails.bankName));
    }
    if (bankDetails.accountNumber) setAccountNumber(bankDetails.accountNumber);
    if (bankDetails.ifscCode) setIfscCode(bankDetails.ifscCode);
    if (bankDetails.upiNumber !== undefined) setUpiNumber(bankDetails.upiNumber);
  }, [bankDetails]);

  const filteredBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    if (!q) return INDIAN_BANKS;
    return INDIAN_BANKS.filter((b) => b.toLowerCase().includes(q));
  }, [bankSearch]);

  const supportWhatsappRaw = useMemo(() => {
    try {
      return loadEnterpriseAdminStore().website.supportWhatsapp || '+91 90000 00000';
    } catch {
      return '+91 90000 00000';
    }
  }, []);

  const isCustomMode = selectedBundleId === 'custom';
  const selectedBundle =
    !isCustomMode
      ? platformSettings.coinBundles.find((b) => b.id === selectedBundleId) || platformSettings.coinBundles[0]
      : undefined;

  const parsedCustomAmount = Math.max(0, Math.floor(Number(customAmount) || 0));
  const activePayAmountInr = isCustomMode ? parsedCustomAmount : selectedBundle?.priceInr || 0;
  const activeBonusCoins = activePayAmountInr >= 200 ? Math.round(activePayAmountInr * 0.08) : 0;
  const activeTotalCoins = activePayAmountInr + activeBonusCoins;
  const activePackLabel = isCustomMode
    ? `Custom ₹${formatCoins(parsedCustomAmount)}`
    : selectedBundle?.label || 'Pack';

  const upiId = (platformSettings.upiId || 'telharaclub.pay@upi').trim();
  const payeeName = (platformSettings.upiPayeeName || 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ').trim();
  const transferNote = (platformSettings.upiNoteTemplate || 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Add Fund')
    .replace('{NAME}', profile.displayName || 'Player')
    .slice(0, 60);

  const dynamicUpiUri =
    activePayAmountInr >= 1
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${activePayAmountInr}&cu=INR&tn=${encodeURIComponent(transferNote)}`
      : `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&cu=INR`;

  const pendingAddCount = coinRequests.filter((r) => r.status === 'pending').length;
  const pendingWithdrawCount = withdrawalRequests.filter((r) => r.status === 'pending').length;
  const totalPending = pendingAddCount + pendingWithdrawCount;

  const activeStatusReq = lastSubmittedRef
    ? coinRequests.find((r) => r.referenceId.toLowerCase() === lastSubmittedRef.toLowerCase())
    : undefined;

  const whatsappHelpUrl = buildWhatsAppHelpUrl(
    supportWhatsappRaw,
    `Hi ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Support, mera Add Fund payment verify/failed issue hai.\nName: ${profile.displayName || 'Player'}\nMobile: ${mobileNumber || 'N/A'}\nAmount: ₹${activePayAmountInr}\nUTR: ${referenceId.trim() || lastSubmittedRef || 'Not entered'}`
  );

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(upiId).catch(() => {});
    setCopiedUpi(true);
    pushToast('UPI ID copied!', 'success');
    window.setTimeout(() => setCopiedUpi(false), 1800);
  };

  const handleProceedToPay = () => {
    if (activePayAmountInr < 200) {
      pushToast('Minimum Add Fund amount is ₹200.', 'warning');
      return;
    }
    setFailureReason('');
    setReferenceId('');
    setPaySecondsLeft(PAYMENT_WINDOW_SECONDS);
    setFundStep('pay');
  };

  const handleCancelPayment = () => {
    setReferenceId('');
    setFailureReason('');
    setPaySecondsLeft(PAYMENT_WINDOW_SECONDS);
    setFundStep('select');
  };

  const handleSubmitFund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paySecondsLeft <= 0) {
      pushToast('Payment time expired! Please start a new 10-minute session.', 'warning');
      return;
    }
    const cleanRef = referenceId.trim().replace(/[^a-zA-Z0-9_-]/g, '');

    if (cleanRef.length < 8 || cleanRef.length > 40) {
      setFailureReason('Valid 12-digit UTR / Transaction Reference ID dalein (kam se kam 8–40 letters/digits).');
      setFundStep('failed');
      return;
    }

    if (coinRequests.some((r) => r.referenceId.toLowerCase() === cleanRef.toLowerCase())) {
      setFailureReason(`UTR "${cleanRef}" pehle hi submit ho chuka hai. Agar aapka payment failed ya atak gaya hai, niche Help button se WhatsApp par contact karein.`);
      setFundStep('failed');
      return;
    }

    setSubmittingFund(true);
    let ok = false;
    if (isCustomMode) {
      ok = await submitCoinRequest('custom', cleanRef, parsedCustomAmount);
    } else if (selectedBundle) {
      ok = await submitCoinRequest(selectedBundle.id, cleanRef);
    }
    setSubmittingFund(false);

    if (ok) {
      setLastSubmittedRef(cleanRef);
      setReferenceId('');
      setFailureReason('');
      setFundStep('status');
    } else {
      setFailureReason('Payment verification request submit nahi ho saki. Please UTR double-check karein ya WhatsApp Help se contact karein.');
      setFundStep('failed');
    }
  };

  const handleSaveBank = async () => {
    setSavingBank(true);
    await saveBankDetails({
      accountHolder,
      bankName,
      accountNumber,
      ifscCode,
      upiNumber,
    });
    setSavingBank(false);
  };

  const handleSubmitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Math.floor(Number(withdrawAmount) || 0);
    setSubmittingWithdraw(true);
    const ok = await submitWithdrawalRequest(amountNum, {
      accountHolder,
      bankName,
      accountNumber,
      ifscCode,
      upiNumber,
    });
    if (ok) {
      setWithdrawAmount('');
      onTabChange('history');
    }
    setSubmittingWithdraw(false);
  };

  const handleVerifyIfsc = async () => {
    const clean = normalizeIfsc(ifscCode);
    if (!isValidIfsc(clean)) {
      setIfscStatus({
        state: 'invalid',
        message: 'Invalid IFSC format! Example: SBIN0001234',
      });
      return;
    }
    setIfscStatus({ state: 'loading' });
    try {
      const resp = await fetch(`/api/verify-ifsc/${encodeURIComponent(clean)}`);
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 404 || resp.status === 400 || data?.ok === false) {
        setIfscStatus({
          state: 'invalid',
          message: data?.error || 'IFSC code RBI directory me nahi mila.',
        });
        pushToast(data?.error || 'Invalid IFSC code!', 'error');
        return;
      }
      if (data?.verified && data?.bank) {
        setIfscStatus({
          state: 'verified',
          bank: data.bank,
          branch: data.branch,
          city: data.city,
          stateName: data.state,
          message: `Verified: ${data.bank} — ${data.branch}${data.city ? `, ${data.city}` : ''}`,
        });
        // Auto-select bank name if empty or mismatched
        if (!bankName.trim()) {
          const matched = INDIAN_BANKS.find((b) => bankNamesMatch(b, data.bank));
          if (matched) {
            setBankName(matched);
            setIsOtherBank(false);
          } else {
            setBankName(data.bank);
            setIsOtherBank(true);
          }
        }
        pushToast(`IFSC Verified: ${data.bank}!`, 'success');
      } else {
        setIfscStatus({
          state: 'offline',
          message: data?.error || 'IFSC format valid hai (server directory abhi busy hai).',
        });
      }
    } catch {
      setIfscStatus({
        state: 'offline',
        message: 'IFSC directory unreachable — format checked locally.',
      });
    }
  };

  const handleDemoTopUp = async (amountOverride?: number) => {
    const amt = amountOverride ?? Math.floor(Number(demoTopUpAmt) || 0);
    setDemoBusy(true);
    await demoTopUp(amt);
    setDemoBusy(false);
  };

  const parsedWithdraw = Math.floor(Number(withdrawAmount) || 0);
  const holderOk = isValidAccountHolder(accountHolder);
  const bankNameOk = isValidBankName(bankName);
  const accountOk = isValidAccountNumber(accountNumber);
  const confirmMatch = confirmAccountNumber.length > 0 && confirmAccountNumber === accountNumber;
  const ifscFormatOk = isValidIfsc(ifscCode);
  const ifscBankMismatch =
    ifscStatus.state === 'verified' &&
    Boolean(ifscStatus.bank) &&
    Boolean(bankName.trim()) &&
    !bankNamesMatch(bankName, ifscStatus.bank || '');

  const bankFormValid =
    holderOk &&
    bankNameOk &&
    accountOk &&
    confirmMatch &&
    ifscFormatOk &&
    ifscStatus.state !== 'invalid' &&
    !ifscBankMismatch;

  return (
    <div className="space-y-5">
      {/* Crisp 3-Tab Switcher */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#0b0b10] border border-amber-400/20">
        {(
          [
            { id: 'add', label: 'Add Fund', icon: QrCode },
            { id: 'withdraw', label: 'Withdraw', icon: Landmark },
            { id: 'history', label: totalPending > 0 ? `History (${totalPending})` : 'History', icon: History },
          ] as { id: WalletTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`py-2.5 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-b from-[#FFD54F] to-[#D99B16] text-[#090702] shadow-[0_0_20px_rgba(245,184,46,0.4)]'
                  : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ADD FUND (DEMO SELF TOP-UP vs REAL 2-STEP QR/UPI) */}
      {tab === 'add' && isDemoAccount && (
        <div className="glass-panel rounded-3xl p-5 sm:p-7 space-y-5 border border-amber-400/40 max-w-2xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-lg text-amber-300">
                Demo Virtual Top-Up
              </h2>
              <p className="text-xs text-amber-100/75 mt-0.5">
                Demo ID: <strong className="font-mono text-white">{demoAccountInfo?.loginId}</strong> · Jitna chahe utna virtual balance add karein (Real withdrawal disabled).
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/45 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
              Demo Mode
            </span>
          </div>

          <div className="rounded-2xl bg-[#09090d] border border-amber-400/25 p-4 flex items-center justify-between">
            <span className="text-xs text-slate-400">Current Demo Balance</span>
            <span className="font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
              ₹{formatCoins(profile.coinBalance)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[1000, 5000, 25000, 100000].map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={demoBusy}
                onClick={() => handleDemoTopUp(amt)}
                className="py-3 rounded-xl bg-amber-400/12 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 font-mono font-bold text-sm cursor-pointer disabled:opacity-45"
              >
                +₹{formatCoins(amt)}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-amber-300">₹</span>
              <input
                type="number"
                min={1}
                max={1000000}
                value={demoTopUpAmt}
                onChange={(e) => setDemoTopUpAmt(e.target.value)}
                placeholder="Enter custom virtual amount"
                className="w-full bg-[#09090d] border border-amber-400/35 focus:border-amber-400 rounded-xl pl-8 pr-4 py-3 font-mono text-base font-bold text-white outline-none"
              />
            </div>
            <button
              type="button"
              disabled={demoBusy || Number(demoTopUpAmt) < 1}
              onClick={() => handleDemoTopUp()}
              className="btn-3d-gold px-6 py-3 rounded-xl font-display font-bold text-sm cursor-pointer disabled:opacity-45 shrink-0"
            >
              {demoBusy ? 'Adding...' : 'Add Virtual Balance'}
            </button>
          </div>
          <p className="text-[11px] text-rose-200/80 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
            Real UPI deposit aur withdrawal Demo Account me allowed nahi hai.
          </p>
        </div>
      )}

      {tab === 'add' && !isDemoAccount &&
        (platformSettings.paymentsEnabled ? (
          <>
            {fundStep === 'select' && (
              <div className="glass-panel rounded-3xl p-5 sm:p-7 space-y-5 border border-amber-400/25 max-w-2xl mx-auto">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-bold text-lg text-white">Select Add Fund Amount</h2>
                    <p className="text-xs text-amber-200/75 mt-0.5">
                      Min ₹200 · First <strong className="text-emerald-300">recharge</strong> permanently unlocks Tournament Mode
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Step 1 / 2
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {platformSettings.coinBundles.map((bundle) => {
                    const active = !isCustomMode && bundle.id === selectedBundle?.id;
                    const bundleBonus = Math.round(bundle.priceInr * 0.08);
                    return (
                      <button
                        key={bundle.id}
                        type="button"
                        onClick={() => {
                          setSelectedBundleId(bundle.id);
                          setQrMode('dynamic');
                        }}
                        className={`rounded-2xl p-3.5 sm:p-4 text-left border transition-all cursor-pointer ${
                          active
                            ? 'bg-amber-400/15 border-amber-400 shadow-[0_0_18px_rgba(245,184,46,0.2)]'
                            : 'bg-white/[0.03] border-white/10 hover:border-amber-400/35 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1 gap-1">
                          <span className="font-display font-bold text-xs sm:text-sm text-white truncate">{bundle.label}</span>
                          <span className="text-[10px] font-bold text-emerald-300 shrink-0">+8%</span>
                        </div>
                        <p className="font-mono text-lg sm:text-xl font-bold text-amber-300 tabular-nums">
                          ₹{formatCoins(bundle.priceInr)}
                        </p>
                        <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                          Total ₹{formatCoins(bundle.priceInr + bundleBonus)} (+₹{formatCoins(bundleBonus)})
                        </p>
                        {bundle.priceInr >= 300 && (
                          <p className="text-[10px] font-semibold text-amber-300/90 mt-1">
                            Unlocks Tournament Mode
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div
                  className={`rounded-2xl p-4 border space-y-2.5 transition-all ${
                    isCustomMode
                      ? 'bg-amber-400/12 border-amber-400 shadow-[0_0_18px_rgba(245,184,46,0.2)]'
                      : 'bg-white/[0.03] border-white/15 hover:border-amber-400/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="wallet-custom-amt" className="text-xs font-display font-bold text-white">
                      Custom Amount (₹) — Min ₹200
                    </label>
                    {isCustomMode && activePayAmountInr >= 200 && (
                      <span className="text-[11px] font-mono text-emerald-300 font-bold tabular-nums">
                        Total ₹{formatCoins(activeTotalCoins)}
                        {activeBonusCoins > 0 ? ` (+₹${formatCoins(activeBonusCoins)} bonus)` : ''}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-amber-300">₹</span>
                    <input
                      id="wallet-custom-amt"
                      type="number"
                      min={200}
                      max={100000}
                      value={customAmount}
                      onFocus={() => {
                        setSelectedBundleId('custom');
                        setQrMode('dynamic');
                      }}
                      onChange={(e) => {
                        setCustomAmount(e.target.value);
                        setSelectedBundleId('custom');
                        setQrMode('dynamic');
                      }}
                      placeholder="Enter custom amount (min ₹200)"
                      className="w-full bg-[#09090d] border border-amber-400/30 focus:border-amber-400 rounded-xl pl-8 pr-4 py-3 font-mono text-base font-bold text-white outline-none"
                    />
                  </div>
                  {isCustomMode && activePayAmountInr < 200 && (
                    <p className="text-[11px] text-rose-300">Minimum Add Fund amount is ₹200.</p>
                  )}
                </div>

                <div className="rounded-2xl bg-[#09090d] border border-amber-400/25 p-4 flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-[11px] text-slate-400">{activePackLabel}</p>
                    <p className="font-mono text-lg font-extrabold text-white tabular-nums">
                      Pay ₹{formatCoins(activePayAmountInr)}
                    </p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="text-[11px] text-emerald-300 font-semibold">
                      Bonus: +₹{formatCoins(activeBonusCoins)}
                    </p>
                    <p className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                      Credit: ₹{formatCoins(activeTotalCoins)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={activePayAmountInr < 200}
                  onClick={handleProceedToPay}
                  className="btn-3d-gold w-full py-3.5 rounded-xl font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
                >
                  OK — Pay ₹{formatCoins(activePayAmountInr)}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {fundStep === 'pay' && (() => {
              const mm = String(Math.floor(paySecondsLeft / 60)).padStart(2, '0');
              const ss = String(paySecondsLeft % 60).padStart(2, '0');
              const isExpired = paySecondsLeft <= 0;
              const isUrgent = paySecondsLeft > 0 && paySecondsLeft <= 60;
              const pctLeft = Math.max(0, Math.min(100, (paySecondsLeft / PAYMENT_WINDOW_SECONDS) * 100));

              return (
                <div className="fixed inset-0 z-50 bg-[#050508]/96 backdrop-blur-xl overflow-y-auto flex items-start sm:items-center justify-center p-3 sm:p-6">
                  <div className="w-full max-w-md glass-panel rounded-3xl p-5 sm:p-6 space-y-4 border border-amber-400/40 shadow-[0_0_50px_rgba(245,184,46,0.2)] my-auto">
                    {/* Top Bar: Back + Live 10:00 Timer */}
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handleCancelPayment}
                        aria-label="Back"
                        title="Back"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white cursor-pointer shrink-0"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>

                      <div
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-sm font-extrabold tabular-nums border ${
                          isExpired
                            ? 'bg-rose-500/20 border-rose-400/60 text-rose-300'
                            : isUrgent
                            ? 'bg-rose-500/15 border-rose-400/50 text-rose-200 animate-pulse'
                            : 'bg-amber-400/15 border-amber-400/45 text-amber-300'
                        }`}
                      >
                        <Clock className="w-4 h-4" />
                        {mm}:{ss}
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ${
                          isExpired || isUrgent
                            ? 'bg-rose-500'
                            : 'bg-gradient-to-r from-[#b87c08] via-[#f5b82e] to-[#ffe27a]'
                        }`}
                        style={{ width: `${pctLeft}%` }}
                      />
                    </div>

                    {/* Amount + 8% Bonus Summary */}
                    <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#09090d] border border-amber-400/25 p-3 text-center">
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase tracking-wide">Pay</p>
                        <p className="font-mono text-base font-extrabold text-white tabular-nums">
                          ₹{formatCoins(activePayAmountInr)}
                        </p>
                      </div>
                      <div className="border-x border-white/10">
                        <p className="text-[10px] text-emerald-300 uppercase tracking-wide">Bonus 8%</p>
                        <p className="font-mono text-base font-extrabold text-emerald-300 tabular-nums">
                          +₹{formatCoins(activeBonusCoins)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-amber-300 uppercase tracking-wide">Total Credit</p>
                        <p className="font-mono text-base font-extrabold text-amber-300 tabular-nums">
                          ₹{formatCoins(activeTotalCoins)}
                        </p>
                      </div>
                    </div>

                    {isExpired ? (
                      <div className="rounded-2xl bg-rose-500/15 border border-rose-400/45 p-5 text-center space-y-3">
                        <AlertCircle className="w-10 h-10 text-rose-300 mx-auto" />
                        <p className="font-display font-bold text-base text-white">Payment Timer Expired</p>
                        <p className="text-xs text-rose-200/90">
                          10 minute ka samay khatam ho gaya. Naya payment session start karein ya Back jayein.
                        </p>
                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setPaySecondsLeft(PAYMENT_WINDOW_SECONDS)}
                            className="btn-3d-gold py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                          >
                            Restart 10:00
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelPayment}
                            className="glass-panel hover:bg-white/10 border border-white/15 py-2.5 rounded-xl text-xs font-bold text-slate-200 cursor-pointer"
                          >
                            Back
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-3">
                          {platformSettings.qrCodeUrl && (
                            <div className="flex justify-center">
                              <div className="inline-flex rounded-xl bg-black/60 p-1 border border-amber-400/25 text-xs font-bold">
                                <button
                                  type="button"
                                  onClick={() => setQrMode('dynamic')}
                                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${qrMode === 'dynamic' ? 'bg-amber-400 text-black' : 'text-amber-200/75'}`}
                                >
                                  Exact Amount QR
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQrMode('static')}
                                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${qrMode === 'static' ? 'bg-amber-400 text-black' : 'text-amber-200/75'}`}
                                >
                                  Admin QR
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="rounded-2xl bg-white p-4 flex flex-col items-center justify-center gap-2 shadow-[0_0_26px_rgba(245,184,46,0.18)]">
                            {qrMode === 'static' && platformSettings.qrCodeUrl ? (
                              <img
                                src={platformSettings.qrCodeUrl}
                                alt={platformSettings.qrLabel || 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ payment QR code'}
                                referrerPolicy="no-referrer"
                                className="w-48 h-48 object-contain"
                              />
                            ) : (
                              <>
                                <QRCodeSVG
                                  value={dynamicUpiUri}
                                  size={190}
                                  level="M"
                                  bgColor="#ffffff"
                                  fgColor="#09090d"
                                />
                                <span className="font-mono text-xs font-extrabold text-neutral-900 bg-amber-300 px-3.5 py-0.5 rounded-full">
                                  Exact Pay: ₹{formatCoins(activePayAmountInr)}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="rounded-2xl bg-[#09090d] border border-amber-400/25 p-3 space-y-1">
                            <p className="text-[11px] text-slate-400">UPI ID ({payeeName})</p>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-sm font-bold text-amber-300 break-all">
                                {upiId}
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyUpi}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-xs font-bold shrink-0 cursor-pointer"
                                aria-label="Copy UPI ID"
                              >
                                {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                {copiedUpi ? 'Copied' : 'Copy'}
                              </button>
                            </div>
                          </div>
                        </div>

                        <form onSubmit={handleSubmitFund} className="space-y-3">
                          <div>
                            <label htmlFor="utr-verify-input" className="block text-xs font-semibold text-amber-200 mb-1.5">
                              UTR / Transaction Reference Number *
                            </label>
                            <input
                              id="utr-verify-input"
                              type="text"
                              required
                              value={referenceId}
                              onChange={(e) => setReferenceId(e.target.value)}
                              maxLength={40}
                              placeholder="Enter 12-digit UTR number"
                              className="w-full bg-[#09090d] border border-amber-400/45 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-mono text-white outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={submittingFund || referenceId.trim().length < 4}
                            className="btn-3d-gold w-full py-3.5 rounded-xl font-display font-bold text-sm disabled:opacity-45 cursor-pointer"
                          >
                            {submittingFund ? 'Verifying Payment...' : 'Verify Payment'}
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelPayment}
                            className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                          >
                            Cancel & Go Back
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {fundStep === 'status' && (
              <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 border border-amber-400/35 max-w-lg mx-auto text-center">
                {activeStatusReq?.status === 'approved' ? (
                  <>
                    <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-9 h-9 text-emerald-300" />
                    </div>
                    <h2 className="font-display font-extrabold text-xl text-white">Payment Verified & Added!</h2>
                    <p className="text-sm text-emerald-200 leading-relaxed">
                      ₹{formatCoins(activeStatusReq.coins)} aapke Current Balance mein successfully add ho gaya hai.
                      {activeStatusReq.amountInr >= 300 && (
                        <span className="block mt-1 font-bold text-amber-300">
                          Tournament Mode hamesha ke liye unlock ho gaya hai!
                        </span>
                      )}
                    </p>
                  </>
                ) : activeStatusReq?.status === 'rejected' ? (
                  <>
                    <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center mx-auto">
                      <AlertCircle className="w-9 h-9 text-rose-300" />
                    </div>
                    <h2 className="font-display font-extrabold text-xl text-white">Payment Verification Failed</h2>
                    <p className="text-sm text-rose-200 leading-relaxed">
                      {activeStatusReq.adminNote || 'UTR match nahi hua ya payment fail ho gaya. Help button se WhatsApp par contact karein.'}
                    </p>
                    <a
                      href={whatsappHelpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04130b] text-sm font-display font-bold shadow-[0_6px_22px_rgba(16,185,129,0.4)]"
                    >
                      <MessageCircle className="w-5 h-5" />
                      Help on WhatsApp
                    </a>
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-2xl bg-amber-400/18 border border-amber-400/45 flex items-center justify-center mx-auto">
                      <Clock className="w-8 h-8 text-amber-300" />
                    </div>
                    <h2 className="font-display font-extrabold text-xl text-white">UTR Submitted — Verifying Payment</h2>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      UTR <span className="font-mono text-amber-300 font-bold">{lastSubmittedRef}</span> submit ho chuka hai.
                      Host payment confirm karte hi <span className="text-emerald-300 font-bold">₹{formatCoins(activeTotalCoins)}</span> (bonus ke saath) aapke Current Balance mein khud add ho jayega.
                    </p>
                    <a
                      href={whatsappHelpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-display font-bold"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Payment Stuck / Failed? WhatsApp Help
                    </a>
                  </>
                )}

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setFundStep('select')}
                    className="btn-3d-blue py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Add More Fund
                  </button>
                  <button
                    type="button"
                    onClick={() => onTabChange('history')}
                    className="btn-3d-gold py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    View History
                  </button>
                </div>
              </div>
            )}

            {fundStep === 'failed' && (
              <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 border border-rose-400/45 max-w-lg mx-auto text-center">
                <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-9 h-9 text-rose-300" />
                </div>
                <div>
                  <h2 className="font-display font-extrabold text-xl text-white">Payment Failed / UTR Issue</h2>
                  <p className="text-sm text-rose-200 mt-2 leading-relaxed">
                    {failureReason || 'Aapka payment verify nahi ho paya.'}
                  </p>
                </div>

                <a
                  href={whatsappHelpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04130b] text-sm font-display font-bold shadow-[0_6px_22px_rgba(16,185,129,0.4)]"
                >
                  <MessageCircle className="w-5 h-5" />
                  Help — Contact on WhatsApp
                </a>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFundStep('pay')}
                    className="btn-3d-blue py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Try UTR Again
                  </button>
                  <button
                    type="button"
                    onClick={() => setFundStep('select')}
                    className="glass-panel hover:bg-white/10 border border-white/15 py-2.5 rounded-xl text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    Change Amount
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="glass-panel rounded-2xl p-6 text-center text-slate-300">
            Add Fund requests are currently paused by the host administrator.
          </div>
        ))}

      {/* TAB 2: WITHDRAW */}
      {tab === 'withdraw' && isDemoAccount && (
        <div className="glass-panel rounded-3xl p-8 border border-rose-400/40 max-w-xl mx-auto text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/45 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8 text-rose-300" />
          </div>
          <h2 className="font-display font-extrabold text-xl text-white">Withdrawal Disabled (Demo Account)</h2>
          <p className="text-sm text-rose-200/90 leading-relaxed">
            Aap Admin-generated Demo Account (<strong className="font-mono text-amber-300">{demoAccountInfo?.loginId}</strong>) se login hain.
            Demo account me virtual balance add karke gameplay test kar sakte hain, lekin paisa withdrawal allowed nahi hai.
          </p>
          <button
            type="button"
            onClick={() => onTabChange('add')}
            className="btn-3d-gold px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
          >
            Go to Demo Top-Up
          </button>
        </div>
      )}

      {tab === 'withdraw' && !isDemoAccount && (
        <form onSubmit={handleSubmitWithdrawal} className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div className="lg:col-span-3 glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-amber-400" />
                Saved Bank Details
              </h2>
              {bankDetails?.accountNumber && (
                <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 px-2.5 py-1 rounded-lg">
                  Saved {maskAccountNumber(bankDetails.accountNumber)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bank-holder" className="block text-xs font-semibold text-amber-200/90 mb-1.5">
                  Account Holder Name *
                </label>
                <input
                  id="bank-holder"
                  type="text"
                  required
                  maxLength={80}
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="Full name as on bank account"
                  className="w-full bg-[#09090d] border border-amber-400/25 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
                />
                {accountHolder.length > 0 && !holderOk && (
                  <p className="text-[11px] text-rose-300 mt-1">Sirf valid letters daalein (min 3 characters, numbers allowed nahi).</p>
                )}
              </div>

              <div ref={bankDropdownRef} className="relative">
                <label className="block text-xs font-semibold text-amber-200/90 mb-1.5">
                  Bank Name (All Indian Banks) *
                </label>
                <button
                  type="button"
                  onClick={() => setBankDropdownOpen((o) => !o)}
                  className="w-full bg-[#09090d] border border-amber-400/25 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-left flex items-center justify-between gap-2 outline-none cursor-pointer"
                >
                  <span className={bankName ? 'text-white truncate' : 'text-slate-500 truncate'}>
                    {isOtherBank ? 'Other Bank (Custom)' : bankName || 'Select your bank'}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-amber-300 shrink-0 transition-transform ${bankDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {bankDropdownOpen && (
                  <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl bg-[#0b0b12] border border-amber-400/40 shadow-2xl overflow-hidden">
                    <div className="p-2 border-b border-white/10 relative">
                      <Search className="w-3.5 h-3.5 text-amber-300/70 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={bankSearch}
                        onChange={(e) => setBankSearch(e.target.value)}
                        placeholder="Search bank (SBI, HDFC, PNB, Paytm...)"
                        className="w-full bg-black/60 border border-white/10 focus:border-amber-400 rounded-xl pl-8 pr-3 py-2 text-xs text-white outline-none"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-56 overflow-y-auto divide-y divide-white/5">
                      {filteredBanks.map((bank) => {
                        const selected = !isOtherBank && bankName === bank;
                        return (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => {
                              setBankName(bank);
                              setIsOtherBank(false);
                              setBankDropdownOpen(false);
                              setBankSearch('');
                            }}
                            className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              selected
                                ? 'bg-amber-400/20 text-amber-200 font-semibold'
                                : 'text-slate-200 hover:bg-white/[0.06]'
                            }`}
                          >
                            <span className="truncate">{bank}</span>
                            {selected && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setIsOtherBank(true);
                          if (INDIAN_BANKS.includes(bankName)) setBankName('');
                          setBankDropdownOpen(false);
                          setBankSearch('');
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-amber-300 hover:bg-amber-400/10 cursor-pointer"
                      >
                        + Other Bank (Type Manually)
                      </button>
                    </div>
                  </div>
                )}

                {isOtherBank && (
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Enter your bank name"
                    className="mt-2 w-full bg-[#09090d] border border-amber-400/35 focus:border-amber-400 rounded-xl px-4 py-2 text-xs text-white outline-none"
                  />
                )}
              </div>

              <div>
                <label htmlFor="bank-account" className="block text-xs font-semibold text-amber-200/90 mb-1.5">
                  Bank Account Number *
                </label>
                <input
                  id="bank-account"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={18}
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(normalizeAccountNumber(e.target.value))}
                  placeholder="9 to 18 digit account number"
                  className="w-full bg-[#09090d] border border-amber-400/25 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm font-mono text-white outline-none"
                />
                {accountNumber.length > 0 && !accountOk && (
                  <p className="text-[11px] text-rose-300 mt-1">
                    Valid real account number daalein (9–18 digits, fake repeated/sequential numbers allowed nahi).
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="bank-account-confirm" className="block text-xs font-semibold text-amber-200/90 mb-1.5">
                  Confirm Account Number *
                </label>
                <input
                  id="bank-account-confirm"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={18}
                  value={confirmAccountNumber}
                  onChange={(e) => setConfirmAccountNumber(normalizeAccountNumber(e.target.value))}
                  placeholder="Re-enter account number"
                  className="w-full bg-[#09090d] border border-amber-400/25 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm font-mono text-white outline-none"
                />
                {confirmAccountNumber.length > 0 && !confirmMatch && (
                  <p className="text-[11px] text-rose-300 mt-1">Dono account numbers match nahi kar rahe.</p>
                )}
                {confirmMatch && accountOk && (
                  <p className="text-[11px] text-emerald-300 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Account number matched
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="bank-ifsc" className="block text-xs font-semibold text-amber-200/90 mb-1.5">
                  IFSC Code (Live Bank Verification) *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="bank-ifsc"
                    type="text"
                    required
                    maxLength={11}
                    value={ifscCode}
                    onChange={(e) => {
                      const next = normalizeIfsc(e.target.value);
                      setIfscCode(next);
                      setIfscStatus({ state: 'idle' });
                    }}
                    placeholder="e.g. SBIN0001234"
                    className="flex-1 bg-[#09090d] border border-amber-400/25 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm font-mono uppercase text-white outline-none"
                  />
                  <button
                    type="button"
                    disabled={!ifscFormatOk || ifscStatus.state === 'loading'}
                    onClick={handleVerifyIfsc}
                    className="btn-3d-blue px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-45 shrink-0"
                  >
                    {ifscStatus.state === 'loading' ? 'Checking...' : 'Verify IFSC'}
                  </button>
                </div>
                {ifscCode.length > 0 && !ifscFormatOk && (
                  <p className="text-[11px] text-rose-300 mt-1">IFSC 11 characters ka hona chahiye (5th character 0 hona chahiye, jaise SBIN0001234).</p>
                )}
                {ifscStatus.state === 'verified' && (
                  <div className="mt-1.5 space-y-1">
                    <p className="text-[11px] text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{ifscStatus.message}</span>
                    </p>
                    {ifscBankMismatch && (
                      <div className="text-[11px] text-rose-300 flex flex-wrap items-center gap-2">
                        <span>Warning: Selected bank "{bankName}" IFSC bank "{ifscStatus.bank}" se match nahi karta.</span>
                        <button
                          type="button"
                          onClick={() => {
                            const matched = INDIAN_BANKS.find((b) => bankNamesMatch(b, ifscStatus.bank || ''));
                            if (matched) {
                              setBankName(matched);
                              setIsOtherBank(false);
                            } else {
                              setBankName(ifscStatus.bank || '');
                              setIsOtherBank(true);
                            }
                          }}
                          className="underline text-amber-300 font-semibold cursor-pointer"
                        >
                          Use {ifscStatus.bank}
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {ifscStatus.state === 'invalid' && (
                  <p className="text-[11px] text-rose-300 mt-1">{ifscStatus.message}</p>
                )}
                {ifscStatus.state === 'offline' && (
                  <p className="text-[11px] text-amber-300 mt-1">{ifscStatus.message}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="bank-upi" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  UPI Number / UPI ID <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <input
                  id="bank-upi"
                  type="text"
                  maxLength={100}
                  value={upiNumber}
                  onChange={(e) => setUpiNumber(e.target.value)}
                  placeholder="Optional: 9876543210 or name@upi"
                  className="w-full bg-[#09090d] border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm font-mono text-white outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                Stored privately — visible only to you and the ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ host.
              </p>
              <button
                type="button"
                disabled={savingBank || !bankFormValid}
                onClick={handleSaveBank}
                className="btn-3d-blue px-5 py-2.5 rounded-xl text-xs font-display font-bold inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingBank ? 'Saving...' : 'Save Bank Details'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-amber-400" />
                Request Withdrawal
              </h2>

              <div className="rounded-xl bg-[#09090d] border border-amber-400/20 px-4 py-3 flex items-center justify-between">
                <span className="text-xs text-slate-400">Available Balance</span>
                <span className="font-mono text-base font-bold text-amber-300 tabular-nums">
                  ₹{formatCoins(profile.coinBalance)}
                </span>
              </div>

              <div>
                <label htmlFor="withdraw-amount" className="block text-xs font-semibold text-amber-200/90 mb-1.5">
                  Withdrawal Amount (Rs / Min ₹150)
                </label>
                <input
                  id="withdraw-amount"
                  type="number"
                  min={150}
                  max={Math.max(150, profile.coinBalance)}
                  step={1}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="Min ₹150"
                  className="w-full bg-[#09090d] border border-amber-400/35 focus:border-amber-400 rounded-xl px-4 py-3 text-lg font-mono font-bold text-white outline-none"
                />
                {parsedWithdraw > 0 && parsedWithdraw < 150 && (
                  <p className="text-[11px] text-rose-300 mt-1">Minimum withdrawal amount is ₹150.</p>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[150, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWithdrawAmount(String(Math.min(preset, profile.coinBalance || preset)))}
                    className="py-2 rounded-xl bg-white/[0.05] hover:bg-amber-400/15 border border-white/10 hover:border-amber-400/40 text-xs font-mono font-bold text-amber-200 cursor-pointer"
                  >
                    ₹{preset}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setWithdrawAmount(String(profile.coinBalance))}
                  className="py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-xs font-display font-bold text-amber-300 cursor-pointer"
                >
                  MAX
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <button
                type="submit"
                disabled={submittingWithdraw || !bankFormValid || parsedWithdraw < 150 || parsedWithdraw > profile.coinBalance}
                className="btn-3d-gold w-full py-3.5 rounded-xl font-display font-bold text-sm disabled:opacity-45 cursor-pointer"
              >
                {submittingWithdraw ? 'Submitting Request...' : 'Submit Withdrawal Request'}
              </button>
              <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                Amount is held safely while the host reviews your bank details inside the Admin Console. Rejected requests are refunded automatically.
              </p>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: HISTORY */}
      {tab === 'history' && (
        <div className="space-y-5">
          <div className="glass-panel rounded-3xl p-5 sm:p-6">
            <h2 className="font-display font-bold text-base text-white mb-4 flex items-center gap-2">
              <Landmark className="w-4 h-4 text-amber-400" />
              Withdrawal Requests
            </h2>
            {withdrawalRequests.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">No withdrawal requests submitted yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {withdrawalRequests.map((req) => (
                  <div key={req.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">
                        {req.bankName} · {maskAccountNumber(req.accountNumber)}
                      </p>
                      <p className="text-xs text-slate-400 font-mono">
                        IFSC: {req.ifscCode}
                        {req.upiNumber ? ` · UPI: ${req.upiNumber}` : ''}
                      </p>
                      {req.adminNote && <p className="text-[11px] text-amber-200/80 mt-0.5">Host note: {req.adminNote}</p>}
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                      <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                        ₹{formatCoins(req.amount)}
                      </span>
                      <span
                        className={`text-xs font-semibold capitalize ${
                          req.status === 'approved'
                            ? 'text-emerald-300'
                            : req.status === 'rejected'
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {req.status === 'approved' ? 'Paid / Approved' : req.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="glass-panel rounded-3xl p-5 sm:p-6">
              <h2 className="font-display font-bold text-base text-white mb-4 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                Add Fund Requests
              </h2>
              {coinRequests.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">No Add Fund requests submitted yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {coinRequests.map((req) => (
                    <div key={req.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {req.bundleLabel} · Ref {req.referenceId}
                        </p>
                        <p className="text-xs text-slate-400 tabular-nums">
                          Paid ₹{req.amountInr} · Credit ₹{formatCoins(req.coins)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold capitalize shrink-0 ${
                          req.status === 'approved'
                            ? 'text-emerald-300'
                            : req.status === 'rejected'
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-panel rounded-3xl p-5 sm:p-6">
              <h2 className="font-display font-bold text-base text-white mb-4">Rs Ledger History</h2>
              {transactions.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">Claim daily rewards or complete a match to build your ledger.</p>
              ) : (
                <div className="divide-y divide-white/10 max-h-80 overflow-y-auto pr-1">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm text-white truncate">{tx.label}</p>
                        <p className="text-[11px] text-slate-400 capitalize">{tx.type.replace('_', ' ')}</p>
                      </div>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                          tx.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {tx.amount >= 0 ? '+' : ''}
                        {formatCoins(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
