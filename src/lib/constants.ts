import type {
  AvatarDef,
  BadgeDef,
  BetBadgeDef,
  BoardThemeId,
  FrameDef,
  GameModeConfig,
  GameModeId,
  MissionDef,
  PlatformSettings,
} from '../types';

export const MALE_AVATAR_URLS: string[] = [
  '/src/assets/images/anime_avatar_gold_1797933177326.jpg',
  '/src/assets/images/anime_avatar_ace_1797933178855.jpg',
  '/src/assets/images/anime_avatar_ruby_1797933216730.jpg',
];

export const FEMALE_AVATAR_URLS: string[] = [
  '/src/assets/images/anime_avatar_queen_1797933177838.jpg',
  '/src/assets/images/anime_avatar_spark_1797933177150.jpg',
  '/src/assets/images/anime_avatar_nova_1797933217197.jpg',
];

export const ANIME_AVATAR_URLS: string[] = [
  MALE_AVATAR_URLS[0],
  FEMALE_AVATAR_URLS[0],
  MALE_AVATAR_URLS[1],
  FEMALE_AVATAR_URLS[1],
  MALE_AVATAR_URLS[2],
  FEMALE_AVATAR_URLS[2],
];

export const BET_BADGES: BetBadgeDef[] = [
  {
    id: 'bet_bronze',
    name: 'High Roller I',
    description: 'Place ₹100 in total bets across matches.',
    targetBet: 100,
    rewardCoins: 50,
    accent: '#CD7F32',
    rarity: 'Bronze',
  },
  {
    id: 'bet_silver',
    name: 'Gold Striker',
    description: 'Place ₹500 in total bets across matches.',
    targetBet: 500,
    rewardCoins: 150,
    accent: '#E2E8F0',
    rarity: 'Silver',
  },
  {
    id: 'bet_gold',
    name: 'Royal Shark',
    description: 'Place ₹1,000 in total bets across matches.',
    targetBet: 1000,
    rewardCoins: 300,
    accent: '#FFD54F',
    rarity: 'Gold',
  },
  {
    id: 'bet_diamond',
    name: 'Joker Whale',
    description: 'Place ₹5,000 in total bets across matches.',
    targetBet: 5000,
    rewardCoins: 1000,
    accent: '#38BDF8',
    rarity: 'Diamond',
  },
];

export const BOOTSTRAPPED_ADMIN_EMAIL = 'avirajsingh5575@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS: readonly string[] = [
  'avirajsingh5575@gmail.com',
];
export const DEFAULT_INVITE_CODE = 'JOKER01';
export const WELCOME_BONUS_COINS = 11;

