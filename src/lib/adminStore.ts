export interface BonusProgramMeta {
  enabled: boolean;
  headline: string;
  welcomeBonusCoins: number;
  streakMaxDays: number;
  expiryDays: number;
  dailyClaimLimit: number;
  tournamentBonusPct: number;
  vipRewardBonusPct: number;
  giftDropCoins: number;
  eligibilityNote: string;
}

export interface GameControlConfig {
  ludoEnabled: boolean;
  classicEnabled: boolean;
  quickLudoEnabled: boolean;
  twoPlayerEnabled: boolean;
  fourPlayerEnabled: boolean;
  team2v2Enabled: boolean;
  playWithBotEnabled: boolean;
  playWithFriendsEnabled: boolean;
  grandmasterBotEnabled: boolean;
  turnDurationSec: number;
  matchDurationMin: number;
  maxPlayersPerMatch: number;
  maintenanceMode: boolean;
  customRulesNote: string;
}

export interface BotControlConfig {
  enabled: boolean;
  autoFillEmptySeats: boolean;
  fairPlayStrict: boolean;
  moveStyle: 'balanced' | 'aggressive' | 'defensive' | 'optimal';
  winRateTargetNote: string;
}

export interface AdminTournament {
  id: string;
  name: string;
  bannerUrl: string;
  startDate: string;
  endDate: string;
  entryCoins: number;
  prizePoolCoins: number;
  playerLimit: number;
  registeredCount: number;
  format: 'knockout' | 'league' | 'blitz_1v1' | 'team_2v2';
  status: 'upcoming' | 'live' | 'completed' | 'cancelled';
}

export interface VipTierConfig {
  level: number;
  name: string;
  minBetCoins: number;
  dailyRewardCoins: number;
  badgeLabel: string;
  exclusiveTheme: string;
  tournamentAccess: boolean;
}

export interface AdminNotification {
  id: string;
  title: string;
  message: string;
  category: 'announcement' | 'welcome' | 'tournament' | 'daily_reward' | 'maintenance' | 'promo_banner';
  audience: 'all' | 'vip' | 'new_users';
  scheduledFor: string;
  status: 'sent' | 'scheduled';
  createdAt: number;
}

export interface SecurityConfig {
  duplicateAccountDetection: boolean;
  suspiciousLoginDetection: boolean;
  multiSessionMonitoring: boolean;
  abnormalActivityDetection: boolean;
  autoBotDetection: boolean;
  collusionDetection: boolean;
  verifiableRngEnabled: boolean;
  rateLimitingEnabled: boolean;
  accountProtectionMode: 'standard' | 'strict';
}

export interface WebsiteSettingsConfig {
  websiteName: string;
  logoUrl: string;
  themePrimary: string;
  themeAccent: string;
  supportEmail: string;
  supportPhone: string;
  supportWhatsapp: string;
  appVersion: string;
  maintenanceMessage: string;
  termsText: string;
  privacyText: string;
  homeBanners: string[];
  gameThumbnailsNote: string;
}

export interface ReconciledMatchRecord {
  matchId: string;
  action: 'cancelled' | 'reconciled';
  reason: string;
  refundedCoins: number;
  at: number;
}

export interface SuspensionReasonRecord {
  reason: string;
  at: number;
}

export interface EnterpriseAdminStore {
  gameControl: GameControlConfig;
  botControl: BotControlConfig;
  tournaments: AdminTournament[];
  vipTiers: VipTierConfig[];
  notifications: AdminNotification[];
  security: SecurityConfig;
  website: WebsiteSettingsConfig;
  reconciledMatches: ReconciledMatchRecord[];
  suspensionReasons: Record<string, SuspensionReasonRecord>;
  passwordResetRequests: { uid: string; name: string; at: number }[];
}

const BONUS_META_STORAGE_KEY = 'joker_ludo_bonus_meta_v1';
const BONUS_EVENT = 'joker-bonus-meta-updated';
const ENTERPRISE_STORE_KEY = 'joker_ludo_admin_enterprise_v1';
const ENTERPRISE_EVENT = 'joker-admin-enterprise-updated';

