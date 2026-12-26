// Client-side salted SHA-256 account helper for ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ mobile/password auth.
// Passwords are never stored in plaintext anywhere.

import { DEFAULT_INVITE_CODE } from './constants';
import { generateReferralCode, isValidEmail, isValidMobile, normalizeEmail, normalizeMobile, sanitizeText } from './validation';

const ACCOUNTS_KEY = 'joker_ludo_accounts_v1';
const LOCAL_REFS_KEY = 'joker_ludo_referrals_v1';

export interface LocalAccountRecord {
  uid: string;
  mobile: string;
  email?: string;
  name: string;
  passwordSalt: string;
  passwordHash: string;
  referralCode: string;
  referredBy: string | null;
  inviteCount: number;
  inviteCoinsEarned: number;
  bonusCoinsPending: number;
  createdAt: number;
}

export interface LocalReferralEntry {
  id: string;
  referrerCode: string;
  referredName: string;
  referredMobileMasked: string;
  rewardCoins: number;
  status: 'pending' | 'completed';
  claimed?: boolean;
  createdAt: number;
}

async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPasswordPbkdf2(salt: string, password: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const hex = Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `pbkdf2_v2:${hex}`;
}

async function verifyPasswordHashLocal(salt: string, password: string, storedHash: string): Promise<{ ok: boolean; needsUpgrade: boolean }> {
  if (storedHash.startsWith('pbkdf2_v2:')) {
    const computed = await hashPasswordPbkdf2(salt, password);
    return { ok: computed === storedHash, needsUpgrade: false };
  }
  const legacy = await sha256Hex(`${salt}:${password}`);
  return { ok: legacy === storedHash, needsUpgrade: legacy === storedHash };
}

function makeSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function loadLocalAccounts(): Record<string, LocalAccountRecord> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, LocalAccountRecord>) : {};
  } catch {
    return {};
  }
}

