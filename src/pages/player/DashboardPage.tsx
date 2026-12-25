import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  ChevronRight,
  Gamepad2,
  Gift,
  Lock,
  ShieldCheck,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { HeroBannerCarousel } from '../../components/HeroBannerCarousel';
import { formatCoins } from '../../lib/validation';
import type { GameModeId } from '../../types';

export function DashboardPage() {
  const { profile, platformSettings, hasUnlockedTournament } = useApp();
  const tournamentUnlocked = hasUnlockedTournament;

  const featuredModes = (Object.keys(platformSettings.modes) as GameModeId[])
    .filter((id) => id !== 'snake-ladder')
    .map((id) => platformSettings.modes[id])
    .filter((m) => m.enabled && m.featured)
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Top 5-Slide Auto-Scrolling Black & Gold Banners (4s) */}
      <HeroBannerCarousel />

      {/* Black & Gold Welcome Back Showcase Card */}
      <section className="rounded-3xl border border-amber-400/50 bg-gradient-to-b from-[#17130a] via-[#0c0a07] to-[#080706] shadow-[0_0_32px_rgba(245,184,46,0.16)] overflow-hidden">
        {/* Top Greeting Row */}
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="rounded-full p-0.5 bg-gradient-to-b from-[#fff2a6] via-[#f5b82e] to-[#9c6906] shadow-[0_0_22px_rgba(245,184,46,0.45)] shrink-0">
              <PlayerAvatar name={profile.displayName} size="lg" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-slate-200 leading-tight">
                Welcome back,
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <h1 className="text-xl sm:text-3xl font-display font-extrabold text-[#ffd54f] tracking-tight truncate">
                  {profile.displayName}
                </h1>
                <BadgeCheck className="w-5 h-5 sm:w-6 sm:h-6 text-[#ffd54f] shrink-0" aria-label="Verified player" />
              </div>
              <Link
                to="/profile"
                className="inline-block mt-0.5 text-lg sm:text-2xl font-mono font-extrabold text-amber-300 tabular-nums hover:text-amber-200 transition-colors leading-tight"
                title="Open Profile & Wallet"
              >
                ₹{formatCoins(profile.coinBalance)}
              </Link>
            </div>
          </div>
        </div>

        {/* 5-Column Feature Highlights Strip */}
        <div className="border-t border-amber-400/20 px-1.5 sm:px-4 py-3 sm:py-4 grid grid-cols-5 divide-x divide-amber-400/15">
          {[
            { label: 'Play with Friends', icon: Users, to: '/play/tournament?kind=friends' },
            { label: 'Win Rewards', icon: Trophy, to: '/rewards?tab=achievements' },
            { label: 'Join Tournaments', icon: Zap, to: '/play/tournament' },
            { label: 'Daily Bonuses', icon: Gift, to: '/rewards?tab=missions' },
            { label: 'Safe Gaming', icon: ShieldCheck, to: '/rewards?tab=rules' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.to}
                className="px-1 sm:px-2 py-1.5 sm:py-2 flex flex-col items-center justify-center text-center gap-1.5 hover:bg-amber-400/[0.06] rounded-xl transition-colors"
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#ffd54f] drop-shadow-[0_0_8px_rgba(255,213,79,0.5)] shrink-0" />
                <span className="text-[10px] sm:text-[11px] font-semibold text-amber-50/90 leading-tight">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Bottom 3-Button Action Row (How to Play | Play Now | Tournament) */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-4 items-center">
        <Link
          to="/rewards?tab=rules"
          className="btn-3d-blue py-3 sm:py-3.5 px-2 sm:px-4 rounded-2xl text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap"
        >
          <BookOpen className="w-4 h-4 text-[#ffd54f] shrink-0" />
          <span className="truncate">How to Play</span>
        </Link>

        <Link
          to="/play"
          className="btn-3d-gold py-3.5 sm:py-4 px-2 sm:px-6 rounded-2xl text-xs sm:text-base font-display font-extrabold inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap"
        >
          <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          <span>Play Now</span>
          <ChevronRight className="w-4 h-4 hidden sm:inline shrink-0" />
        </Link>

        <Link
          to="/play/tournament"
          className="btn-3d-blue py-3 sm:py-3.5 px-2 sm:px-4 rounded-2xl text-xs sm:text-sm font-display font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap"
        >
          {tournamentUnlocked ? (
            <Trophy className="w-4 h-4 text-[#ffd54f] shrink-0" />
          ) : (
            <Lock className="w-4 h-4 text-amber-300/80 shrink-0" />
          )}
          <span className="truncate">Tournament</span>
        </Link>
      </section>

      {/* Featured Game Modes */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-bold text-white">Featured Game Modes</h2>
          <Link to="/play" className="text-xs font-semibold text-amber-300 hover:underline inline-flex items-center gap-1">
            All 3 Modes <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {featuredModes.map((mode) => (
            <Link
              key={mode.id}
              to={`/play/${mode.id}`}
              className="glass-panel glass-panel-hover rounded-2xl p-4 sm:p-5 flex flex-col items-center text-center justify-between gap-3"
            >
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-extrabold text-black shadow-[0_6px_18px_rgba(245,184,46,0.3)]"
                  style={{ background: `linear-gradient(135deg, #ffe27a, ${mode.accent})` }}
                >
                  {mode.id === 'tournament' ? <Trophy className="w-5 h-5" /> : <Gamepad2 className="w-5 h-5" />}
                </div>
                <h3 className="font-display font-bold text-sm sm:text-base text-white">{mode.name}</h3>
                <p className="text-[11px] font-mono font-semibold text-amber-300 tabular-nums">
                  {mode.id === 'tournament'
                    ? tournamentUnlocked
                      ? 'Bet vs Bot · Free w/ Friends'
                      : 'First Recharge'
                    : mode.id === 'classic'
                    ? 'Ludo · Snake · 3D Chess'
                    : '2 vs 2 Free Match'}
                </p>
              </div>
              <div className="w-full pt-2 border-t border-white/10 flex justify-center">
                <span className="btn-3d-blue px-6 py-2 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5">
                  {mode.id === 'tournament' && !tournamentUnlocked && <Lock className="w-3 h-3" />}
                  {mode.id === 'tournament' && !tournamentUnlocked ? 'Locked' : 'Play'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
