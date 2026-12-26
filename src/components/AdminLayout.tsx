import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  Bot,
  Coins,
  CreditCard,
  Crown,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  Globe,
  Headphones,
  KeyRound,
  LayoutDashboard,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Menu,
  QrCode,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { soundEngine } from '../lib/sound';
import {
  ADMIN_PERMISSION_KEYS,
  firstAllowedAdminPath,
  pathToAdminPermission,
  type AdminPermissionKey,
} from '../lib/adminPermissions';

interface AdminNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: AdminPermissionKey;
  end?: boolean;
}

const ADMIN_NAV: AdminNavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard', end: true },
  { to: '/admin/users', label: 'User Management', icon: Users, permission: 'users' },
  { to: '/admin/demo-accounts', label: 'Demo Accounts', icon: UserCheck, permission: 'users' },
  { to: '/admin/modes', label: 'Ludo Game Control', icon: Gamepad2, permission: 'modes' },
  { to: '/admin/matches', label: 'Live Match Control', icon: Activity, permission: 'matches' },
  { to: '/admin/coins', label: 'Deposits & Withdrawals', icon: Coins, permission: 'coins' },
  { to: '/admin/payments', label: 'Payment Rules', icon: CreditCard, permission: 'coins' },
  { to: '/admin/qr', label: 'QR & UPI Control', icon: QrCode, permission: 'qr' },
  { to: '/admin/upi', label: 'UPI Handle Settings', icon: Smartphone, permission: 'qr' },
  { to: '/admin/tournaments', label: 'Tournament Management', icon: Trophy, permission: 'tournaments' },
  { to: '/admin/bots', label: 'Grandmaster Bot', icon: Bot, permission: 'bots' },
  { to: '/admin/rewards', label: 'Rewards & Bonuses', icon: Gift, permission: 'rewards' },
  { to: '/admin/vip', label: 'VIP Management', icon: Crown, permission: 'vip' },
  { to: '/admin/leaderboard', label: 'Leaderboard', icon: Trophy, permission: 'leaderboard' },
  { to: '/admin/referrals', label: 'Referral & Agency', icon: Link2, permission: 'referrals' },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell, permission: 'notifications' },
  { to: '/admin/support', label: 'Customer Support', icon: Headphones, permission: 'support' },
  { to: '/admin/security', label: 'Anti-Cheat & Security', icon: ShieldCheck, permission: 'security' },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3, permission: 'reports' },
  { to: '/admin/settings', label: 'Website Settings', icon: Globe, permission: 'settings' },
  { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText, permission: 'audit' },
  { to: '/admin/roles', label: 'Admin & Managers', icon: Shield, permission: 'roles' },
];