export const DEFAULT_MODES: Record<GameModeId, GameModeConfig> = {
  classic: {
    id: 'classic',
    name: 'Classic Mode',
    shortName: 'Classic',
    description: 'Free play Ludo, Snake & Ladder, or 3D Chess with friends or Computer — no betting.',
    enabled: true,
    featured: true,
    entryCoins: 0,
    rewardCoins: 150,
    playersLabel: 'Ludo · Snake · Chess',
    durationLabel: '5-15 min',
    rules: [
      'Pick Ludo, Snake & Ladder, or 3D Chess inside Classic Mode.',
      'Play 100% Free with Friends or Computer (no bet option in Classic Mode).',
      'Choose 2, 3, or 4 players for Ludo/Snake & Ladder, or 2 players for 3D Chess.',
      'Win matches to build your streak and unlock royal badges.',
    ],
    accent: '#F5B82E',
  },
  tournament: {
    id: 'tournament',
    name: 'Tournament Arena',
    shortName: 'Tournament',
    description: 'Bet vs Computer Bot in Ludo, Snake & Ladder, or 3D Chess. Friend rooms are free. First recharge unlocks permanently.',
    enabled: true,
    featured: true,
    entryCoins: 1,
    rewardCoins: 500,
    playersLabel: 'Ludo · Snake · Chess',
    durationLabel: '5-15 min',
    rules: [
      'Complete your first recharge to permanently unlock Tournament Mode.',
      'Bonus balance can also be used to play and bet.',
      'When balance is under ₹20, bet from ₹1 to full balance. When balance is ₹20+, minimum bet is ₹20.',
      'Betting is enabled ONLY vs Computer Bot; Friend rooms are always free.',
    ],
    accent: '#FFD54F',
  },
  team: {
    id: 'team',
    name: 'Team Up 2v2',
    shortName: '2v2 Team',
    description: 'Partner across opposite corners (Red + Yellow vs Green + Blue) and win together.',
    enabled: true,
    featured: true,
    entryCoins: 0,
    rewardCoins: 240,
    playersLabel: '2 vs 2 Teams',
    durationLabel: '10-18 min',
    rules: [
      'Opposite corners team up: Red + Yellow vs Green + Blue.',
      'Teammates cannot capture each other and combine progress.',
      'Win when both partners finish all 4 tokens in the center crown.',
    ],
    accent: '#C084FC',
  },
  'snake-ladder': {
    id: 'snake-ladder',
    name: 'Snake & Ladder',
    shortName: 'Snakes',
    description: 'Classic 10x10 climb to square 100 with golden ladders and 3D snakes.',
    enabled: true,
    featured: false,
    entryCoins: 0,
    rewardCoins: 180,
    playersLabel: '2 Players',
    durationLabel: '5-8 min',
    rules: [
      'Roll to climb from square 1 to square 100 across the zig-zag grid.',
      'Ladders jump you upward; snakes slide you down.',
      'Use your +2 Boost charge once per match for a tactical leap.',
      'Exact roll to reach 100 wins the match.',
    ],
    accent: '#10B981',
  },
};

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  appName: 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ',
  announcement: '',
  maintenanceMode: false,
  qrCodeUrl: '',
  qrLabel: 'Official ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Fund QR',
  upiId: 'telharaclub.pay@upi',
  upiPayeeName: 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Official',
  upiNoteTemplate: 'ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ Add Fund - {NAME}',
  paymentInstructions:
    'Minimum Add Fund is ₹200. Scan the exact-amount QR code or pay via UPI, then submit your 12-digit UTR/reference ID so the host verifies and credits your wallet balance.',
  paymentsEnabled: true,
  minBundleInr: 200,
  maxBundleInr: 5000,
  referralRewardCoins: 70,
  dailyLoginBaseCoins: 0,
  defaultBotDifficulty: 'grandmaster',
  botThinkingMs: 700,
  modes: DEFAULT_MODES,
  trapConfig: {
    enabled: false,
    traps: [],
  },
  coinBundles: [
    { id: 'pack_starter', label: 'Starter Pack', coins: 200, bonusCoins: 0, priceInr: 200 },
    { id: 'pack_tournament', label: 'Tournament Unlock', coins: 300, bonusCoins: 0, priceInr: 300, popular: true },
    { id: 'pack_royale', label: 'Gold Pack', coins: 500, bonusCoins: 0, priceInr: 500 },
    { id: 'pack_carnival', label: 'Royal Vault', coins: 1000, bonusCoins: 0, priceInr: 1000 },
    { id: 'pack_legend', label: 'Crown Reserve', coins: 5000, bonusCoins: 0, priceInr: 5000 },
  ],
  redeemCodes: [
    { code: 'JOKER100', coins: 100, label: 'Starter Gift', active: true },
    { code: 'WELCOME250', coins: 250, label: 'Welcome Gift', active: true },
    { code: 'GOLD500', coins: 500, label: 'Royal Gold Gift', active: true },
  ],
};

