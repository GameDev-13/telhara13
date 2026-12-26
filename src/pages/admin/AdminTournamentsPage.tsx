import React, { useState } from 'react';
import { Calendar, Plus, Trash2, Trophy, Users } from 'lucide-react';
import {
  loadEnterpriseAdminStore,
  patchEnterpriseAdminStore,
  type AdminTournament,
} from '../../lib/adminStore';
import { formatCoins } from '../../lib/validation';
import { useApp } from '../../contexts/AppContext';

export function AdminTournamentsPage() {
  const { pushToast } = useApp();
  const [tournaments, setTournaments] = useState<AdminTournament[]>(
    () => loadEnterpriseAdminStore().tournaments
  );
  const [name, setName] = useState('');
  const [entryCoins, setEntryCoins] = useState(50);
  const [prizePoolCoins, setPrizePoolCoins] = useState(5000);
  const [playerLimit, setPlayerLimit] = useState(64);
  const [format, setFormat] = useState<AdminTournament['format']>('knockout');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [bannerUrl, setBannerUrl] = useState('/src/assets/images/banner_tournament_gold.jpg');

  const persist = (next: AdminTournament[], toastMsg: string) => {
    setTournaments(next);
    patchEnterpriseAdminStore((curr) => ({ ...curr, tournaments: next }));
    pushToast(toastMsg, 'success');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item: AdminTournament = {
      id: `trn_${Date.now().toString(36)}`,
      name: name.trim(),
      bannerUrl: bannerUrl.trim() || '/src/assets/images/banner_tournament_gold.jpg',
      startDate,
      endDate,
      entryCoins: Math.max(0, Number(entryCoins) || 0),
      prizePoolCoins: Math.max(0, Number(prizePoolCoins) || 0),
      playerLimit: Math.max(4, Number(playerLimit) || 16),
      registeredCount: 0,
      format,
      status: 'upcoming',
    };
    persist([item, ...tournaments], `Created tournament "${item.name}"`);
    setName('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-amber-300/80 mb-1">Brackets, Banners, Prize Pools & Live Monitoring</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          Tournament Management
        </h1>
      </div>

      {/* Create Tournament Form */}
      <form onSubmit={handleCreate} className="glass-panel rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-amber-400" />
          Create New Tournament
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-amber-200/80 mb-1">Tournament Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jocker Royal Grand Prix"
              className="w-full border rounded-xl px-3.5 py-2 text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as AdminTournament['format'])}
              className="w-full border rounded-xl px-3.5 py-2 text-sm outline-none"
            >
              <option value="knockout">Knockout Bracket</option>
              <option value="league">Points League</option>
              <option value="blitz_1v1">Blitz 1v1</option>
              <option value="team_2v2">Team Up 2v2</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Player Limit</label>
            <input
              type="number"
              min={4}
              value={playerLimit}
              onChange={(e) => setPlayerLimit(Number(e.target.value))}
              className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Entry Virtual Coins (₹)</label>
            <input
              type="number"
              min={0}
              value={entryCoins}
              onChange={(e) => setEntryCoins(Number(e.target.value))}
              className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Prize Pool (₹)</label>
            <input
              type="number"
              min={0}
              value={prizePoolCoins}
              onChange={(e) => setPrizePoolCoins(Number(e.target.value))}
              className="w-full border rounded-xl px-3.5 py-2 font-mono text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-amber-200/80 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full border rounded-xl px-3.5 py-2 text-xs outline-none"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[11px] text-amber-200/80 mb-1">Banner Image URL</label>
            <input
              type="text"
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              className="w-full border rounded-xl px-3.5 py-2 font-mono text-xs outline-none"
            />
          </div>
          <div className="flex items-end">
            <button type="submit" className="btn-3d-gold w-full py-2.5 rounded-xl text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> Create Event
            </button>
          </div>
        </div>
      </form>

      {/* Active & Upcoming Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {tournaments.map((t) => (
          <div key={t.id} className="glass-panel rounded-3xl overflow-hidden flex flex-col">
            <div className="relative h-32 bg-black/50">
              <img
                src={t.bannerUrl}
                alt={t.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#24040b] via-[#24040b]/40 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                <div>
                  <span className={`inline-block text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md mb-1 ${
                    t.status === 'live' ? 'bg-emerald-500 text-black' : t.status === 'completed' ? 'bg-amber-400 text-black' : 'bg-amber-400/25 text-amber-200 border border-amber-400/40'
                  }`}>
                    {t.status}
                  </span>
                  <h3 className="font-display font-bold text-base text-white">{t.name}</h3>
                </div>
                <span className="font-mono text-sm font-bold text-amber-300 flex items-center gap-1">
                  <Trophy className="w-4 h-4" /> ₹{formatCoins(t.prizePoolCoins)}
                </span>
              </div>
            </div>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="rounded-xl bg-black/35 p-2.5">
                  <p className="text-[10px] text-amber-200/70">Entry</p>
                  <p className="text-white font-bold">₹{formatCoins(t.entryCoins)}</p>
                </div>
                <div className="rounded-xl bg-black/35 p-2.5">
                  <p className="text-[10px] text-amber-200/70 flex items-center gap-1"><Users className="w-3 h-3" /> Slots</p>
                  <p className="text-white font-bold">{t.registeredCount}/{t.playerLimit}</p>
                </div>
                <div className="rounded-xl bg-black/35 p-2.5">
                  <p className="text-[10px] text-amber-200/70">Format</p>
                  <p className="text-white font-bold capitalize">{t.format.replace('_', ' ')}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200/75">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> {t.startDate} → {t.endDate}
                </span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={t.status}
                    onChange={(e) =>
                      persist(
                        tournaments.map((x) => (x.id === t.id ? { ...x, status: e.target.value as AdminTournament['status'] } : x)),
                        `Updated status for ${t.name}`
                      )
                    }
                    className="border rounded-lg px-2 py-1 text-[11px] outline-none"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="live">Live</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <button
                    type="button"
                    aria-label={`Delete ${t.name}`}
                    onClick={() => persist(tournaments.filter((x) => x.id !== t.id), `Deleted ${t.name}`)}
                    className="p-1.5 rounded-lg bg-rose-500/20 text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