export function AdminLayout() {
  const { authReady, firebaseUser, isAdmin, adminRole, signInWithGoogle, signOutUser, toasts, dismissToast, pushToast } = useApp();
  const {
    status,
    statusLoading,
    session,
    hasPasswordSession,
    refreshStatus,
    refreshSession,
    claimSuperAdmin,
    loginWithPassword,
    exchangeGoogleIdToken,
    logoutAdminSession,
    adminNotifications,
    unreadAdminNotifCount,
    latestLiveNotif,
    clearLatestLiveNotif,
    markAdminNotifRead,
    markAllAdminNotifsRead,
  } = useAdminAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const googleExchangeTriedRef = useRef(false);
  const location = useLocation();

  // Gate form states
  const [authMode, setAuthMode] = useState<'login' | 'claim'>('login');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [claimName, setClaimName] = useState('Super Admin');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    refreshStatus().then((st) => {
      if (st && !st.envConfigured && !st.claimed) {
        setAuthMode('claim');
      } else {
        setAuthMode('login');
      }
    });
  }, [refreshStatus]);

  useEffect(() => {
    if (hasPasswordSession) {
      refreshSession();
    }
  }, [location.pathname, hasPasswordSession, refreshSession]);

  const googleAdminAllowed = Boolean(firebaseUser && isAdmin);
  const canAccessPanel = googleAdminAllowed || hasPasswordSession;

  // Auto-exchange Owner Google ID token into server Admin session so live user registry & instant notifications always work
  useEffect(() => {
    if (!googleAdminAllowed || hasPasswordSession || !firebaseUser || googleExchangeTriedRef.current) return;
    googleExchangeTriedRef.current = true;
    firebaseUser
      .getIdToken()
      .then((idToken) => exchangeGoogleIdToken(idToken))
      .catch(() => {
        googleExchangeTriedRef.current = false;
      });
  }, [exchangeGoogleIdToken, firebaseUser, googleAdminAllowed, hasPasswordSession]);

  useEffect(() => {
    if (!firebaseUser) {
      googleExchangeTriedRef.current = false;
    }
  }, [firebaseUser]);

  // Show instant toast + subtle chime whenever a new player registers from ANY device
  useEffect(() => {
    if (!latestLiveNotif) return;
    soundEngine.coin();
    pushToast(latestLiveNotif.title, 'success');
    clearLatestLiveNotif();
  }, [clearLatestLiveNotif, latestLiveNotif, pushToast]);

  const isEffectiveSuperAdmin =
    (hasPasswordSession && session?.role === 'super_admin') ||
    (!hasPasswordSession && googleAdminAllowed && adminRole === 'super_admin') ||
    (googleAdminAllowed && adminRole === 'super_admin');

  const effectivePermissions: AdminPermissionKey[] = isEffectiveSuperAdmin
    ? [...ADMIN_PERMISSION_KEYS]
    : hasPasswordSession && session
    ? session.permissions
    : googleAdminAllowed
    ? ADMIN_PERMISSION_KEYS.filter((k) => k !== 'roles')
    : [];

  const canView = (key: AdminPermissionKey) => effectivePermissions.includes(key);
  const visibleNav = ADMIN_NAV.filter((item) => canView(item.permission));
  const currentPerm = pathToAdminPermission(location.pathname);
  const currentAllowed = canView(currentPerm);

  const ownerAway = session?.ownerAway ?? status?.ownerAway ?? false;
  const handoverNote = session?.handoverNote ?? status?.handoverNote ?? '';

  const activeIdentityLabel = hasPasswordSession && session
    ? session.role === 'super_admin'
      ? `Super Admin · ${session.loginId}`
      : `Manager · ${session.displayName}`
    : firebaseUser?.email || 'Admin';

  const activeRoleBadge = hasPasswordSession && session
    ? session.role === 'super_admin'
      ? 'Super Admin'
      : 'Duty Manager'
    : (adminRole || 'super_admin').replace('_', ' ');

  const handleAdminLogout = async () => {
    setDrawerOpen(false);
    logoutAdminSession();
    if (firebaseUser) {
      await signOutUser();
    }
    pushToast('Admin signed out successfully.', 'info');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    const res = await loginWithPassword(loginId, password);
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error || 'Invalid ID or Password.');
      return;
    }
    setPassword('');
    pushToast(
      res.data?.role === 'manager'
        ? `Manager session started: ${res.data.displayName}`
        : 'Super Admin unlocked!',
      'success'
    );
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (
      password.length < 15 ||
      password.length > 128 ||
      !/[A-Za-z]/.test(password) ||
      !/\d/.test(password) ||
      !password.includes('@')
    ) {
      setFormError('Password must be 15+ characters with at least one letter, one number, and @.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    const res = await claimSuperAdmin({ loginId, password, displayName: claimName });
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not create Admin credentials.');
      return;
    }
    setPassword('');
    setConfirmPassword('');
    pushToast('Super Admin ID & Password saved securely!', 'success');
  };

  if (!authReady || (!canAccessPanel && status === null && statusLoading)) {
    return (
      <div className="min-h-screen admin-maroon flex items-center justify-center p-6">
        <p className="text-sm text-amber-200/85 font-display tracking-wide">Verifying admin credentials...</p>
      </div>
    );
  }

  if (!canAccessPanel) {
    const needsFirstRunClaim = Boolean(status && !status.envConfigured && !status.claimed);

    return (
      <div className="min-h-screen admin-maroon flex items-center justify-center p-4 sm:p-6">
        <div className="glass-panel rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shadow-[0_0_24px_rgba(245,184,46,0.3)]">
              {needsFirstRunClaim && authMode === 'claim' ? (
                <KeyRound className="w-8 h-8 text-amber-300" />
              ) : (
                <Lock className="w-8 h-8 text-amber-300" />
              )}
            </div>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300">
              ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Admin
            </p>
            <h1 className="text-2xl font-display font-bold text-white">
              {needsFirstRunClaim && authMode === 'claim'
                ? 'Set Up Admin ID & Password'
                : 'Admin & Manager Login'}
            </h1>
            <p className="text-xs text-amber-100/75 leading-relaxed">
              {needsFirstRunClaim && authMode === 'claim'
                ? 'No Admin password is set yet. Create your Super Admin ID & Password now (stored securely as a salted hash on the server).'
                : firebaseUser && !isAdmin
                ? 'Access blocked: This Google account is not authorized for the Admin Panel.'
                : 'Sign in with your Admin or Manager ID & Password, or continue with Owner Google Sign-In.'}
            </p>
          </div>

          {firebaseUser && !isAdmin && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-400/40 p-3.5 text-xs text-rose-100 flex items-center justify-between gap-3">
              <div className="leading-snug min-w-0">
                <p>Sirf authorized Owner Gmail hi Google Sign-In se Admin Panel khol sakta hai.</p>
                {firebaseUser.email && (
                  <p className="mt-1 text-[11px] font-mono text-rose-200/85 truncate">
                    Current: {firebaseUser.email}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleAdminLogout}
                className="px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 font-semibold shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}

          {needsFirstRunClaim && (
            <div className="rounded-xl bg-amber-400/10 border border-amber-400/30 px-3.5 py-2 text-[11px] text-amber-200 flex items-center justify-between gap-2">
              <span className="font-semibold">First-Time Setup Required</span>
              <span className="text-[10px] font-mono text-amber-300/90">ONE-TIME</span>
            </div>
          )}

          {!needsFirstRunClaim && status?.claimed && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2 text-[11px] text-emerald-200 flex items-center justify-between gap-2">
              <span className="font-semibold">Super Admin Password Active</span>
              <span className="text-[10px] font-mono text-emerald-300/90">LOGIN ONLY</span>
            </div>
          )}

          {authMode === 'claim' && needsFirstRunClaim ? (
            <form onSubmit={handleClaimSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-amber-200/85 mb-1">Owner Display Name</label>
                <input
                  type="text"
                  required
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  maxLength={60}
                  className="w-full border rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  placeholder="Super Admin"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-amber-200/85 mb-1">Choose Admin Login ID *</label>
                <input
                  type="text"
                  required
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  maxLength={80}
                  autoComplete="username"
                  placeholder="Enter Admin Login ID"
                  className="w-full border rounded-xl px-3.5 py-2.5 text-sm font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-amber-200/85 mb-1">Create Password (15+ chars: A-Z, 0-9, @) *</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={15}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full border rounded-xl px-3.5 py-2.5 pr-10 text-sm outline-none"
                    placeholder="Min 15 chars with letter, number & @"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-200/70 hover:text-amber-200 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-amber-200/85 mb-1">Confirm Password *</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={15}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full border rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  placeholder="Re-enter password"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/25 border border-amber-400/20 p-2.5 text-[10.5px]">
                {[
                  { ok: password.length >= 15, label: '15+ characters' },
                  { ok: /[A-Za-z]/.test(password), label: 'Has letter (A-Z)' },
                  { ok: /\d/.test(password), label: 'Has number (0-9)' },
                  { ok: password.includes('@'), label: 'Has @ symbol' },
                  { ok: Boolean(confirmPassword) && password === confirmPassword, label: 'Passwords match' },
                ].map((rule) => (
                  <span
                    key={rule.label}
                    className={`inline-flex items-center gap-1.5 ${rule.ok ? 'text-emerald-300' : 'text-amber-200/55'}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${rule.ok ? 'bg-emerald-400' : 'bg-amber-200/35'}`} />
                    {rule.label}
                  </span>
                ))}
              </div>
              {formError && <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-xl px-3 py-2">{formError}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="btn-3d-gold w-full py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? 'Saving Securely...' : 'Create Password & Unlock'}
              </button>
              <p className="text-[10.5px] text-center text-amber-200/65 leading-snug">
                Ek baar password banne ke baad yahan permanently sirf Login option dikhega. Password andar panel se kabhi bhi change kar sakte hain.
              </p>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-amber-200/85 mb-1">Admin / Manager ID *</label>
                <input
                  type="text"
                  required
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  maxLength={80}
                  autoComplete="username"
                  placeholder="Enter Admin or Manager ID"
                  className="w-full border rounded-xl px-3.5 py-2.5 text-sm font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-amber-200/85 mb-1">Password *</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full border rounded-xl px-3.5 py-2.5 pr-10 text-sm outline-none"
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-200/70 hover:text-amber-200 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {formError && <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-xl px-3 py-2">{formError}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="btn-3d-gold w-full py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? 'Verifying...' : 'Sign In with ID & Password'}
              </button>
            </form>
          )}

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-amber-400/20" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-amber-200/55">OR</span>
            <div className="flex-1 h-px bg-amber-400/20" />
          </div>

          <div className="flex flex-col gap-2.5">
            {!firebaseUser && (
              <>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="w-full py-2.5 rounded-xl text-xs font-bold border border-amber-400/40 bg-white/[0.06] hover:bg-white/[0.12] text-amber-100 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  Owner Google Sign-In
                </button>
                <p className="text-[11px] text-center text-amber-200/65 leading-snug">
                  Owner Google se login karke aap <span className="text-amber-200 font-semibold">Admin &amp; Managers</span> mein apna naya Admin/Manager ID &amp; Passcode bana sakte hain.
                </p>
              </>
            )}
            <Link
              to="/dashboard"
              className="btn-3d-blue w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Player Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen admin-maroon flex">
      {/* Desktop Maroon & Gold Admin Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 admin-sidebar border-r z-30">
        <div className="h-16 px-4 flex items-center gap-3 border-b border-amber-400/20">
          <img
            src="/src/assets/images/joker_logo_v2_1797933175711.jpg"
            alt="ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ"
            className="w-9 h-9 rounded-xl object-cover ring-2 ring-amber-400/60 shadow-[0_0_16px_rgba(245,184,46,0.35)] shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display font-extrabold text-sm tracking-wide text-amber-300 leading-tight truncate">
              ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ
            </p>
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-amber-100/70">
              Admin Control Center
            </p>
          </div>
        </div>

        <div className="px-4 py-2.5 border-b border-amber-400/15 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-200 capitalize">
            {isEffectiveSuperAdmin ? (
              <Crown className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            )}
            {activeRoleBadge}
          </span>
          <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" title="Active Session" />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5" aria-label="Admin navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400/25 via-amber-400/15 to-transparent text-amber-200 border border-amber-400/45 shadow-[0_0_16px_rgba(245,184,46,0.2)] font-semibold'
                      : 'text-amber-100/70 hover:bg-white/[0.06] hover:text-amber-100 border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0 text-amber-300/90" />
                <span className="truncate flex-1">{item.label}</span>
                {item.permission === 'notifications' && unreadAdminNotifCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500 text-white font-mono text-[10px] font-bold leading-none shadow-[0_0_10px_rgba(244,63,94,0.65)]">
                    {unreadAdminNotifCount > 99 ? '99+' : unreadAdminNotifCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-amber-400/20 space-y-2">
          {isEffectiveSuperAdmin && (
            <Link
              to="/admin/roles"
              className="w-full py-2 rounded-xl text-xs font-semibold border border-amber-400/35 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-300" />
              Change Password
            </Link>
          )}
          <button
            type="button"
            onClick={handleAdminLogout}
            className="w-full py-2 rounded-xl text-xs font-semibold border border-rose-400/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout Admin
          </button>
          <Link
            to="/dashboard"
            className="btn-3d-blue flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Player Website
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 lg:px-8 admin-topbar backdrop-blur-xl border-b flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl text-amber-200 hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-display font-bold text-white truncate">
                ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Operations{' '}
                <span className="text-amber-200/70 font-normal hidden sm:inline">· {activeIdentityLabel}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {!googleAdminAllowed && (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Connect Google Cloud
              </button>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifMenuOpen((v) => !v)}
                className="relative p-2 rounded-xl border border-amber-400/30 bg-white/[0.05] hover:bg-white/[0.1] text-amber-200 cursor-pointer transition-colors"
                aria-label="Live notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadAdminNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white font-mono text-[10px] font-bold flex items-center justify-center shadow-[0_0_10px_rgba(244,63,94,0.8)]">
                    {unreadAdminNotifCount > 99 ? '99+' : unreadAdminNotifCount}
                  </span>
                )}
              </button>
              {notifMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] z-40 glass-panel rounded-2xl border border-amber-400/40 shadow-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-amber-400/20 flex items-center justify-between gap-2">
                      <p className="text-xs font-display font-bold text-white">Live Alerts ({unreadAdminNotifCount})</p>
                      {unreadAdminNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllAdminNotifsRead()}
                          className="text-[10px] font-semibold text-amber-300 hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-amber-400/15">
                      {adminNotifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-[11px] text-amber-200/60">
                          No registration alerts yet.
                        </p>
                      ) : (
                        adminNotifications.slice(0, 8).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.read) markAdminNotifRead(n.id);
                              setNotifMenuOpen(false);
                            }}
                            className={`w-full text-left px-4 py-2.5 hover:bg-white/[0.06] transition-colors cursor-pointer ${
                              !n.read ? 'bg-amber-400/[0.08]' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[11px] font-semibold text-white leading-snug">{n.title}</p>
                              {!n.read && <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0 mt-1" />}
                            </div>
                            <p className="text-[10px] text-amber-100/70 mt-0.5 leading-snug">{n.body}</p>
                            <p className="text-[9.5px] font-mono text-amber-200/50 mt-1">
                              {new Date(n.createdAt).toLocaleString()}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                    <div className="px-4 py-2.5 border-t border-amber-400/20 flex items-center justify-between text-[11px]">
                      <Link
                        to="/admin/users"
                        onClick={() => setNotifMenuOpen(false)}
                        className="font-semibold text-amber-300 hover:underline"
                      >
                        User Management
                      </Link>
                      <Link
                        to="/admin/notifications"
                        onClick={() => setNotifMenuOpen(false)}
                        className="font-semibold text-amber-100/80 hover:text-white"
                      >
                        View All
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </div>
            {canView('audit') && (
              <Link
                to="/admin/audit"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200/80 hover:text-amber-300 whitespace-nowrap"
              >
                Audit Log
              </Link>
            )}
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              aria-label="Logout admin"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
            <Link
              to="/wallet"
              className="btn-3d-gold px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap"
            >
              Preview Wallet
            </Link>
          </div>
        </header>

        {/* Owner Away / Manager Shift Handover Banner */}
        {ownerAway && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-2xl border border-amber-400/45 bg-amber-500/15 px-4 py-3 flex items-start gap-3">
            <UserCheck className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-100 leading-relaxed min-w-0">
              <span className="font-bold text-amber-300">Manager Handover Mode ON (Owner Offline): </span>
              {handoverNote}
              {session?.shiftNote ? (
                <p className="mt-1 text-emerald-200/90 font-medium">Your Shift Note: {session.shiftNote}</p>
              ) : null}
            </div>
          </div>
        )}

        <main key={location.pathname} className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] w-full mx-auto animate-page-enter">
          {currentAllowed ? (
            <Outlet />
          ) : (
            <div className="max-w-lg mx-auto my-12 glass-panel rounded-3xl p-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center">
                <ShieldAlert className="w-7 h-7 text-rose-300" />
              </div>
              <h2 className="text-xl font-display font-bold text-white">Access Restricted by Owner</h2>
              <p className="text-sm text-amber-100/80">
                Your Manager account does not currently have permission for <span className="font-mono text-amber-300">{currentPerm}</span>.
                Ask the Super Admin to update your rights in <strong>Admin &amp; Managers</strong>.
              </p>
              <Link
                to={firstAllowedAdminPath(effectivePermissions)}
                className="btn-3d-gold inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-xs font-bold"
              >
                Open Allowed Section
              </Link>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] admin-sidebar border-r border-amber-400/25 p-4 flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-amber-400/20">
              <div className="flex items-center gap-2.5">
                <img
                  src="/src/assets/images/joker_logo_v2_1797933175711.jpg"
                  alt="ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ"
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-amber-400/60"
                />
                <div>
                  <p className="font-display font-extrabold text-sm text-amber-300 leading-tight">ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ</p>
                  <p className="text-[10px] font-mono uppercase text-amber-100/70">{activeRoleBadge}</p>
                </div>
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} className="text-amber-200 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-0.5 flex-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium ${
                        isActive
                          ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                          : 'text-amber-100/75 hover:bg-white/5'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 text-amber-300/90" />
                    <span className="flex-1">{item.label}</span>
                    {item.permission === 'notifications' && unreadAdminNotifCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-rose-500 text-white font-mono text-[10px] font-bold leading-none">
                        {unreadAdminNotifCount > 99 ? '99+' : unreadAdminNotifCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
            {isEffectiveSuperAdmin && (
              <Link
                to="/admin/roles"
                onClick={() => setDrawerOpen(false)}
                className="mt-3 py-2 rounded-xl text-xs font-semibold border border-amber-400/35 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20 inline-flex items-center justify-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                Change Password
              </Link>
            )}
            <button
              type="button"
              onClick={handleAdminLogout}
              className="mt-2 py-2 rounded-xl text-xs font-semibold border border-rose-400/35 bg-rose-500/15 text-rose-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout Admin
            </button>
            <Link to="/dashboard" className="btn-3d-blue mt-3 py-2.5 rounded-xl text-center text-xs font-semibold">
              Back to Player Website
            </Link>
          </div>
        </div>
      )}

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-xs w-full">
          {toasts.map((t) => (
            <div
              key={t.id}
              onClick={() => dismissToast(t.id)}
              className="glass-panel rounded-xl px-4 py-3 text-xs font-medium border border-amber-400/45 text-amber-50 shadow-xl cursor-pointer"
            >
              {t.title}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

