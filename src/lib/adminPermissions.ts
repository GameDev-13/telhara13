export const ADMIN_PERMISSION_KEYS = [
  'dashboard',
  'users',
  'modes',
  'matches',
  'coins',
  'qr',
  'tournaments',
  'bots',
  'rewards',
  'vip',
  'leaderboard',
  'referrals',
  'notifications',
  'support',
  'security',
  'reports',
  'settings',
  'audit',
  'roles',
] as const;

export type AdminPermissionKey = (typeof ADMIN_PERMISSION_KEYS)[number];

export interface AdminPermissionMeta {
  key: AdminPermissionKey;
  label: string;
  description: string;
  group: 'Core' | 'Game Ops' | 'Finance & Growth' | 'System';
  defaultPath: string;
}

export const ADMIN_PERMISSIONS: AdminPermissionMeta[] = [
  { key: 'dashboard', label: 'Dashboard Overview', description: 'View live KPIs, revenue snapshot & server health', group: 'Core', defaultPath: '/admin' },
  { key: 'users', label: 'User Management', description: 'Search players, inspect profiles, suspend & adjust status', group: 'Core', defaultPath: '/admin/users' },
  { key: 'support', label: 'Customer Support', description: 'Read & resolve player support tickets', group: 'Core', defaultPath: '/admin/support' },
  { key: 'modes', label: 'Ludo Game Control', description: 'Enable/disable modes, turn timers & maintenance', group: 'Game Ops', defaultPath: '/admin/modes' },
  { key: 'matches', label: 'Live Match Control', description: 'Monitor matches & reconcile stuck games', group: 'Game Ops', defaultPath: '/admin/matches' },
  { key: 'tournaments', label: 'Tournament Management', description: 'Create, edit & monitor live tournaments', group: 'Game Ops', defaultPath: '/admin/tournaments' },
  { key: 'bots', label: 'Grandmaster Bot', description: 'Configure bot difficulty & fair-play style', group: 'Game Ops', defaultPath: '/admin/bots' },
  { key: 'leaderboard', label: 'Leaderboard', description: 'View & moderate leaderboard standings', group: 'Game Ops', defaultPath: '/admin/leaderboard' },
  { key: 'coins', label: 'Coin & Wallet', description: 'Approve deposits, withdrawals, bundles & promo codes', group: 'Finance & Growth', defaultPath: '/admin/coins' },
  { key: 'qr', label: 'QR & UPI Control', description: 'Edit UPI ID, Payee Name, Note & live QR image', group: 'Finance & Growth', defaultPath: '/admin/qr' },
  { key: 'rewards', label: 'Rewards & Bonuses', description: 'Manage daily login, streaks & Add Fund bonus rules', group: 'Finance & Growth', defaultPath: '/admin/rewards' },
  { key: 'vip', label: 'VIP Management', description: 'Edit VIP 0–10 tiers & perk rules', group: 'Finance & Growth', defaultPath: '/admin/vip' },
  { key: 'referrals', label: 'Referral & Agency', description: 'Track referral rewards & top inviters', group: 'Finance & Growth', defaultPath: '/admin/referrals' },
  { key: 'notifications', label: 'Notifications', description: 'Broadcast announcements & scheduled alerts', group: 'Finance & Growth', defaultPath: '/admin/notifications' },
  { key: 'reports', label: 'Reports & Analytics', description: 'Inspect financial & engagement charts', group: 'System', defaultPath: '/admin/reports' },
  { key: 'security', label: 'Anti-Cheat & Security', description: 'Manage protection toggles & fair RNG monitors', group: 'System', defaultPath: '/admin/security' },
  { key: 'settings', label: 'Website Settings', description: 'Edit branding, banners, support links & policies', group: 'System', defaultPath: '/admin/settings' },
  { key: 'audit', label: 'Audit Logs', description: 'View admin & manager action history', group: 'System', defaultPath: '/admin/audit' },
  { key: 'roles', label: 'Admin Credentials & Managers', description: 'Change Admin ID/Password & edit manager rights', group: 'System', defaultPath: '/admin/roles' },
];

export const MANAGER_ROLE_PRESETS: { id: string; label: string; permissions: AdminPermissionKey[] }[] = [
  {
    id: 'full_admin',
    label: 'Full Admin (All Rights)',
    permissions: [...ADMIN_PERMISSION_KEYS],
  },
  {
    id: 'shift_lead',
    label: 'Full Shift Lead (Except Roles)',
    permissions: ADMIN_PERMISSION_KEYS.filter((k) => k !== 'roles'),
  },
  {
    id: 'finance_qr',
    label: 'Finance & QR/UPI Manager',
    permissions: ['dashboard', 'coins', 'qr', 'rewards', 'reports', 'audit'],
  },
  {
    id: 'game_ops',
    label: 'Game & Match Manager',
    permissions: ['dashboard', 'modes', 'matches', 'tournaments', 'bots', 'leaderboard', 'security'],
  },
  {
    id: 'support_users',
    label: 'Users & Support Manager',
    permissions: ['dashboard', 'users', 'support', 'notifications', 'referrals'],
  },
  {
    id: 'promo_vip',
    label: 'Rewards & Promo Manager',
    permissions: ['dashboard', 'rewards', 'vip', 'referrals', 'notifications', 'tournaments', 'leaderboard'],
  },
];

export function pathToAdminPermission(pathname: string): AdminPermissionKey {
  const clean = pathname.replace(/\/+$/, '');
  if (clean === '/admin') return 'dashboard';
  if (clean.startsWith('/admin/users') || clean.startsWith('/admin/demo-accounts')) return 'users';
  if (clean.startsWith('/admin/modes')) return 'modes';
  if (clean.startsWith('/admin/matches')) return 'matches';
  if (clean.startsWith('/admin/coins')) return 'coins';
  if (clean.startsWith('/admin/qr') || clean.startsWith('/admin/upi') || clean.startsWith('/admin/payments')) return 'qr';
  if (clean.startsWith('/admin/tournaments')) return 'tournaments';
  if (clean.startsWith('/admin/bots') || clean.startsWith('/admin/traps')) return 'bots';
  if (clean.startsWith('/admin/rewards')) return 'rewards';
  if (clean.startsWith('/admin/vip')) return 'vip';
  if (clean.startsWith('/admin/leaderboard')) return 'leaderboard';
  if (clean.startsWith('/admin/referrals')) return 'referrals';
  if (clean.startsWith('/admin/notifications')) return 'notifications';
  if (clean.startsWith('/admin/support')) return 'support';
  if (clean.startsWith('/admin/security')) return 'security';
  if (clean.startsWith('/admin/reports')) return 'reports';
  if (clean.startsWith('/admin/settings')) return 'settings';
  if (clean.startsWith('/admin/audit')) return 'audit';
  if (clean.startsWith('/admin/roles')) return 'roles';
  return 'dashboard';
}

export function sanitizePermissions(input: unknown): AdminPermissionKey[] {
  if (!Array.isArray(input)) return [];
  const allowed = new Set<string>(ADMIN_PERMISSION_KEYS);
  const unique = new Set<AdminPermissionKey>();
  for (const item of input) {
    if (typeof item === 'string' && allowed.has(item)) {
      unique.add(item as AdminPermissionKey);
    }
  }
  return Array.from(unique);
}

export function firstAllowedAdminPath(permissions: AdminPermissionKey[]): string {
  for (const p of ADMIN_PERMISSIONS) {
    if (permissions.includes(p.key)) return p.defaultPath;
  }
  return '/admin';
}
