import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Landmark, QrCode, Save, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useApp } from '../../contexts/AppContext';
import { isSafeHttpUrl } from '../../lib/validation';

export function AdminPaymentsPage() {
  const { platformSettings, savePlatformSettings } = useApp();
  const [enabled, setEnabled] = useState(platformSettings.paymentsEnabled);
  const [instructions, setInstructions] = useState(platformSettings.paymentInstructions);
  const [minInr, setMinInr] = useState(platformSettings.minBundleInr);
  const [maxInr, setMaxInr] = useState(platformSettings.maxBundleInr);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await savePlatformSettings(
      {
        paymentsEnabled: enabled,
        paymentInstructions: instructions,
        minBundleInr: minInr,
        maxBundleInr: maxInr,
      },
      'Payment Settings',
      `Updated payment availability (${enabled ? 'enabled' : 'paused'}) and instructions`
    );
    setSaving(false);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-display font-extrabold text-white">Payment Rules &amp; Controls</h1>
        <p className="text-xs text-slate-400 mt-1">
          Full admin control over Add Fund limits, payment availability, withdrawals, and player instructions.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link to="/admin/coins" className="glass-panel glass-panel-hover rounded-2xl p-3.5 flex items-center gap-2.5 text-xs font-semibold text-white">
          <Coins className="w-4 h-4 text-amber-300 shrink-0" />
          Approve Add Funds
        </Link>
        <Link to="/admin/coins#withdrawals" className="glass-panel glass-panel-hover rounded-2xl p-3.5 flex items-center gap-2.5 text-xs font-semibold text-white">
          <Landmark className="w-4 h-4 text-emerald-300 shrink-0" />
          Approve Withdrawals
        </Link>
        <Link to="/admin/qr" className="glass-panel glass-panel-hover rounded-2xl p-3.5 flex items-center gap-2.5 text-xs font-semibold text-white">
          <QrCode className="w-4 h-4 text-amber-300 shrink-0" />
          Edit QR &amp; UPI
        </Link>
      </div>

      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex items-center justify-between py-2 border-b border-white/10">
          <div>
            <p className="text-sm font-semibold text-white">Enable Virtual Coin Bundle Requests</p>
            <p className="text-xs text-slate-400">When disabled, the Wallet page hides the payment form immediately.</p>
          </div>
          <button
            type="button"
            onClick={() => setEnabled((e) => !e)}
            className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
              enabled ? 'bg-emerald-500' : 'bg-white/15'
            }`}
            aria-label="Toggle payment requests"
          >
            <div className={`w-5 h-5 rounded-full bg-white transition-transform ${enabled ? 'translate-x-5' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Min Bundle (INR)</label>
            <input
              type="number"
              value={minInr}
              onChange={(e) => setMinInr(Number(e.target.value) || 0)}
              className="w-full bg-slate-950/60 border border-white/15 rounded-xl px-4 py-2 font-mono text-sm text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Max Bundle (INR)</label>
            <input
              type="number"
              value={maxInr}
              onChange={(e) => setMaxInr(Number(e.target.value) || 0)}
              className="w-full bg-slate-950/60 border border-white/15 rounded-xl px-4 py-2 font-mono text-sm text-white outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Public Wallet Instructions</label>
          <textarea
            rows={4}
            maxLength={800}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="w-full bg-slate-950/60 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white outline-none resize-none"
          />
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="btn-3d-gold px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Syncing...' : 'Save Payment Settings'}
        </button>
      </div>
    </div>
  );
}

