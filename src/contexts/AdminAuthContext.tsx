import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ADMIN_PERMISSION_KEYS, sanitizePermissions, type AdminPermissionKey } from '../lib/adminPermissions';

export interface AdminAuthStatus {
  envConfigured: boolean;
  claimed: boolean;
  superAdminLoginId: string | null;
  ownerAway: boolean;
  handoverNote: string;
  managerCount: number;
}

export interface AdminTokenSession {
  sub: string;
  loginId: string;
  displayName: string;
  role: 'super_admin' | 'manager';
  permissions: AdminPermissionKey[];
  shiftNote?: string;
  ownerAway: boolean;
  handoverNote: string;
}

export interface ManagedAccount {
  id: string;
  loginId: string;
  displayName: string;
  linkedEmail: string;
  status: 'active' | 'off_duty' | 'suspended';
  shiftNote: string;
  permissions: AdminPermissionKey[];
  createdAt: number;
  updatedAt: number;
  lastLoginAt: number | null;
}

export interface MpAdminConfig {
  onlineEnabled: boolean;
  inviteExpiryMinutes: number;
  maxPlayers: number;
  allowBetMatches: boolean;
}

export interface MpRoomSummary {
  code: string;
  mode: string;
  status: string;
  playerCount: number;
  humanCount: number;
  players: { name: string; isHost: boolean; isBot: boolean; connected: boolean }[];
  betAmount: number;
  expiresAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface AdminDemoAccount {
  id: string;
  loginId: string;
  displayName: string;
  balance: number;
  status: 'active' | 'suspended';
  note: string;
  createdAt: number;
  updatedAt: number;
  lastLoginAt: number | null;
}

export interface ServerRegisteredUser {
  uid: string;
  displayName: string;
  mobile: string;
  email: string;
  referralCode: string;
  referredBy: string | null;
  inviteCount: number;
  coinBalance: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  rushWins: number;
  snakeWins: number;
  teamWins: number;
  capturesTotal: number;
  streakDays: number;
  status: 'active' | 'suspended';
  onlineStatus: 'online' | 'in_match' | 'offline';
  deviceLabel: string;
  createdAt: number;
  updatedAt: number;
  lastSeenAt: number;
}

export interface ServerAdminNotification {
  id: string;
  category: 'new_user' | 'wallet' | 'system';
  title: string;
  body: string;
  read: boolean;
  userUid: string | null;
  userName: string | null;
  mobileMasked: string | null;
  inviteCode: string | null;
  createdAt: number;
}

interface AdminApiResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

interface AdminAuthContextValue {
  status: AdminAuthStatus | null;
  statusLoading: boolean;
  session: AdminTokenSession | null;
  hasPasswordSession: boolean;
  isTokenSuperAdmin: boolean;
  isTokenManager: boolean;
  refreshStatus: () => Promise<AdminAuthStatus | null>;
  refreshSession: () => Promise<void>;
  claimSuperAdmin: (input: { loginId: string; password: string; displayName: string }) => Promise<AdminApiResult<AdminTokenSession>>;
  loginWithPassword: (loginId: string, password: string) => Promise<AdminApiResult<AdminTokenSession>>;
  exchangeGoogleIdToken: (idToken: string) => Promise<AdminApiResult<AdminTokenSession>>;
  logoutAdminSession: () => void;
  changeSuperAdminCredentials: (input: {
    currentPassword: string;
    newLoginId?: string;
    newDisplayName?: string;
    newPassword?: string;
  }) => Promise<AdminApiResult<AdminTokenSession>>;
  ownerResetSuperAdminCredentials: (
    idToken: string,
    input: {
      newLoginId?: string;
      newDisplayName?: string;
      newPassword: string;
    }
  ) => Promise<AdminApiResult<AdminTokenSession>>;
  listManagers: () => Promise<AdminApiResult<{ managers: ManagedAccount[]; ownerAway: boolean; handoverNote: string; envConfigured: boolean; superAdminLoginId: string | null; superAdminUpdatedAt?: number | null }>>;
  createManager: (input: {
    displayName: string;
    loginId: string;
    password: string;
    linkedEmail?: string;
    shiftNote?: string;
    permissions: AdminPermissionKey[];
  }) => Promise<AdminApiResult<{ manager: ManagedAccount }>>;
  updateManager: (
    id: string,
    patch: Partial<{
      displayName: string;
      linkedEmail: string;
      shiftNote: string;
      status: 'active' | 'off_duty' | 'suspended';
      permissions: AdminPermissionKey[];
      newPassword: string;
    }>
  ) => Promise<AdminApiResult<{ manager: ManagedAccount }>>;
  deleteManager: (id: string) => Promise<AdminApiResult>;
  updateHandover: (ownerAway: boolean, handoverNote: string) => Promise<AdminApiResult<{ ownerAway: boolean; handoverNote: string }>>;
  fetchMpAdminOverview: () => Promise<AdminApiResult<{ config: MpAdminConfig; rooms: MpRoomSummary[]; serverNow: number }>>;
  updateMpAdminConfig: (patch: Partial<MpAdminConfig>) => Promise<AdminApiResult<{ config: MpAdminConfig }>>;
  closeMpAdminRoom: (code: string) => Promise<AdminApiResult>;
  listDemoAccounts: () => Promise<AdminApiResult<{ accounts: AdminDemoAccount[] }>>;
  createDemoAccount: (input: { loginId: string; displayName: string; password: string; balance: number; note?: string }) => Promise<AdminApiResult<{ account: AdminDemoAccount }>>;
  updateDemoAccount: (
    id: string,
    patch: Partial<{ displayName: string; balance: number; status: 'active' | 'suspended'; note: string; newPassword: string }>
  ) => Promise<AdminApiResult<{ account: AdminDemoAccount }>>;
  deleteDemoAccount: (id: string) => Promise<AdminApiResult>;
  registeredUsers: ServerRegisteredUser[];
  adminNotifications: ServerAdminNotification[];
  unreadAdminNotifCount: number;
  latestLiveNotif: ServerAdminNotification | null;
  clearLatestLiveNotif: () => void;
  refreshAdminUsers: () => Promise<ServerRegisteredUser[]>;
  refreshAdminNotifications: () => Promise<ServerAdminNotification[]>;
  patchServerUser: (uid: string, patch: { coinDelta?: number; status?: 'active' | 'suspended' }) => Promise<AdminApiResult<{ user: ServerRegisteredUser }>>;
  markAdminNotifRead: (id: string) => Promise<void>;
  markAllAdminNotifsRead: () => Promise<void>;
  deleteAdminNotif: (id: string) => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

function normalizeSession(raw: {
  sub: string;
  loginId: string;
  displayName: string;
  role: 'super_admin' | 'manager';
  permissions: string[];
  shiftNote?: string;
  ownerAway: boolean;
  handoverNote: string;
}): AdminTokenSession {
  return {
    sub: raw.sub,
    loginId: raw.loginId,
    displayName: raw.displayName,
    role: raw.role,
    permissions:
      raw.role === 'super_admin' ? [...ADMIN_PERMISSION_KEYS] : sanitizePermissions(raw.permissions),
    shiftNote: raw.shiftNote || '',
    ownerAway: Boolean(raw.ownerAway),
    handoverNote: raw.handoverNote || '',
  };
}

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  // Token lives strictly in React memory (never persisted in localStorage/sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [session, setSession] = useState<AdminTokenSession | null>(null);
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [registeredUsers, setRegisteredUsers] = useState<ServerRegisteredUser[]>([]);
  const [adminNotifications, setAdminNotifications] = useState<ServerAdminNotification[]>([]);
  const [unreadAdminNotifCount, setUnreadAdminNotifCount] = useState(0);
  const [latestLiveNotif, setLatestLiveNotif] = useState<ServerAdminNotification | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());

