import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  BADGES,
  BET_BADGES,
  BOOTSTRAPPED_ADMIN_EMAILS,
  DAILY_MISSIONS,
  DEFAULT_INVITE_CODE,
  DEFAULT_LOCAL_USER_ID,
  DEFAULT_PLATFORM_SETTINGS,
  WELCOME_BONUS_COINS,
} from '../lib/constants';
import {
  generateReferralCode,
  isValidAccountHolder,
  isValidAccountNumber,
  isValidBankName,
  isValidIfsc,
  isValidMobile,
  normalizeAccountNumber,
  normalizeIfsc,
  normalizeMobile,
  sanitizeText,
} from '../lib/validation';
import { soundEngine } from '../lib/sound';
import {
  completeLocalReferralOnDeposit,
  consumePendingInviteBonus,
  creditLocalReferral,
  findLocalAccountByReferral,
  loadLocalReferrals,
  loginLocalAccount,
  markLocalReferralClaimed,
  registerLocalAccount,
  resetLocalPassword,
} from '../lib/authLocal';
import type {
  AdminMember,
  AuditLogEntry,
  BoardThemeId,
  CoinRequest,
  CoinTransaction,
  GameModeId,
  MatchRecord,
  NotificationItem,
  PlatformSettings,
  ReferralRecord,
  ReplayEvent,
  SupportTicket,
  UserBankDetails,
  UserPreferences,
  UserProfile,
  WithdrawalRequest,
} from '../types';

export interface ToastMessage {
  id: string;
  title: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface MatchOutcomeInput {
  mode: GameModeId;
  theme: BoardThemeId;
  outcome: 'win' | 'loss' | 'draw';
  winnerName: string;
  playerNames: string[];
  captures: number;
  trapsTriggered: number;
  durationSec: number;
  replay: ReplayEvent[];
  potRewardOverride?: number;
}

interface AppContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile;
  platformSettings: PlatformSettings;
  isAdmin: boolean;
  adminRole: AdminMember['role'] | null;
  notifications: NotificationItem[];
  unreadCount: number;
  matches: MatchRecord[];
  transactions: CoinTransaction[];
  referrals: ReferralRecord[];
  claimableReferralBonuses: ReferralRecord[];
  coinRequests: CoinRequest[];
  withdrawalRequests: WithdrawalRequest[];
  supportTickets: SupportTicket[];
  mobileNumber: string;
  bankDetails: UserBankDetails | null;
  totalBetCoins: number;
  hasAddedFund: boolean;
  hasUnlockedTournament: boolean;
  isDemoAccount: boolean;
  demoAccountInfo: { id: string; loginId: string; displayName: string; balance: number } | null;
  loginDemoAccount: (loginId: string, password: string) => Promise<{ ok: boolean; notDemo?: boolean; error?: string }>;
  demoTopUp: (amount: number) => Promise<boolean>;
  toasts: ToastMessage[];
  pendingBadgeUnlock: string | null;
  immersiveMode: boolean;
  setImmersiveMode: (active: boolean) => void;
  clearBadgeUnlock: () => void;
  pushToast: (title: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveMobileNumber: (rawMobile: string, optionalName?: string) => Promise<boolean>;
  registerWithMobilePassword: (input: {
    name: string;
    mobile: string;
    email?: string;
    password: string;
    inviteCode?: string;
  }) => Promise<boolean>;
  loginWithMobilePassword: (identifier: string, password: string) => Promise<boolean>;
  resetPasswordByMobile: (identifier: string, verifyName: string, newPassword: string) => Promise<boolean>;
  saveBankDetails: (details: Omit<UserBankDetails, 'uid' | 'updatedAt'>) => Promise<boolean>;
  submitWithdrawalRequest: (amount: number, details: Omit<UserBankDetails, 'uid' | 'updatedAt'>) => Promise<boolean>;
  updateProfileFields: (fields: Partial<Pick<UserProfile, 'displayName' | 'avatarId' | 'frameId' | 'bio'>>) => Promise<void>;
  updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
  claimDailyReward: () => Promise<boolean>;
  claimMissionReward: (missionId: string) => Promise<boolean>;
  claimInvitationBonus: (refId: string) => Promise<boolean>;
  redeemPromoCode: (rawCode: string) => Promise<boolean>;
  placeBetCoins: (amount: number, label: string) => Promise<boolean>;
  recordMatchOutcome: (input: MatchOutcomeInput) => Promise<{ coinsDelta: number; unlockedBadges: string[] }>;
  applyReferralCode: (code: string) => Promise<boolean>;
  submitCoinRequest: (bundleId: string, referenceId: string, customAmountInr?: number) => Promise<boolean>;
  submitSupportTicket: (subject: string, category: SupportTicket['category'], message: string) => Promise<boolean>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  // Admin methods
  savePlatformSettings: (partial: Partial<PlatformSettings>, section: string, summary: string) => Promise<boolean>;
  logAdminAudit: (action: string, section: string, summary: string) => Promise<void>;
  fetchAllUsersForAdmin: () => Promise<UserProfile[]>;
  fetchAllCoinRequestsForAdmin: () => Promise<CoinRequest[]>;
  fetchAllWithdrawalRequestsForAdmin: () => Promise<WithdrawalRequest[]>;
  fetchAllTicketsForAdmin: () => Promise<SupportTicket[]>;
  fetchAllAdminsForAdmin: () => Promise<AdminMember[]>;
  fetchAuditLogsForAdmin: () => Promise<AuditLogEntry[]>;
  fetchLeaderboard: () => Promise<UserProfile[]>;
  adminAdjustUserCoins: (targetUid: string, targetName: string, delta: number, reason: string) => Promise<boolean>;
  adminToggleUserStatus: (targetUid: string, targetName: string, status: 'active' | 'suspended') => Promise<boolean>;
  adminReviewCoinRequest: (req: CoinRequest, decision: 'approved' | 'rejected', note: string) => Promise<boolean>;
  adminReviewWithdrawalRequest: (req: WithdrawalRequest, decision: 'approved' | 'rejected', note: string) => Promise<boolean>;
  adminReplyTicket: (ticketId: string, targetUid: string, status: SupportTicket['status'], reply: string) => Promise<boolean>;
  adminSaveMember: (member: Omit<AdminMember, 'createdAt' | 'assignedBy'>) => Promise<boolean>;
}

const LOCAL_PREFS_KEY = 'joker_ludo_guest_profile_v1';
const LOCAL_MOBILE_KEY = 'joker_ludo_mobile_v1';
const LOCAL_BANK_KEY = 'joker_ludo_bank_v1';
const LOCAL_WITHDRAWALS_KEY = 'joker_ludo_withdrawals_v1';
const LOCAL_BET_VOL_KEY = 'joker_ludo_bet_vol_v1';
const SESSION_ID_KEY = 'telhara_session_id_v1';

function getOrCreateTabSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(SESSION_ID_KEY, created);
    return created;
  } catch {
    return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

const DEFAULT_PREFS: UserPreferences = {
  soundEnabled: true,
  soundVolume: 0.95,
  ambienceEnabled: false,
  fastAnimations: false,
  defaultTheme: 'obsidian',
  reducedMotion: false,
  notificationsEnabled: true,
};

function createGuestProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfile;
      if (parsed && parsed.displayName) return { ...parsed, preferences: { ...DEFAULT_PREFS, ...(parsed.preferences || {}) } };
    }
  } catch {
    // ignore storage errors
  }
  return {
    uid: DEFAULT_LOCAL_USER_ID,
    displayName: 'Royale Guest',
    avatarId: 'ace',
    frameId: 'electric',
    bio: 'Competing in the Black & Gold Royale Arena.',
    referralCode: 'LUDO7777',
    referredBy: null,
    coinBalance: 0,
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    rushWins: 0,
    snakeWins: 0,
    teamWins: 0,
    capturesTotal: 0,
    streakDays: 0,
    lastClaimDate: null,
    claimedMissions: [],
    unlockedBadges: [],
    status: 'active',
    onlineStatus: 'online',
    preferences: DEFAULT_PREFS,
  };
}

function mergeSettings(raw?: Partial<PlatformSettings> | null): PlatformSettings {
  if (!raw) return DEFAULT_PLATFORM_SETTINGS;
  const mergedModes = { ...DEFAULT_PLATFORM_SETTINGS.modes };
  if (raw.modes) {
    (Object.keys(mergedModes) as GameModeId[]).forEach((key) => {
      if (raw.modes?.[key]) {
        mergedModes[key] = { ...mergedModes[key], ...raw.modes[key] };
      }
    });
  }
  return {
    ...DEFAULT_PLATFORM_SETTINGS,
    ...raw,
    modes: mergedModes,
    trapConfig: raw.trapConfig ? { ...DEFAULT_PLATFORM_SETTINGS.trapConfig, ...raw.trapConfig } : DEFAULT_PLATFORM_SETTINGS.trapConfig,
    coinBundles: Array.isArray(raw.coinBundles) && raw.coinBundles.length > 0 ? raw.coinBundles : DEFAULT_PLATFORM_SETTINGS.coinBundles,
    redeemCodes: Array.isArray(raw.redeemCodes) && raw.redeemCodes.length > 0 ? raw.redeemCodes : DEFAULT_PLATFORM_SETTINGS.redeemCodes,
  };
}

const AppContext = createContext<AppContextValue | null>(null);

const profileInitInFlight = new Map<string, Promise<UserProfile | null>>();

