import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Globe, QrCode, Save, Smartphone } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type WebsiteSettingsConfig,
} from '../../lib/adminStore';

export function AdminWebsiteSettingsPage() {
  const { platformSettings, savePlatformSettings, pushToast } = useApp();
  const [site, setSite] = useState<WebsiteSettingsConfig>(() => loadEnterpriseAdminStore().website);
  const [appName, setAppName] = useState(platformSettings.appName);
  const [maintenance, setMaintenance] = useState(platformSettings.maintenanceMode);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    patchEnterpriseAdminStore((curr) => ({ ...curr, website: { ...site, websiteName: appName.trim() || site.websiteName } }));
    await savePlatformSettings(
      { appName: appName.trim() || 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ', maintenanceMode: maintenance },
      'Website Settings',
      `Updated branding, maintenance mode (${maintenance}), and system policies`
    );
    setSaving(false);
    pushToast('Website settings saved!', 'success');
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Branding, Support, Legal Pages & Maintenance Mode</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
            <Globe className="w-7 h-7 text-amber-400" />
            Website Settings
          </h1>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {/* Quick Payment Config Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <Link to="/admin/qr" className="glass-panel glass-panel-hover rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <QrCode className="w-5 h-5 text-amber-300" />
            <div>
              <p className="text-sm font-bold text-white">QR Code Settings</p>
              <p className="text-[11px] text-amber-200/70">Syncs live to Player Wallet</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-amber-300" />
        </Link>
        <Link to="/admin/upi" className="glass-panel glass-panel-hover rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 text-amber-300" />
            <div>
              <p className="text-sm font-bold text-white">UPI Settings</p>
              <p className="text-[11px] font-mono text-amber-300">{platformSettings.upiId}</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-amber-300" />
        </Link>
      </div>

      {/* Brand Identity */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-4">
          <img
            src={site.logoUrl}
            alt="ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Logo"
            loading="lazy"
            decoding="async"
            className="w-16 h-16 rounded-2xl object-cover ring-2 ring-amber-400/50"
          />
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">Website Name</label>
              <input type="text" value={appName} onChange={(e) => setAppName(e.target.value)} className="w-full border rounded-xl px-3.5 py-2 text-sm outline-none" />
            </div>
            <div>
              <label className="block text-[11px] text-amber-200/80 mb-1">App Version</label>
              <input type="text" value={site.appVersion} onChange={(e) => setSite({ ...site, appVersion: e.target.value })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Support Email</label>
            <input type="email" value={site.supportEmail} onChange={(e) => setSite({ ...site, supportEmail: e.target.value })} className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none" />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Support Phone</label>
            <input type="text" value={site.supportPhone} onChange={(e) => setSite({ ...site, supportPhone: e.target.value })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-xs outline-none" />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">WhatsApp Help</label>
            <input type="text" value={site.supportWhatsapp} onChange={(e) => setSite({ ...site, supportWhatsapp: e.target.value })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-xs outline-none" />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-amber-400/15">
          <div>
            <p className="text-sm font-semibold text-white">Website Maintenance Mode</p>
            <p className="text-xs text-amber-200/70">Temporarily show maintenance message to players during upgrades.</p>
          </div>
          <button
            type="button"
            onClick={() => setMaintenance((m) => !m)}
            className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
              maintenance ? 'bg-rose-500' : 'bg-white/15'
            }`}
          >
            <div className={`w-5 h-5 rounded-full bg-white transition-transform ${maintenance ? 'translate-x-5' : ''}`} />
          </button>
        </div>

        <div>
          <label className="block text-[11px] text-amber-200/80 mb-1">Logo URL</label>
          <input type="text" value={site.logoUrl} onChange={(e) => setSite({ ...site, logoUrl: e.target.value })} className="w-full border rounded-xl px-3.5 py-2 font-mono text-xs outline-none" />
        </div>
        <div>
          <label className="block text-[11px] text-amber-200/80 mb-1">Terms &amp; Conditions</label>
          <textarea rows={3} value={site.termsText} onChange={(e) => setSite({ ...site, termsText: e.target.value })} className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none resize-none" />
        </div>
        <div>
          <label className="block text-[11px] text-amber-200/80 mb-1">Privacy Policy</label>
          <textarea rows={3} value={site.privacyText} onChange={(e) => setSite({ ...site, privacyText: e.target.value })} className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none resize-none" />
        </div>
      </div>
    </form>
  );
}
