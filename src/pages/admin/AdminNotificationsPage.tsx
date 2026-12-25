import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, RefreshCw, Send, Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import {
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type AdminNotification,
} from '../../lib/adminStore';

export function AdminNotificationsPage() {
  const { platformSettings, savePlatformSettings, pushToast } = useApp();
  const {
    adminNotifications,
    unreadAdminNotifCount,
    refreshAdminNotifications,
    markAdminNotifRead,
    markAllAdminNotifsRead,
    deleteAdminNotif,
  } = useAdminAuth();
  const [list, setList] = useState<AdminNotification[]>(
    () => loadEnterpriseAdminStore().notifications
  );
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<AdminNotification['category']>('announcement');
  const [audience, setAudience] = useState<AdminNotification['audience']>('all');
  const [scheduledFor, setScheduledFor] = useState(new Date().toISOString().slice(0, 10));
  const [syncLive, setSyncLive] = useState(true);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    const isFuture = scheduledFor > new Date().toISOString().slice(0, 10);
    const item: AdminNotification = {
      id: `ntf_${Date.now().toString(36)}`,
      title: title.trim(),
      message: message.trim(),
      category,
      audience,
      scheduledFor,
      status: isFuture ? 'scheduled' : 'sent',
      createdAt: Date.now(),
    };
    const next = [item, ...list];
    setList(next);
    patchEnterpriseAdminStore((curr) => ({ ...curr, notifications: next }));

    if (syncLive && category === 'announcement') {
      await savePlatformSettings(
        { announcement: `${item.title}: ${item.message}` },
        'Notifications',
        `Published live announcement: ${item.title}`
      );
    } else {
      pushToast(isFuture ? 'Notification scheduled!' : 'Notification sent!', 'success');
    }
    setTitle('');
    setMessage('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-amber-300/80 mb-1">Announcements, Welcome, Tournament & Maintenance Alerts</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
          <Bell className="w-7 h-7 text-amber-400" />
          Notification Management
        </h1>
      </div>

      {/* Live Registration & System Alerts (Permanent Server Feed) */}
      <div className="glass-panel rounded-3xl p-5 space-y-4 border border-amber-400/35">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-emerald-300" />
              Live Registration Alerts
              {unreadAdminNotifCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-mono text-[10px] font-bold">
                  {unreadAdminNotifCount} New
                </span>
              )}
            </h2>
            <p className="text-[11px] text-amber-200/65 mt-0.5">
              Permanent notifications pushed instantly whenever a player registers from any device.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshAdminNotifications()}
              className="px-3 py-1.5 rounded-xl border border-amber-400/30 bg-white/[0.05] hover:bg-white/[0.1] text-amber-200 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            {unreadAdminNotifCount > 0 && (
              <button
                type="button"
                onClick={() => markAllAdminNotifsRead()}
                className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>
        </div>

        {adminNotifications.length === 0 ? (
          <p className="text-xs text-amber-200/60 py-6 text-center">
            No registration notifications recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-amber-400/15 max-h-96 overflow-y-auto pr-1">
            {adminNotifications.map((n) => (
              <div
                key={n.id}
                className={`py-3 px-3 rounded-xl flex items-start justify-between gap-3 transition-colors ${
                  !n.read ? 'bg-amber-400/[0.08]' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-sm text-white">{n.title}</span>
                    {!n.read && (
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200">
                        New
                      </span>
                    )}
                    {n.inviteCode && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200">
                        Code: {n.inviteCode}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-amber-100/75 mt-1">{n.body}</p>
                  <p className="text-[10.5px] font-mono text-amber-200/55 mt-1">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {n.category === 'new_user' && (
                    <Link
                      to="/admin/users"
                      onClick={() => { if (!n.read) markAdminNotifRead(n.id); }}
                      className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 text-[11px] font-semibold"
                    >
                      View User
                    </Link>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markAdminNotifRead(n.id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteAdminNotif(n.id)}
                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer"
                    aria-label="Delete notification"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Schedule Notification */}
      <form onSubmit={handleSend} className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AdminNotification['category'])}
              className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none"
            >
              <option value="announcement">Announcement</option>
              <option value="welcome">Welcome Message</option>
              <option value="tournament">Tournament Alert</option>
              <option value="daily_reward">Daily Reward Reminder</option>
              <option value="maintenance">Maintenance Notice</option>
              <option value="promo_banner">Promotional Banner</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Audience</label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as AdminNotification['audience'])}
              className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none"
            >
              <option value="all">All Players</option>
              <option value="vip">VIP Members Only</option>
              <option value="new_users">New Registrations</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Schedule Date</label>
            <input
              type="date"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none"
            />
          </div>
        </div>

        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Notification Title"
          className="w-full border rounded-xl px-4 py-2.5 text-sm outline-none"
        />
        <textarea
          rows={3}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write the message shown to players..."
          className="w-full border rounded-xl px-4 py-2.5 text-sm outline-none resize-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-amber-100/80 cursor-pointer">
            <input
              type="checkbox"
              checked={syncLive}
              onChange={(e) => setSyncLive(e.target.checked)}
              className="accent-amber-400"
            />
            Sync announcement text to live platform settings
          </label>
          <button type="submit" className="btn-3d-gold px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer">
            <Send className="w-4 h-4" /> Send / Schedule
          </button>
        </div>
      </form>

      {/* Current Live Announcement */}
      {platformSettings.announcement && (
        <div className="glass-panel rounded-2xl px-5 py-3.5 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span><strong>Live Banner:</strong> {platformSettings.announcement}</span>
          <button
            type="button"
            onClick={() => savePlatformSettings({ announcement: '' }, 'Notifications', 'Cleared live announcement')}
            className="text-rose-300 hover:underline shrink-0 cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* History */}
      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <h2 className="font-display font-bold text-base text-white">Notification History</h2>
        <div className="divide-y">
          {list.map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold text-sm text-white">{n.title}</span>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-400/20 text-amber-200">
                    {n.category.replace('_', ' ')}
                  </span>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/10 text-amber-100/80">
                    {n.status}
                  </span>
                </div>
                <p className="text-xs text-amber-100/75 mt-1">{n.message}</p>
                <p className="text-[11px] text-amber-200/55 mt-0.5">Audience: {n.audience} · Date: {n.scheduledFor}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = list.filter((x) => x.id !== n.id);
                  setList(next);
                  patchEnterpriseAdminStore((curr) => ({ ...curr, notifications: next }));
                }}
                className="p-1.5 rounded-lg bg-rose-500/15 text-rose-200 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
