import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Coins,
  Gift,
  Home,
  LogIn,
  Menu,
  MessageCircle,
  Settings,
  ShieldCheck,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BrandMark } from './BrandMark';
import { PlayerAvatar } from './PlayerAvatar';
import { BadgeUnlockModal } from './BadgeUnlockModal';
import { InvitationBonusPopup } from './InvitationBonusPopup';
import { InviteFriendsPopup } from './InviteFriendsPopup';
import { NewUserAddFundPopup } from './NewUserAddFundPopup';
import { LiveActivityTicker } from './LiveActivityTicker';
import { ThemeToggle } from './ThemeToggle';
import { loadEnterpriseAdminStore } from '../lib/adminStore';
import { formatCoins } from '../lib/validation';

const PRIMARY_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/rewards', label: 'Daily Rewards', icon: Gift },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/profile', label: 'Profile', icon: User },
];

const SECONDARY_NAV = [
  { to: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_TABS = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/rewards', label: 'Rewards', icon: Gift },
  { to: '/invite', label: 'Invite', icon: Users },
  { to: '/profile', label: 'Profile', icon: User },
];

export function PlayerLayout() {
  const {
    profile,
    mobileNumber,
    firebaseUser,
    isAdmin,
    isDemoAccount,
    unreadCount,
    immersiveMode,
    toasts,
    dismissToast,
  } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isLoggedIn = Boolean(firebaseUser || mobileNumber || isDemoAccount);
  const canGoBack = location.pathname !== '/dashboard' && location.pathname !== '/';

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  };

  const supportWaUrl = (() => {
    let digits = '';
    try {
      digits = (loadEnterpriseAdminStore().website.supportWhatsapp || '').replace(/\D/g, '');
    } catch {
      digits = '';
    }
    if (digits.length === 10) digits = `91${digits}`;
    if (!digits) digits = '919000000000';
    const msg = `Hi ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Support, mujhe help chahiye.\nName: ${profile.displayName || 'Player'}\nMobile: ${mobileNumber || 'N/A'}`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  })();

  return (
    <div className="min-h-screen royale-bg text-slate-100 flex">
      {/* Desktop Fixed Sidebar */}
      {!immersiveMode && (
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#060609]/95 backdrop-blur-xl border-r border-amber-400/15 z-30">
        <div className="h-18 px-5 flex items-center border-b border-amber-400/15">
          <Link to="/dashboard" className="focus-visible:outline-none">
            <BrandMark size="sm" />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Player navigation">
          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-amber-400/15 text-amber-200 border border-amber-400/45 shadow-[0_0_16px_rgba(245,184,46,0.2)]'
                        : 'text-slate-300 hover:bg-amber-400/[0.06] hover:text-amber-100 border border-transparent'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="border-t border-amber-400/15 pt-4 space-y-1">
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-white/10 text-white border border-white/15'
                        : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 border border-transparent'
                    }`
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.to === '/notifications' && unreadCount > 0 && (
                    <span className="font-mono text-xs text-amber-300 tabular-nums">{unreadCount}</span>
                  )}
                </NavLink>
              );
            })}
          </div>

          {isAdmin && (
            <div className="border-t border-amber-400/15 pt-4">
              <Link
                to="/admin"
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-amber-300 bg-amber-500/10 border border-amber-400/25 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Admin Console
              </Link>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-amber-400/15">
          {firebaseUser ? (
            <Link to="/profile" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
              <PlayerAvatar avatarId={profile.avatarId} frameId={profile.frameId} name={profile.displayName} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{profile.displayName}</p>
                <p className="text-xs font-mono text-amber-300/75 truncate">
                  {mobileNumber ? `+91 ${mobileNumber}` : 'Cloud synced'}
                </p>
              </div>
            </Link>
          ) : (
            <div className="space-y-2.5">
              {mobileNumber && (
                <Link to="/profile" className="flex items-center gap-2.5 px-2 hover:opacity-90">
                  <PlayerAvatar avatarId={profile.avatarId} frameId={profile.frameId} name={profile.displayName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{profile.displayName}</p>
                    <p className="text-[11px] font-mono text-amber-300/75 truncate">+91 {mobileNumber}</p>
                  </div>
                </Link>
              )}
              <Link
                to="/login"
                className="btn-3d-blue w-full py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                Login / Register
              </Link>
            </div>
          )}
        </div>
      </aside>
      )}

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 ${immersiveMode ? '' : 'lg:pl-64'}`}>
        {/* Top Bar (Compact & Single-Line, Zero Mobile Overlap) */}
        {!immersiveMode && (
        <header className="sticky top-0 z-20 h-14 sm:h-16 px-2.5 sm:px-6 lg:px-8 bg-[#060609]/92 backdrop-blur-xl border-b border-amber-400/15 flex items-center justify-between gap-2 sm:gap-4 overflow-hidden">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink">
            {canGoBack && (
              <button
                type="button"
                onClick={handleBack}
                className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/35 text-amber-200 shrink-0 cursor-pointer transition-colors"
                aria-label="Go back"
                title="Back"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-1.5 sm:p-2 rounded-xl text-slate-300 hover:bg-white/10 shrink-0 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/dashboard" className="lg:hidden min-w-0 shrink">
              <span className="sm:hidden block"><BrandMark size="xs" /></span>
              <span className="hidden sm:block"><BrandMark size="sm" /></span>
            </Link>
            {isDemoAccount && (
              <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/45 text-amber-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
                DEMO
              </span>
            )}
            {!isLoggedIn && (
              <Link
                to="/profile"
                title="Current Balance (₹)"
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-amber-300 hover:bg-amber-500/15 transition-colors whitespace-nowrap shrink-0"
              >
                <Coins className="w-4 h-4" />
                <span className="font-mono font-semibold text-sm tabular-nums">₹{formatCoins(profile.coinBalance)}</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {!isLoggedIn && (
              <Link
                to="/profile"
                title="Current Balance (₹)"
                className="sm:hidden inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-400/25 text-amber-300 text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap shrink-0"
              >
                <Coins className="w-3 h-3 shrink-0" />
                ₹{formatCoins(profile.coinBalance)}
              </Link>
            )}
            <ThemeToggle compact />
            <Link
              to="/notifications"
              className="relative p-1.5 sm:p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-2 h-2 rounded-full bg-amber-400" />
              )}
            </Link>
            {!isLoggedIn && (
              <Link
                to="/login"
                className="btn-3d-gold px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0"
              >
                Login
              </Link>
            )}
          </div>
        </header>
        )}

        {/* Page Viewport */}
        <main
          key={location.pathname}
          className={
            immersiveMode
              ? 'flex-1 px-2 sm:px-4 py-2 max-w-[900px] w-full mx-auto flex flex-col justify-center'
              : 'flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-32 lg:pb-16 max-w-[1320px] w-full mx-auto animate-page-enter'
          }
        >
          <Outlet />
        </main>
      </div>

      {/* Live Scrolling Players Activity Bar */}
      {!immersiveMode && <LiveActivityTicker />}

      {/* Mobile Bottom Navigation (compact <= 15% viewport height) */}
      {!immersiveMode && (
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#060609]/95 backdrop-blur-xl border-t border-amber-400/15 grid grid-cols-4"
        aria-label="Mobile navigation"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-amber-300' : 'text-slate-400'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
      )}

      {/* Mobile Full Navigation Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-[#09090d] border-r border-amber-400/20 flex flex-col h-full p-5 overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <BrandMark size="sm" />
              <button type="button" onClick={() => setDrawerOpen(false)} className="text-slate-300 p-1 cursor-pointer" aria-label="Close menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1 flex-1">
              {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                        isActive ? 'bg-amber-400/18 text-amber-200 border border-amber-400/40' : 'text-slate-300 hover:bg-white/5'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                );
              })}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-amber-300 bg-amber-500/10 mt-3"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Console
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Round WhatsApp Help Button (bottom-right corner) */}
      {!immersiveMode && (
        <a
          href={supportWaUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp Help Support"
          title="Help on WhatsApp"
          className="fixed bottom-26 lg:bottom-11 right-4 z-30 w-12 h-12 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-[#04130b] shadow-[0_6px_24px_rgba(16,185,129,0.5)] border-2 border-emerald-200/70 flex items-center justify-center transition-all"
        >
          <MessageCircle className="w-6 h-6" />
        </a>
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-40 lg:bottom-26 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              onClick={() => dismissToast(t.id)}
              className={`pointer-events-auto glass-panel rounded-xl px-4 py-3 text-xs font-medium shadow-xl cursor-pointer border ${
                t.tone === 'success'
                  ? 'border-emerald-400/45 text-emerald-100'
                  : t.tone === 'error'
                  ? 'border-rose-400/45 text-rose-100'
                  : t.tone === 'warning'
                  ? 'border-amber-400/45 text-amber-100'
                  : 'border-blue-400/40 text-slate-100'
              }`}
            >
              {t.title}
            </div>
          ))}
        </div>
      )}

      <BadgeUnlockModal />
      <InvitationBonusPopup />
      <NewUserAddFundPopup />
      <InviteFriendsPopup />
    </div>
  );
}
