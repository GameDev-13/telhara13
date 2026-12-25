import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './contexts/AppContext';
import { AdminAuthProvider } from './contexts/AdminAuthContext';
import { isValidMobile } from './lib/validation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SplashScreen } from './components/SplashScreen';
import { PlayerLayout } from './components/PlayerLayout';
import { AdminLayout } from './components/AdminLayout';

// Player Pages
import { LoginPage } from './pages/player/LoginPage';
import { DashboardPage } from './pages/player/DashboardPage';
import { PlayHubPage } from './pages/player/PlayHubPage';
import { GameModePage } from './pages/player/GameModePage';
import { InvitePage } from './pages/player/InvitePage';
import { RewardsPage } from './pages/player/RewardsPage';
import { LeaderboardPage } from './pages/player/LeaderboardPage';
import { ProfilePage } from './pages/player/ProfilePage';
import { HistoryPage } from './pages/player/HistoryPage';
import { SettingsPage } from './pages/player/SettingsPage';
import { NotificationsPage } from './pages/player/NotificationsPage';
import { SupportPage } from './pages/player/SupportPage';

// Admin Pages
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminDemoAccountsPage } from './pages/admin/AdminDemoAccountsPage';
import { AdminModesPage } from './pages/admin/AdminModesPage';
import { AdminBotsPage, AdminTrapsPage } from './pages/admin/AdminBotsTrapsPages';
import { AdminCoinsPage } from './pages/admin/AdminCoinsPage';
import { AdminMatchesPage } from './pages/admin/AdminMatchesPage';
import { AdminTournamentsPage } from './pages/admin/AdminTournamentsPage';
import { AdminRewardsPage } from './pages/admin/AdminRewardsPage';
import { AdminVipPage } from './pages/admin/AdminVipPage';
import { AdminLeaderboardPage } from './pages/admin/AdminLeaderboardPage';
import { AdminReferralsPage } from './pages/admin/AdminReferralsPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminSecurityPage } from './pages/admin/AdminSecurityPage';
import { AdminWebsiteSettingsPage } from './pages/admin/AdminWebsiteSettingsPage';
import { AdminPaymentsPage, AdminQrPage, AdminUpiPage } from './pages/admin/AdminPaymentsQrUpiPages';
import {
  AdminAuditPage,
  AdminReportsPage,
  AdminRolesPage,
  AdminSupportPage,
} from './pages/admin/AdminReportsSupportRolesAuditPages';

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
        </BrowserRouter>
        </AdminAuthProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