  const clearLatestLiveNotif = useCallback(() => {
    setLatestLiveNotif(null);
  }, []);

  const authHeaders = useCallback(
    (overrideToken?: string | null): HeadersInit => {
      const active = overrideToken !== undefined ? overrideToken : token;
      const base: Record<string, string> = { 'Content-Type': 'application/json' };
      if (active) base.Authorization = `Bearer ${active}`;
      return base;
    },
    [token]
  );

  const refreshStatus = useCallback(async (): Promise<AdminAuthStatus | null> => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/admin/auth/status');
      if (!res.ok) return null;
      const data = (await res.json()) as AdminAuthStatus;
      setStatus(data);
      return data;
    } catch {
      return null;
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/auth/me', { headers: authHeaders(token) });
      if (!res.ok) {
        setToken(null);
        setSession(null);
        return;
      }
      const data = await res.json();
      setSession(normalizeSession(data.session));
    } catch {
      // keep existing memory state on transient network glitch
    }
  }, [authHeaders, token]);

  const claimSuperAdmin = useCallback(
    async (input: { loginId: string; password: string; displayName: string }): Promise<AdminApiResult<AdminTokenSession>> => {
      try {
        const res = await fetch('/api/admin/auth/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not save Admin credentials.' };
        const norm = normalizeSession(data.session);
        setToken(data.token);
        setSession(norm);
        setStatus((prev) =>
          prev
            ? { ...prev, claimed: true, envConfigured: false }
            : {
                envConfigured: false,
                claimed: true,
                superAdminLoginId: null,
                ownerAway: norm.ownerAway,
                handoverNote: norm.handoverNote,
                managerCount: 0,
              }
        );
        await refreshStatus();
        return { ok: true, data: norm };
      } catch {
        return { ok: false, error: 'Network error while connecting to admin auth server.' };
      }
    },
    [refreshStatus]
  );

  const loginWithPassword = useCallback(
    async (loginId: string, password: string): Promise<AdminApiResult<AdminTokenSession>> => {
      try {
        const res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ loginId, password }),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Invalid ID or Password.' };
        const norm = normalizeSession(data.session);
        setToken(data.token);
        setSession(norm);
        await refreshStatus();
        return { ok: true, data: norm };
      } catch {
        return { ok: false, error: 'Network error while signing in.' };
      }
    },
    [refreshStatus]
  );

  const exchangeGoogleIdToken = useCallback(
    async (idToken: string): Promise<AdminApiResult<AdminTokenSession>> => {
      try {
        const res = await fetch('/api/admin/auth/google-exchange', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not verify Owner Google session.' };
        const norm = normalizeSession(data.session);
        setToken(data.token);
        setSession(norm);
        await refreshStatus();
        return { ok: true, data: norm };
      } catch {
        return { ok: false, error: 'Network error while verifying Owner Google sign-in.' };
      }
    },
    [refreshStatus]
  );

  const logoutAdminSession = useCallback(() => {
    setToken(null);
    setSession(null);
  }, []);

  const changeSuperAdminCredentials = useCallback(
    async (input: {
      currentPassword: string;
      newLoginId?: string;
      newDisplayName?: string;
      newPassword?: string;
    }): Promise<AdminApiResult<AdminTokenSession>> => {
      if (!token) return { ok: false, error: 'Please unlock with your Super Admin ID & Password first.' };
      try {
        const res = await fetch('/api/admin/auth/change-credentials', {
          method: 'POST',
          headers: authHeaders(token),
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Failed to update credentials.' };
        const norm = normalizeSession(data.session);
        setToken(data.token);
        setSession(norm);
        await refreshStatus();
        return { ok: true, data: norm };
      } catch {
        return { ok: false, error: 'Network error updating credentials.' };
      }
    },
    [authHeaders, refreshStatus, token]
  );

  const ownerResetSuperAdminCredentials = useCallback(
    async (
      idToken: string,
      input: { newLoginId?: string; newDisplayName?: string; newPassword: string }
    ): Promise<AdminApiResult<AdminTokenSession>> => {
      try {
        const res = await fetch('/api/admin/auth/owner-reset-credentials', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not reset Super Admin password.' };
        const norm = normalizeSession(data.session);
        setToken(data.token);
        setSession(norm);
        await refreshStatus();
        return { ok: true, data: norm };
      } catch {
        return { ok: false, error: 'Network error while resetting Super Admin password.' };
      }
    },
    [refreshStatus]
  );

  const listManagers = useCallback(async () => {
    if (!token) return { ok: false, error: 'Super Admin password session required.' };
    try {
      const res = await fetch('/api/admin/managers', { headers: authHeaders(token) });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Could not load managers.' };
      return { ok: true, data };
    } catch {
      return { ok: false, error: 'Network error loading managers.' };
    }
  }, [authHeaders, token]);

  const createManager = useCallback(
    async (input: {
      displayName: string;
      loginId: string;
      password: string;
      linkedEmail?: string;
      shiftNote?: string;
      permissions: AdminPermissionKey[];
    }) => {
      if (!token) return { ok: false, error: 'Super Admin password session required.' };
      try {
        const res = await fetch('/api/admin/managers', {
          method: 'POST',
          headers: authHeaders(token),
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not create manager.' };
        await refreshStatus();
        return { ok: true, data };
      } catch {
        return { ok: false, error: 'Network error creating manager.' };
      }
    },
    [authHeaders, refreshStatus, token]
  );

  const updateManager = useCallback(
    async (
      id: string,
      patch: Partial<{
        displayName: string;
        linkedEmail: string;
        shiftNote: string;
        status: 'active' | 'off_duty' | 'suspended';
        permissions: AdminPermissionKey[];
        newPassword: string;
      }>
    ) => {
      if (!token) return { ok: false, error: 'Super Admin password session required.' };
      try {
        const res = await fetch(`/api/admin/managers/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: authHeaders(token),
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not update manager.' };
        return { ok: true, data };
      } catch {
        return { ok: false, error: 'Network error updating manager.' };
      }
    },
    [authHeaders, token]
  );

  const deleteManager = useCallback(
    async (id: string): Promise<AdminApiResult> => {
      if (!token) return { ok: false, error: 'Super Admin password session required.' };
      try {
        const res = await fetch(`/api/admin/managers/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not delete manager.' };
        await refreshStatus();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error deleting manager.' };
      }
    },
    [authHeaders, refreshStatus, token]
  );

  const updateHandover = useCallback(
    async (ownerAway: boolean, handoverNote: string) => {
      if (!token) return { ok: false, error: 'Super Admin password session required.' };
      try {
        const res = await fetch('/api/admin/handover', {
          method: 'PATCH',
          headers: authHeaders(token),
          body: JSON.stringify({ ownerAway, handoverNote }),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not update handover mode.' };
        setStatus((prev) => (prev ? { ...prev, ownerAway: data.ownerAway, handoverNote: data.handoverNote } : prev));
        setSession((prev) => (prev ? { ...prev, ownerAway: data.ownerAway, handoverNote: data.handoverNote } : prev));
        return { ok: true, data };
      } catch {
        return { ok: false, error: 'Network error updating handover mode.' };
      }
    },
    [authHeaders, token]
  );

  const fetchMpAdminOverview = useCallback(async () => {
    if (!token) return { ok: false, error: 'Admin password session required for live server controls.' };
    try {
      const res = await fetch('/api/admin/mp/rooms', { headers: authHeaders(token) });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Could not load live multiplayer rooms.' };
      return { ok: true, data };
    } catch {
      return { ok: false, error: 'Network error loading live multiplayer rooms.' };
    }
  }, [authHeaders, token]);

  const updateMpAdminConfig = useCallback(
    async (patch: Partial<MpAdminConfig>) => {
      if (!token) return { ok: false, error: 'Admin password session required to update live rules.' };
      try {
        const res = await fetch('/api/admin/mp/config', {
          method: 'PATCH',
          headers: authHeaders(token),
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not update multiplayer settings.' };
        return { ok: true, data };
      } catch {
        return { ok: false, error: 'Network error updating multiplayer settings.' };
      }
    },
    [authHeaders, token]
  );

  const closeMpAdminRoom = useCallback(
    async (code: string): Promise<AdminApiResult> => {
      if (!token) return { ok: false, error: 'Admin password session required to close a live room.' };
      try {
        const res = await fetch(`/api/admin/mp/rooms/${encodeURIComponent(code)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not close live room.' };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error closing live room.' };
      }
    },
    [authHeaders, token]
  );

  const listDemoAccounts = useCallback(async () => {
    if (!token) return { ok: false, error: 'Admin password session required to manage demo accounts.' };
    try {
      const res = await fetch('/api/admin/demo-accounts', { headers: authHeaders(token) });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Could not load demo accounts.' };
      return { ok: true, data };
    } catch {
      return { ok: false, error: 'Network error loading demo accounts.' };
    }
  }, [authHeaders, token]);

  const createDemoAccount = useCallback(
    async (input: { loginId: string; displayName: string; password: string; balance: number; note?: string }) => {
      if (!token) return { ok: false, error: 'Admin password session required to generate demo accounts.' };
      try {
        const res = await fetch('/api/admin/demo-accounts', {
          method: 'POST',
          headers: authHeaders(token),
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not create demo account.' };
        return { ok: true, data };
      } catch {
        return { ok: false, error: 'Network error creating demo account.' };
      }
    },
    [authHeaders, token]
  );

  const updateDemoAccount = useCallback(
    async (
      id: string,
      patch: Partial<{ displayName: string; balance: number; status: 'active' | 'suspended'; note: string; newPassword: string }>
    ) => {
      if (!token) return { ok: false, error: 'Admin password session required.' };
      try {
        const res = await fetch(`/api/admin/demo-accounts/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: authHeaders(token),
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not update demo account.' };
        return { ok: true, data };
      } catch {
        return { ok: false, error: 'Network error updating demo account.' };
      }
    },
    [authHeaders, token]
  );

  const deleteDemoAccount = useCallback(
    async (id: string): Promise<AdminApiResult> => {
      if (!token) return { ok: false, error: 'Admin password session required.' };
      try {
        const res = await fetch(`/api/admin/demo-accounts/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not delete demo account.' };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error deleting demo account.' };
      }
    },
    [authHeaders, token]
  );

  const refreshAdminUsers = useCallback(async (): Promise<ServerRegisteredUser[]> => {
    if (!token) return [];
    try {
      const res = await fetch('/api/admin/users', { headers: authHeaders(token) });
      if (!res.ok) return [];
      const data = (await res.json()) as { users?: ServerRegisteredUser[] };
      const list = Array.isArray(data.users) ? data.users : [];
      setRegisteredUsers(list);
      return list;
    } catch {
      return [];
    }
  }, [authHeaders, token]);

  const refreshAdminNotifications = useCallback(async (): Promise<ServerAdminNotification[]> => {
    if (!token) return [];
    try {
      const res = await fetch('/api/admin/notifications', { headers: authHeaders(token) });
      if (!res.ok) return [];
      const data = (await res.json()) as { notifications?: ServerAdminNotification[]; unreadCount?: number };
      const list = Array.isArray(data.notifications) ? data.notifications : [];
      list.forEach((n) => seenNotifIdsRef.current.add(n.id));
      setAdminNotifications(list);
      setUnreadAdminNotifCount(typeof data.unreadCount === 'number' ? data.unreadCount : list.filter((n) => !n.read).length);
      return list;
    } catch {
      return [];
    }
  }, [authHeaders, token]);

  const patchServerUser = useCallback(
    async (uid: string, patch: { coinDelta?: number; status?: 'active' | 'suspended' }) => {
      if (!token) return { ok: false, error: 'Admin session required.' };
      try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(uid)}`, {
          method: 'PATCH',
          headers: authHeaders(token),
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not update user.' };
        if (data.user) {
          setRegisteredUsers((prev) => prev.map((u) => (u.uid === data.user.uid ? data.user : u)));
        }
        return { ok: true, data };
      } catch {
        return { ok: false, error: 'Network error updating user.' };
      }
    },
    [authHeaders, token]
  );

  const markAdminNotifRead = useCallback(
    async (id: string) => {
      if (!token) return;
      setAdminNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setUnreadAdminNotifCount((c) => Math.max(0, c - 1));
      try {
        const res = await fetch(`/api/admin/notifications/${encodeURIComponent(id)}/read`, {
          method: 'POST',
          headers: authHeaders(token),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.unreadCount === 'number') setUnreadAdminNotifCount(data.unreadCount);
        }
      } catch {
        // ignore
      }
    },
    [authHeaders, token]
  );

  const markAllAdminNotifsRead = useCallback(async () => {
    if (!token) return;
    setAdminNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadAdminNotifCount(0);
    try {
      await fetch('/api/admin/notifications/read-all', {
        method: 'POST',
        headers: authHeaders(token),
      });
    } catch {
      // ignore
    }
  }, [authHeaders, token]);

  const deleteAdminNotif = useCallback(
    async (id: string) => {
      if (!token) return;
      setAdminNotifications((prev) => prev.filter((n) => n.id !== id));
      try {
        const res = await fetch(`/api/admin/notifications/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.unreadCount === 'number') setUnreadAdminNotifCount(data.unreadCount);
        }
      } catch {
        // ignore
      }
    },
    [authHeaders, token]
  );

  // Instant Real-Time Admin Stream (authenticated fetch SSE — pushes new registrations in < 1s)
  useEffect(() => {
    if (!token || !session) {
      setRegisteredUsers([]);
      setAdminNotifications([]);
      setUnreadAdminNotifCount(0);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let activeController: AbortController | null = null;

    // Initial load immediately on login
    refreshAdminUsers();
    refreshAdminNotifications();

    const handleEvent = (eventName: string, rawData: string) => {
      try {
        const data = JSON.parse(rawData);
        if (eventName === 'user_registered' && data?.user) {
          const newUser = data.user as ServerRegisteredUser;
          setRegisteredUsers((prev) => [newUser, ...prev.filter((u) => u.uid !== newUser.uid)]);
        } else if (eventName === 'user_updated' && data?.user) {
          const updated = data.user as ServerRegisteredUser;
          setRegisteredUsers((prev) => {
            const exists = prev.some((u) => u.uid === updated.uid);
            return exists ? prev.map((u) => (u.uid === updated.uid ? updated : u)) : [updated, ...prev];
          });
        } else if (eventName === 'admin_notification' && data?.notification) {
          const notif = data.notification as ServerAdminNotification;
          if (!seenNotifIdsRef.current.has(notif.id)) {
            seenNotifIdsRef.current.add(notif.id);
            setAdminNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)]);
            if (!notif.read) setUnreadAdminNotifCount((c) => c + 1);
            setLatestLiveNotif(notif);
          }
        }
      } catch {
        // ignore malformed chunk
      }
    };

    const connect = async () => {
      if (cancelled) return;
      activeController = new AbortController();
      try {
        const res = await fetch('/api/admin/stream', {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          signal: activeController.signal,
        });
        if (!res.ok || !res.body) {
          throw new Error(`Stream status ${res.status}`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            let evName = 'message';
            const dataLines: string[] = [];
            for (const line of frame.split('\n')) {
              if (line.startsWith('event:')) evName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
            }
            if (dataLines.length > 0 && evName !== 'ping' && evName !== 'connected') {
              handleEvent(evName, dataLines.join('\n'));
            }
          }
        }
      } catch {
        // transient disconnect — reconnect quickly
      }
      if (!cancelled) {
        reconnectTimer = window.setTimeout(() => {
          connect();
        }, 1500);
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      activeController?.abort();
    };
  }, [refreshAdminNotifications, refreshAdminUsers, session, token]);

  return (
    <AdminAuthContext.Provider
      value={{
        status,
        statusLoading,
        session,
        hasPasswordSession: Boolean(session && token),
        isTokenSuperAdmin: Boolean(session && session.role === 'super_admin' && token),
        isTokenManager: Boolean(session && session.role === 'manager' && token),
        refreshStatus,
        refreshSession,
        claimSuperAdmin,
        loginWithPassword,
        exchangeGoogleIdToken,
        logoutAdminSession,
        changeSuperAdminCredentials,
        ownerResetSuperAdminCredentials,
        listManagers,
        createManager,
        updateManager,
        deleteManager,
        updateHandover,
        fetchMpAdminOverview,
        updateMpAdminConfig,
        closeMpAdminRoom,
        listDemoAccounts,
        createDemoAccount,
        updateDemoAccount,
        deleteDemoAccount,
        registeredUsers,
        adminNotifications,
        unreadAdminNotifCount,
        latestLiveNotif,
        clearLatestLiveNotif,
        refreshAdminUsers,
        refreshAdminNotifications,
        patchServerUser,
        markAdminNotifRead,
        markAllAdminNotifsRead,
        deleteAdminNotif,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