export const AVATARS: AvatarDef[] = [
  { id: 'ace', name: 'Gold Ace', initials: 'GA', gradient: 'from-amber-400 to-yellow-700', accent: '#FFD54F' },
  { id: 'nova', name: 'Obsidian King', initials: 'OK', gradient: 'from-zinc-700 to-neutral-950', accent: '#F5B82E' },
  { id: 'jade', name: 'Emerald Fox', initials: 'EF', gradient: 'from-emerald-400 to-teal-800', accent: '#34D399' },
  { id: 'ruby', name: 'Crimson Blaze', initials: 'CB', gradient: 'from-rose-500 to-red-900', accent: '#FB7185' },
  { id: 'violet', name: 'Royal Mage', initials: 'RM', gradient: 'from-violet-500 to-purple-900', accent: '#C084FC' },
  { id: 'volt', name: 'Sapphire Volt', initials: 'SV', gradient: 'from-blue-500 to-indigo-900', accent: '#60A5FA' },
];

export const FRAMES: FrameDef[] = [
  { id: 'classic', name: 'Obsidian Rim', borderClass: 'ring-2 ring-zinc-500/60', unlockRequirement: 'Default' },
  { id: 'electric', name: 'Neon Gold', borderClass: 'ring-2 ring-[#FFD54F] shadow-[0_0_16px_rgba(255,213,79,0.55)]', unlockRequirement: 'Play 1 match' },
  { id: 'gold', name: 'Crown Gold', borderClass: 'ring-2 ring-amber-400 shadow-[0_0_20px_rgba(245,184,46,0.65)]', unlockRequirement: 'Win 3 matches' },
  { id: 'emerald', name: 'Emerald Crown', borderClass: 'ring-2 ring-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.45)]', unlockRequirement: 'Win Snake & Ladder' },
  { id: 'coral', name: 'Ruby Royale', borderClass: 'ring-2 ring-rose-400 shadow-[0_0_18px_rgba(244,63,94,0.45)]', unlockRequirement: '5+ Captures' },
];

export const BADGES: BadgeDef[] = [
  {
    id: 'first_win',
    name: 'First Crown',
    description: 'Claim victory in any ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ match.',
    accent: '#FFD54F',
    rarity: 'Common',
    criteriaText: 'Win 1 match',
  },
  {
    id: 'speed_demon',
    name: 'Tournament Slayer',
    description: 'Beat the Impossible Grandmaster Bot in Tournament Mode.',
    accent: '#F5B82E',
    rarity: 'Legendary',
    criteriaText: 'Win 1 Tournament match',
  },
  {
    id: 'ladder_king',
    name: 'Ladder King',
    description: 'Reach square 100 first in Snake & Ladder.',
    accent: '#10B981',
    rarity: 'Rare',
    criteriaText: 'Win 1 Snake & Ladder match',
  },
  {
    id: 'team_captain',
    name: 'Team Captain',
    description: 'Lead your squad to victory in Team Up 2v2.',
    accent: '#C084FC',
    rarity: 'Rare',
    criteriaText: 'Win 1 Team Up 2v2 match',
  },
  {
    id: 'sharp_shooter',
    name: 'Capture Ace',
    description: 'Send 5 opponent tokens back to their home yard.',
    accent: '#F43F5E',
    rarity: 'Epic',
    criteriaText: 'Make 5 total captures',
  },
  {
    id: 'royale_veteran',
    name: 'Black & Gold Legend',
    description: 'Complete 10 matches across any mode.',
    accent: '#FBBF24',
    rarity: 'Legendary',
    criteriaText: 'Play 10 matches',
  },
];

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'm_trn_1',
    title: 'Win 1 Tournament Match',
    description: 'Win 1 match in Tournament Mode (Classic does not count).',
    rewardCoins: 10,
    target: 1,
    metric: 'rushWins',
  },
  {
    id: 'm_trn_10',
    title: 'Win 10 Tournament Matches',
    description: 'Win 10 matches in Tournament Mode (Classic does not count).',
    rewardCoins: 100,
    target: 10,
    metric: 'rushWins',
  },
  {
    id: 'm_trn_50',
    title: 'Win 50 Tournament Matches',
    description: 'Win 50 matches in Tournament Mode (Classic does not count).',
    rewardCoins: 300,
    target: 50,
    metric: 'rushWins',
  },
  {
    id: 'm_trn_100',
    title: 'Win 100 Tournament Matches',
    description: 'Win 100 matches in Tournament Mode (Classic does not count).',
    rewardCoins: 500,
    target: 100,
    metric: 'rushWins',
  },
];