function isAlreadyExistsError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: unknown; message?: unknown };
  return e.code === 'already-exists' || String(e.message || '').includes('Document already exists');
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() => createGuestProfile());
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminMember['role'] | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [transactions, setTransactions] = useState<CoinTransaction[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [coinRequests, setCoinRequests] = useState<CoinRequest[]>([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequest[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_WITHDRAWALS_KEY);
      return raw ? (JSON.parse(raw) as WithdrawalRequest[]) : [];
    } catch {
      return [];
    }
  });
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [mobileNumber, setMobileNumber] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_MOBILE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [bankDetails, setBankDetails] = useState<UserBankDetails | null>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_BANK_KEY);
      return raw ? (JSON.parse(raw) as UserBankDetails) : null;
    } catch {
      return null;
    }
  });
  const [totalBetCoins, setTotalBetCoins] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(LOCAL_BET_VOL_KEY) || '0');
      return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    } catch {
      return 0;
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [pendingBadgeUnlock, setPendingBadgeUnlock] = useState<string | null>(null);
  const [immersiveMode, setImmersiveMode] = useState(false);
  // Demo account session token lives strictly in React memory (never written to localStorage/sessionStorage).
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [demoAccountInfo, setDemoAccountInfo] = useState<{ id: string; loginId: string; displayName: string; balance: number } | null>(null);
  const isDemoAccount = Boolean(demoToken && demoAccountInfo);
  const sessionIdRef = useRef<string>(getOrCreateTabSessionId());
  const toastTimers = useRef<number[]>([]);

  const pushToast = useCallback((title: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
    toastTimers.current.push(timer);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearBadgeUnlock = useCallback(() => setPendingBadgeUnlock(null), []);

  // Sync audio preferences to Web Audio engine
  useEffect(() => {
    soundEngine.enabled = profile.preferences.soundEnabled;
    soundEngine.volume = profile.preferences.soundVolume;
  }, [profile.preferences.soundEnabled, profile.preferences.soundVolume]);

  // Persist guest profile locally
  useEffect(() => {
    if (!firebaseUser) {
      try {
        localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(profile));
      } catch {
        // ignore
      }
    }
  }, [profile, firebaseUser]);

  // Test Firestore connection on boot
  useEffect(() => {
    testConnection();
    return () => {
      toastTimers.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // Live subscription to platformSettings/public (QR, UPI, Modes, Traps, Bots)
  useEffect(() => {
    const settingsRef = doc(db, 'platformSettings', 'public');
    const unsub = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          setPlatformSettings(mergeSettings(snap.data() as Partial<PlatformSettings>));
        }
      },
      (err) => {
        console.warn('Platform settings listener fallback:', err.message);
      }
    );
    return unsub;
  }, []);

  const loadUserCollections = useCallback(async (uid: string) => {
    try {
      const [matchSnap, txSnap, refSnap, reqSnap, wSnap, tickSnap, privInfoSnap, bankSnap] = await Promise.all([
        getDocs(query(collection(db, 'matches'), where('ownerUid', '==', uid), orderBy('createdAt', 'desc'), limit(25))).catch(() =>
          getDocs(query(collection(db, 'matches'), where('ownerUid', '==', uid), limit(25)))
        ),
        getDocs(query(collection(db, 'users', uid, 'transactions'), orderBy('createdAt', 'desc'), limit(40))).catch(() =>
          getDocs(query(collection(db, 'users', uid, 'transactions'), limit(40)))
        ),
        getDocs(query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(30))),
        getDocs(query(collection(db, 'coinRequests'), where('uid', '==', uid), limit(25))),
        getDocs(query(collection(db, 'withdrawalRequests'), where('uid', '==', uid), limit(25))).catch(() => null),
        getDocs(query(collection(db, 'supportTickets'), where('uid', '==', uid), limit(25))),
        getDoc(doc(db, 'users', uid, 'private', 'info')).catch(() => null),
        getDoc(doc(db, 'users', uid, 'private', 'bank')).catch(() => null),
      ]);

      setMatches(matchSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MatchRecord, 'id'>) })));
      setTransactions(txSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoinTransaction, 'id'>) })));
      setReferrals(refSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, 'id'>) })));
      setCoinRequests(reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoinRequest, 'id'>) })));
      if (wSnap) {
        setWithdrawalRequests(wSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WithdrawalRequest, 'id'>) })));
      }
      setSupportTickets(tickSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) })));
      if (privInfoSnap && privInfoSnap.exists()) {
        const info = privInfoSnap.data() as { mobileNumber?: string };
        if (info.mobileNumber) setMobileNumber(info.mobileNumber);
      }
      if (bankSnap && bankSnap.exists()) {
        setBankDetails(bankSnap.data() as UserBankDetails);
      }
    } catch (err) {
      console.warn('Partial user collection load:', err);
    }
  }, []);

  const refreshUserData = useCallback(async () => {
    if (!firebaseUser) return;
    await loadUserCollections(firebaseUser.uid);
  }, [firebaseUser, loadUserCollections]);

  // Listen to Auth State
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsAdmin(false);
        setAdminRole(null);
        setProfile(createGuestProfile());
        setNotifications([]);
        setMatches([]);
        setTransactions([]);
        setReferrals([]);
        setCoinRequests([]);
        setSupportTickets([]);
        try {
          setMobileNumber(localStorage.getItem(LOCAL_MOBILE_KEY) || '');
          const rawB = localStorage.getItem(LOCAL_BANK_KEY);
          setBankDetails(rawB ? (JSON.parse(rawB) as UserBankDetails) : null);
          const rawW = localStorage.getItem(LOCAL_WITHDRAWALS_KEY);
          setWithdrawalRequests(rawW ? (JSON.parse(rawW) as WithdrawalRequest[]) : []);
        } catch {
          // ignore
        }
        setAuthReady(true);
        return;
      }

      // Strictly allow ONLY the single authorized Owner Google account (avirajsingh5575@gmail.com)
      let resolvedAdmin = false;
      let resolvedRole: AdminMember['role'] | null = null;
      const normalizedEmail = (user.email || '').trim().toLowerCase();
      if (user.emailVerified && BOOTSTRAPPED_ADMIN_EMAILS.includes(normalizedEmail)) {
        resolvedAdmin = true;
        resolvedRole = 'super_admin';
      }
      setIsAdmin(resolvedAdmin);
      setAdminRole(resolvedRole);

      // Ensure User Profile exists in Firestore (deduplicated across StrictMode / rapid auth ticks)
      const userRef = doc(db, 'users', user.uid);
      const ensureProfile = async (): Promise<UserProfile | null> => {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const existingData = snap.data() as UserProfile;
          return {
            ...existingData,
            preferences: { ...DEFAULT_PREFS, ...(existingData.preferences || {}) },
          };
        }

        const initialName = sanitizeText(user.displayName || user.email?.split('@')[0] || 'Royale Player', 60);
        const initialProfile: UserProfile = {
          uid: user.uid,
          displayName: initialName,
          avatarId: 'ace',
          frameId: 'electric',
          bio: 'Playing Ludo, 3D Chess & Snake & Ladder in ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ.',
          referralCode: generateReferralCode(initialName),
          referredBy: null,
          coinBalance: 0,
          wins: 0,
          losses: 0,
          gamesPlayed: 0,
          rushWins: 0,
          snakeWins: 0,
          teamWins: 0,
          capturesTotal: 0,
          streakDays: 0,
          lastClaimDate: null,
          claimedMissions: [],
          unlockedBadges: [],
          status: 'active',
          onlineStatus: 'online',
          preferences: DEFAULT_PREFS,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        try {
          await setDoc(userRef, initialProfile);
        } catch (createErr) {
          if (isAlreadyExistsError(createErr)) {
            const retrySnap = await getDoc(userRef);
            if (retrySnap.exists()) {
              const existingData = retrySnap.data() as UserProfile;
              return {
                ...existingData,
                preferences: { ...DEFAULT_PREFS, ...(existingData.preferences || {}) },
              };
            }
          }
          throw createErr;
        }

        // PII-isolated private contact record (attach mobile if already entered on /login)
        let pendingMobile = '';
        try {
          pendingMobile = normalizeMobile(localStorage.getItem(LOCAL_MOBILE_KEY) || '');
        } catch {
          pendingMobile = '';
        }
        const privPayload: Record<string, unknown> = {
          uid: user.uid,
          updatedAt: serverTimestamp(),
        };
        if (user.email) privPayload.email = user.email;
        if (isValidMobile(pendingMobile)) privPayload.mobileNumber = pendingMobile;
        try {
          await setDoc(doc(db, 'users', user.uid, 'private', 'info'), privPayload, { merge: true });
        } catch (privErr) {
          if (!isAlreadyExistsError(privErr)) {
            console.warn('Could not sync private user info:', privErr);
          }
        }

        // Deterministic welcome notification ID prevents duplicate docs & long-polling retry errors
        try {
          await setDoc(doc(db, 'notifications', `welcome_${user.uid}`), {
            targetUid: user.uid,
            category: 'system',
            title: 'Welcome to ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ',
            body: 'Register bonus & bet milestone rewards are live. Enter Tournament Mode or play Classic games!',
            read: false,
            createdAt: serverTimestamp(),
          });
        } catch (notifErr) {
          const code = (notifErr as { code?: unknown } | null)?.code;
          if (!isAlreadyExistsError(notifErr) && code !== 'permission-denied') {
            console.warn('Could not create welcome notification:', notifErr);
          }
        }

        return { ...initialProfile, createdAt: undefined, updatedAt: undefined };
      };

      try {
        let task = profileInitInFlight.get(user.uid);
        if (!task) {
          task = ensureProfile().finally(() => {
            profileInitInFlight.delete(user.uid);
          });
          profileInitInFlight.set(user.uid, task);
        }
        const resolved = await task;
        if (resolved) setProfile(resolved);
      } catch (err) {
        console.error('Failed to initialize user profile:', err);
      }

      await loadUserCollections(user.uid);
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserCollections]);

  // Live subscription to signed-in user's profile & notifications
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile({ ...data, preferences: { ...DEFAULT_PREFS, ...(data.preferences || {}) } });
        }
      },
      (err) => {
        console.warn('Profile snapshot error:', err.message);
      }
    );

    const notifQ = query(collection(db, 'notifications'), where('targetUid', '==', uid), limit(30));
    const unsubNotifs = onSnapshot(
      notifQ,
      (snap) => {
        setNotifications(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) })));
      },
      (err) => {
        console.warn('Notification snapshot error:', err.message);
      }
    );

    const refQ = query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(30));
    const unsubRefs = onSnapshot(
      refQ,
      (snap) => {
        setReferrals(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, 'id'>) })));
      },
      (err) => {
        console.warn('Referrals snapshot error:', err.message);
      }
    );

    return () => {
      unsubProfile();
      unsubNotifs();
      unsubRefs();
    };
  }, [authReady, firebaseUser]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      soundEngine.coin();
      pushToast('Signed in successfully!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      pushToast(msg.includes('popup-closed') ? 'Sign-in window closed.' : 'Could not complete sign-in.', 'warning');
    }
  }, [pushToast]);

  const signOutUser = useCallback(async () => {
    try {
      const currentMob = mobileNumber;
      if (isValidMobile(currentMob)) {
        fetch('/api/auth/session/release', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mobile: currentMob, sessionId: sessionIdRef.current }),
        }).catch(() => {});
      }
      await signOut(auth);
      try {
        localStorage.removeItem(LOCAL_MOBILE_KEY);
      } catch {
        // ignore
      }
      setMobileNumber('');
      setDemoToken(null);
      setDemoAccountInfo(null);
      pushToast('Signed out.', 'info');
    } catch {
      pushToast('Failed to sign out.', 'error');
    }
  }, [mobileNumber, pushToast]);

  const loginDemoAccount = useCallback(
    async (loginId: string, password: string): Promise<{ ok: boolean; notDemo?: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/demo/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ loginId: loginId.trim(), password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.token || !data?.demoAccount) {
          return {
            ok: false,
            notDemo: Boolean(data?.notDemo),
            error: data?.error || 'Demo login failed.',
          };
        }
        const acc = data.demoAccount as { id: string; loginId: string; displayName: string; balance: number };
        setDemoToken(data.token);
        setDemoAccountInfo(acc);
        setMobileNumber('');
        try {
          localStorage.removeItem(LOCAL_MOBILE_KEY);
        } catch {
          // ignore
        }
        setProfile((prev) => ({
          ...prev,
          uid: acc.id,
          displayName: acc.displayName,
          bio: `Demo Account (${acc.loginId}) · Virtual practice balance only`,
          coinBalance: acc.balance,
        }));
        soundEngine.coin();
        pushToast(`Demo Account active (${acc.loginId}) — Add Fund / Withdraw disabled.`, 'info');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error during demo login.' };
      }
    },
    [pushToast]
  );

  const demoTopUp = useCallback(
    async (rawAmount: number): Promise<boolean> => {
      if (!demoToken || !demoAccountInfo) {
        pushToast('Sirf Admin-generated Demo Account me self top-up allowed hai.', 'warning');
        return false;
      }
      const addAmount = Math.floor(Number(rawAmount) || 0);
      if (addAmount < 1 || addAmount > 1000000) {
        pushToast('Enter between ₹1 and ₹10,00,000 per Demo Top-Up.', 'warning');
        return false;
      }
      try {
        const res = await fetch('/api/demo/balance', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${demoToken}`,
          },
          body: JSON.stringify({ addAmount }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.demoAccount) {
          pushToast(data?.error || 'Could not update Demo balance.', 'error');
          return false;
        }
        const updated = data.demoAccount as { id: string; loginId: string; displayName: string; balance: number };
        setDemoAccountInfo(updated);
        setProfile((prev) => ({ ...prev, coinBalance: updated.balance }));
        setTransactions((prev) => [
          {
            id: `demo_topup_${Date.now()}`,
            uid: updated.id,
            type: 'admin_adjust',
            amount: addAmount,
            label: `Demo Virtual Top-Up (+₹${addAmount})`,
          },
          ...prev,
        ]);
        soundEngine.coin();
        pushToast(`+₹${addAmount} Demo balance added! (Withdrawal not allowed)`, 'success');
        return true;
      } catch {
        pushToast('Network error updating Demo balance.', 'error');
        return false;
      }
    },
    [demoAccountInfo, demoToken, pushToast]
  );

  const saveMobileNumber = useCallback(
    async (rawMobile: string, optionalName?: string): Promise<boolean> => {
      const mobile = normalizeMobile(rawMobile);
      if (!isValidMobile(mobile)) {
        pushToast('Enter a valid 10-digit mobile number starting with 6-9.', 'warning');
        return false;
      }
      setMobileNumber(mobile);
      try {
        localStorage.setItem(LOCAL_MOBILE_KEY, mobile);
      } catch {
        // ignore
      }
      const cleanName = optionalName ? sanitizeText(optionalName, 60) : '';
      if (cleanName) {
        setProfile((prev) => ({ ...prev, displayName: cleanName }));
      }
      if (firebaseUser) {
        try {
          const payload: Record<string, unknown> = {
            uid: firebaseUser.uid,
            mobileNumber: mobile,
            updatedAt: serverTimestamp(),
          };
          if (firebaseUser.email) payload.email = firebaseUser.email;
          await setDoc(doc(db, 'users', firebaseUser.uid, 'private', 'info'), payload, { merge: true });
          if (cleanName) {
            await updateDoc(doc(db, 'users', firebaseUser.uid), {
              displayName: cleanName,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Mobile save cloud warning:', err);
          pushToast('Could not sync mobile number. Please try again.', 'error');
          return false;
        }
      }
      pushToast('Mobile number saved!', 'success');
      return true;
    },
    [firebaseUser, pushToast]
  );

  const registerWithMobilePassword = useCallback(
    async (input: { name: string; mobile: string; email?: string; password: string; inviteCode?: string }): Promise<boolean> => {
      const reward = platformSettings.referralRewardCoins || 250;
      const cleanCode = (input.inviteCode || '').trim().toUpperCase();
      if (!cleanCode || !/^[A-Z0-9]{4,16}$/.test(cleanCode)) {
        pushToast('Invitation Code is mandatory to register (4–16 letters/numbers).', 'warning');
        return false;
      }

      // Require Invitation Code to belong to an existing user OR official default code
      let verifiedExternalInvite = cleanCode === DEFAULT_INVITE_CODE;
      if (!verifiedExternalInvite && !findLocalAccountByReferral(cleanCode)) {
        try {
          const q = query(collection(db, 'users'), where('referralCode', '==', cleanCode), limit(1));
          const snap = await getDocs(q);
          if (!snap.empty) {
            verifiedExternalInvite = true;
          }
        } catch {
          // If Firestore is unavailable/denied for signed-out visitors, local validation handles it below
        }
      }

      const res = await registerLocalAccount({
        ...input,
        inviteCode: cleanCode,
        referralRewardCoins: reward,
        verifiedExternalInvite,
      });
      if (!res.ok || !res.account) {
        pushToast(res.error || 'Could not register account.', 'warning');
        return false;
      }
      const acc = res.account;
      // Persist permanently to server registry & push instant notification (< 1s) to Admin Panel
      try {
        const regRes = await fetch('/api/users/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: acc.uid,
            name: acc.name,
            mobile: acc.mobile,
            email: acc.email || input.email || '',
            inviteCode: cleanCode,
            referralCode: acc.referralCode,
            welcomeBonus: WELCOME_BONUS_COINS,
          }),
        });
        if (regRes.status === 409) {
          const errData = await regRes.json().catch(() => ({}));
          pushToast(
            errData?.error || 'Ye mobile number pehle se registered hai. Kripya Login tab se sign in karein.',
            'warning'
          );
          return false;
        }
      } catch {
        // Keep local registration responsive if offline/unreachable
      }
      // Enforce 1 mobile number = 1 active login session
      try {
        const claimRes = await fetch('/api/auth/session/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mobile: acc.mobile, sessionId: sessionIdRef.current }),
        });
        if (claimRes.status === 409) {
          const claimData = await claimRes.json().catch(() => ({}));
          pushToast(
            claimData?.error || 'Is mobile number se pehle hi login ho chuka hai. 1 number se ek hi baar login allowed hai.',
            'error'
          );
          return false;
        }
      } catch {
        // allow local offline flow if server unreachable
      }
      setDemoToken(null);
      setDemoAccountInfo(null);
      setMobileNumber(acc.mobile);
      try {
        localStorage.setItem(LOCAL_MOBILE_KEY, acc.mobile);
      } catch {
        // ignore
      }
      setProfile((prev) => ({
        ...prev,
        uid: acc.uid,
        displayName: acc.name,
        referralCode: acc.referralCode,
        referredBy: acc.referredBy,
        inviteCount: acc.inviteCount,
        coinBalance: WELCOME_BONUS_COINS,
      }));
      setTransactions((prev) => [
        {
          id: `local_welcome_${Date.now()}`,
          uid: acc.uid,
          type: 'mission_reward',
          amount: WELCOME_BONUS_COINS,
          label: `Welcome Bonus (+₹${WELCOME_BONUS_COINS})`,
        },
        ...prev,
      ]);
      if (res.inviterCredited) {
        pushToast(`Account created! ₹${WELCOME_BONUS_COINS} Welcome Bonus credited. Extra bonuses unlock after betting!`, 'success');
      } else {
        pushToast(`Account registered! ₹${WELCOME_BONUS_COINS} Welcome Bonus added to your wallet.`, 'success');
      }
      try {
        localStorage.setItem('joker_ludo_pending_invite_v1', cleanCode);
      } catch {
        // ignore
      }
      soundEngine.coin();
      return true;
    },
    [platformSettings.referralRewardCoins, pushToast]
  );

  const loginWithMobilePassword = useCallback(
    async (rawMobile: string, password: string): Promise<boolean> => {
      const res = await loginLocalAccount(rawMobile, password);
      if (!res.ok || !res.account) {
        pushToast(res.error || 'Login failed.', 'warning');
        return false;
      }
      const acc = res.account;
      // Enforce 1 mobile number = 1 active login session
      try {
        const claimRes = await fetch('/api/auth/session/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mobile: acc.mobile, sessionId: sessionIdRef.current }),
        });
        if (claimRes.status === 409) {
          const claimData = await claimRes.json().catch(() => ({}));
          pushToast(
            claimData?.error || 'Is mobile number se pehle hi login ho chuka hai. 1 number se ek hi baar login allowed hai — pehle wahan logout karein.',
            'error'
          );
          return false;
        }
      } catch {
        // allow local offline flow if server unreachable
      }
      const pendingBonus = consumePendingInviteBonus(acc.mobile);
      setDemoToken(null);
      setDemoAccountInfo(null);
      setMobileNumber(acc.mobile);
      try {
        localStorage.setItem(LOCAL_MOBILE_KEY, acc.mobile);
      } catch {
        // ignore
      }
      // Sync local referrals belonging to this player's code
      const localRefs = loadLocalReferrals().filter((r) => r.referrerCode === acc.referralCode);
      setReferrals(
        localRefs.map((r) => ({
          id: r.id,
          referrerUid: acc.uid,
          referredUid: r.id,
          referredName: r.referredName,
          referralCode: r.referrerCode,
          status: r.status,
          rewardCoins: r.rewardCoins,
        }))
      );
      setProfile((prev) => ({
        ...prev,
        uid: acc.uid,
        displayName: acc.name,
        referralCode: acc.referralCode,
        referredBy: acc.referredBy,
        inviteCount: Math.max(prev.inviteCount || 0, acc.inviteCount || localRefs.length),
        coinBalance: prev.coinBalance + pendingBonus,
      }));
      if (pendingBonus > 0) {
        soundEngine.coin();
        pushToast(`Welcome back! +₹${pendingBonus} referral bonus added!`, 'success');
      } else {
        pushToast(`Welcome back, ${acc.name}!`, 'success');
      }
      return true;
    },
    [pushToast]
  );

  const resetPasswordByMobile = useCallback(
    async (rawIdentifier: string, verifyName: string, newPassword: string): Promise<boolean> => {
      const res = await resetLocalPassword(rawIdentifier, verifyName, newPassword);
      if (!res.ok) {
        pushToast(res.error || 'Password reset failed.', 'warning');
        return false;
      }
      pushToast('Password reset successfully! Please login now.', 'success');
      return true;
    },
    [pushToast]
  );

  const saveBankDetails = useCallback(
    async (details: Omit<UserBankDetails, 'uid' | 'updatedAt'>): Promise<boolean> => {
      if (isDemoAccount) {
        pushToast('Demo Account me bank details ya withdrawal allowed nahi hai.', 'error');
        return false;
      }
      const accountHolder = sanitizeText(details.accountHolder, 80);
      const bankName = sanitizeText(details.bankName, 80);
      const accountNumber = normalizeAccountNumber(details.accountNumber);
      const ifscCode = normalizeIfsc(details.ifscCode);
      const upiNumber = sanitizeText(details.upiNumber || '', 100);

      if (!isValidAccountHolder(accountHolder)) {
        pushToast('Sahi Account Holder Name daalein (sirf letters, min 3 chars).', 'warning');
        return false;
      }
      if (!isValidBankName(bankName)) {
        pushToast('Sahi Bank Name select ya type karein (min 3 letters).', 'warning');
        return false;
      }
      if (!isValidAccountNumber(accountNumber)) {
        pushToast('Invalid account number! Valid 9–18 digit real bank account number daalein.', 'warning');
        return false;
      }
      if (!isValidIfsc(ifscCode)) {
        pushToast('Invalid IFSC code! Valid 11-character format daalein (e.g. SBIN0001234).', 'warning');
        return false;
      }

      const saved: UserBankDetails = {
        uid: firebaseUser?.uid || profile.uid,
        accountHolder,
        bankName,
        accountNumber,
        ifscCode,
        upiNumber,
      };
      setBankDetails(saved);
      try {
        localStorage.setItem(LOCAL_BANK_KEY, JSON.stringify(saved));
      } catch {
        // ignore
      }

      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid, 'private', 'bank'), {
            ...saved,
            uid: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Bank save cloud warning:', err);
          pushToast('Could not save bank details to cloud.', 'error');
          return false;
        }
      }
      pushToast('Bank details verified & saved securely!', 'success');
      return true;
    },
    [firebaseUser, isDemoAccount, profile.uid, pushToast]
  );

  const submitWithdrawalRequest = useCallback(
    async (rawAmount: number, details: Omit<UserBankDetails, 'uid' | 'updatedAt'>): Promise<boolean> => {
      if (isDemoAccount) {
        pushToast('Demo Account se paisa withdrawal allowed nahi hai.', 'error');
        return false;
      }
      const amount = Math.floor(Number(rawAmount) || 0);
      if (amount < 150) {
        pushToast('Minimum withdrawal amount is ₹150.', 'warning');
        return false;
      }
      if (amount > profile.coinBalance) {
        pushToast('Insufficient wallet balance for this withdrawal.', 'error');
        return false;
      }
      const bankOk = await saveBankDetails(details);
      if (!bankOk) return false;

      const cleanAcct = normalizeAccountNumber(details.accountNumber);
      const cleanIfsc = normalizeIfsc(details.ifscCode);
      const cleanHolder = sanitizeText(details.accountHolder, 80);
      const cleanBank = sanitizeText(details.bankName, 80);
      const cleanUpi = sanitizeText(details.upiNumber || '', 100);

      soundEngine.coin();

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', firebaseUser.uid), {
            coinBalance: increment(-amount),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(collection(db, 'users', firebaseUser.uid, 'transactions')), {
            uid: firebaseUser.uid,
            type: 'withdrawal',
            amount: -amount,
            label: `Withdrawal to ${cleanBank} (${cleanAcct.slice(-4)})`,
            createdAt: serverTimestamp(),
          });
          batch.set(doc(collection(db, 'withdrawalRequests')), {
            uid: firebaseUser.uid,
            playerName: sanitizeText(profile.displayName, 60) || 'Player',
            mobileNumber: mobileNumber || '',
            amount,
            accountHolder: cleanHolder,
            bankName: cleanBank,
            accountNumber: cleanAcct,
            ifscCode: cleanIfsc,
            upiNumber: cleanUpi,
            status: 'pending',
            adminNote: '',
            reviewedBy: null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          await loadUserCollections(firebaseUser.uid);
          pushToast(`Withdrawal request of ₹${amount} submitted for host review!`, 'success');
          return true;
        } catch (err) {
          console.warn('Withdrawal request failed:', err);
          pushToast('Could not submit withdrawal request. Try again.', 'error');
          return false;
        }
      }

      // Local mode fallback
      const localReq: WithdrawalRequest = {
        id: `local_wd_${Date.now()}`,
        uid: profile.uid,
        playerName: profile.displayName,
        mobileNumber,
        amount,
        accountHolder: cleanHolder,
        bankName: cleanBank,
        accountNumber: cleanAcct,
        ifscCode: cleanIfsc,
        upiNumber: cleanUpi,
        status: 'pending',
        adminNote: '',
        reviewedBy: null,
      };
      setProfile((prev) => ({ ...prev, coinBalance: Math.max(0, prev.coinBalance - amount) }));
      setWithdrawalRequests((prev) => {
        const next = [localReq, ...prev];
        try {
          localStorage.setItem(LOCAL_WITHDRAWALS_KEY, JSON.stringify(next.slice(0, 30)));
        } catch {
          // ignore
        }
        return next;
      });
      setTransactions((prev) => [
        {
          id: `local_tx_${Date.now()}`,
          uid: profile.uid,
          type: 'withdrawal',
          amount: -amount,
          label: `Withdrawal to ${cleanBank} (${cleanAcct.slice(-4)})`,
        },
        ...prev,
      ]);
      pushToast(`Withdrawal request of ₹${amount} submitted! Pending admin approval.`, 'success');
      return true;
    },
    [firebaseUser, isDemoAccount, loadUserCollections, mobileNumber, profile.coinBalance, profile.displayName, profile.uid, pushToast, saveBankDetails]
  );

  const updateProfileFields = useCallback(
    async (fields: Partial<Pick<UserProfile, 'displayName' | 'avatarId' | 'frameId' | 'bio'>>) => {
      const clean: Partial<UserProfile> = {};
      if (fields.displayName !== undefined) clean.displayName = sanitizeText(fields.displayName, 60) || 'Player';
      if (fields.avatarId !== undefined) clean.avatarId = fields.avatarId.slice(0, 32);
      if (fields.frameId !== undefined) clean.frameId = fields.frameId.slice(0, 32);
      if (fields.bio !== undefined) clean.bio = sanitizeText(fields.bio, 200);

      setProfile((prev) => ({ ...prev, ...clean }));

      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            ...clean,
            updatedAt: serverTimestamp(),
          });
          pushToast('Profile saved.', 'success');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      } else {
        pushToast('Profile updated locally.', 'success');
      }
    },
    [firebaseUser, pushToast]
  );

  const updatePreferences = useCallback(
    async (prefs: Partial<UserPreferences>) => {
      const merged = { ...profile.preferences, ...prefs };
      setProfile((prev) => ({ ...prev, preferences: merged }));
      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            preferences: merged,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
    },
    [firebaseUser, profile.preferences]
  );

  const claimDailyReward = useCallback(async (): Promise<boolean> => {
    pushToast('Daily Login Bonus band kar diya gaya hai. Kisi bhi user ko login bonus nahi milega.', 'info');
    return false;
  }, [pushToast]);

  const claimMissionReward = useCallback(
    async (missionId: string): Promise<boolean> => {
      const mission = DAILY_MISSIONS.find((m) => m.id === missionId);
      if (!mission) return false;
      if (profile.claimedMissions.includes(missionId)) return false;
      const progress = profile[mission.metric] || 0;
      if (progress < mission.target) {
        pushToast('Complete the mission goal first.', 'warning');
        return false;
      }

      soundEngine.coin();
      const updatedClaimed = [...profile.claimedMissions, missionId];

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', firebaseUser.uid), {
            coinBalance: increment(mission.rewardCoins),
            claimedMissions: updatedClaimed,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(collection(db, 'users', firebaseUser.uid, 'transactions')), {
            uid: firebaseUser.uid,
            type: 'mission_reward',
            amount: mission.rewardCoins,
            label: `Mission: ${mission.title}`,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
          await loadUserCollections(firebaseUser.uid);
          pushToast(`Mission reward: +₹${mission.rewardCoins}!`, 'success');
          return true;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
        }
      }

      setProfile((prev) => ({
        ...prev,
        coinBalance: prev.coinBalance + mission.rewardCoins,
        claimedMissions: updatedClaimed,
      }));
      setTransactions((prev) => [
        {
          id: `local_msn_${Date.now()}`,
          uid: profile.uid,
          type: 'mission_reward',
          amount: mission.rewardCoins,
          label: `Mission: ${mission.title}`,
        },
        ...prev,
      ]);
      pushToast(`Mission reward: +₹${mission.rewardCoins}!`, 'success');
      return true;
    },
    [firebaseUser, loadUserCollections, profile, pushToast]
  );

  const claimableReferralBonuses = useMemo(() => {
    const claimedSet = new Set(profile.claimedMissions || []);
    return referrals.filter((r) => r.status === 'completed' && !claimedSet.has(`invite_claim_${r.id}`));
  }, [profile.claimedMissions, referrals]);

  const claimInvitationBonus = useCallback(
    async (refId: string): Promise<boolean> => {
      const target = referrals.find((r) => r.id === refId && r.status === 'completed');
      if (!target) {
        pushToast('This invitation bonus is not ready to claim yet.', 'warning');
        return false;
      }
      const claimKey = `invite_claim_${refId}`;
      if ((profile.claimedMissions || []).includes(claimKey)) {
        pushToast('Invitation bonus already claimed.', 'info');
        return false;
      }
      const bonus = Math.max(1, Math.floor(target.rewardCoins || 70));
      const nextClaimed = [...(profile.claimedMissions || []), claimKey];
      soundEngine.coin();

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', firebaseUser.uid), {
            coinBalance: increment(bonus),
            claimedMissions: nextClaimed,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(collection(db, 'users', firebaseUser.uid, 'transactions')), {
            uid: firebaseUser.uid,
            type: 'referral_bonus',
            amount: bonus,
            label: `Invitation Bonus: ${target.referredName} (₹200+ Deposit)`,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
          await loadUserCollections(firebaseUser.uid);
          pushToast(`+₹${bonus} Invitation Bonus added to your balance!`, 'success');
          return true;
        } catch (err) {
          console.warn('Invitation bonus claim error:', err);
          pushToast('Could not claim invitation bonus. Please try again.', 'error');
          return false;
        }
      }

      markLocalReferralClaimed(refId);
      setProfile((prev) => ({
        ...prev,
        coinBalance: prev.coinBalance + bonus,
        claimedMissions: nextClaimed,
      }));
      setTransactions((prev) => [
        {
          id: `local_inv_${Date.now()}`,
          uid: profile.uid,
          type: 'referral_bonus',
          amount: bonus,
          label: `Invitation Bonus: ${target.referredName} (₹200+ Deposit)`,
        },
        ...prev,
      ]);
      pushToast(`+₹${bonus} Invitation Bonus added to your balance!`, 'success');
      return true;
    },
    [firebaseUser, loadUserCollections, profile.claimedMissions, profile.uid, pushToast, referrals]
  );

  const redeemPromoCode = useCallback(
    async (rawCode: string): Promise<boolean> => {
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (code.length < 3 || code.length > 24) {
        pushToast('Enter a valid gift code.', 'warning');
        return false;
      }
      const pool = platformSettings.redeemCodes || [];
      const found = pool.find((item) => item.code.toUpperCase() === code && item.active);
      if (!found) {
        pushToast('Invalid or expired gift code.', 'error');
        return false;
      }
      const already = profile.redeemedCodes || [];
      if (already.includes(code)) {
        pushToast('You have already claimed this gift code.', 'warning');
        return false;
      }
      const reward = Math.max(1, Math.min(100000, Math.floor(found.coins)));
      const nextRedeemed = [...already, code];
      soundEngine.coin();

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', firebaseUser.uid), {
            coinBalance: increment(reward),
            redeemedCodes: nextRedeemed,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(collection(db, 'users', firebaseUser.uid, 'transactions')), {
            uid: firebaseUser.uid,
            type: 'redeem_code',
            amount: reward,
            label: `Gift Code: ${code}`,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
          await loadUserCollections(firebaseUser.uid);
          pushToast(`Gift Code ${code} claimed! +₹${reward} added to your balance!`, 'success');
          return true;
        } catch (err) {
          console.warn('Gift code cloud error:', err);
          pushToast('Could not claim gift code. Please try again.', 'error');
          return false;
        }
      }

      setProfile((prev) => ({
        ...prev,
        coinBalance: prev.coinBalance + reward,
        redeemedCodes: nextRedeemed,
      }));
      setTransactions((prev) => [
        {
          id: `local_rc_${Date.now()}`,
          uid: profile.uid,
          type: 'redeem_code',
          amount: reward,
          label: `Gift Code: ${code}`,
        },
        ...prev,
      ]);
      pushToast(`Gift Code ${code} claimed! +₹${reward} added to your balance!`, 'success');
      return true;
    },
    [firebaseUser, loadUserCollections, platformSettings.redeemCodes, profile.redeemedCodes, profile.uid, pushToast]
  );

  const hasAddedFund = useMemo(
    () =>
      transactions.some((t) => t.type === 'coin_bundle' && t.amount > 0) ||
      coinRequests.some((r) => r.status === 'approved' && r.amountInr > 0),
    [coinRequests, transactions]
  );

  const tournamentUnlockKey = `joker_ludo_tournament_unlocked_v1_${profile.uid || mobileNumber || 'guest'}`;
  const hasUnlockedTournament = useMemo(() => {
    if (isDemoAccount) return true;
    let persisted = false;
    try {
      persisted = window.localStorage.getItem(tournamentUnlockKey) === '1';
    } catch {
      persisted = false;
    }
    if (persisted) return true;
    return (
      transactions.some((t) => t.type === 'coin_bundle' && t.amount > 0) ||
      coinRequests.some((r) => r.status === 'approved' && r.amountInr > 0)
    );
  }, [coinRequests, isDemoAccount, tournamentUnlockKey, transactions]);

  useEffect(() => {
    const qualified =
      transactions.some((t) => t.type === 'coin_bundle' && t.amount > 0) ||
      coinRequests.some((r) => r.status === 'approved' && r.amountInr > 0);
    if (qualified) {
      try {
        window.localStorage.setItem(tournamentUnlockKey, '1');
      } catch {
        // ignore storage errors
      }
    }
  }, [coinRequests, tournamentUnlockKey, transactions]);

  const placeBetCoins = useCallback(
    async (rawAmount: number, label: string): Promise<boolean> => {
      const amount = Math.floor(Number(rawAmount) || 0);
      if (profile.coinBalance < 1) {
        pushToast('Insufficient balance. Please add fund to play.', 'error');
        return false;
      }
      const minBet = profile.coinBalance < 20 ? 1 : 20;
      if (amount < minBet) {
        pushToast(
          minBet === 1
            ? 'Minimum bet is ₹1 when balance is under ₹20.'
            : 'Minimum bet is ₹20 when balance is ₹20 or more.',
          'warning'
        );
        return false;
      }
      if (profile.coinBalance < amount) {
        pushToast('Not enough balance for this bet.', 'error');
        return false;
      }
      soundEngine.coin();
      const safeLabel = sanitizeText(label || 'Tournament Entry Bet', 100);
      const nextBetVol = totalBetCoins + amount;
      const newlyUnlocked = BET_BADGES.filter(
        (b) => nextBetVol >= b.targetBet && !profile.unlockedBadges.includes(b.id)
      );
      const isFirstBetEver = totalBetCoins === 0;
      const firstBetBonus = isFirstBetEver ? 5 : 0;
      const bonusCoins = newlyUnlocked.reduce((sum, b) => sum + b.rewardCoins, 0) + firstBetBonus;
      const nextBadges =
        newlyUnlocked.length > 0
          ? [...profile.unlockedBadges, ...newlyUnlocked.map((b) => b.id)]
          : profile.unlockedBadges;

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          const userUpdate: Record<string, unknown> = {
            coinBalance: increment(-amount + bonusCoins),
            updatedAt: serverTimestamp(),
          };
          if (newlyUnlocked.length > 0) {
            userUpdate.unlockedBadges = nextBadges;
          }
          batch.update(doc(db, 'users', firebaseUser.uid), userUpdate);
          batch.set(doc(collection(db, 'users', firebaseUser.uid, 'transactions')), {
            uid: firebaseUser.uid,
            type: 'entry_fee',
            amount: -amount,
            label: safeLabel,
            createdAt: serverTimestamp(),
          });
          if (firstBetBonus > 0) {
            batch.set(doc(collection(db, 'users', firebaseUser.uid, 'transactions')), {
              uid: firebaseUser.uid,
              type: 'mission_reward',
              amount: firstBetBonus,
              label: `First Bet Bonus (+₹${firstBetBonus})`,
              createdAt: serverTimestamp(),
            });
          }
          newlyUnlocked.forEach((b) => {
            batch.set(doc(collection(db, 'users', firebaseUser.uid, 'transactions')), {
              uid: firebaseUser.uid,
              type: 'mission_reward',
              amount: b.rewardCoins,
              label: `Bet Bonus Badge: ${b.name}`,
              createdAt: serverTimestamp(),
            });
          });
          await batch.commit();
          setTotalBetCoins(nextBetVol);
          try {
            localStorage.setItem(LOCAL_BET_VOL_KEY, String(nextBetVol));
          } catch {
            // ignore
          }
          if (newlyUnlocked.length > 0) {
            setPendingBadgeUnlock(newlyUnlocked[0].id);
            pushToast(`Bet Bonus Unlocked: ${newlyUnlocked[0].name}! +₹${bonusCoins}!`, 'success');
          } else if (firstBetBonus > 0) {
            pushToast(`First Bet Bonus credited: +₹${firstBetBonus}!`, 'success');
          }
          await loadUserCollections(firebaseUser.uid);
          return true;
        } catch (err) {
          console.warn('Bet deduction cloud error:', err);
          pushToast('Could not lock bet amount. Please try again.', 'error');
          return false;
        }
      }

      setTotalBetCoins(nextBetVol);
      try {
        localStorage.setItem(LOCAL_BET_VOL_KEY, String(nextBetVol));
      } catch {
        // ignore
      }
      setProfile((prev) => ({
        ...prev,
        coinBalance: Math.max(0, prev.coinBalance - amount) + bonusCoins,
        unlockedBadges: nextBadges,
      }));
      setTransactions((prev) => [
        ...(firstBetBonus > 0
          ? [{
              id: `local_firstbet_${Date.now()}`,
              uid: profile.uid,
              type: 'mission_reward' as const,
              amount: firstBetBonus,
              label: `First Bet Bonus (+₹${firstBetBonus})`,
            }]
          : []),
        ...newlyUnlocked.map((b, i) => ({
          id: `local_betbadge_${Date.now()}_${i}`,
          uid: profile.uid,
          type: 'mission_reward' as const,
          amount: b.rewardCoins,
          label: `Bet Bonus Badge: ${b.name}`,
        })),
        { id: `local_bet_${Date.now()}`, uid: profile.uid, type: 'entry_fee' as const, amount: -amount, label: safeLabel },
        ...prev,
      ]);
      if (newlyUnlocked.length > 0) {
        setPendingBadgeUnlock(newlyUnlocked[0].id);
        pushToast(`Bet Bonus Unlocked: ${newlyUnlocked[0].name}! +₹${bonusCoins}!`, 'success');
      } else if (firstBetBonus > 0) {
        pushToast(`First Bet Bonus credited: +₹${firstBetBonus}!`, 'success');
      }
      return true;
    },
    [firebaseUser, hasAddedFund, loadUserCollections, profile.coinBalance, profile.uid, profile.unlockedBadges, pushToast, totalBetCoins]
  );

  const recordMatchOutcome = useCallback(
    async (input: MatchOutcomeInput) => {
      const modeCfg = platformSettings.modes[input.mode];
      const coinsDelta =
        input.potRewardOverride !== undefined
          ? input.outcome === 'win'
            ? Math.max(0, Math.floor(input.potRewardOverride))
            : 0
          : input.outcome === 'win'
          ? Math.min(500, modeCfg.rewardCoins)
          : input.outcome === 'loss'
          ? 20
          : 40;

      const nextWins = profile.wins + (input.outcome === 'win' ? 1 : 0);
      const nextLosses = profile.losses + (input.outcome === 'loss' ? 1 : 0);
      const nextGames = profile.gamesPlayed + 1;
      const nextRushWins = profile.rushWins + (input.outcome === 'win' && input.mode === 'tournament' ? 1 : 0);
      const nextSnakeWins = profile.snakeWins + (input.outcome === 'win' && input.mode === 'snake-ladder' ? 1 : 0);
      const nextTeamWins = profile.teamWins + (input.outcome === 'win' && input.mode === 'team' ? 1 : 0);
      const nextCaptures = profile.capturesTotal + input.captures;

      const newBadges: string[] = [];
      const checkBadge = (id: string, cond: boolean) => {
        if (cond && !profile.unlockedBadges.includes(id)) newBadges.push(id);
      };
      checkBadge('first_win', nextWins >= 1);
      checkBadge('speed_demon', nextRushWins >= 1);
      checkBadge('ladder_king', nextSnakeWins >= 1);
      checkBadge('team_captain', nextTeamWins >= 1);
      checkBadge('sharp_shooter', nextCaptures >= 5);
      checkBadge('royale_veteran', nextGames >= 10);

      const mergedBadges = [...profile.unlockedBadges, ...newBadges];
      const safeReplay = input.replay.slice(-60);

      if (newBadges.length > 0) {
        setPendingBadgeUnlock(newBadges[0]);
      }

      if (firebaseUser) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', firebaseUser.uid), {
            coinBalance: increment(coinsDelta),
            wins: nextWins,
            losses: nextLosses,
            gamesPlayed: nextGames,
            rushWins: nextRushWins,
            snakeWins: nextSnakeWins,
            teamWins: nextTeamWins,
            capturesTotal: nextCaptures,
            unlockedBadges: mergedBadges,
            updatedAt: serverTimestamp(),
          });
          const matchRef = doc(collection(db, 'matches'));
          batch.set(matchRef, {
            ownerUid: firebaseUser.uid,
            mode: input.mode,
            theme: input.theme,
            outcome: input.outcome,
            winnerName: sanitizeText(input.winnerName, 60) || 'Player',
            playerNames: input.playerNames.slice(0, 4).map((p) => sanitizeText(p, 40)),
            coinsDelta,
            captures: input.captures,
            trapsTriggered: input.trapsTriggered,
            durationSec: Math.max(1, Math.round(input.durationSec)),
            replay: safeReplay,
            createdAt: serverTimestamp(),
          });
          if (coinsDelta > 0) {
            batch.set(doc(collection(db, 'users', firebaseUser.uid, 'transactions')), {
              uid: firebaseUser.uid,
              type: 'match_reward',
              amount: coinsDelta,
              label: `${modeCfg.name} (${input.outcome === 'win' ? 'Victory' : 'Participation'})`,
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
          await loadUserCollections(firebaseUser.uid);
        } catch (err) {
          console.warn('Match record cloud save failed:', err);
        }
      } else {
        setProfile((prev) => ({
          ...prev,
          coinBalance: prev.coinBalance + coinsDelta,
          wins: nextWins,
          losses: nextLosses,
          gamesPlayed: nextGames,
          rushWins: nextRushWins,
          snakeWins: nextSnakeWins,
          teamWins: nextTeamWins,
          capturesTotal: nextCaptures,
          unlockedBadges: mergedBadges,
        }));
        setMatches((prev) => [
          {
            id: `local_${Date.now()}`,
            ownerUid: profile.uid,
            mode: input.mode,
            theme: input.theme,
            outcome: input.outcome,
            winnerName: input.winnerName,
            playerNames: input.playerNames,
            coinsDelta,
            captures: input.captures,
            trapsTriggered: input.trapsTriggered,
            durationSec: input.durationSec,
            replay: safeReplay,
          },
          ...prev,
        ]);
      }

      if (newBadges.length > 0) {
        const badgeName = BADGES.find((b) => b.id === newBadges[0])?.name || 'New Badge';
        pushToast(`Badge Unlocked: ${badgeName}!`, 'success');
      }
      return { coinsDelta, unlockedBadges: newBadges };
    },
    [firebaseUser, loadUserCollections, platformSettings.modes, profile, pushToast]
  );

  const applyReferralCode = useCallback(
    async (rawCode: string): Promise<boolean> => {
      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9]{4,16}$/.test(code)) {
        pushToast('Enter a valid 4-16 character Invitation Code.', 'warning');
        return false;
      }
      if (code === profile.referralCode) {
        pushToast('You cannot apply your own Invitation Code.', 'warning');
        return false;
      }
      if (!firebaseUser) {
        const localRes = creditLocalReferral(
          code,
          profile.displayName,
          mobileNumber,
          platformSettings.referralRewardCoins
        );
        if (localRes.credited) {
          setProfile((prev) => ({ ...prev, referredBy: code }));
          pushToast('Invitation Code linked! When you add ₹200+, your friend gets a ₹70 bonus popup to claim.', 'success');
          soundEngine.coin();
          return true;
        }
        pushToast('Yeh Invitation Code kisi user ka nahi hai.', 'warning');
        return false;
      }
      try {
        const q = query(collection(db, 'users'), where('referralCode', '==', code), limit(1));
        const snap = await getDocs(q);
        if (snap.empty) {
          pushToast('Yeh Invitation Code kisi user ka nahi hai.', 'error');
          return false;
        }
        const referrer = snap.docs[0].data() as UserProfile;
        await addDoc(collection(db, 'referrals'), {
          referrerUid: referrer.uid,
          referredUid: firebaseUser.uid,
          referredName: profile.displayName,
          referralCode: code,
          status: 'pending',
          rewardCoins: 70,
          createdAt: serverTimestamp(),
        });
        pushToast(`Invitation linked to ${referrer.displayName}! Add ₹200+ so they can claim their ₹70 bonus.`, 'success');
        await loadUserCollections(firebaseUser.uid);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'referrals');
      }
    },
    [firebaseUser, loadUserCollections, mobileNumber, profile.displayName, profile.referralCode, pushToast]
  );

  const submitCoinRequest = useCallback(
    async (bundleId: string, rawRef: string, customAmountInr?: number): Promise<boolean> => {
      if (isDemoAccount) {
        pushToast('Demo Account me real Add Fund request allowed nahi hai. Demo Top-Up use karein.', 'warning');
        return false;
      }
      const refId = rawRef.trim().replace(/[^a-zA-Z0-9_-]/g, '');
      if (refId.length < 4 || refId.length > 40) {
        pushToast('Enter a valid UTR / reference ID (4-40 alphanumeric chars).', 'warning');
        return false;
      }
      let targetBundle = platformSettings.coinBundles.find((b) => b.id === bundleId);
      let finalAmountInr = targetBundle?.priceInr || 0;
      let finalCoins = finalAmountInr;
      let finalLabel = targetBundle ? `${targetBundle.label}` : '';
      let finalBundleId = targetBundle?.id || 'custom';

      if (bundleId === 'custom' || (customAmountInr && customAmountInr > 0)) {
        const amt = Math.floor(Number(customAmountInr) || 0);
        if (amt < 200 || amt > 100000) {
          pushToast('Minimum Add Fund amount is ₹200 (max ₹1,00,000).', 'warning');
          return false;
        }
        finalAmountInr = amt;
        finalCoins = amt;
        finalLabel = `Custom ₹${amt}`;
        finalBundleId = 'custom';
      } else if (!targetBundle) {
        pushToast('Select a valid pack (min ₹200) or enter a custom amount.', 'warning');
        return false;
      } else if (targetBundle.priceInr < 200) {
        pushToast('Minimum Add Fund amount is ₹200.', 'warning');
        return false;
      }

      if (coinRequests.some((r) => r.referenceId.toLowerCase() === refId.toLowerCase())) {
        pushToast('This UTR / reference ID has already been submitted.', 'error');
        return false;
      }

      if (!firebaseUser) {
        const localReq: CoinRequest = {
          id: `local_cr_${Date.now()}`,
          uid: profile.uid,
          playerName: profile.displayName,
          bundleId: finalBundleId,
          bundleLabel: finalLabel,
          coins: finalCoins,
          amountInr: finalAmountInr,
          referenceId: refId,
          status: 'pending',
          adminNote: '',
          reviewedBy: null,
        };
        setCoinRequests((prev) => [localReq, ...prev]);
        pushToast('UTR submitted! Pending verification to add wallet balance.', 'success');
        soundEngine.coin();
        return true;
      }
      try {
        await addDoc(collection(db, 'coinRequests'), {
          uid: firebaseUser.uid,
          playerName: profile.displayName,
          bundleId: finalBundleId,
          bundleLabel: finalLabel,
          coins: finalCoins,
          amountInr: finalAmountInr,
          referenceId: refId,
          status: 'pending',
          adminNote: '',
          reviewedBy: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast('UTR submitted! Pending host verification to credit Current Balance.', 'success');
        await loadUserCollections(firebaseUser.uid);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'coinRequests');
      }
    },
    [coinRequests, firebaseUser, isDemoAccount, loadUserCollections, platformSettings.coinBundles, profile.displayName, pushToast]
  );

  const submitSupportTicket = useCallback(
    async (subject: string, category: SupportTicket['category'], message: string): Promise<boolean> => {
      const s = sanitizeText(subject, 120);
      const m = sanitizeText(message, 1000);
      if (s.length < 3 || m.length < 5) {
        pushToast('Please provide a clear subject and message.', 'warning');
        return false;
      }
      if (!firebaseUser) {
        const localTicket: SupportTicket = {
          id: `local_tk_${Date.now()}`,
          uid: profile.uid,
          playerName: profile.displayName,
          subject: s,
          category,
          message: m,
          status: 'open',
          adminReply: '',
        };
        setSupportTickets((prev) => [localTicket, ...prev]);
        pushToast('Support ticket submitted!', 'success');
        return true;
      }
      try {
        await addDoc(collection(db, 'supportTickets'), {
          uid: firebaseUser.uid,
          playerName: profile.displayName,
          subject: s,
          category,
          message: m,
          status: 'open',
          adminReply: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast('Support ticket submitted!', 'success');
        await loadUserCollections(firebaseUser.uid);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'supportTickets');
      }
    },
    [firebaseUser, loadUserCollections, profile.displayName, pushToast]
  );

  const markNotificationRead = useCallback(async (notifId: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
    if (firebaseUser) {
      try {
        await updateDoc(doc(db, 'notifications', notifId), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
      }
    }
  }, [firebaseUser]);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (firebaseUser && unread.length > 0) {
      const batch = writeBatch(db);
      unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true }));
      await batch.commit();
      pushToast('All notifications marked read.', 'info');
    }
  }, [firebaseUser, notifications, pushToast]);

  // --- Admin Helpers ---
  const logAdminAudit = useCallback(
    async (action: string, section: string, summary: string) => {
      if (!firebaseUser || !isAdmin) return;
      try {
        await addDoc(collection(db, 'auditLogs'), {
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email || 'admin',
          action: sanitizeText(action, 80),
          section: sanitizeText(section, 60),
          summary: sanitizeText(summary, 300),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Audit log write failed:', err);
      }
    },
    [firebaseUser, isAdmin]
  );

  const savePlatformSettings = useCallback(
    async (partial: Partial<PlatformSettings>, section: string, summary: string): Promise<boolean> => {
      if (!firebaseUser || !isAdmin) {
        pushToast('Admin authorization required.', 'error');
        return false;
      }
      const next = mergeSettings({ ...platformSettings, ...partial });
      const payload = {
        appName: sanitizeText(next.appName, 60),
        announcement: sanitizeText(next.announcement, 300),
        maintenanceMode: Boolean(next.maintenanceMode),
        qrCodeUrl: sanitizeText(next.qrCodeUrl, 500),
        qrLabel: sanitizeText(next.qrLabel, 120),
        upiId: sanitizeText(next.upiId, 100),
        upiPayeeName: sanitizeText(next.upiPayeeName, 100),
        upiNoteTemplate: sanitizeText(next.upiNoteTemplate, 120),
        paymentInstructions: sanitizeText(next.paymentInstructions, 800),
        paymentsEnabled: Boolean(next.paymentsEnabled),
        minBundleInr: Math.max(0, Number(next.minBundleInr) || 0),
        maxBundleInr: Math.max(0, Number(next.maxBundleInr) || 0),
        referralRewardCoins: Math.max(0, Number(next.referralRewardCoins) || 0),
        dailyLoginBaseCoins: Math.max(0, Number(next.dailyLoginBaseCoins) || 0),
        defaultBotDifficulty: next.defaultBotDifficulty,
        botThinkingMs: Math.min(3000, Math.max(200, Number(next.botThinkingMs) || 750)),
        modes: next.modes,
        trapConfig: next.trapConfig,
        coinBundles: next.coinBundles.slice(0, 20),
        redeemCodes: (next.redeemCodes || []).slice(0, 50),
        updatedBy: sanitizeText(firebaseUser.email || 'admin', 120),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'platformSettings', 'public'), payload);
        await logAdminAudit('settings_update', section, summary);
        pushToast(`Saved ${section} — synced live to Player Website!`, 'success');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'platformSettings/public');
      }
    },
    [firebaseUser, isAdmin, logAdminAudit, platformSettings, pushToast]
  );

  const fetchAllUsersForAdmin = useCallback(async () => {
    try {
      if (!firebaseUser) return [];
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      return snap.docs.map((d) => d.data() as UserProfile);
    } catch {
      return [];
    }
  }, [firebaseUser]);

  const fetchLeaderboard = useCallback(async () => {
    if (!firebaseUser) return [profile];
    try {
      const snap = await getDocs(query(collection(db, 'users'), orderBy('wins', 'desc'), limit(30)));
      return snap.docs.map((d) => d.data() as UserProfile);
    } catch {
      const snap = await getDocs(query(collection(db, 'users'), limit(30)));
      return snap.docs.map((d) => d.data() as UserProfile).sort((a, b) => b.wins - a.wins);
    }
  }, [firebaseUser, profile]);

  const fetchAllCoinRequestsForAdmin = useCallback(async () => {
    const snap = await getDocs(query(collection(db, 'coinRequests'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoinRequest, 'id'>) }));
  }, []);

  const fetchAllTicketsForAdmin = useCallback(async () => {
    const snap = await getDocs(query(collection(db, 'supportTickets'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }));
  }, []);

  const fetchAllAdminsForAdmin = useCallback(async () => {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => d.data() as AdminMember);
  }, []);

  const fetchAuditLogsForAdmin = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100)));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) }));
    } catch {
      const snap = await getDocs(query(collection(db, 'auditLogs'), limit(100)));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) }));
    }
  }, []);

  const adminAdjustUserCoins = useCallback(
    async (targetUid: string, targetName: string, delta: number, reason: string) => {
      if (!firebaseUser || !isAdmin) return false;
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', targetUid), {
        coinBalance: increment(delta),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(collection(db, 'users', targetUid, 'transactions')), {
        uid: targetUid,
        type: 'admin_adjust',
        amount: delta,
        label: sanitizeText(reason || 'Admin coin adjustment', 120),
        createdAt: serverTimestamp(),
      });
      batch.set(doc(collection(db, 'notifications')), {
        targetUid,
        category: 'wallet',
        title: delta >= 0 ? 'Virtual Coins Credited' : 'Virtual Coins Adjusted',
        body: `${delta >= 0 ? '+' : ''}${delta} coins: ${sanitizeText(reason, 200)}`,
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await logAdminAudit('coin_adjust', 'users', `Adjusted ${targetName} by ${delta >= 0 ? '+' : ''}${delta} coins (${reason})`);
      pushToast(`Adjusted ${targetName} by ${delta >= 0 ? '+' : ''}${delta} coins.`, 'success');
      return true;
    },
    [firebaseUser, isAdmin, logAdminAudit, pushToast]
  );

  const adminToggleUserStatus = useCallback(
    async (targetUid: string, targetName: string, status: 'active' | 'suspended') => {
      if (!firebaseUser || !isAdmin) return false;
      await updateDoc(doc(db, 'users', targetUid), { status, updatedAt: serverTimestamp() });
      await logAdminAudit('user_status', 'users', `Set ${targetName} account status to ${status}`);
      pushToast(`${targetName} marked ${status}.`, 'info');
      return true;
    },
    [firebaseUser, isAdmin, logAdminAudit, pushToast]
  );

  const adminReviewCoinRequest = useCallback(
    async (req: CoinRequest, decision: 'approved' | 'rejected', note: string) => {
      if (!firebaseUser || !isAdmin) return false;
      const batch = writeBatch(db);
      batch.update(doc(db, 'coinRequests', req.id), {
        status: decision,
        adminNote: sanitizeText(note, 240),
        reviewedBy: sanitizeText(firebaseUser.email || 'admin', 120),
        updatedAt: serverTimestamp(),
      });
      if (decision === 'approved') {
        batch.update(doc(db, 'users', req.uid), {
          coinBalance: increment(req.coins),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(collection(db, 'users', req.uid, 'transactions')), {
          uid: req.uid,
          type: 'coin_bundle',
          amount: req.coins,
          label: `${req.bundleLabel} (${req.referenceId})`,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(collection(db, 'notifications')), {
        targetUid: req.uid,
        category: 'wallet',
        title:
          decision === 'approved'
            ? req.amountInr >= 300
              ? 'Add Fund Approved · Tournament Unlocked!'
              : 'Add Fund Approved'
            : 'Add Fund Rejected',
        body:
          decision === 'approved'
            ? req.amountInr >= 300
              ? `+₹${req.coins} added for ref ${req.referenceId}. Your Tournament Mode is now permanently unlocked!`
              : `+₹${req.coins} added to your current balance for ref ${req.referenceId}.`
            : `Ref ${req.referenceId} could not be verified. ${sanitizeText(note, 160)}`,
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      // Auto-complete pending invitation referral when invited player completes ₹200+ Add Fund
      if (decision === 'approved' && req.amountInr >= 200) {
        try {
          const refQ = query(
            collection(db, 'referrals'),
            where('referredUid', '==', req.uid),
            where('status', '==', 'pending'),
            limit(5)
          );
          const refSnap = await getDocs(refQ);
          if (!refSnap.empty) {
            const refBatch = writeBatch(db);
            refSnap.docs.forEach((d) => {
              const rData = d.data() as Omit<ReferralRecord, 'id'>;
              refBatch.update(doc(db, 'referrals', d.id), {
                status: 'completed',
                rewardCoins: 70,
              });
              refBatch.set(doc(collection(db, 'notifications')), {
                targetUid: rData.referrerUid,
                category: 'reward',
                title: 'Invitation Completed! Claim ₹70 Bonus',
                body: `${req.playerName} added ₹${req.amountInr}! Open the popup or Rewards → Invitation to claim your ₹70 bonus.`,
                read: false,
                createdAt: serverTimestamp(),
              });
            });
            await refBatch.commit();
          }
        } catch (err) {
          console.warn('Auto referral completion check failed:', err);
        }
        if (mobileNumber) {
          completeLocalReferralOnDeposit(mobileNumber, req.amountInr, 70);
        }
      }

      await logAdminAudit(`coin_${decision}`, 'coins', `${decision} ₹${req.coins} for ${req.playerName} (${req.referenceId})`);
      pushToast(
        decision === 'approved' && req.amountInr >= 300
          ? 'Approved & Tournament Mode Unlocked!'
          : `Request ${decision}.`,
        decision === 'approved' ? 'success' : 'info'
      );
      return true;
    },
    [firebaseUser, isAdmin, logAdminAudit, mobileNumber, pushToast]
  );

  const fetchAllWithdrawalRequestsForAdmin = useCallback(async () => {
    const snap = await getDocs(query(collection(db, 'withdrawalRequests'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WithdrawalRequest, 'id'>) }));
  }, []);

  const adminReviewWithdrawalRequest = useCallback(
    async (req: WithdrawalRequest, decision: 'approved' | 'rejected', note: string) => {
      if (!firebaseUser || !isAdmin) return false;
      const batch = writeBatch(db);
      batch.update(doc(db, 'withdrawalRequests', req.id), {
        status: decision,
        adminNote: sanitizeText(note, 240),
        reviewedBy: sanitizeText(firebaseUser.email || 'admin', 120),
        updatedAt: serverTimestamp(),
      });
      if (decision === 'rejected') {
        // Refund deducted coins back to player wallet
        batch.update(doc(db, 'users', req.uid), {
          coinBalance: increment(req.amount),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(collection(db, 'users', req.uid, 'transactions')), {
          uid: req.uid,
          type: 'withdrawal_refund',
          amount: req.amount,
          label: `Refund: Withdrawal rejected (${req.bankName})`,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(collection(db, 'notifications')), {
        targetUid: req.uid,
        category: 'wallet',
        title: decision === 'approved' ? 'Withdrawal Approved' : 'Withdrawal Rejected & Refunded',
        body:
          decision === 'approved'
            ? `Your withdrawal of ₹${req.amount} to ${req.bankName} (••••${req.accountNumber.slice(-4)}) has been approved by the host.`
            : `₹${req.amount} refunded to your wallet. ${sanitizeText(note, 160)}`,
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await logAdminAudit(
        `withdrawal_${decision}`,
        'coins',
        `${decision} withdrawal of ${req.amount} coins for ${req.playerName} (${req.bankName} ••••${req.accountNumber.slice(-4)})`
      );
      pushToast(`Withdrawal ${decision}.`, decision === 'approved' ? 'success' : 'info');
      return true;
    },
    [firebaseUser, isAdmin, logAdminAudit, pushToast]
  );

  const adminReplyTicket = useCallback(
    async (ticketId: string, targetUid: string, status: SupportTicket['status'], reply: string) => {
      if (!firebaseUser || !isAdmin) return false;
      const batch = writeBatch(db);
      batch.update(doc(db, 'supportTickets', ticketId), {
        status,
        adminReply: sanitizeText(reply, 1000),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(collection(db, 'notifications')), {
        targetUid,
        category: 'system',
        title: 'Support Ticket Updated',
        body: `Your ticket status is now ${status.replace('_', ' ')}. Check Help & Support for the reply.`,
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await logAdminAudit('ticket_reply', 'support', `Updated ticket ${ticketId.slice(0, 6)} to ${status}`);
      pushToast('Reply sent and ticket updated.', 'success');
      return true;
    },
    [firebaseUser, isAdmin, logAdminAudit, pushToast]
  );

  const adminSaveMember = useCallback(
    async (member: Omit<AdminMember, 'createdAt' | 'assignedBy'>) => {
      if (!firebaseUser || !isAdmin) return false;
      await setDoc(doc(db, 'admins', member.uid), {
        ...member,
        assignedBy: firebaseUser.email || 'super_admin',
        createdAt: serverTimestamp(),
      });
      await logAdminAudit('role_assign', 'roles', `Assigned ${member.role} role to ${member.email}`);
      pushToast(`Role updated for ${member.displayName}.`, 'success');
      return true;
    },
    [firebaseUser, isAdmin, logAdminAudit, pushToast]
  );

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const value: AppContextValue = {
    authReady,
    firebaseUser,
    profile,
    platformSettings,
    isAdmin,
    adminRole,
    notifications,
    unreadCount,
    matches,
    transactions,
    referrals,
    claimableReferralBonuses,
    coinRequests,
    withdrawalRequests,
    supportTickets,
    mobileNumber,
    bankDetails,
    totalBetCoins,
    hasAddedFund,
    hasUnlockedTournament,
    isDemoAccount,
    demoAccountInfo,
    loginDemoAccount,
    demoTopUp,
    toasts,
    pendingBadgeUnlock,
    immersiveMode,
    setImmersiveMode,
    clearBadgeUnlock,
    pushToast,
    dismissToast,
    signInWithGoogle,
    signOutUser,
    saveMobileNumber,
    registerWithMobilePassword,
    loginWithMobilePassword,
    resetPasswordByMobile,
    saveBankDetails,
    submitWithdrawalRequest,
    updateProfileFields,
    updatePreferences,
    claimDailyReward,
    claimMissionReward,
    claimInvitationBonus,
    redeemPromoCode,
    placeBetCoins,
    recordMatchOutcome,
    applyReferralCode,
    submitCoinRequest,
    submitSupportTicket,
    markNotificationRead,
    markAllNotificationsRead,
    refreshUserData,
    savePlatformSettings,
    logAdminAudit,
    fetchAllUsersForAdmin,
    fetchAllCoinRequestsForAdmin,
    fetchAllWithdrawalRequestsForAdmin,
    fetchAllTicketsForAdmin,
    fetchAllAdminsForAdmin,
    fetchAuditLogsForAdmin,
    fetchLeaderboard,
    adminAdjustUserCoins,
    adminToggleUserStatus,
    adminReviewCoinRequest,
    adminReviewWithdrawalRequest,
    adminReplyTicket,
    adminSaveMember,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
