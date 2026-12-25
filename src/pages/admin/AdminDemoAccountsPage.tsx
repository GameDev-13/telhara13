import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useAdminAuth, type AdminDemoAccount } from '../../contexts/AdminAuthContext';
import { useApp } from '../../contexts/AppContext';
import { formatCoins } from '../../lib/validation';

function randomDemoId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `DEMO${num}`;
}

function randomDemoPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function AdminDemoAccountsPage() {
  const { hasPasswordSession, listDemoAccounts, createDemoAccount, updateDemoAccount, deleteDemoAccount } = useAdminAuth();
  const { pushToast } = useApp();

  const [accounts, setAccounts] = useState<AdminDemoAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Create form
  const [loginId, setLoginId] = useState(randomDemoId);
  const [displayName, setDisplayName] = useState('Demo Player');
  const [password, setPassword] = useState(randomDemoPassword);
  const [balance, setBalance] = useState('10000');
  const [note, setNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [lastCreated, setLastCreated] = useState<{ loginId: string; password: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Per-row quick edit states
  const [balanceEdits, setBalanceEdits] = useState<Record<string, string>>({});
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    if (!hasPasswordSession) return;
    setLoading(true);
    setErrorMsg('');
    const res = await listDemoAccounts();
    if (res.ok && res.data) {
      setAccounts(res.data.accounts);
    } else {
      setErrorMsg(res.error || 'Could not load demo accounts.');
    }
    setLoading(false);
  }, [hasPasswordSession, listDemoAccounts]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    pushToast('Copied to clipboard!', 'success');
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setErrorMsg('');
    const cleanId = loginId.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
    const res = await createDemoAccount({
      loginId: cleanId,
      displayName: displayName.trim() || 'Demo Player',
      password,
      balance: Math.max(0, Math.floor(Number(balance) || 0)),
      note: note.trim(),
    });
    setCreating(false);
    if (!res.ok || !res.data) {
      const msg = res.error || 'Failed to generate demo account.';
      setErrorMsg(msg);
      pushToast(msg, 'error');
      return;
    }
    setLastCreated({ loginId: cleanId, password });
    setAccounts((prev) => [res.data!.account, ...prev]);
    setLoginId(randomDemoId());
    setPassword(randomDemoPassword());
    setNote('');
    pushToast(`Demo Account ${cleanId} generated!`, 'success');
  };

  const handleToggleStatus = async (acc: AdminDemoAccount) => {
    const nextStatus = acc.status === 'active' ? 'suspended' : 'active';
    const res = await updateDemoAccount(acc.id, { status: nextStatus });
    if (res.ok && res.data) {
      setAccounts((prev) => prev.map((a) => (a.id === acc.id ? res.data!.account : a)));
      pushToast(`${acc.loginId} is now ${nextStatus === 'active' ? 'active' : 'paused'}.`, 'info');
    } else {
      pushToast(res.error || 'Could not update status.', 'error');
    }
  };

  const handleSaveBalance = async (acc: AdminDemoAccount) => {
    const raw = balanceEdits[acc.id];
    const nextBal = Math.max(0, Math.floor(Number(raw)));
    if (!Number.isFinite(nextBal)) return;
    const res = await updateDemoAccount(acc.id, { balance: nextBal });
    if (res.ok && res.data) {
      setAccounts((prev) => prev.map((a) => (a.id === acc.id ? res.data!.account : a)));
      setBalanceEdits((prev) => {
        const copy = { ...prev };
        delete copy[acc.id];
        return copy;
      });
      pushToast(`${acc.loginId} balance updated to ₹${formatCoins(nextBal)}.`, 'success');
    } else {
      pushToast(res.error || 'Failed to update balance.', 'error');
    }
  };

  const handleResetPassword = async (acc: AdminDemoAccount) => {
    if (resetPassValue.length < 6) {
      pushToast('New password must be at least 6 characters.', 'warning');
      return;
    }
    const res = await updateDemoAccount(acc.id, { newPassword: resetPassValue });
    if (res.ok) {
      setLastCreated({ loginId: acc.loginId, password: resetPassValue });
      setResetId(null);
      setResetPassValue('');
      pushToast(`Password updated for ${acc.loginId}!`, 'success');
    } else {
      pushToast(res.error || 'Failed to reset password.', 'error');
    }
  };

  const handleDelete = async (acc: AdminDemoAccount) => {
    const res = await deleteDemoAccount(acc.id);
    if (res.ok) {
      setAccounts((prev) => prev.filter((a) => a.id !== acc.id));
      setConfirmDeleteId(null);
      pushToast(`Demo Account ${acc.loginId} deleted.`, 'info');
    } else {
      pushToast(res.error || 'Failed to delete demo account.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">
            Admin-Only Demo ID Generator · Self Top-Up Enabled · Real Deposit &amp; Withdrawal Strictly Blocked
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <UserCheck className="w-7 h-7 text-amber-400" />
            Demo Accounts
          </h1>
        </div>
        <button
          type="button"
          onClick={loadAccounts}
          disabled={loading || !hasPasswordSession}
          className="px-4 py-2 rounded-xl border border-amber-400/35 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 text-xs font-semibold inline-flex items-center gap-2 self-start cursor-pointer disabled:opacity-45"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh List
        </button>
      </div>

      {!hasPasswordSession && (
        <div className="glass-panel rounded-2xl p-5 border border-amber-400/40 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-100/90 leading-relaxed">
            Demo Accounts manage karne ke liye apni <strong>Super Admin ya Manager ID &amp; Password</strong> se login karein.
            Google-only session se server-stored demo accounts create nahi ho sakte.
          </p>
        </div>
      )}

      {/* Generate New Demo Account Card */}
      <form onSubmit={handleCreate} className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4 border border-amber-400/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-amber-400" />
            Generate New Demo Account
          </h2>
          <button
            type="button"
            onClick={() => {
              setLoginId(randomDemoId());
              setPassword(randomDemoPassword());
            }}
            className="text-xs font-semibold text-amber-300 hover:underline cursor-pointer"
          >
            Generate Random ID &amp; Password
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label htmlFor="demo-id" className="block text-[11px] text-amber-200/85 mb-1">
              Demo Login ID *
            </label>
            <input
              id="demo-id"
              type="text"
              required
              minLength={4}
              maxLength={32}
              value={loginId}
              onChange={(e) => setLoginId(e.target.value.toUpperCase().replace(/[^A-Z0-9._-]/g, ''))}
              placeholder="e.g. DEMO1024"
              className="w-full rounded-xl bg-black/45 border border-amber-400/30 focus:border-amber-400 px-3.5 py-2.5 font-mono text-sm text-amber-200 outline-none"
            />
          </div>
          <div>
            <label htmlFor="demo-name" className="block text-[11px] text-amber-200/85 mb-1">
              Player Display Name *
            </label>
            <input
              id="demo-name"
              type="text"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Demo Player"
              className="w-full rounded-xl bg-black/45 border border-amber-400/30 focus:border-amber-400 px-3.5 py-2.5 text-sm text-white outline-none"
            />
          </div>
          <div>
            <label htmlFor="demo-pass" className="block text-[11px] text-amber-200/85 mb-1">
              Password (min 6 chars) *
            </label>
            <input
              id="demo-pass"
              type="text"
              required
              minLength={6}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl bg-black/45 border border-amber-400/30 focus:border-amber-400 px-3.5 py-2.5 font-mono text-sm text-white outline-none"
            />
          </div>
          <div>
            <label htmlFor="demo-bal" className="block text-[11px] text-amber-200/85 mb-1">
              Starting Virtual Balance (₹)
            </label>
            <input
              id="demo-bal"
              type="number"
              min={0}
              max={10000000}
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              className="w-full rounded-xl bg-black/45 border border-amber-400/30 focus:border-amber-400 px-3.5 py-2.5 font-mono text-sm text-amber-300 outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g. YouTube review ID / Agent test)"
            className="flex-1 rounded-xl bg-black/45 border border-white/15 focus:border-amber-400 px-3.5 py-2.5 text-xs text-white outline-none"
          />
          <button
            type="submit"
            disabled={creating || !hasPasswordSession || loginId.length < 4 || password.length < 6}
            className="btn-3d-gold px-6 py-2.5 rounded-xl text-sm font-display font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 shrink-0"
          >
            <Plus className="w-4 h-4" />
            {creating ? 'Generating...' : 'Generate Demo ID'}
          </button>
        </div>

        {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}
      </form>

      {/* One-time generated credentials banner */}
      {lastCreated && (
        <div className="glass-panel rounded-2xl p-4 border border-emerald-400/45 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-emerald-100">
            <p className="font-bold text-emerald-300 mb-0.5">Demo Credentials Ready (Save Now — Password is Hashed)</p>
            <p className="font-mono">
              ID: <strong className="text-white">{lastCreated.loginId}</strong> · Password:{' '}
              <strong className="text-white">{lastCreated.password}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              copyText(
                `ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Demo Account\nLogin ID: ${lastCreated.loginId}\nPassword: ${lastCreated.password}\n(Virtual balance self top-up allowed · Real withdrawal disabled)`,
                'last_created'
              )
            }
            className="btn-3d-emerald px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedKey === 'last_created' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            Copy Credentials
          </button>
        </div>
      )}

      {/* Existing Demo Accounts Table */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-white">
            Active Demo Accounts ({accounts.length})
          </h2>
          <span className="text-[11px] text-amber-200/70">
            Only these IDs work in Player Login
          </span>
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-amber-400/25 py-10 text-center text-sm text-amber-100/65">
            {loading ? 'Loading demo accounts...' : 'No demo accounts generated yet. Create one above!'}
          </div>
        ) : (
          <div className="space-y-3">
            {accounts.map((acc) => {
              const editVal = balanceEdits[acc.id] ?? String(acc.balance);
              return (
                <div
                  key={acc.id}
                  className="rounded-2xl bg-black/35 border border-amber-400/20 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-base text-amber-300">{acc.loginId}</span>
                        <span
                          className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ${
                            acc.status === 'active'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                          }`}
                        >
                          {acc.status}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-amber-200/80">
                          {acc.displayName}
                        </span>
                      </div>
                      {acc.note && <p className="text-xs text-amber-100/65 mt-0.5">{acc.note}</p>}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 bg-black/50 border border-amber-400/25 rounded-xl px-2.5 py-1.5">
                        <Wallet className="w-3.5 h-3.5 text-amber-300" />
                        <input
                          type="number"
                          min={0}
                          max={100000000}
                          value={editVal}
                          onChange={(e) => setBalanceEdits((prev) => ({ ...prev, [acc.id]: e.target.value }))}
                          aria-label={`Balance for ${acc.loginId}`}
                          className="w-24 bg-transparent font-mono text-xs font-bold text-amber-200 outline-none"
                        />
                        {balanceEdits[acc.id] !== undefined && Number(balanceEdits[acc.id]) !== acc.balance && (
                          <button
                            type="button"
                            onClick={() => handleSaveBalance(acc)}
                            className="text-[10px] font-bold text-emerald-300 hover:underline cursor-pointer"
                          >
                            Save
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleStatus(acc)}
                        className="px-3 py-1.5 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-semibold text-amber-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {acc.status === 'active' ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                        {acc.status === 'active' ? 'Pause' : 'Enable'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setResetId(resetId === acc.id ? null : acc.id);
                          setResetPassValue(randomDemoPassword());
                        }}
                        className="px-3 py-1.5 rounded-xl border border-amber-400/30 hover:bg-amber-400/15 text-xs font-semibold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Reset Pass
                      </button>

                      {confirmDeleteId === acc.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(acc)}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 text-xs text-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(acc.id)}
                          className="p-1.5 rounded-xl border border-rose-400/30 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                          aria-label={`Delete ${acc.loginId}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {resetId === acc.id && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                      <input
                        type="text"
                        value={resetPassValue}
                        onChange={(e) => setResetPassValue(e.target.value)}
                        placeholder="New password (min 6 chars)"
                        className="flex-1 min-w-[180px] rounded-xl bg-black/50 border border-amber-400/35 px-3 py-2 font-mono text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleResetPassword(acc)}
                        className="btn-3d-gold px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        Update Password
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
