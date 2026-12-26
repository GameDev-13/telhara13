export const FIELD_LIMITS = {
  displayName: 60,
  bio: 200,
  referralCodeMin: 4,
  referralCodeMax: 16,
  referenceIdMin: 4,
  referenceIdMax: 40,
  subjectMin: 3,
  subjectMax: 120,
  messageMin: 5,
  messageMax: 1000,
  upiIdMax: 100,
  qrUrlMax: 500,
  announcementMax: 300,
  summaryMax: 300,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  referralCodePattern: /^[A-Z0-9]{4,16}$/,
  upiPattern: /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/,
};

export function sanitizeText(value: string, maxLen: number): string {
  // Remove null bytes and non-printable ASCII control characters (except newline/tab)
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

const SAFE_RASTER_DATA_URI = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (SAFE_RASTER_DATA_URI.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function generateReferralCode(seed: string): string {
  const clean = seed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'LUDO';
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
  return `${clean}${rand}`.slice(0, 8);
}

export function formatCoins(value: number): string {
  return new Intl.NumberFormat('en-IN').format(Math.round(value));
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem.toString().padStart(2, '0')}s`;
}

export function normalizeMobile(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 10);
}

export function isValidMobile(raw: string): boolean {
  const digits = normalizeMobile(raw);
  return /^[6-9]\d{9}$/.test(digits);
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase().slice(0, 120);
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function normalizeAccountNumber(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 18);
}

export function isValidAccountNumber(raw: string): boolean {
  const digits = normalizeAccountNumber(raw);
  if (!/^\d{9,18}$/.test(digits)) return false;
  // Reject repeated identical digits like 0000000000 or 9999999999
  if (/^(\d)\1+$/.test(digits)) return false;
  // Reject obvious sequential spam patterns
  const seqAsc = '01234567890123456789';
  const seqDesc = '98765432109876543210';
  if (seqAsc.includes(digits) || seqDesc.includes(digits)) return false;
  return true;
}

export function isValidAccountHolder(raw: string): boolean {
  const cleaned = raw.trim();
  if (cleaned.length < 3 || cleaned.length > 80) return false;
  return /^[A-Za-z][A-Za-z\s.'-]{1,78}[A-Za-z.]$/.test(cleaned);
}

export function isValidBankName(raw: string): boolean {
  const cleaned = raw.trim();
  if (cleaned.length < 3 || cleaned.length > 80) return false;
  // Must contain at least 3 letters (rejects numbers-only fake bank names)
  const letters = cleaned.replace(/[^A-Za-z]/g, '');
  return letters.length >= 3;
}

export function bankNamesMatch(selectedName: string, ifscBankName: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/\b(the|bank|of|india|indian|limited|ltd|private|pvt|cooperative|co-operative|coop|payments|small|finance|national|state)\b/g, ' ')
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const a = norm(selectedName);
  const b = norm(ifscBankName);
  if (!a || !b) return true;
  if (a.includes(b) || b.includes(a)) return true;
  const tokensA = a.split(' ').filter((t) => t.length >= 2);
  const tokensB = b.split(' ').filter((t) => t.length >= 2);
  return tokensA.some((t) => tokensB.includes(t));
}

export function normalizeIfsc(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
}

export function isValidIfsc(raw: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(normalizeIfsc(raw));
}

export function maskAccountNumber(acct: string): string {
  const digits = acct.replace(/\D/g, '');
  if (digits.length <= 4) return digits;
  return `${'•'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}
