import React, { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import type { NotificationItem } from '../../types';

export function NotificationsPage() {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useApp();
  const [category, setCategory] = useState<'all' | NotificationItem['category']>('all');

  const filtered = notifications.filter((n) => (category === 'all' ? true : n.category === category));

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400 mb-1 tabular-nums">{unreadCount} unread alert{unreadCount === 1 ? '' : 's'}</p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
            Notification Center
          </h1>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="glass-panel px-4 py-2 rounded-xl text-xs font-semibold text-white hover:bg-white/10 inline-flex items-center gap-2 self-start cursor-pointer"
          >
            <CheckCheck className="w-4 h-4 text-emerald-400" />
            Mark All Read
          </button>
        )}
      </div>

      <div className="inline-flex p-1 rounded-xl bg-white/[0.06] border border-white/10">
        {(['all', 'reward', 'wallet', 'match', 'system'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap cursor-pointer ${
              category === cat ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-amber-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="glass-panel rounded-3xl p-12 text-center">
            <Bell className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="text-sm font-medium text-white">No notifications here yet</p>
            <p className="text-xs text-slate-400 mt-1">Daily rewards, deposit approvals, and support replies appear here.</p>
          </div>
        ) : (
          filtered.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => !n.read && markNotificationRead(n.id)}
              className={`w-full text-left glass-panel rounded-2xl p-5 border transition-colors cursor-pointer ${
                n.read ? 'border-white/10 opacity-75' : 'border-amber-400/40 bg-amber-500/[0.05]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-slate-400 capitalize mb-1">{n.category}</p>
                  <h2 className="font-display font-bold text-sm text-white">{n.title}</h2>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{n.body}</p>
                </div>
                {!n.read && <span className="text-[11px] font-semibold text-amber-300 shrink-0">Unread</span>}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