function saveLocalAccounts(map: Record<string, LocalAccountRecord>) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function loadLocalReferrals(): LocalReferralEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_REFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalReferralEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalReferrals(list: LocalReferralEntry[]) {
  try {
    localStorage.setItem(LOCAL_REFS_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // ignore
  }
}

export function findLocalAccountByReferral(code: string): LocalAccountRecord | null {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  const map = loadLocalAccounts();
  return Object.values(map).find((a) => a.referralCode.toUpperCase() === clean) || null;
}

export function getDefaultInviteCode(): string {
  const map = loadLocalAccounts();
  const existing = Object.values(map).find((a) => a.referralCode && /^[A-Z0-9]{4,16}$/i.test(a.referralCode));
  return existing ? existing.referralCode.toUpperCase() : DEFAULT_INVITE_CODE;
}

export function recordPendingLocalReferral(
  referrerCode: string,
  referredName: string,
  referredMobile: string,
  rewardCoins = 70
): { recorded: boolean; inviter?: LocalAccountRecord } {
  const cleanCode = referrerCode.trim().toUpperCase();
  if (!cleanCode) return { recorded: false };
  const map = loadLocalAccounts();
  const inviter = Object.values(map).find((a) => a.referralCode.toUpperCase() === cleanCode);
  if (!inviter) return { recorded: false };

  inviter.inviteCount = (inviter.inviteCount || 0) + 1;
  map[inviter.mobile] = inviter;
  saveLocalAccounts(map);

  const refs = loadLocalReferrals();
  const masked = referredMobile.length >= 4 ? `••••••${referredMobile.slice(-4)}` : '••••';
  refs.unshift({
    id: `lref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    referrerCode: cleanCode,
    referredName: sanitizeText(referredName, 60) || 'Player',
    referredMobileMasked: masked,
    rewardCoins: Math.max(1, rewardCoins || 70),
    status: 'pending',
    claimed: false,
    createdAt: Date.now(),
  });
  saveLocalReferrals(refs);
  return { recorded: true, inviter };
}

export function completeLocalReferralOnDeposit(
  referredMobile: string,
  depositAmountInr: number,
  rewardCoins = 70
): { completed: boolean; referrerCode?: string } {
  if (depositAmountInr < 200) return { completed: false };
  const masked = referredMobile.length >= 4 ? `••••••${referredMobile.slice(-4)}` : '';
  const refs = loadLocalReferrals();
  const idx = refs.findIndex((r) => r.status === 'pending' && masked && r.referredMobileMasked === masked);
  if (idx === -1) return { completed: false };

  refs[idx] = { ...refs[idx], status: 'completed', rewardCoins: rewardCoins || 70, claimed: false };
  saveLocalReferrals(refs);

  const map = loadLocalAccounts();
  const inviter = Object.values(map).find((a) => a.referralCode.toUpperCase() === refs[idx].referrerCode.toUpperCase());
  if (inviter) {
    inviter.inviteCoinsEarned = (inviter.inviteCoinsEarned || 0) + (rewardCoins || 70);
    map[inviter.mobile] = inviter;
    saveLocalAccounts(map);
  }
  return { completed: true, referrerCode: refs[idx].referrerCode };
}

export function markLocalReferralClaimed(refId: string): boolean {
  const refs = loadLocalReferrals();
  const idx = refs.findIndex((r) => r.id === refId);
  if (idx === -1 || refs[idx].claimed) return false;
  refs[idx] = { ...refs[idx], claimed: true };
  saveLocalReferrals(refs);
  return true;
}

export function creditLocalReferral(
  referrerCode: string,
  referredName: string,
  referredMobile: string,
  rewardCoins = 70
): { credited: boolean; inviter?: LocalAccountRecord } {
  const res = recordPendingLocalReferral(referrerCode, referredName, referredMobile, rewardCoins);
  return { credited: res.recorded, inviter: res.inviter };
}

export function consumePendingInviteBonus(mobile: string): number {
  const norm = normalizeMobile(mobile);
  const map = loadLocalAccounts();
  const acc = map[norm];
  if (!acc || !acc.bonusCoinsPending) return 0;
  const bonus = acc.bonusCoinsPending;
  acc.bonusCoinsPending = 0;
  map[norm] = acc;
  saveLocalAccounts(map);
  return bonus;
}

export async function registerLocalAccount(input: {
  name: string;
  mobile: string;
  email?: string;
  password: string;
  inviteCode?: string;
  referralRewardCoins: number;
  verifiedExternalInvite?: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  account?: LocalAccountRecord;
  inviterCredited?: boolean;
}> {
  const name = sanitizeText(input.name, 60);
  const mobile = normalizeMobile(input.mobile);
  const email = input.email !== undefined ? normalizeEmail(input.email) : '';
  const password = input.password;
  const inviteCode = (input.inviteCode || '').trim().toUpperCase();

  if (name.length < 2) return { ok: false, error: 'Enter your full name (min 2 characters).' };
  if (!isValidMobile(mobile)) return { ok: false, error: 'Enter a valid 10-digit mobile number starting with 6-9.' };
  if (input.email !== undefined && !isValidEmail(email)) {
    return { ok: false, error: 'Enter a valid email address.' };
  }
  if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };
  if (!inviteCode || !/^[A-Z0-9]{4,16}$/.test(inviteCode)) {
    return { ok: false, error: 'Invitation Code is mandatory to register (4–16 letters/numbers).' };
  }

  const map = loadLocalAccounts();
  if (map[mobile]) {
    return { ok: false, error: 'This mobile number is already registered. Please Login.' };
  }
  if (email && Object.values(map).some((a) => (a.email || '').toLowerCase() === email)) {
    return { ok: false, error: 'This email address is already registered. Please Login.' };
  }

  const localInviter = findLocalAccountByReferral(inviteCode);
  const isOfficialDefault = inviteCode === DEFAULT_INVITE_CODE;
  if (!localInviter && !isOfficialDefault && !input.verifiedExternalInvite) {
    return {
      ok: false,
      error: 'Yeh Invitation Code kisi user ka nahi hai. Valid Invitation Code daalein.',
    };
  }

  const salt = makeSalt();
  const passwordHash = await hashPasswordPbkdf2(salt, password);
  const referralCode = generateReferralCode(name);

  let inviterCredited = false;
  const referredBy: string | null = inviteCode;
  if (localInviter) {
    const res = recordPendingLocalReferral(inviteCode, name, mobile, 70);
    inviterCredited = res.recorded;
  }

  const account: LocalAccountRecord = {
    uid: `local_${mobile}`,
    mobile,
    email: email || undefined,
    name,
    passwordSalt: salt,
    passwordHash,
    referralCode,
    referredBy,
    inviteCount: 0,
    inviteCoinsEarned: 0,
    bonusCoinsPending: 0,
    createdAt: Date.now(),
  };

  map[mobile] = account;
  saveLocalAccounts(map);
  return { ok: true, account, inviterCredited };
}

function findAccountByIdentifier(
  map: Record<string, LocalAccountRecord>,
  rawIdentifier: string
): LocalAccountRecord | null {
  const trimmed = rawIdentifier.trim();
  if (trimmed.includes('@')) {
    const email = normalizeEmail(trimmed);
    if (!isValidEmail(email)) return null;
    return Object.values(map).find((a) => (a.email || '').toLowerCase() === email) || null;
  }
  const mobile = normalizeMobile(trimmed);
  if (!isValidMobile(mobile)) return null;
  return map[mobile] || null;
}

export async function loginLocalAccount(
  rawIdentifier: string,
  password: string
): Promise<{ ok: boolean; error?: string; account?: LocalAccountRecord }> {
  const trimmed = rawIdentifier.trim();
  const isEmailInput = trimmed.includes('@');
  if (isEmailInput) {
    if (!isValidEmail(trimmed)) return { ok: false, error: 'Enter a valid email address.' };
  } else if (!isValidMobile(trimmed)) {
    return { ok: false, error: 'Enter a valid 10-digit mobile number or email address.' };
  }
  if (!password) return { ok: false, error: 'Enter your password.' };

  const map = loadLocalAccounts();
  const acc = findAccountByIdentifier(map, trimmed);
  if (!acc) {
    return {
      ok: false,
      error: isEmailInput
        ? 'No account found for this email. Please Register first.'
        : 'No account found for this mobile number. Please Register first.',
    };
  }

  const verify = await verifyPasswordHashLocal(acc.passwordSalt, password, acc.passwordHash);
  if (!verify.ok) {
    return { ok: false, error: 'Incorrect password. Try again or use Forgot Password.' };
  }
  if (verify.needsUpgrade) {
    const nextSalt = makeSalt();
    acc.passwordSalt = nextSalt;
    acc.passwordHash = await hashPasswordPbkdf2(nextSalt, password);
    map[acc.mobile] = acc;
    saveLocalAccounts(map);
  }

  return { ok: true, account: acc };
}

export async function resetLocalPassword(
  rawIdentifier: string,
  verifyName: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = rawIdentifier.trim();
  const isEmailInput = trimmed.includes('@');
  if (isEmailInput ? !isValidEmail(trimmed) : !isValidMobile(trimmed)) {
    return { ok: false, error: 'Enter your registered 10-digit mobile number or email address.' };
  }
  if (newPassword.length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };

  const map = loadLocalAccounts();
  const acc = findAccountByIdentifier(map, trimmed);
  if (!acc) return { ok: false, error: 'Account not found on this device.' };

  const cleanCheck = sanitizeText(verifyName, 60).toLowerCase();
  if (!cleanCheck || acc.name.trim().toLowerCase() !== cleanCheck) {
    return { ok: false, error: 'Registered name does not match our records for this account.' };
  }

  const salt = makeSalt();
  acc.passwordSalt = salt;
  acc.passwordHash = await hashPasswordPbkdf2(salt, newPassword);
  map[acc.mobile] = acc;
  saveLocalAccounts(map);
  return { ok: true };
}