export function AdminQrPage() {
  const { platformSettings, savePlatformSettings, pushToast } = useApp();
  const [upiId, setUpiId] = useState(platformSettings.upiId);
  const [upiPayeeName, setUpiPayeeName] = useState(platformSettings.upiPayeeName);
  const [upiNoteTemplate, setUpiNoteTemplate] = useState(platformSettings.upiNoteTemplate);
  const [qrCodeUrl, setQrCodeUrl] = useState(platformSettings.qrCodeUrl);
  const [qrLabel, setQrLabel] = useState(platformSettings.qrLabel);
  const [previewAmt, setPreviewAmt] = useState(500);
  const [saving, setSaving] = useState(false);

  const testUpiUri = `upi://pay?pa=${encodeURIComponent(upiId.trim() || 'telharaclub.pay@upi')}&pn=${encodeURIComponent(upiPayeeName.trim() || 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ')}&am=${Math.max(1, previewAmt)}&cu=INR&tn=${encodeURIComponent((upiNoteTemplate || 'Add Fund').replace('{NAME}', 'Player'))}`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSafeHttpUrl(qrCodeUrl)) {
      pushToast('Provide a valid https:// QR image URL or leave blank.', 'error');
      return;
    }
    setSaving(true);
    await savePlatformSettings(
      {
        upiId: upiId.trim(),
        upiPayeeName: upiPayeeName.trim(),
        upiNoteTemplate: upiNoteTemplate.trim(),
        qrCodeUrl: qrCodeUrl.trim(),
        qrLabel: qrLabel.trim(),
      },
      'QR & UPI Control',
      `Updated live UPI (${upiId.trim()}) and QR settings synced to Player Wallet`
    );
    setSaving(false);
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <p className="text-xs text-amber-300/80 mb-1">Live Synced to Dynamic Wallet QR Generator</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          QR &amp; UPI Control Center
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSave} className="glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display font-bold text-base text-white">UPI Payment Details</h2>
          <div>
            <label className="block text-xs font-semibold text-amber-200/85 mb-1.5">UPI ID (used for dynamic exact-amount QR) *</label>
            <input
              type="text"
              required
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              maxLength={100}
              placeholder="yourhandle@upi"
              className="w-full border rounded-xl px-4 py-2.5 text-sm font-mono outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-amber-200/85 mb-1.5">Payee Display Name *</label>
            <input
              type="text"
              required
              value={upiPayeeName}
              onChange={(e) => setUpiPayeeName(e.target.value)}
              maxLength={100}
              className="w-full border rounded-xl px-4 py-2.5 text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-amber-200/85 mb-1.5">Transfer Note Template</label>
            <input
              type="text"
              value={upiNoteTemplate}
              onChange={(e) => setUpiNoteTemplate(e.target.value)}
              maxLength={120}
              className="w-full border rounded-xl px-4 py-2.5 text-sm outline-none"
            />
          </div>

          <div className="pt-3 border-t border-amber-400/20 space-y-3">
            <h2 className="font-display font-bold text-base text-white">Optional Static QR Image</h2>
            <div>
              <label className="block text-xs font-semibold text-amber-200/85 mb-1.5">Custom QR Image URL (https://)</label>
              <input
                type="text"
                value={qrCodeUrl}
                onChange={(e) => setQrCodeUrl(e.target.value)}
                maxLength={500}
                placeholder="https://example.com/my-qr.png (optional)"
                className="w-full border rounded-xl px-4 py-2.5 text-sm font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-amber-200/85 mb-1.5">Display Caption</label>
              <input
                type="text"
                value={qrLabel}
                onChange={(e) => setQrLabel(e.target.value)}
                maxLength={120}
                className="w-full border rounded-xl px-4 py-2.5 text-sm outline-none"
              />
            </div>
          </div>

          <p className="text-[11px] text-emerald-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            Every save updates Player Wallet instantly and logs an audit entry.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="btn-3d-gold w-full py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Syncing Live...' : 'Save & Publish QR & UPI'}
          </button>
        </form>

        <div className="glass-panel rounded-3xl p-6 flex flex-col items-center justify-center gap-4">
          <div className="flex items-center justify-between w-full gap-2">
            <p className="text-xs font-semibold text-amber-200">Live Dynamic QR Preview</p>
            <div className="flex gap-1.5">
              {[100, 500, 1000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setPreviewAmt(amt)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer ${
                    previewAmt === amt ? 'bg-amber-400 text-black' : 'bg-white/10 text-amber-100'
                  }`}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 flex flex-col items-center justify-center gap-2 w-64">
            <QRCodeSVG value={testUpiUri} size={196} level="M" bgColor="#ffffff" fgColor="#09090d" />
            <span className="font-mono text-xs font-extrabold text-black bg-amber-300 px-3 py-0.5 rounded-full">
              ₹{previewAmt} Exact Pay
            </span>
          </div>

          <p className="text-xs font-mono text-amber-300 text-center break-all">{upiId || 'Not set'}</p>

          {qrCodeUrl && isSafeHttpUrl(qrCodeUrl) && (
            <div className="w-full pt-3 border-t border-amber-400/20 flex flex-col items-center gap-2">
              <p className="text-[11px] text-amber-200/75">Optional Static Admin QR Image</p>
              <div className="rounded-xl bg-white p-2 w-28 h-28 flex items-center justify-center">
                <img src={qrCodeUrl} alt={qrLabel} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminUpiPage() {
  const { platformSettings, savePlatformSettings } = useApp();
  const [upiId, setUpiId] = useState(platformSettings.upiId);
  const [upiPayeeName, setUpiPayeeName] = useState(platformSettings.upiPayeeName);
  const [upiNoteTemplate, setUpiNoteTemplate] = useState(platformSettings.upiNoteTemplate);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await savePlatformSettings(
      { upiId, upiPayeeName, upiNoteTemplate },
      'UPI Settings',
      `Updated public UPI ID to ${upiId} (${upiPayeeName})`
    );
    setSaving(false);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-display font-extrabold text-white">UPI Settings</h1>
        <p className="text-xs text-slate-400 mt-1">Manage the public UPI handle shown on the Player Wallet page.</p>
      </div>

      <form onSubmit={handleSave} className="glass-panel rounded-3xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">UPI ID</label>
          <input
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            maxLength={100}
            placeholder="store.handle@upi"
            className="w-full bg-slate-950/60 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm font-mono text-white outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Payee Display Name</label>
          <input
            type="text"
            value={upiPayeeName}
            onChange={(e) => setUpiPayeeName(e.target.value)}
            maxLength={100}
            className="w-full bg-slate-950/60 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Transfer Note Template</label>
          <input
            type="text"
            value={upiNoteTemplate}
            onChange={(e) => setUpiNoteTemplate(e.target.value)}
            maxLength={120}
            className="w-full bg-slate-950/60 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-3d-gold px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Syncing Live...' : 'Save & Publish UPI Settings'}
        </button>
      </form>
    </div>
  );
}