export const DEFAULT_BONUS_META: BonusProgramMeta = {
  enabled: true,
  headline: 'Earn Bonus Rewards After Placing Bets (₹11 Welcome Bonus)',
  welcomeBonusCoins: 11,
  streakMaxDays: 7,
  expiryDays: 30,
  dailyClaimLimit: 1,
  tournamentBonusPct: 10,
  vipRewardBonusPct: 15,
  giftDropCoins: 0,
  eligibilityNote: 'New players receive ₹11 Welcome Bonus only. Extra bonuses unlock after placing bets.',
};

export const DEFAULT_VIP_TIERS: VipTierConfig[] = [
  { level: 0, name: 'Rookie', minBetCoins: 0, dailyRewardCoins: 50, badgeLabel: 'VIP 0', exclusiveTheme: 'Obsidian Gold', tournamentAccess: true },
  { level: 1, name: 'Bronze Ace', minBetCoins: 100, dailyRewardCoins: 75, badgeLabel: 'VIP 1', exclusiveTheme: 'Bronze Trim', tournamentAccess: true },
  { level: 2, name: 'Silver Knight', minBetCoins: 300, dailyRewardCoins: 100, badgeLabel: 'VIP 2', exclusiveTheme: 'Silver Sheen', tournamentAccess: true },
  { level: 3, name: 'Gold Striker', minBetCoins: 750, dailyRewardCoins: 140, badgeLabel: 'VIP 3', exclusiveTheme: 'Gold Foil', tournamentAccess: true },
  { level: 4, name: 'Crimson Baron', minBetCoins: 1500, dailyRewardCoins: 190, badgeLabel: 'VIP 4', exclusiveTheme: 'Maroon Velvet', tournamentAccess: true },
  { level: 5, name: 'Royal Captain', minBetCoins: 3000, dailyRewardCoins: 260, badgeLabel: 'VIP 5', exclusiveTheme: 'Imperial Maroon', tournamentAccess: true },
  { level: 6, name: 'Platinum Joker', minBetCoins: 5000, dailyRewardCoins: 340, badgeLabel: 'VIP 6', exclusiveTheme: 'Platinum Glow', tournamentAccess: true },
  { level: 7, name: 'Diamond Duke', minBetCoins: 10000, dailyRewardCoins: 450, badgeLabel: 'VIP 7', exclusiveTheme: 'Diamond Edge', tournamentAccess: true },
  { level: 8, name: 'Emerald King', minBetCoins: 20000, dailyRewardCoins: 600, badgeLabel: 'VIP 8', exclusiveTheme: 'Emerald Crown', tournamentAccess: true },
  { level: 9, name: 'Grand Monarch', minBetCoins: 40000, dailyRewardCoins: 800, badgeLabel: 'VIP 9', exclusiveTheme: 'Molten Gold', tournamentAccess: true },
  { level: 10, name: 'Supreme Legend', minBetCoins: 75000, dailyRewardCoins: 1200, badgeLabel: 'VIP 10', exclusiveTheme: 'Supreme Sovereign', tournamentAccess: true },
];