export const QUICK_CHAT_EMOJIS = [
  '👍', '😂', '😮', '😭', '😡', '🥳',
  '😅', '😛', '😎', '🤔', '😘', '🤭',
  '🤦', '😈', '🔥', '💪', '🤡', '👑',
  '🤐', '😔', '🤣', '😆', '😤', '🎉',
];

export const BOARD_THEMES: Record<
  BoardThemeId,
  {
    id: BoardThemeId;
    name: string;
    frameBg: string;
    tileBg: string;
    tileBorder: string;
    centerBg: string;
    colors: {
      red: string;
      green: string;
      yellow: string;
      blue: string;
    };
  }
> = {
  obsidian: {
    id: 'obsidian',
    name: 'Black & Gold',
    frameBg: 'from-[#1f1a0d] via-[#0c0b09] to-[#1a1509]',
    tileBg: '#121216',
    tileBorder: '#3a321d',
    centerBg: '#09090b',
    colors: {
      red: '#ef4444',
      green: '#10b981',
      yellow: '#f5b82e',
      blue: '#3b82f6',
    },
  },
  royale: {
    id: 'royale',
    name: 'Classic Pearl',
    frameBg: 'from-[#292214] to-[#0c0b09]',
    tileBg: '#f8fafc',
    tileBorder: '#cbd5e1',
    centerBg: '#0f172a',
    colors: {
      red: '#ef4444',
      green: '#10b981',
      yellow: '#f59e0b',
      blue: '#2563eb',
    },
  },
  denim: {
    id: 'denim',
    name: 'Denim Classic',
    frameBg: 'from-[#1e3a5f] to-[#0f172a]',
    tileBg: '#f1f5f9',
    tileBorder: '#94a3b8',
    centerBg: '#172554',
    colors: {
      red: '#e11d48',
      green: '#059669',
      yellow: '#eab308',
      blue: '#0284c7',
    },
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Velvet',
    frameBg: 'from-[#0b3d2e] to-[#041b13]',
    tileBg: '#f0fdf4',
    tileBorder: '#86efac',
    centerBg: '#022c22',
    colors: {
      red: '#dc2626',
      green: '#16a34a',
      yellow: '#d97706',
      blue: '#2563eb',
    },
  },
};

export const SUPPORT_FAQS = [
  {
    q: 'Are Tournament Mode bets real money?',
    a: 'Add Fund requests are verified by the host using your UTR/reference ID. Withdrawal requests save your bank details securely and are reviewed directly by the host inside the Admin Console.',
  },
  {
    q: 'Why is the Tournament Bot so hard to beat?',
    a: 'Tournament Mode uses our maximum-strength Grandmaster AI tuned for aggressive captures, safe-star blocking, and relentless home-stretch priority.',
  },
  {
    q: 'Where can I place a bet?',
    a: 'Betting is available ONLY in Tournament Mode against the Computer Bot (Ludo, Snake & Ladder, or 3D Chess). First recharge permanently unlocks Tournament Mode. Bonus balance works too! Min bet is ₹1 if balance < ₹20, or ₹20 if balance ≥ ₹20.',
  },
  {
    q: 'How do Admin QR/UPI updates sync?',
    a: 'Changes made inside Admin QR Code or UPI Settings push in real time directly to the Player Wallet page.',
  },
];

export const DEFAULT_LOCAL_USER_ID = 'guest_local';
