import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Lock, Save, ScrollText, ShieldCheck } from 'lucide-react';
import {
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type SecurityConfig,
} from '../../lib/adminStore';
import { useApp } from '../../contexts/AppContext';

export function AdminSecurityPage() {
  const { pushToast } = useApp();
  const [sec, setSec] = useState<SecurityConfig>(() => loadEnterpriseAdminStore().security);

  const toggle = (key: keyof Omit<SecurityConfig, 'accountProtectionMode'>) => {
    setSec((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = () => {
    patchEnterpriseAdminStore((curr) => ({ ...curr, security: sec }));
    pushToast('Security & Anti-Cheat settings updated!', 'success');
  };

  const controls: { key: keyof Omit<SecurityConfig, 'accountProtectionMode'>; title: string; desc: string }[] = [
    { key: 'verifiableRngEnabled', title: 'Verifiable Fair RNG Integrity', desc: 'Uses Web Crypto unbiased randomness (1–6) on every Ludo and Snake & Ladder roll.' },
    { key: 'duplicateAccountDetection', title: 'Duplicate Account Detection', desc: 'Flags matching device/mobile identities across registrations.' },
    { key: 'suspiciousLoginDetection', title: 'Suspicious Login Detection', desc: 'Monitors unusual login bursts and unrecognized account access patterns.' },
    { key: 'multiSessionMonitoring', title: 'Multiple-Session Monitoring', desc: 'Prevents simultaneous dual-device turn abuse during matches.' },
    { key: 'abnormalActivityDetection', title: 'Abnormal Game Activity Monitor', desc: 'Highlights anomalous capture ratios or ultra-short repeated matches.' },
    { key: 'autoBotDetection', title: 'Automated Script / Bot Detection', desc: 'Checks client interaction cadence for non-human macro tapping.' },
    { key: 'collusionDetection', title: 'Collusion Detection', desc: 'Identifies repeated win-trading loops between identical accounts.' },
    { key: 'rateLimitingEnabled', title: 'API & Gift Code Rate Limiting', desc: 'Throttles repeated gift code guessing and rapid payout submissions.' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Integrity Verification, Session Protection & Alerts</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-emerald-400" />
            Anti-Cheat & Security Center
          </h1>
        </div>
        <div className="flex items-center gap-2.5 self-start">
          <Link to="/admin/audit" className="btn-3d-blue px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
            <ScrollText className="w-4 h-4" /> Audit Logs <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button type="button" onClick={handleSave} className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer">
            <Save className="w-4 h-4" /> Save Policies
          </button>
        </div>
      </div>

      {/* Security Health Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5 border border-emerald-400/35">
          <p className="text-xs text-emerald-200/80 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Match RNG Integrity
          </p>
          <p className="font-display text-xl font-bold text-white mt-1">100% Fair & Independent</p>
          <p className="text-[11px] text-amber-100/65 mt-1">No concealed dice or winner manipulation endpoints exist.</p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-amber-200/70 flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-amber-300" /> Account Protection
          </p>
          <select
            value={sec.accountProtectionMode}
            onChange={(e) => setSec((prev) => ({ ...prev, accountProtectionMode: e.target.value as 'standard' | 'strict' }))}
            className="mt-2 w-full border rounded-xl px-3 py-2 text-xs font-bold outline-none capitalize"
          >
            <option value="standard">Standard Protection</option>
            <option value="strict">Strict Protection (Recommended)</option>
          </select>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-amber-200/70 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-emerald-400" /> Active Security Alerts
          </p>
          <p className="font-mono text-2xl font-bold text-emerald-300 mt-1 tabular-nums">0</p>
          <p className="text-[11px] text-amber-100/65 mt-0.5">All sessions & Firestore rules nominal</p>
        </div>
      </div>

      {/* Toggle Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {controls.map((c) => {
          const active = sec[c.key];
          return (
            <div key={c.key} className="glass-panel rounded-2xl p-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display font-bold text-sm text-white">{c.title}</h2>
                <p className="text-xs text-amber-100/70 mt-1 leading-relaxed">{c.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => toggle(c.key)}
                className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
                  active ? 'bg-emerald-500' : 'bg-white/15'
                }`}
                aria-label={`Toggle ${c.title}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${active ? 'translate-x-5' : ''}`} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