export const DEFAULT_ENTERPRISE_STORE: EnterpriseAdminStore = {
  gameControl: {
    ludoEnabled: true,
    classicEnabled: true,
    quickLudoEnabled: true,
    twoPlayerEnabled: true,
    fourPlayerEnabled: true,
    team2v2Enabled: true,
    playWithBotEnabled: true,
    playWithFriendsEnabled: true,
    grandmasterBotEnabled: true,
    turnDurationSec: 20,
    matchDurationMin: 25,
    maxPlayersPerMatch: 4,
    maintenanceMode: false,
    customRulesNote: 'Independent verifiable RNG dice rolls. No concealed manipulation allowed.',
  },
  botControl: {
    enabled: true,
    autoFillEmptySeats: true,
    fairPlayStrict: true,
    moveStyle: 'optimal',
    winRateTargetNote: 'Difficulty reflects genuine tactical heuristics only — dice are always fair random.',
  },
  tournaments: [
    {
      id: 'trn_royal_cup',
      name: 'Royal Maroon Championship',
      bannerUrl: '/src/assets/images/banner_tournament_gold.jpg',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      entryCoins: 50,
      prizePoolCoins: 5000,
      playerLimit: 128,
      registeredCount: 64,
      format: 'knockout',
      status: 'live',
    },
    {
      id: 'trn_weekend_2v2',
      name: 'Weekend 2v2 Team Showdown',
      bannerUrl: '/src/assets/images/banner_friends_gold.jpg',
      startDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
      entryCoins: 100,
      prizePoolCoins: 10000,
      playerLimit: 64,
      registeredCount: 18,
      format: 'team_2v2',
      status: 'upcoming',
    },
  ],
  vipTiers: DEFAULT_VIP_TIERS,
  notifications: [
    {
      id: 'ntf_welcome',
      title: 'Welcome to ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ',
      message: 'Fair-play Ludo arenas are live! Check Daily Rewards and Add Fund Bonus tiers.',
      category: 'welcome',
      audience: 'all',
      scheduledFor: new Date().toISOString().slice(0, 10),
      status: 'sent',
      createdAt: Date.now() - 86400000,
    },
  ],
  security: {
    duplicateAccountDetection: true,
    suspiciousLoginDetection: true,
    multiSessionMonitoring: true,
    abnormalActivityDetection: true,
    autoBotDetection: true,
    collusionDetection: true,
    verifiableRngEnabled: true,
    rateLimitingEnabled: true,
    accountProtectionMode: 'strict',
  },
  website: {
    websiteName: 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ',
    logoUrl: '/src/assets/images/joker_logo_v2_1797933175711.jpg',
    themePrimary: '#5b0b1b',
    themeAccent: '#f5b82e',
    supportEmail: 'support@jockerludo.app',
    supportPhone: '+91 90000 00000',
    supportWhatsapp: '+91 90000 00000',
    appVersion: 'v2.4.0',
    maintenanceMessage: 'Scheduled server optimization in progress. Please check back shortly.',
    termsText: 'All matches use independently generated fair random dice outcomes. Virtual coins carry transparent platform rules.',
    privacyText: 'Player authentication, bank payout details, and activity logs are secured via role-based access rules.',
    homeBanners: [
      '/src/assets/images/banner_welcome_gold.jpg',
      '/src/assets/images/banner_tournament_gold.jpg',
      '/src/assets/images/banner_friends_gold.jpg',
    ],
    gameThumbnailsNote: 'Black & Gold player storefront thumbnails synchronized across Classic, Tournament, 2v2, and Snake & Ladder.',
  },
  reconciledMatches: [],
  suspensionReasons: {},
  passwordResetRequests: [],
};

/**
 * Cryptographically fair independent dice roll (1..6).
 * Never rigged or externally manipulated.
 */
export function rollFairDice(): number {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    const maxAcceptable = Math.floor(0xffffffff / 6) * 6;
    let val = 0;
    do {
      window.crypto.getRandomValues(arr);
      val = arr[0];
    } while (val >= maxAcceptable);
    return (val % 6) + 1;
  }
  return Math.floor(Math.random() * 6) + 1;
}

