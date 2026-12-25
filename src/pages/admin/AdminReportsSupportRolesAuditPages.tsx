import React, { useEffect, useState } from 'react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Headphones, Plus, ScrollText, Send, Shield } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCoins } from '../../lib/validation';
import type { AdminMember, AdminRole, AuditLogEntry, CoinRequest, SupportTicket, UserProfile } from '../../types';
import { AdminCredentialsManagersSection } from './AdminCredentialsManagersSection';

const CHART_COLORS = ['#ffd54f', '#f5b82e', '#fbbf24', '#d97706', '#f43f5e', '#10b981'];

export function AdminReportsPage() {
  const { fetchAllUsersForAdmin, fetchAllCoinRequestsForAdmin, platformSettings } = useApp();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [requests, setRequests] = useState<CoinRequest[]>([]);

  useEffect(() => {
    Promise.all([fetchAllUsersForAdmin(), fetchAllCoinRequestsForAdmin()]).then(([u, r]) => {
      setUsers(u);
      setRequests(r);
    });
  }, [fetchAllCoinRequestsForAdmin, fetchAllUsersForAdmin]);

  const modeData = Object.values(platformSettings.modes).map((m) => ({
    name: m.shortName,
    reward: m.rewardCoins,
    enabled: m.enabled ? 1 : 0,
  }));

  const statusCounts = [
    { name: 'Approved', value: requests.filter((r) => r.status === 'approved').length },
    { name: 'Pending', value: requests.filter((r) => r.status === 'pending').length },
    { name: 'Rejected', value: requests.filter((r) => r.status === 'rejected').length },
  ];

  const totalWins = users.reduce((s, u) => s + (u.wins || 0), 0);
  const totalMatches = users.reduce((s, u) => s + (u.gamesPlayed || 0), 0);
  const approvedCoins = requests.filter((r) => r.status === 'approved').reduce((s, r) => s + r.coins, 0);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-amber-300/80 mb-1">Operational Economy, Engagement & Verification Metrics</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          Reports &amp; Analytics
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-amber-200/75">Total Matches Recorded</p>
          <p className="font-mono text-3xl font-bold text-white mt-1 tabular-nums">{totalMatches}</p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-amber-200/75">Total Player Wins</p>
          <p className="font-mono text-3xl font-bold text-emerald-300 mt-1 tabular-nums">{totalWins}</p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-amber-200/75">Approved Add Fund Coins</p>
          <p className="font-mono text-3xl font-bold text-amber-300 mt-1 tabular-nums">₹{formatCoins(approvedCoins)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-3xl p-6">
          <h2 className="font-display font-bold text-base text-white mb-4">Reward Coins by Game Mode</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modeData}>
                <XAxis dataKey="name" stroke="#f3d79b" fontSize={11} />
                <YAxis stroke="#f3d79b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#24040b', border: '1px solid rgba(245,184,46,0.45)', borderRadius: 12, color: '#fff6e5' }} />
                <Bar dataKey="reward" radius={[8, 8, 0, 0]}>
                  {modeData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6">
          <h2 className="font-display font-bold text-base text-white mb-4">Coin Verification Status</h2>
          {requests.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-amber-200/65">
              No coin verification requests yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusCounts} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={3}>
                    {statusCounts.map((_, idx) => (
                      <Cell key={idx} fill={['#10B981', '#F5B82E', '#F43F5E'][idx]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#24040b', border: '1px solid rgba(245,184,46,0.45)', borderRadius: 12, color: '#fff6e5' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminSupportPage() {
  const { fetchAllTicketsForAdmin, adminReplyTicket } = useApp();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicket['status']>('all');

  const reload = () => {
    fetchAllTicketsForAdmin().then(setTickets).catch(console.warn);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = tickets.filter((t) => (statusFilter === 'all' ? true : t.status === statusFilter));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-amber-300/80 mb-1">Disputes, Bug Reports, Coin Issues & Ticket Replies</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            Customer Support Management
          </h1>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-black/35 border border-amber-400/20 self-start">
          {(['all', 'open', 'in_progress', 'resolved'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                statusFilter === s ? 'bg-amber-400 text-[#1c0308]' : 'text-amber-100/75'
              }`}
            >
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center">
          <Headphones className="w-10 h-10 text-amber-300/45 mx-auto mb-3" />
          <p className="text-sm text-amber-100/80">No tickets match this filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((t) => (
            <div key={t.id} className="glass-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-white">{t.subject}</h2>
                  <p className="text-xs text-amber-200/70">
                    {t.playerName} · {t.category} · Priority: Normal
                  </p>
                </div>
                <span className="text-xs font-semibold capitalize text-amber-300">{t.status.replace('_', ' ')}</span>
              </div>
              <p className="text-sm text-amber-50/90">{t.message}</p>
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-amber-400/15">
                <input
                  type="text"
                  value={draftReplies[t.id] ?? t.adminReply ?? ''}
                  onChange={(e) => setDraftReplies((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  placeholder="Write admin reply..."
                  className="flex-1 border rounded-xl px-3.5 py-2 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await adminReplyTicket(t.id, t.uid, 'resolved', draftReplies[t.id] ?? t.adminReply ?? '');
                    reload();
                  }}
                  className="btn-3d-emerald px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Reply &amp; Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const ROLE_MATRIX = [
  { role: 'Super Admin', access: 'Complete administration across all 17 control modules' },
  { role: 'User Manager', access: 'User Management, profiles, suspensions & password reset logs' },
  { role: 'Game Manager', access: 'Ludo Game Control, Match Control & Grandmaster Bot' },
  { role: 'Finance Manager', access: 'Coin & Wallet, QR/UPI verification, withdrawals & ledger audit' },
  { role: 'Tournament Manager', access: 'Tournament Management, brackets, prize pools & leaderboard' },
  { role: 'Support Manager', access: 'Customer Support tickets, dispute review & replies' },
  { role: 'Promotion Manager', access: 'Rewards & Bonuses, VIP tiers, referrals & notifications' },
];

export function AdminRolesPage() {
  const { fetchAllAdminsForAdmin, adminSaveMember } = useApp();
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminRole>('moderator');

  const reload = () => {
    fetchAllAdminsForAdmin().then(setMembers).catch(console.warn);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid.trim() || !email.trim()) return;
    await adminSaveMember({
      uid: uid.trim(),
      email: email.trim(),
      displayName: displayName.trim() || email.split('@')[0],
      role,
    });
    setUid('');
    setEmail('');
    setDisplayName('');
    reload();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-amber-300/80 mb-1">Admin ID &amp; Password Control, Manager Handover &amp; Rights</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          Admin &amp; Managers
        </h1>
      </div>

      <AdminCredentialsManagersSection />

      {/* 7-Role Enterprise Matrix */}
      <div className="glass-panel rounded-3xl p-5 overflow-x-auto">
        <h2 className="font-display font-bold text-base text-white mb-3">Role Access Matrix</h2>
        <table className="w-full text-left text-xs">
          <thead className="border-b">
            <tr>
              <th className="py-2.5 pr-4 font-medium">Admin Role</th>
              <th className="py-2.5 font-medium">Authorized Operational Access</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {ROLE_MATRIX.map((r) => (
              <tr key={r.role}>
                <td className="py-2.5 pr-4 font-display font-bold text-amber-300 whitespace-nowrap">{r.role}</td>
                <td className="py-2.5 text-amber-50/85">{r.access}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={handleAssign} className="glass-panel rounded-3xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] text-amber-200/75 mb-1">Firebase UID</label>
          <input type="text" value={uid} onChange={(e) => setUid(e.target.value)} placeholder="User UID" className="w-full border rounded-xl px-3 py-2 text-xs font-mono outline-none" />
        </div>
        <div>
          <label className="block text-[11px] text-amber-200/75 mb-1">Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@domain.com" className="w-full border rounded-xl px-3 py-2 text-xs outline-none" />
        </div>
        <div>
          <label className="block text-[11px] text-amber-200/75 mb-1">Display Name</label>
          <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Name" className="w-full border rounded-xl px-3 py-2 text-xs outline-none" />
        </div>
        <div>
          <label className="block text-[11px] text-amber-200/75 mb-1">Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value as AdminRole)} className="w-full border rounded-xl px-3 py-2 text-xs outline-none">
            <option value="super_admin">Super Admin</option>
            <option value="moderator">Moderator / Manager</option>
            <option value="support_lead">Support Lead</option>
          </select>
        </div>
        <button type="submit" className="btn-3d-gold py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Assign Role
        </button>
      </form>

      <div className="glass-panel rounded-3xl p-6 space-y-3">
        <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-400" />
          Assigned Admin Accounts
        </h2>
        <div className="rounded-xl bg-amber-400/15 border border-amber-400/35 px-4 py-3 text-xs text-amber-100">
          Primary Owner (Verified Google Account Only — Hidden for Security) · Super Admin
        </div>
        {members.map((m) => (
          <div key={m.uid} className="rounded-xl bg-white/[0.04] border border-amber-400/15 px-4 py-3 flex items-center justify-between text-xs">
            <div>
              <p className="font-semibold text-white">{m.displayName}</p>
              <p className="text-amber-200/70 font-mono">{m.email}</p>
            </div>
            <span className="font-semibold capitalize text-amber-300">{m.role.replace('_', ' ')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAuditPage() {
  const { fetchAuditLogsForAdmin } = useApp();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    fetchAuditLogsForAdmin().then(setLogs).catch(console.warn);
  }, [fetchAuditLogsForAdmin]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-amber-300/80 mb-1">Immutable Record of Every Admin Action</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          Security &amp; Audit Logs
        </h1>
      </div>

      <div className="glass-panel rounded-3xl p-6">
        {logs.length === 0 ? (
          <div className="text-center py-10">
            <ScrollText className="w-10 h-10 text-amber-300/45 mx-auto mb-3" />
            <p className="text-sm text-amber-100/80">No audit entries logged yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Section</th>
                  <th className="py-2.5 pr-4 font-medium">Action</th>
                  <th className="py-2.5 pr-4 font-medium">Actor</th>
                  <th className="py-2.5 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 pr-4 font-semibold text-amber-300 whitespace-nowrap">{l.section}</td>
                    <td className="py-3 pr-4 font-mono text-amber-100/80 whitespace-nowrap">{l.action}</td>
                    <td className="py-3 pr-4 text-amber-200/70 whitespace-nowrap">{l.actorEmail}</td>
                    <td className="py-3 text-white">{l.summary}</td>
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
