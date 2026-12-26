import React, { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './contexts/AppContext';
import { AdminAuthProvider } from './contexts/AdminAuthContext';
import { isValidMobile } from './lib/validation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SplashScreen } from './components/SplashScreen';
import { PlayerLayout } from './components/PlayerLayout';
import { AdminLayout } from './components/AdminLayout';

// Player Pages (code-split for faster initial load)
const LoginPage = lazy(() => import('./pages/player/LoginPage').then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/player/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const PlayHubPage = lazy(() => import('./pages/player/PlayHubPage').then((m) => ({ default: m.PlayHubPage })));
const GameModePage = lazy(() => import('./pages/player/GameModePage').then((m) => ({ default: m.GameModePage })));
const InvitePage = lazy(() => import('./pages/player/InvitePage').then((m) => ({ default: m.InvitePage })));
const RewardsPage = lazy(() => import('./pages/player/RewardsPage').then((m) => ({ default: m.RewardsPage })));
const LeaderboardPage = lazy(() => import('./pages/player/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })));
const ProfilePage = lazy(() => import('./pages/player/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const HistoryPage = lazy(() => import('./pages/player/HistoryPage').then((m) => ({ default: m.HistoryPage })));
const SettingsPage = lazy(() => import('./pages/player/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const NotificationsPage = lazy(() => import('./pages/player/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const SupportPage = lazy(() => import('./pages/player/SupportPage').then((m) => ({ default: m.SupportPage })));

// Admin Pages (loaded on demand so players never download admin/recharts code)
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })));
const AdminDemoAccountsPage = lazy(() => import('./pages/admin/AdminDemoAccountsPage').then((m) => ({ default: m.AdminDemoAccountsPage })));
const AdminModesPage = lazy(() => import('./pages/admin/AdminModesPage').then((m) => ({ default: m.AdminModesPage })));
const AdminBotsPage = lazy(() => import('./pages/admin/AdminBotsTrapsPages').then((m) => ({ default: m.AdminBotsPage })));
const AdminTrapsPage = lazy(() => import('./pages/admin/AdminBotsTrapsPages').then((m) => ({ default: m.AdminTrapsPage })));
const AdminCoinsPage = lazy(() => import('./pages/admin/AdminCoinsPage').then((m) => ({ default: m.AdminCoinsPage })));
const AdminMatchesPage = lazy(() => import('./pages/admin/AdminMatchesPage').then((m) => ({ default: m.AdminMatchesPage })));
const AdminTournamentsPage = lazy(() => import('./pages/admin/AdminTournamentsPage').then((m) => ({ default: m.AdminTournamentsPage })));
const AdminRewardsPage = lazy(() => import('./pages/admin/AdminRewardsPage').then((m) => ({ default: m.AdminRewardsPage })));
const AdminVipPage = lazy(() => import('./pages/admin/AdminVipPage').then((m) => ({ default: m.AdminVipPage })));
const AdminLeaderboardPage = lazy(() => import('./pages/admin/AdminLeaderboardPage').then((m) => ({ default: m.AdminLeaderboardPage })));
const AdminReferralsPage = lazy(() => import('./pages/admin/AdminReferralsPage').then((m) => ({ default: m.AdminReferralsPage })));
const AdminNotificationsPage = lazy(() => import('./pages/admin/AdminNotificationsPage').then((m) => ({ default: m.AdminNotificationsPage })));
const AdminSecurityPage = lazy(() => import('./pages/admin/AdminSecurityPage').then((m) => ({ default: m.AdminSecurityPage })));
const AdminWebsiteSettingsPage = lazy(() => import('./pages/admin/AdminWebsiteSettingsPage').then((m) => ({ default: m.AdminWebsiteSettingsPage })));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsQrUpiPages').then((m) => ({ default: m.AdminPaymentsPage })));
const AdminQrPage = lazy(() => import('./pages/admin/AdminPaymentsQrUpiPages').then((m) => ({ default: m.AdminQrPage })));
const AdminUpiPage = lazy(() => import('./pages/admin/AdminPaymentsQrUpiPages').then((m) => ({ default: m.AdminUpiPage })));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsSupportRolesAuditPages').then((m) => ({ default: m.AdminReportsPage })));
const AdminSupportPage = lazy(() => import('./pages/admin/AdminReportsSupportRolesAuditPages').then((m) => ({ default: m.AdminSupportPage })));
const AdminRolesPage = lazy(() => import('./pages/admin/AdminReportsSupportRolesAuditPages').then((m) => ({ default: m.AdminRolesPage })));
const AdminAuditPage = lazy(() => import('./pages/admin/AdminReportsSupportRolesAuditPages').then((m) => ({ default: m.AdminAuditPage })));

function PageSkeleton() {
  return (
    <div className="min-h-[45vh] w-full flex flex-col gap-4 p-4 sm:p-6 animate-pulse" role="status" aria-label="Loading page">
      <div className="h-7 w-48 rounded-xl bg-amber-400/10" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-24 rounded-2xl bg-white/[0.05] border border-white/10" />
        <div className="h-24 rounded-2xl bg-white/[0.05] border border-white/10" />
        <div className="h-24 rounded-2xl bg-white/[0.05] border border-white/10" />
      </div>
      <div className="h-56 rounded-3xl bg-white/[0.04] border border-white/10" />
    </div>
  );
}

function RequireMobile({ children }: { children: React.ReactNode }) {
  const { authReady, mobileNumber, isDemoAccount } = useApp();
  if (!authReady) {
    return (
      <div className="min-h-screen royale-bg flex items-center justify-center p-6">
        <p className="text-sm text-amber-200/80 font-display tracking-wide">Entering ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ...</p>
      </div>
    );
  }
  if (!isValidMobile(mobileNumber) && !isDemoAccount) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function WalletRedirect() {
  const location = useLocation();
  return <Navigate to={`/profile${location.search}`} replace />;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <ErrorBoundary>
      <AppProvider>
        <AdminAuthProvider>
          {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
          <BrowserRouter>
            <Suspense fallback={<PageSkeleton />}>
              <Routes>
                {/* Dedicated Login Page (mandatory mobile number + Google login) */}
                <Route path="/login" element={<LoginPage />} />

                {/* Dedicated Player Website Routes */}
                <Route
                  element={
                    <RequireMobile>
                      <PlayerLayout />
                    </RequireMobile>
                  }
                >
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/play" element={<PlayHubPage />} />
                  <Route path="/play/:mode" element={<GameModePage />} />
                  <Route path="/invite" element={<InvitePage />} />
                  <Route path="/wallet" element={<WalletRedirect />} />
                  <Route path="/rewards" element={<RewardsPage />} />
                  <Route path="/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/history" element={<HistoryPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/support" element={<SupportPage />} />
                </Route>

                {/* Dedicated Admin Console Routes */}
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="demo-accounts" element={<AdminDemoAccountsPage />} />
                  <Route path="modes" element={<AdminModesPage />} />
                  <Route path="matches" element={<AdminMatchesPage />} />
                  <Route path="coins" element={<AdminCoinsPage />} />
                  <Route path="tournaments" element={<AdminTournamentsPage />} />
                  <Route path="bots" element={<AdminBotsPage />} />
                  <Route path="traps" element={<AdminTrapsPage />} />
                  <Route path="rewards" element={<AdminRewardsPage />} />
                  <Route path="vip" element={<AdminVipPage />} />
                  <Route path="leaderboard" element={<AdminLeaderboardPage />} />
                  <Route path="referrals" element={<AdminReferralsPage />} />
                  <Route path="notifications" element={<AdminNotificationsPage />} />
                  <Route path="support" element={<AdminSupportPage />} />
                  <Route path="security" element={<AdminSecurityPage />} />
                  <Route path="reports" element={<AdminReportsPage />} />
                  <Route path="settings" element={<AdminWebsiteSettingsPage />} />
                  <Route path="payments" element={<AdminPaymentsPage />} />
                  <Route path="qr" element={<AdminQrPage />} />
                  <Route path="upi" element={<AdminUpiPage />} />
                  <Route path="roles" element={<AdminRolesPage />} />
                  <Route path="audit" element={<AdminAuditPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AdminAuthProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
