export type GameModeId =
  | 'classic'
  | 'tournament'
  | 'team'
  | 'snake-ladder';

export type BoardThemeId = 'obsidian' | 'royale' | 'denim' | 'emerald';

export type BotDifficulty = 'easy' | 'balanced' | 'tactical' | 'grandmaster';

export type AdminRole = 'super_admin' | 'moderator' | 'support_lead';

export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export interface GameModeConfig {
  id: GameModeId;
  name: string;
  shortName: string;
  description: string;
  enabled: boolean;
  featured: boolean;
  entryCoins: number;
  rewardCoins: number;
  playersLabel: string;
  durationLabel: string;
  rules: string[];
  accent: string;
}

export interface TrapConfig {
  enabled: boolean;
  traps: {
    id: string;
    trackIndex: number;
    label: string;
    effect: 'back_3' | 'back_6' | 'skip_turn' | 'to_base' | 'hop_4';
  }[];
}

export interface CoinBundle {
  id: string;
  label: string;
  coins: number;
  bonusCoins: number;
  priceInr: number;
  popular?: boolean;
}

export interface RedeemCode {
  code: string;
  coins: number;
  label: string;
  active: boolean;
}

export interface PlatformSettings {
  appName: string;
  announcement: string;
  maintenanceMode: boolean;
  qrCodeUrl: string;
  qrLabel: string;
  upiId: string;
  upiPayeeName: string;
  upiNoteTemplate: string;
  paymentInstructions: string;
  paymentsEnabled: boolean;
  minBundleInr: number;
  maxBundleInr: number;
  referralRewardCoins: number;
  dailyLoginBaseCoins: number;
  defaultBotDifficulty: BotDifficulty;
  botThinkingMs: number;
  modes: Record<GameModeId, GameModeConfig>;
  trapConfig: TrapConfig;
  coinBundles: CoinBundle[];
  redeemCodes?: RedeemCode[];
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface UserPreferences {
  soundEnabled: boolean;
  soundVolume: number;
  ambienceEnabled: boolean;
  fastAnimations: boolean;
  defaultTheme: BoardThemeId;
  reducedMotion: boolean;
  notificationsEnabled: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  avatarId: string;
  frameId: string;
  bio: string;
  referralCode: string;
  referredBy: string | null;
  inviteCount?: number;
  redeemedCodes?: string[];
  coinBalance: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  rushWins: number;
  snakeWins: number;
  teamWins: number;
  capturesTotal: number;
  streakDays: number;
  lastClaimDate: string | null;
  claimedMissions: string[];
  unlockedBadges: string[];
  status: 'active' | 'suspended';
  onlineStatus: 'online' | 'in_match' | 'offline';
  preferences: UserPreferences;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email?: string;
  mobileNumber?: string;
  updatedAt?: unknown;
}

export interface UserBankDetails {
  uid: string;
  accountHolder: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiNumber?: string;
  updatedAt?: unknown;
}

export interface CoinTransaction {
  id: string;
  uid: string;
  type:
    | 'daily_reward'
    | 'mission_reward'
    | 'referral_bonus'
    | 'redeem_code'
    | 'match_reward'
    | 'coin_bundle'
    | 'admin_adjust'
    | 'entry_fee'
    | 'withdrawal'
    | 'withdrawal_refund';
  amount: number;
  label: string;
  createdAt?: unknown;
}

export interface ReplayEvent {
  turn: number;
  player: string;
  color: string;
  roll: number;
  action: string;
}

export interface MatchRecord {
  id: string;
  ownerUid: string;
  mode: GameModeId;
  theme: BoardThemeId;
  outcome: 'win' | 'loss' | 'draw';
  winnerName: string;
  playerNames: string[];
  coinsDelta: number;
  captures: number;
  trapsTriggered: number;
  durationSec: number;
  replay: ReplayEvent[];
  createdAt?: unknown;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referredName: string;
  referredUid: string;
  referralCode: string;
  status: 'pending' | 'completed';
  rewardCoins: number;
  createdAt?: unknown;
}

export interface CoinRequest {
  id: string;
  uid: string;
  playerName: string;
  bundleId: string;
  bundleLabel: string;
  coins: number;
  amountInr: number;
  referenceId: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  reviewedBy: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WithdrawalRequest {
  id: string;
  uid: string;
  playerName: string;
  mobileNumber?: string;
  amount: number;
  accountHolder: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiNumber?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  reviewedBy: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportTicket {
  id: string;
  uid: string;
  playerName: string;
  subject: string;
  category: 'wallet' | 'gameplay' | 'referral' | 'account' | 'other';
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  targetUid: string;
  category: 'match' | 'reward' | 'wallet' | 'system';
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}

export interface AdminMember {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  assignedBy: string;
  createdAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  section: string;
  summary: string;
  createdAt?: unknown;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  accent: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  criteriaText: string;
}

export interface BetBadgeDef {
  id: string;
  name: string;
  description: string;
  targetBet: number;
  rewardCoins: number;
  accent: string;
  rarity: 'Bronze' | 'Silver' | 'Gold' | 'Diamond';
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  target: number;
  metric: 'gamesPlayed' | 'wins' | 'rushWins' | 'capturesTotal' | 'snakeWins';
}

export interface AvatarDef {
  id: string;
  name: string;
  initials: string;
  gradient: string;
  accent: string;
}

export interface FrameDef {
  id: string;
  name: string;
  borderClass: string;
  unlockRequirement: string;
}