export function generateRandomPromoCode(prefix = 'JOKER'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

export function loadBonusProgramMeta(): BonusProgramMeta {
  if (typeof window === 'undefined') return DEFAULT_BONUS_META;
  try {
    const raw = window.localStorage.getItem(BONUS_META_STORAGE_KEY);
    if (!raw) return DEFAULT_BONUS_META;
    const parsed = JSON.parse(raw) as Partial<BonusProgramMeta>;
    return {
      ...DEFAULT_BONUS_META,
      ...parsed,
      enabled: parsed.enabled !== undefined ? Boolean(parsed.enabled) : true,
      headline:
        typeof parsed.headline === 'string' && parsed.headline.trim()
          ? parsed.headline.trim().slice(0, 120)
          : DEFAULT_BONUS_META.headline,
    };
  } catch {
    return DEFAULT_BONUS_META;
  }
}

export function saveBonusProgramMeta(meta: BonusProgramMeta): BonusProgramMeta {
  const clean: BonusProgramMeta = {
    ...DEFAULT_BONUS_META,
    ...meta,
    enabled: Boolean(meta.enabled),
    headline: meta.headline.trim().slice(0, 120) || DEFAULT_BONUS_META.headline,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BONUS_META_STORAGE_KEY, JSON.stringify(clean));
      window.dispatchEvent(new CustomEvent(BONUS_EVENT, { detail: clean }));
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

export function subscribeBonusProgramMeta(cb: (meta: BonusProgramMeta) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<BonusProgramMeta>).detail;
    cb(detail || loadBonusProgramMeta());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === BONUS_META_STORAGE_KEY) cb(loadBonusProgramMeta());
  };
  window.addEventListener(BONUS_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(BONUS_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function loadEnterpriseAdminStore(): EnterpriseAdminStore {
  if (typeof window === 'undefined') return DEFAULT_ENTERPRISE_STORE;
  try {
    const raw = window.localStorage.getItem(ENTERPRISE_STORE_KEY);
    if (!raw) return DEFAULT_ENTERPRISE_STORE;
    const parsed = JSON.parse(raw) as Partial<EnterpriseAdminStore>;
    return {
      gameControl: { ...DEFAULT_ENTERPRISE_STORE.gameControl, ...(parsed.gameControl || {}) },
      botControl: { ...DEFAULT_ENTERPRISE_STORE.botControl, ...(parsed.botControl || {}) },
      tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : DEFAULT_ENTERPRISE_STORE.tournaments,
      vipTiers: Array.isArray(parsed.vipTiers) && parsed.vipTiers.length === 11 ? parsed.vipTiers : DEFAULT_VIP_TIERS,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : DEFAULT_ENTERPRISE_STORE.notifications,
      security: { ...DEFAULT_ENTERPRISE_STORE.security, ...(parsed.security || {}) },
      website: { ...DEFAULT_ENTERPRISE_STORE.website, ...(parsed.website || {}) },
      reconciledMatches: Array.isArray(parsed.reconciledMatches) ? parsed.reconciledMatches : [],
      suspensionReasons: parsed.suspensionReasons || {},
      passwordResetRequests: Array.isArray(parsed.passwordResetRequests) ? parsed.passwordResetRequests : [],
    };
  } catch {
    return DEFAULT_ENTERPRISE_STORE;
  }
}

export function saveEnterpriseAdminStore(next: EnterpriseAdminStore): EnterpriseAdminStore {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ENTERPRISE_STORE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(ENTERPRISE_EVENT, { detail: next }));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function patchEnterpriseAdminStore(
  patcher: (curr: EnterpriseAdminStore) => EnterpriseAdminStore
): EnterpriseAdminStore {
  const updated = patcher(loadEnterpriseAdminStore());
  return saveEnterpriseAdminStore(updated);
}

export function subscribeEnterpriseAdminStore(cb: (store: EnterpriseAdminStore) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<EnterpriseAdminStore>).detail;
    cb(detail || loadEnterpriseAdminStore());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === ENTERPRISE_STORE_KEY) cb(loadEnterpriseAdminStore());
  };
  window.addEventListener(ENTERPRISE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(ENTERPRISE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function computeVipLevel(totalBetCoins: number, tiers: VipTierConfig[] = DEFAULT_VIP_TIERS): VipTierConfig {
  let matched = tiers[0] || DEFAULT_VIP_TIERS[0];
  for (const tier of tiers) {
    if (totalBetCoins >= tier.minBetCoins) matched = tier;
  }
  return matched;
}
