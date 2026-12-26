import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import zlib from 'zlib';
import { createServer as createViteServer } from 'vite';
import type { NextFunction, Request, Response } from 'express';
import {
  attachMultiplayerServer,
  closeActiveRoom,
  getMpConfig,
  listActiveRooms,
  updateMpConfig,
} from './server-multiplayer';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const AUTH_STORE_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const DEMO_STORE_FILE = path.resolve(DATA_DIR, 'demo-accounts.json');
const REGISTERED_USERS_FILE = path.resolve(DATA_DIR, 'registered-users.json');
const ADMIN_NOTIFS_FILE = path.resolve(DATA_DIR, 'admin-notifications.json');

const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 16
    ? process.env.ADMIN_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const ALLOWED_PERMISSION_KEYS = new Set<string>([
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
]);

interface StoredCredential {
  salt: string;
  hash: string;
}

interface StoredSuperAdmin {
  loginId: string;
  displayName: string;
  cred: StoredCredential;
  credVersion?: number;
  updatedAt: number;
}

interface StoredManager {
  id: string;
  loginId: string;
  displayName: string;
  linkedEmail: string;
  status: 'active' | 'off_duty' | 'suspended';
  shiftNote: string;
  permissions: string[];
  cred: StoredCredential;
  credVersion?: number;
  createdAt: number;
  updatedAt: number;
  lastLoginAt: number | null;
}

interface AdminAuthStore {
  superAdmin: StoredSuperAdmin | null;
  managers: StoredManager[];
  ownerAway: boolean;
  handoverNote: string;
}

interface TokenPayload {
  sub: string;
  loginId: string;
  displayName: string;
  role: 'super_admin' | 'manager';
  cv?: number;
  exp: number;
}

interface AuthedRequest extends Request {
  adminSession?: TokenPayload & { permissions: string[] };
}

function defaultStore(): AdminAuthStore {
  return {
    superAdmin: null,
    managers: [],
    ownerAway: false,
    handoverNote: 'Owner is currently offline. Please handle live deposits, withdrawals, matches, and player support smoothly.',
  };
}

function ensureSafeDataPath(target: string): void {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
}

let adminStoreCache: { value: AdminAuthStore; mtimeMs: number } | null = null;

function readStore(): AdminAuthStore {
  ensureSafeDataPath(AUTH_STORE_FILE);
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) {
      adminStoreCache = null;
      return defaultStore();
    }
    const stat = fs.statSync(AUTH_STORE_FILE);
    if (adminStoreCache && adminStoreCache.mtimeMs === stat.mtimeMs) {
      return adminStoreCache.value;
    }
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminAuthStore>;
    const normalized: AdminAuthStore = {
      superAdmin: parsed.superAdmin || null,
      managers: Array.isArray(parsed.managers) ? parsed.managers : [],
      ownerAway: Boolean(parsed.ownerAway),
      handoverNote:
        typeof parsed.handoverNote === 'string' && parsed.handoverNote.trim()
          ? parsed.handoverNote.slice(0, 300)
          : defaultStore().handoverNote,
    };
    adminStoreCache = { value: normalized, mtimeMs: stat.mtimeMs };
    return normalized;
  } catch {
    return defaultStore();
  }
}

function writeStore(store: AdminAuthStore): void {
  ensureSafeDataPath(AUTH_STORE_FILE);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${AUTH_STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, AUTH_STORE_FILE);
  try {
    adminStoreCache = { value: store, mtimeMs: fs.statSync(AUTH_STORE_FILE).mtimeMs };
  } catch {
    adminStoreCache = null;
  }
}

function hashPassword(password: string): StoredCredential {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasswordHash(password: string, cred: StoredCredential): boolean {
  try {
    const derived = crypto.scryptSync(password, cred.salt, 64);
    const expected = Buffer.from(cred.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    if (decoded.role !== 'super_admin' && decoded.role !== 'manager') return null;
    return decoded;
  } catch {
    return null;
  }
}

function sanitizeLoginId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().slice(0, 80);
}

function isValidLoginId(id: string): boolean {
  return id.length >= 3 && id.length <= 80 && /^[a-z0-9._@+\-]+$/i.test(id);
}

function validateStrongAdminPassword(password: string): string | null {
  if (password.length < 15 || password.length > 128) {
    return 'Password must be between 15 and 128 characters.';
  }
  if (!/[A-Za-z]/.test(password)) {
    return 'Password must include at least one letter.';
  }
  if (!/\d/.test(password)) {
    return 'Password must include at least one number.';
  }
  if (!password.includes('@')) {
    return 'Password must include at least one @ symbol.';
  }
  return null;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function filterPermissions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && ALLOWED_PERMISSION_KEYS.has(item)) {
      out.add(item);
    }
  }
  return Array.from(out);
}

function publicManager(m: StoredManager) {
  return {
    id: m.id,
    loginId: m.loginId,
    displayName: m.displayName,
    linkedEmail: m.linkedEmail,
    status: m.status,
    shiftNote: m.shiftNote,
    permissions: m.permissions,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
    lastLoginAt: m.lastLoginAt,
  };
}

function getEnvAdminCreds(): { loginId: string; passcode: string } | null {
  const passcode = (process.env.ADMIN_PASSCODE || '').trim();
  if (!passcode) return null;
  const loginId = sanitizeLoginId(process.env.ADMIN_ID || 'admin') || 'admin';
  return { loginId, passcode };
}

// In-memory rate limiter for auth endpoints
const authAttempts = new Map<string, number[]>();
function isRateLimited(key: string, maxHits = 15, windowMs = 5 * 60 * 1000): boolean {
  const now = Date.now();
  const hits = (authAttempts.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= maxHits) {
    authAttempts.set(key, hits);
    return true;
  }
  hits.push(now);
  authAttempts.set(key, hits);
  return false;
}

let claimInFlight = false;

function extractBearer(req: Request): string | null {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

function resolveSession(req: Request): (TokenPayload & { permissions: string[]; envOverride?: boolean }) | null {
  const token = extractBearer(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  if (payload.role === 'super_admin') {
    const store = readStore();
    const expectedCv = store.superAdmin?.credVersion ?? 0;
    if (store.superAdmin && (payload.cv ?? 0) !== expectedCv) {
      return null;
    }
    return { ...payload, permissions: Array.from(ALLOWED_PERMISSION_KEYS) };
  }
  const store = readStore();
  const mgr = store.managers.find((m) => m.id === payload.sub);
  if (!mgr || mgr.status !== 'active') return null;
  if ((payload.cv ?? 0) !== (mgr.credVersion ?? 0)) return null;
  return {
    ...payload,
    loginId: mgr.loginId,
    displayName: mgr.displayName,
    permissions: mgr.permissions,
  };
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = resolveSession(req);
  if (!session || session.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin authentication required.' });
    return;
  }
  req.adminSession = session;
  next();
}

const FIREBASE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

function loadFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (typeof cfg.projectId === 'string' && cfg.projectId.trim()) {
        return cfg.projectId.trim();
      }
    }
  } catch {
    // ignore
  }
  return (process.env.FIREBASE_PROJECT_ID || '').trim();
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const OWNER_ADMIN_EMAILS = (process.env.OWNER_ADMIN_EMAIL || 'avirajsingh5575@gmail.com')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && now < certCache.expiresAt) {
    return certCache.certs;
  }
  const resp = await fetch(FIREBASE_CERT_URL, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) {
    throw new Error(`Certificate fetch failed (${resp.status})`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.min(Math.max(Number(maxAgeMatch[1]), 300), 21600) : 3600;
  certCache = { certs, expiresAt: now + ttlSec * 1000 };
  return certs;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseOwnerIdToken(idToken: string): Promise<{ email: string; name: string } | null> {
  if (!FIREBASE_PROJECT_ID || OWNER_ADMIN_EMAILS.length === 0) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = base64UrlDecode(sigB64);
  if (!verifier.verify(cert, sigBuf)) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== expectedIssuer) return null;
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) return null;
  if (payload.email_verified !== true || typeof payload.email !== 'string') return null;

  const verifiedEmail = payload.email.trim().toLowerCase();
  const isOwnerMatch = OWNER_ADMIN_EMAILS.some((allowed) => timingSafeTextEqual(verifiedEmail, allowed));
  if (!isOwnerMatch) {
    return null;
  }

  return {
    email: verifiedEmail,
    name: sanitizeText(payload.name, 60) || 'Super Admin',
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (iframe-safe: omits X-Frame-Options; COOP preserves Google Sign-In popup)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' data: https://fonts.gstatic.com",
          "img-src 'self' data: blob: https:",
          "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://ifsc.razorpay.com wss: ws:",
          "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; ')
      );
    }
    next();
  });

  // Zero-dependency Brotli / GZIP compression for text, JSON, JS, CSS, HTML & SVG (>= 1 KB)
  app.use((req, res, next) => {
    if (req.path === '/api/admin/stream' || req.method === 'HEAD') {
      next();
      return;
    }
    const accept = String(req.headers['accept-encoding'] || '');
    const useBr = accept.includes('br');
    const useGzip = !useBr && accept.includes('gzip');
    if (!useBr && !useGzip) {
      next();
      return;
    }
    const origSend = res.send.bind(res);
    res.send = (body?: unknown): Response => {
      if (res.headersSent || res.getHeader('Content-Encoding')) {
        return origSend(body);
      }
      const ctype = String(res.getHeader('Content-Type') || '');
      const isCompressible = /json|text|javascript|ecmascript|css|svg|xml/i.test(ctype);
      if (!isCompressible || body === undefined || body === null) {
        return origSend(body);
      }
      const buf = Buffer.isBuffer(body)
        ? body
        : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8');
      if (buf.length < 1024) {
        return origSend(body);
      }
      try {
        const compressed = useBr
          ? zlib.brotliCompressSync(buf, {
              params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
            })
          : zlib.gzipSync(buf, { level: 6 });
        res.setHeader('Content-Encoding', useBr ? 'br' : 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        return origSend(compressed);
      } catch {
        return origSend(body);
      }
    };
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  // Public lightweight health-check endpoint (no secrets or internal paths)
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      uptimeSec: Math.floor(process.uptime()),
      timestamp: Date.now(),
    });
  });

  // Never allow browsers or proxies to cache sensitive auth/admin/demo API payloads
  app.use(['/api/admin', '/api/demo', '/api/auth'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Global baseline API rate limit (excludes SSE stream & health check)
  app.use('/api', (req, res, next) => {
    if (req.path === '/admin/stream' || req.path === '/health') {
      next();
      return;
    }
    const ip = req.ip || 'unknown';
    if (isRateLimited(`global_api:${ip}`, 240, 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
      return;
    }
    next();
  });

  app.get('/api/admin/auth/status', (_req, res) => {
    const store = readStore();
    const envAdmin = getEnvAdminCreds();
    const overrideActive = Boolean(store.superAdmin);
    res.json({
      envConfigured: Boolean(envAdmin && !overrideActive),
      claimed: overrideActive,
      superAdminLoginId: null,
      ownerAway: store.ownerAway,
      handoverNote: store.handoverNote,
      managerCount: store.managers.length,
    });
  });

  // One-time first-run claim when ADMIN_PASSCODE is unset and no Super Admin exists yet
  app.post('/api/admin/auth/claim', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`claim:${ip}`, 10)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    if (getEnvAdminCreds()) {
      res.status(409).json({ error: 'Admin credentials are managed via environment secrets (ADMIN_ID / ADMIN_PASSCODE).' });
      return;
    }
    if (claimInFlight) {
      res.status(409).json({ error: 'Setup already in progress.' });
      return;
    }
    claimInFlight = true;
    try {
      const store = readStore();
      if (store.superAdmin) {
        res.status(409).json({ error: 'Super Admin ID & Password have already been set up. Please sign in.' });
        return;
      }
      const loginId = sanitizeLoginId(req.body?.loginId);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const displayName = sanitizeText(req.body?.displayName, 60) || 'Super Admin';
      if (!isValidLoginId(loginId)) {
        res.status(400).json({ error: 'Enter a valid Admin ID (3–80 chars: letters, numbers, . _ - @).' });
        return;
      }
      const passErr = validateStrongAdminPassword(password);
      if (passErr) {
        res.status(400).json({ error: passErr });
        return;
      }
      store.superAdmin = {
        loginId,
        displayName,
        cred: hashPassword(password),
        credVersion: 1,
        updatedAt: Date.now(),
      };
      writeStore(store);

      const payload: TokenPayload = {
        sub: 'super_admin',
        loginId,
        displayName,
        role: 'super_admin',
        cv: 1,
        exp: Date.now() + SESSION_TTL_MS,
      };
      res.status(201).json({
        token: signToken(payload),
        session: {
          sub: payload.sub,
          loginId: payload.loginId,
          displayName: payload.displayName,
          role: payload.role,
          permissions: Array.from(ALLOWED_PERMISSION_KEYS),
          ownerAway: store.ownerAway,
          handoverNote: store.handoverNote,
        },
      });
    } finally {
      claimInFlight = false;
    }
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`login:${ip}`, 15)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 5 minutes.' });
      return;
    }
    const loginId = sanitizeLoginId(req.body?.loginId);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!loginId || !password) {
      res.status(400).json({ error: 'Enter both Admin/Manager ID and Password.' });
      return;
    }

    const store = readStore();
    const envAdmin = getEnvAdminCreds();

    // 1. Check Super Admin (panel-updated salted hash takes precedence over initial bootstrap env secret)
    if (store.superAdmin) {
      if (timingSafeTextEqual(loginId, store.superAdmin.loginId) && verifyPasswordHash(password, store.superAdmin.cred)) {
        const payload: TokenPayload = {
          sub: 'super_admin',
          loginId: store.superAdmin.loginId,
          displayName: store.superAdmin.displayName,
          role: 'super_admin',
          cv: store.superAdmin.credVersion ?? 0,
          exp: Date.now() + SESSION_TTL_MS,
        };
        res.json({
          token: signToken(payload),
          session: {
            sub: payload.sub,
            loginId: payload.loginId,
            displayName: payload.displayName,
            role: payload.role,
            permissions: Array.from(ALLOWED_PERMISSION_KEYS),
            ownerAway: store.ownerAway,
            handoverNote: store.handoverNote,
          },
        });
        return;
      }
    } else if (envAdmin) {
      if (timingSafeTextEqual(loginId, envAdmin.loginId) && timingSafeTextEqual(password, envAdmin.passcode)) {
        const payload: TokenPayload = {
          sub: 'super_admin',
          loginId: envAdmin.loginId,
          displayName: 'Super Admin',
          role: 'super_admin',
          exp: Date.now() + SESSION_TTL_MS,
        };
        res.json({
          token: signToken(payload),
          session: {
            sub: payload.sub,
            loginId: payload.loginId,
            displayName: payload.displayName,
            role: payload.role,
            permissions: Array.from(ALLOWED_PERMISSION_KEYS),
            ownerAway: store.ownerAway,
            handoverNote: store.handoverNote,
          },
        });
        return;
      }
    }

    // 2. Check Manager accounts
    const mgrIdx = store.managers.findIndex((m) => timingSafeTextEqual(m.loginId, loginId));
    if (mgrIdx !== -1) {
      const mgr = store.managers[mgrIdx];
      if (!verifyPasswordHash(password, mgr.cred)) {
        res.status(401).json({ error: 'Invalid ID or Password.' });
        return;
      }
      if (mgr.status === 'suspended') {
        res.status(403).json({ error: 'This Manager account has been suspended by the Owner.' });
        return;
      }
      if (mgr.status === 'off_duty') {
        res.status(403).json({ error: 'This Manager account is currently switched Off Duty by the Owner.' });
        return;
      }
      store.managers[mgrIdx] = { ...mgr, lastLoginAt: Date.now() };
      writeStore(store);

      const payload: TokenPayload = {
        sub: mgr.id,
        loginId: mgr.loginId,
        displayName: mgr.displayName,
        role: 'manager',
        cv: mgr.credVersion ?? 0,
        exp: Date.now() + SESSION_TTL_MS,
      };
      res.json({
        token: signToken(payload),
        session: {
          sub: payload.sub,
          loginId: mgr.loginId,
          displayName: mgr.displayName,
          role: 'manager',
          permissions: mgr.permissions,
          shiftNote: mgr.shiftNote,
          ownerAway: store.ownerAway,
          handoverNote: store.handoverNote,
        },
      });
      return;
    }

    res.status(401).json({ error: 'Invalid ID or Password.' });
  });

  app.post('/api/admin/auth/google-exchange', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`google:${ip}`, 15)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 5 minutes.' });
      return;
    }
    const idToken = extractBearer(req);
    if (!idToken) {
      res.status(401).json({ error: 'Missing Google sign-in token.' });
      return;
    }
    try {
      const owner = await verifyFirebaseOwnerIdToken(idToken);
      if (!owner) {
        res.status(403).json({ error: 'Only the verified Owner Google account can unlock Super Admin controls.' });
        return;
      }
      const store = readStore();
      const payload: TokenPayload = {
        sub: 'super_admin',
        loginId: owner.email,
        displayName: owner.name,
        role: 'super_admin',
        cv: store.superAdmin?.credVersion ?? 0,
        exp: Date.now() + SESSION_TTL_MS,
      };
      res.json({
        token: signToken(payload),
        session: {
          sub: payload.sub,
          loginId: payload.loginId,
          displayName: payload.displayName,
          role: payload.role,
          permissions: Array.from(ALLOWED_PERMISSION_KEYS),
          ownerAway: store.ownerAway,
          handoverNote: store.handoverNote,
        },
      });
    } catch {
      res.status(502).json({ error: 'Unable to verify Google sign-in right now. Please try again.' });
    }
  });

  app.get('/api/admin/auth/me', (req, res) => {
    const session = resolveSession(req);
    if (!session) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    const store = readStore();
    const mgr = session.role === 'manager' ? store.managers.find((m) => m.id === session.sub) : null;
    res.json({
      session: {
        sub: session.sub,
        loginId: session.loginId,
        displayName: session.displayName,
        role: session.role,
        permissions: session.permissions,
        shiftNote: mgr?.shiftNote || '',
        ownerAway: store.ownerAway,
        handoverNote: store.handoverNote,
      },
    });
  });

  app.post('/api/admin/auth/change-credentials', requireSuperAdmin, (req: AuthedRequest, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`change_creds:${ip}`, 10)) {
      res.status(429).json({ error: 'Too many credential change attempts. Please wait 5 minutes.' });
      return;
    }
    const store = readStore();
    const envAdmin = getEnvAdminCreds();
    if (!store.superAdmin && !envAdmin) {
      res.status(400).json({ error: 'Super Admin credentials have not been set up yet.' });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const currentValid = store.superAdmin
      ? verifyPasswordHash(currentPassword, store.superAdmin.cred)
      : envAdmin
      ? timingSafeTextEqual(currentPassword, envAdmin.passcode)
      : false;
    if (!currentValid) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const fallbackLoginId = store.superAdmin ? store.superAdmin.loginId : envAdmin!.loginId;
    const fallbackDisplayName = store.superAdmin ? store.superAdmin.displayName : 'Super Admin';
    const nextLoginId = sanitizeLoginId(req.body?.newLoginId) || fallbackLoginId;
    const nextDisplayName = sanitizeText(req.body?.newDisplayName, 60) || fallbackDisplayName;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!isValidLoginId(nextLoginId)) {
      res.status(400).json({ error: 'New Admin ID must be 3–80 valid characters (letters, numbers, . _ - @).' });
      return;
    }
    if (store.managers.some((m) => m.loginId === nextLoginId)) {
      res.status(409).json({ error: 'This ID is already used by a Manager account.' });
      return;
    }
    if (!store.superAdmin && !newPassword) {
      res.status(400).json({ error: 'Enter a new strong password (15+ chars with letter, number, and @) to complete setup.' });
      return;
    }
    if (newPassword) {
      const passErr = validateStrongAdminPassword(newPassword);
      if (passErr) {
        res.status(400).json({ error: passErr });
        return;
      }
    }

    const nextCv = (store.superAdmin?.credVersion ?? 0) + 1;
    const now = Date.now();
    store.superAdmin = {
      loginId: nextLoginId,
      displayName: nextDisplayName,
      cred: newPassword ? hashPassword(newPassword) : store.superAdmin!.cred,
      credVersion: nextCv,
      updatedAt: now,
    };
    writeStore(store);

    const payload: TokenPayload = {
      sub: 'super_admin',
      loginId: nextLoginId,
      displayName: nextDisplayName,
      role: 'super_admin',
      cv: nextCv,
      exp: now + SESSION_TTL_MS,
    };
    res.json({
      token: signToken(payload),
      superAdminUpdatedAt: now,
      session: {
        sub: payload.sub,
        loginId: payload.loginId,
        displayName: payload.displayName,
        role: payload.role,
        permissions: Array.from(ALLOWED_PERMISSION_KEYS),
        ownerAway: store.ownerAway,
        handoverNote: store.handoverNote,
      },
    });
  });

  // Verified Owner Google account (cryptographically verified ID token) can set/reset Super Admin credentials
  // enforcing a strict 15+ char password containing letters, numbers, and '@'. Never accepts random passwords on login.
  app.post('/api/admin/auth/owner-reset-credentials', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`owner_reset:${ip}`, 10)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 5 minutes.' });
      return;
    }
    const idToken = extractBearer(req);
    if (!idToken) {
      res.status(401).json({ error: 'Verified Owner Google sign-in token required.' });
      return;
    }
    try {
      const owner = await verifyFirebaseOwnerIdToken(idToken);
      if (!owner) {
        res.status(403).json({ error: 'Sirf authorized Owner Gmail hi Super Admin password reset kar sakta hai.' });
        return;
      }
      const store = readStore();
      const envAdmin = getEnvAdminCreds();
      const fallbackLoginId = store.superAdmin?.loginId || envAdmin?.loginId || owner.email;
      const nextLoginId = sanitizeLoginId(req.body?.newLoginId) || fallbackLoginId;
      const nextDisplayName = sanitizeText(req.body?.newDisplayName, 60) || store.superAdmin?.displayName || owner.name || 'Super Admin';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!isValidLoginId(nextLoginId)) {
        res.status(400).json({ error: 'Admin Login ID must be 3–80 valid characters (letters, numbers, . _ - @).' });
        return;
      }
      if (store.managers.some((m) => m.loginId === nextLoginId)) {
        res.status(409).json({ error: 'This ID is already used by a Manager account.' });
        return;
      }
      const passErr = validateStrongAdminPassword(newPassword);
      if (passErr) {
        res.status(400).json({ error: passErr });
        return;
      }

      const nextCv = (store.superAdmin?.credVersion ?? 0) + 1;
      const now = Date.now();
      store.superAdmin = {
        loginId: nextLoginId,
        displayName: nextDisplayName,
        cred: hashPassword(newPassword),
        credVersion: nextCv,
        updatedAt: now,
      };
      writeStore(store);

      const payload: TokenPayload = {
        sub: 'super_admin',
        loginId: nextLoginId,
        displayName: nextDisplayName,
        role: 'super_admin',
        cv: nextCv,
        exp: now + SESSION_TTL_MS,
      };
      res.json({
        token: signToken(payload),
        superAdminUpdatedAt: now,
        session: {
          sub: payload.sub,
          loginId: payload.loginId,
          displayName: payload.displayName,
          role: payload.role,
          permissions: Array.from(ALLOWED_PERMISSION_KEYS),
          ownerAway: store.ownerAway,
          handoverNote: store.handoverNote,
        },
      });
    } catch {
      res.status(502).json({ error: 'Unable to verify Owner Google token right now. Please try again.' });
    }
  });

  app.get('/api/admin/managers', requireSuperAdmin, (_req, res) => {
    const store = readStore();
    const envAdmin = getEnvAdminCreds();
    res.json({
      managers: store.managers.map(publicManager),
      ownerAway: store.ownerAway,
      handoverNote: store.handoverNote,
      envConfigured: Boolean(envAdmin && !store.superAdmin),
      superAdminLoginId: store.superAdmin?.loginId || envAdmin?.loginId || null,
      superAdminUpdatedAt: store.superAdmin?.updatedAt || null,
    });
  });

  app.post('/api/admin/managers', requireSuperAdmin, (req, res) => {
    const store = readStore();
    const loginId = sanitizeLoginId(req.body?.loginId);
    const displayName = sanitizeText(req.body?.displayName, 60);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const linkedEmail = sanitizeText(req.body?.linkedEmail, 120).toLowerCase();
    const shiftNote = sanitizeText(req.body?.shiftNote, 200);
    const permissions = filterPermissions(req.body?.permissions);

    if (!displayName || displayName.length < 2) {
      res.status(400).json({ error: 'Enter a manager display name (min 2 chars).' });
      return;
    }
    if (!isValidLoginId(loginId)) {
      res.status(400).json({ error: 'Enter a valid Manager ID (3–80 chars: letters, numbers, . _ - @).' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Manager password must be between 8 and 128 characters.' });
      return;
    }
    if (permissions.length === 0) {
      res.status(400).json({ error: 'Select at least one right/permission for this manager.' });
      return;
    }
    const envAdmin = getEnvAdminCreds();
    const superId = envAdmin ? envAdmin.loginId : store.superAdmin?.loginId;
    if ((superId && superId === loginId) || store.managers.some((m) => m.loginId === loginId)) {
      res.status(409).json({ error: 'This login ID is already taken.' });
      return;
    }

    const now = Date.now();
    const created: StoredManager = {
      id: `mgr_${crypto.randomBytes(6).toString('hex')}`,
      loginId,
      displayName,
      linkedEmail,
      status: 'active',
      shiftNote,
      permissions,
      cred: hashPassword(password),
      credVersion: 1,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    };
    store.managers.unshift(created);
    writeStore(store);
    res.status(201).json({ manager: publicManager(created) });
  });

  app.patch('/api/admin/managers/:id', requireSuperAdmin, (req, res) => {
    const store = readStore();
    const targetId = sanitizeText(req.params.id, 64);
    const idx = store.managers.findIndex((m) => m.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Manager account not found.' });
      return;
    }
    const existing = store.managers[idx];
    const next: StoredManager = { ...existing, updatedAt: Date.now() };

    if (typeof req.body?.displayName === 'string') {
      const name = sanitizeText(req.body.displayName, 60);
      if (name.length >= 2) next.displayName = name;
    }
    if (typeof req.body?.linkedEmail === 'string') {
      next.linkedEmail = sanitizeText(req.body.linkedEmail, 120).toLowerCase();
    }
    if (typeof req.body?.shiftNote === 'string') {
      next.shiftNote = sanitizeText(req.body.shiftNote, 200);
    }
    if (req.body?.status === 'active' || req.body?.status === 'off_duty' || req.body?.status === 'suspended') {
      next.status = req.body.status;
    }
    if (Array.isArray(req.body?.permissions)) {
      const perms = filterPermissions(req.body.permissions);
      if (perms.length === 0) {
        res.status(400).json({ error: 'Keep at least one permission enabled or set status to Off Duty.' });
        return;
      }
      next.permissions = perms;
    }
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 8 || req.body.newPassword.length > 128) {
        res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
        return;
      }
      next.cred = hashPassword(req.body.newPassword);
      next.credVersion = (existing.credVersion ?? 0) + 1;
    }

    store.managers[idx] = next;
    writeStore(store);
    res.json({ manager: publicManager(next) });
  });

  app.delete('/api/admin/managers/:id', requireSuperAdmin, (req, res) => {
    const store = readStore();
    const targetId = sanitizeText(req.params.id, 64);
    const before = store.managers.length;
    store.managers = store.managers.filter((m) => m.id !== targetId);
    if (store.managers.length === before) {
      res.status(404).json({ error: 'Manager account not found.' });
      return;
    }
    writeStore(store);
    res.json({ ok: true });
  });

  app.patch('/api/admin/handover', requireSuperAdmin, (req, res) => {
    const store = readStore();
    if (typeof req.body?.ownerAway === 'boolean') {
      store.ownerAway = req.body.ownerAway;
    }
    if (typeof req.body?.handoverNote === 'string') {
      store.handoverNote = sanitizeText(req.body.handoverNote, 300) || defaultStore().handoverNote;
    }
    writeStore(store);
    res.json({ ownerAway: store.ownerAway, handoverNote: store.handoverNote });
  });

  // LIVE ONLINE MULTIPLAYER ADMIN CONTROLS
  app.get('/api/admin/mp/rooms', (req, res) => {
    const session = resolveSession(req);
    if (!session || (session.role !== 'super_admin' && !session.permissions.includes('matches') && !session.permissions.includes('modes'))) {
      res.status(403).json({ error: 'Admin permission required.' });
      return;
    }
    res.json({
      config: getMpConfig(),
      rooms: listActiveRooms(),
      serverNow: Date.now(),
    });
  });

  app.patch('/api/admin/mp/config', (req, res) => {
    const session = resolveSession(req);
    if (!session || (session.role !== 'super_admin' && !session.permissions.includes('modes'))) {
      res.status(403).json({ error: 'Admin modes permission required.' });
      return;
    }
    const next = updateMpConfig({
      onlineEnabled: typeof req.body?.onlineEnabled === 'boolean' ? req.body.onlineEnabled : undefined,
      allowBetMatches: typeof req.body?.allowBetMatches === 'boolean' ? req.body.allowBetMatches : undefined,
      inviteExpiryMinutes: typeof req.body?.inviteExpiryMinutes === 'number' ? req.body.inviteExpiryMinutes : undefined,
      maxPlayers: typeof req.body?.maxPlayers === 'number' ? req.body.maxPlayers : undefined,
    });
    res.json({ config: next });
  });

  app.delete('/api/admin/mp/rooms/:code', (req, res) => {
    const session = resolveSession(req);
    if (!session || (session.role !== 'super_admin' && !session.permissions.includes('matches'))) {
      res.status(403).json({ error: 'Admin matches permission required.' });
      return;
    }
    const ok = closeActiveRoom(String(req.params.code || ''));
    if (!ok) {
      res.status(404).json({ error: 'Active room not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // ADMIN-GENERATED DEMO ACCOUNTS (Server-authoritative, scrypt-hashed passwords)
  // =========================================================================
  interface StoredDemoAccount {
    id: string;
    loginId: string;
    displayName: string;
    balance: number;
    status: 'active' | 'suspended';
    note: string;
    cred: StoredCredential;
    createdAt: number;
    updatedAt: number;
    lastLoginAt: number | null;
  }

  interface DemoTokenPayload {
    kind: 'demo';
    sub: string;
    loginId: string;
    exp: number;
  }

  function readDemoStore(): StoredDemoAccount[] {
    ensureSafeDataPath(DEMO_STORE_FILE);
    try {
      if (!fs.existsSync(DEMO_STORE_FILE)) return [];
      const raw = fs.readFileSync(DEMO_STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed?.accounts) ? parsed.accounts : [];
    } catch {
      return [];
    }
  }

  function writeDemoStore(accounts: StoredDemoAccount[]): void {
    ensureSafeDataPath(DEMO_STORE_FILE);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = `${DEMO_STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify({ accounts }, null, 2), { mode: 0o600 });
    fs.renameSync(tmpFile, DEMO_STORE_FILE);
  }

  function publicDemoAccount(a: StoredDemoAccount) {
    return {
      id: a.id,
      loginId: a.loginId,
      displayName: a.displayName,
      balance: Math.max(0, Math.floor(Number(a.balance) || 0)),
      status: a.status,
      note: a.note || '',
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      lastLoginAt: a.lastLoginAt,
    };
  }

  function signDemoToken(payload: DemoTokenPayload): string {
    const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
    return `${data}.${sig}`;
  }

  function verifyDemoToken(token: string): DemoTokenPayload | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 2) return null;
      const [data, sig] = parts;
      const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
      const sigBuf = Buffer.from(sig);
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
      }
      const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as DemoTokenPayload;
      if (!decoded || decoded.kind !== 'demo' || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
        return null;
      }
      return decoded;
    } catch {
      return null;
    }
  }

  function requireUsersAdmin(req: Request, res: Response): boolean {
    const session = resolveSession(req);
    if (!session || (session.role !== 'super_admin' && !session.permissions.includes('users'))) {
      res.status(403).json({ error: 'Admin permission required to manage demo accounts.' });
      return false;
    }
    return true;
  }

  app.get('/api/admin/demo-accounts', (req, res) => {
    if (!requireUsersAdmin(req, res)) return;
    const accounts = readDemoStore().map(publicDemoAccount);
    res.json({ accounts });
  });

  app.post('/api/admin/demo-accounts', (req, res) => {
    if (!requireUsersAdmin(req, res)) return;
    const rawId = typeof req.body?.loginId === 'string' ? req.body.loginId.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '') : '';
    const displayName = sanitizeText(req.body?.displayName, 60) || 'Demo Player';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const note = sanitizeText(req.body?.note, 160);
    const startBalance = Math.min(10000000, Math.max(0, Math.floor(Number(req.body?.balance) || 0)));

    if (rawId.length < 4 || rawId.length > 32) {
      res.status(400).json({ error: 'Demo Login ID must be 4–32 characters (letters, digits, ., _, -).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Demo password must be 6–128 characters.' });
      return;
    }

    const accounts = readDemoStore();
    if (accounts.some((a) => a.loginId.toUpperCase() === rawId)) {
      res.status(409).json({ error: 'A demo account with this Login ID already exists.' });
      return;
    }

    const now = Date.now();
    const created: StoredDemoAccount = {
      id: `demo_${crypto.randomBytes(6).toString('hex')}`,
      loginId: rawId,
      displayName,
      balance: startBalance,
      status: 'active',
      note,
      cred: hashPassword(password),
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    };
    accounts.unshift(created);
    writeDemoStore(accounts);
    res.status(201).json({ account: publicDemoAccount(created) });
  });

  app.patch('/api/admin/demo-accounts/:id', (req, res) => {
    if (!requireUsersAdmin(req, res)) return;
    const targetId = sanitizeText(req.params.id, 64);
    const accounts = readDemoStore();
    const idx = accounts.findIndex((a) => a.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Demo account not found.' });
      return;
    }
    const next: StoredDemoAccount = { ...accounts[idx], updatedAt: Date.now() };
    if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
      next.displayName = sanitizeText(req.body.displayName, 60);
    }
    if (typeof req.body?.note === 'string') {
      next.note = sanitizeText(req.body.note, 160);
    }
    if (req.body?.status === 'active' || req.body?.status === 'suspended') {
      next.status = req.body.status;
    }
    if (req.body?.balance !== undefined) {
      const parsedBal = Math.floor(Number(req.body.balance));
      if (!Number.isFinite(parsedBal) || parsedBal < 0 || parsedBal > 100000000) {
        res.status(400).json({ error: 'Balance must be between ₹0 and ₹10,00,00,000.' });
        return;
      }
      next.balance = parsedBal;
    }
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 6 || req.body.newPassword.length > 128) {
        res.status(400).json({ error: 'New password must be 6–128 characters.' });
        return;
      }
      next.cred = hashPassword(req.body.newPassword);
    }
    accounts[idx] = next;
    writeDemoStore(accounts);
    res.json({ account: publicDemoAccount(next) });
  });

  app.delete('/api/admin/demo-accounts/:id', (req, res) => {
    if (!requireUsersAdmin(req, res)) return;
    const targetId = sanitizeText(req.params.id, 64);
    const accounts = readDemoStore();
    const filtered = accounts.filter((a) => a.id !== targetId);
    if (filtered.length === accounts.length) {
      res.status(404).json({ error: 'Demo account not found.' });
      return;
    }
    writeDemoStore(filtered);
    res.json({ ok: true });
  });

  // Player Demo Login (Only Admin-panel-generated accounts work!)
  app.post('/api/demo/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`demo_login:${ip}`, 20, 5 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }
    const rawId = typeof req.body?.loginId === 'string' ? req.body.loginId.trim().toUpperCase().slice(0, 40) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!rawId || !password) {
      res.status(400).json({ ok: false, error: 'Enter Demo ID and password.' });
      return;
    }
    const accounts = readDemoStore();
    const idx = accounts.findIndex((a) => a.loginId.toUpperCase() === rawId);
    if (idx === -1) {
      res.status(404).json({ ok: false, notDemo: true, error: 'Demo account not found.' });
      return;
    }
    const acc = accounts[idx];
    if (acc.status !== 'active') {
      res.status(403).json({ ok: false, error: 'This demo account is paused by Admin.' });
      return;
    }
    if (!verifyPasswordHash(password, acc.cred)) {
      res.status(401).json({ ok: false, error: 'Incorrect demo account password.' });
      return;
    }
    accounts[idx] = { ...acc, lastLoginAt: Date.now(), updatedAt: Date.now() };
    writeDemoStore(accounts);
    const token = signDemoToken({
      kind: 'demo',
      sub: acc.id,
      loginId: acc.loginId,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    res.json({ ok: true, token, demoAccount: publicDemoAccount(accounts[idx]) });
  });

  app.get('/api/demo/me', (req, res) => {
    const token = extractBearer(req);
    const payload = token ? verifyDemoToken(token) : null;
    if (!payload) {
      res.status(401).json({ ok: false, error: 'Valid demo session required.' });
      return;
    }
    const acc = readDemoStore().find((a) => a.id === payload.sub);
    if (!acc || acc.status !== 'active') {
      res.status(403).json({ ok: false, error: 'Demo account is no longer active.' });
      return;
    }
    res.json({ ok: true, demoAccount: publicDemoAccount(acc) });
  });

  app.post('/api/demo/balance', (req, res) => {
    const token = extractBearer(req);
    const payload = token ? verifyDemoToken(token) : null;
    if (!payload) {
      res.status(401).json({ ok: false, error: 'Valid demo session required.' });
      return;
    }
    const accounts = readDemoStore();
    const idx = accounts.findIndex((a) => a.id === payload.sub);
    if (idx === -1 || accounts[idx].status !== 'active') {
      res.status(403).json({ ok: false, error: 'Demo account is no longer active.' });
      return;
    }
    const addAmount = req.body?.addAmount !== undefined ? Math.floor(Number(req.body.addAmount)) : null;
    const setBalance = req.body?.setBalance !== undefined ? Math.floor(Number(req.body.setBalance)) : null;
    let nextBalance = accounts[idx].balance;
    if (addAmount !== null) {
      if (!Number.isFinite(addAmount) || addAmount < 1 || addAmount > 1000000) {
        res.status(400).json({ ok: false, error: 'Add between ₹1 and ₹10,00,000 per top-up.' });
        return;
      }
      nextBalance = Math.min(100000000, nextBalance + addAmount);
    } else if (setBalance !== null) {
      if (!Number.isFinite(setBalance) || setBalance < 0 || setBalance > 100000000) {
        res.status(400).json({ ok: false, error: 'Balance must be between ₹0 and ₹10,00,00,000.' });
        return;
      }
      nextBalance = setBalance;
    } else {
      res.status(400).json({ ok: false, error: 'Provide addAmount or setBalance.' });
      return;
    }
    accounts[idx] = { ...accounts[idx], balance: nextBalance, updatedAt: Date.now() };
    writeDemoStore(accounts);
    res.json({ ok: true, demoAccount: publicDemoAccount(accounts[idx]) });
  });

  // =========================================================================
  // 1 MOBILE NUMBER = 1 ACTIVE LOGIN SESSION LOCK
  // =========================================================================
  const activeMobileSessions = new Map<string, { sessionId: string; expiresAt: number }>();
  const MOBILE_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

  app.post('/api/auth/session/claim', (req, res) => {
    const rawMobile = typeof req.body?.mobile === 'string' ? req.body.mobile.replace(/\D/g, '') : '';
    const mobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile;
    const sessionId = sanitizeText(req.body?.sessionId, 80);
    if (!/^[6-9]\d{9}$/.test(mobile) || sessionId.length < 8) {
      res.status(400).json({ ok: false, error: 'Valid mobile number and session ID required.' });
      return;
    }
    const existing = activeMobileSessions.get(mobile);
    const now = Date.now();
    if (existing && existing.expiresAt > now && existing.sessionId !== sessionId) {
      res.status(409).json({
        ok: false,
        alreadyActive: true,
        error: 'Is mobile number se pehle hi login ho chuka hai. 1 number se ek hi baar login allowed hai — pehle wahan logout karein.',
      });
      return;
    }
    activeMobileSessions.set(mobile, { sessionId, expiresAt: now + MOBILE_SESSION_TTL_MS });
    res.json({ ok: true, mobile });
  });

  // Periodic memory cleanup for expired rate-limit entries & mobile session locks
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, hits] of authAttempts.entries()) {
      const fresh = hits.filter((t) => now - t < 15 * 60 * 1000);
      if (fresh.length === 0) authAttempts.delete(k);
      else authAttempts.set(k, fresh);
    }
    for (const [m, entry] of activeMobileSessions.entries()) {
      if (entry.expiresAt <= now) activeMobileSessions.delete(m);
    }
  }, 10 * 60 * 1000);
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  app.post('/api/auth/session/release', (req, res) => {
    const rawMobile = typeof req.body?.mobile === 'string' ? req.body.mobile.replace(/\D/g, '') : '';
    const mobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile;
    const sessionId = sanitizeText(req.body?.sessionId, 80);
    if (!/^[6-9]\d{9}$/.test(mobile) || sessionId.length < 8) {
      res.status(400).json({ ok: false, error: 'Valid mobile number and session ID required.' });
      return;
    }
    const existing = activeMobileSessions.get(mobile);
    if (existing && timingSafeTextEqual(existing.sessionId, sessionId)) {
      activeMobileSessions.delete(mobile);
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // PERMANENT REGISTERED USERS REGISTRY & INSTANT ADMIN NOTIFICATIONS (< 1s)
  // =========================================================================
  interface StoredRegisteredUser {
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

  interface StoredAdminNotification {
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

  let registeredUsersCache: { value: StoredRegisteredUser[]; mtimeMs: number } | null = null;
  let adminNotifsCache: { value: StoredAdminNotification[]; mtimeMs: number } | null = null;

  function readRegisteredUsers(): StoredRegisteredUser[] {
    ensureSafeDataPath(REGISTERED_USERS_FILE);
    try {
      if (!fs.existsSync(REGISTERED_USERS_FILE)) {
        registeredUsersCache = null;
        return [];
      }
      const stat = fs.statSync(REGISTERED_USERS_FILE);
      if (registeredUsersCache && registeredUsersCache.mtimeMs === stat.mtimeMs) {
        return registeredUsersCache.value;
      }
      const raw = fs.readFileSync(REGISTERED_USERS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      const list: StoredRegisteredUser[] = Array.isArray(parsed?.users) ? parsed.users : [];
      registeredUsersCache = { value: list, mtimeMs: stat.mtimeMs };
      return list;
    } catch {
      return [];
    }
  }

  function writeRegisteredUsers(users: StoredRegisteredUser[]): void {
    ensureSafeDataPath(REGISTERED_USERS_FILE);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = `${REGISTERED_USERS_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify({ users }, null, 2), { mode: 0o600 });
    fs.renameSync(tmpFile, REGISTERED_USERS_FILE);
    try {
      registeredUsersCache = { value: users, mtimeMs: fs.statSync(REGISTERED_USERS_FILE).mtimeMs };
    } catch {
      registeredUsersCache = null;
    }
  }

  function readAdminNotifs(): StoredAdminNotification[] {
    ensureSafeDataPath(ADMIN_NOTIFS_FILE);
    try {
      if (!fs.existsSync(ADMIN_NOTIFS_FILE)) {
        adminNotifsCache = null;
        return [];
      }
      const stat = fs.statSync(ADMIN_NOTIFS_FILE);
      if (adminNotifsCache && adminNotifsCache.mtimeMs === stat.mtimeMs) {
        return adminNotifsCache.value;
      }
      const raw = fs.readFileSync(ADMIN_NOTIFS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      const list: StoredAdminNotification[] = Array.isArray(parsed?.notifications) ? parsed.notifications : [];
      adminNotifsCache = { value: list, mtimeMs: stat.mtimeMs };
      return list;
    } catch {
      return [];
    }
  }

  function writeAdminNotifs(notifications: StoredAdminNotification[]): void {
    ensureSafeDataPath(ADMIN_NOTIFS_FILE);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const sliced = notifications.slice(0, 500);
    const tmpFile = `${ADMIN_NOTIFS_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify({ notifications: sliced }, null, 2), { mode: 0o600 });
    fs.renameSync(tmpFile, ADMIN_NOTIFS_FILE);
    try {
      adminNotifsCache = { value: sliced, mtimeMs: fs.statSync(ADMIN_NOTIFS_FILE).mtimeMs };
    } catch {
      adminNotifsCache = null;
    }
  }

  function maskMobile(m: string): string {
    return m && m.length >= 4 ? `••••••${m.slice(-4)}` : '••••';
  }

  function summarizeDevice(uaRaw: unknown): string {
    const ua = typeof uaRaw === 'string' ? uaRaw : '';
    if (!ua) return 'Unknown Device';
    const isAndroid = /Android/i.test(ua);
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isWindows = /Windows/i.test(ua);
    const isMac = /Macintosh|Mac OS/i.test(ua);
    const os = isAndroid ? 'Android' : isIos ? 'iOS' : isWindows ? 'Windows' : isMac ? 'macOS' : 'Web';
    const browser = /Edg/i.test(ua)
      ? 'Edge'
      : /Chrome/i.test(ua)
      ? 'Chrome'
      : /Safari/i.test(ua)
      ? 'Safari'
      : /Firefox/i.test(ua)
      ? 'Firefox'
      : 'Browser';
    return `${os} · ${browser}`;
  }

  const adminStreamClients = new Set<{ res: Response; permissions: Set<string>; role: string }>();

  function broadcastAdminEvent(event: string, data: unknown, requiredPerm?: string): void {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of adminStreamClients) {
      if (requiredPerm && client.role !== 'super_admin' && !client.permissions.has(requiredPerm) && !client.permissions.has('dashboard')) {
        continue;
      }
      try {
        client.res.write(payload);
      } catch {
        adminStreamClients.delete(client);
      }
    }
  }

  function hasAnyAdminPerm(req: Request, perms: string[]): boolean {
    const session = resolveSession(req);
    if (!session) return false;
    if (session.role === 'super_admin') return true;
    return perms.some((p) => session.permissions.includes(p));
  }

  // Player Registration Submission — saves permanently on server & pushes live alert to Admin Panel instantly
  app.post('/api/users/register', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`user_register:${ip}`, 25, 10 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many registration attempts. Please try again shortly.' });
      return;
    }
    const rawMobile = typeof req.body?.mobile === 'string' ? req.body.mobile.replace(/\D/g, '') : '';
    const mobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile;
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    const displayName = sanitizeText(req.body?.name, 60);
    if (displayName.length < 2) {
      res.status(400).json({ ok: false, error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const email = rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail.slice(0, 120) : '';
    const inviteCode = typeof req.body?.inviteCode === 'string' ? req.body.inviteCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
    if (!/^[A-Z0-9]{4,16}$/.test(inviteCode)) {
      res.status(400).json({ ok: false, error: 'Valid invitation code (4–16 chars) is required.' });
      return;
    }
    const rawRefCode = typeof req.body?.referralCode === 'string' ? req.body.referralCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
    const referralCode = /^[A-Z0-9]{4,16}$/.test(rawRefCode)
      ? rawRefCode
      : `TC${crypto.randomBytes(3).toString('hex').toUpperCase()}`.slice(0, 8);
    const rawUid = typeof req.body?.uid === 'string' ? req.body.uid.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const uid = rawUid.length >= 4 && rawUid.length <= 80 ? rawUid : `usr_${crypto.randomBytes(8).toString('hex')}`;
    const startBalance = Math.max(0, Math.min(500, Math.floor(Number(req.body?.welcomeBonus) || 11)));
    const deviceLabel = summarizeDevice(req.headers['user-agent']);

    const users = readRegisteredUsers();
    const existingByMobile = users.find((u) => u.mobile === mobile);
    if (existingByMobile) {
      if (existingByMobile.uid === uid) {
        res.json({ ok: true, user: existingByMobile, alreadySynced: true });
        return;
      }
      res.status(409).json({
        ok: false,
        alreadyRegistered: true,
        error: 'Ye mobile number pehle se registered hai. Kripya Login tab se sign in karein.',
      });
      return;
    }

    const now = Date.now();
    // Increment inviter count if inviter exists in server registry
    const inviterIdx = users.findIndex((u) => u.referralCode.toUpperCase() === inviteCode);
    if (inviterIdx !== -1) {
      users[inviterIdx] = {
        ...users[inviterIdx],
        inviteCount: (users[inviterIdx].inviteCount || 0) + 1,
        updatedAt: now,
      };
    }

    const newUser: StoredRegisteredUser = {
      uid,
      displayName,
      mobile,
      email,
      referralCode,
      referredBy: inviteCode,
      inviteCount: 0,
      coinBalance: startBalance,
      wins: 0,
      losses: 0,
      gamesPlayed: 0,
      rushWins: 0,
      snakeWins: 0,
      teamWins: 0,
      capturesTotal: 0,
      streakDays: 0,
      status: 'active',
      onlineStatus: 'online',
      deviceLabel,
      createdAt: now,
      updatedAt: now,
      lastSeenAt: now,
    };

    users.unshift(newUser);
    writeRegisteredUsers(users);

    const notification: StoredAdminNotification = {
      id: `an_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      category: 'new_user',
      title: `New User Registered: ${displayName}`,
      body: `${displayName} (${maskMobile(mobile)}) registered from ${deviceLabel} using invite code ${inviteCode}.`,
      read: false,
      userUid: uid,
      userName: displayName,
      mobileMasked: maskMobile(mobile),
      inviteCode,
      createdAt: now,
    };
    const notifs = readAdminNotifs();
    notifs.unshift(notification);
    writeAdminNotifs(notifs);

    // Push instantly (< 50ms) to all open Admin Panel sessions
    broadcastAdminEvent('user_registered', { user: newUser, notification }, 'users');
    broadcastAdminEvent('admin_notification', { notification }, 'notifications');
    if (inviterIdx !== -1) {
      broadcastAdminEvent('user_updated', { user: users[inviterIdx] }, 'users');
    }

    res.status(201).json({ ok: true, user: newUser, notificationId: notification.id });
  });

  // Lightweight activity sync for already-registered users across devices
  app.post('/api/users/sync', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`user_sync:${ip}`, 120, 60 * 1000)) {
      res.status(429).json({ ok: false });
      return;
    }
    const rawMobile = typeof req.body?.mobile === 'string' ? req.body.mobile.replace(/\D/g, '') : '';
    const mobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile;
    const rawUid = typeof req.body?.uid === 'string' ? req.body.uid.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
    if (!/^[6-9]\d{9}$/.test(mobile) && !rawUid) {
      res.status(400).json({ ok: false });
      return;
    }
    const users = readRegisteredUsers();
    const idx = users.findIndex((u) => (rawUid && u.uid === rawUid) || (mobile && u.mobile === mobile));
    if (idx === -1) {
      res.json({ ok: false, notFound: true });
      return;
    }
    const curr = users[idx];
    const now = Date.now();
    const clampStep = (prevVal: number, raw: unknown, maxDelta = 10) => {
      const n = Number(raw);
      if (!Number.isFinite(n)) return prevVal;
      const candidate = Math.floor(n);
      if (candidate <= prevVal) return prevVal;
      return Math.min(candidate, prevVal + maxDelta);
    };
    const next: StoredRegisteredUser = {
      ...curr,
      onlineStatus:
        req.body?.onlineStatus === 'online' || req.body?.onlineStatus === 'in_match' || req.body?.onlineStatus === 'offline'
          ? req.body.onlineStatus
          : curr.onlineStatus,
      wins: clampStep(curr.wins, req.body?.wins),
      losses: clampStep(curr.losses, req.body?.losses),
      gamesPlayed: clampStep(curr.gamesPlayed, req.body?.gamesPlayed),
      rushWins: clampStep(curr.rushWins, req.body?.rushWins),
      snakeWins: clampStep(curr.snakeWins, req.body?.snakeWins),
      teamWins: clampStep(curr.teamWins, req.body?.teamWins),
      capturesTotal: clampStep(curr.capturesTotal, req.body?.capturesTotal, 50),
      lastSeenAt: now,
      updatedAt: now,
    };
    users[idx] = next;
    writeRegisteredUsers(users);
    broadcastAdminEvent('user_updated', { user: next }, 'users');
    // Return minimal acknowledgement only — never leak private PII from unauthenticated sync endpoint
    res.json({ ok: true, uid: next.uid, updatedAt: now });
  });

  // Admin: Authenticated Real-Time SSE Stream (Bearer header — no tokens in URL)
  app.get('/api/admin/stream', (req, res) => {
    const session = resolveSession(req);
    if (!session) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const client = {
      res,
      permissions: new Set<string>(session.permissions),
      role: session.role,
    };
    adminStreamClients.add(client);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, serverNow: Date.now() })}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(`event: ping\ndata: ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        adminStreamClients.delete(client);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      adminStreamClients.delete(client);
    });
  });

  // Admin: List All Permanently Registered Users
  app.get('/api/admin/users', (req, res) => {
    if (!hasAnyAdminPerm(req, ['users', 'dashboard', 'leaderboard', 'referrals', 'reports'])) {
      res.status(403).json({ error: 'Admin permission required to view users.' });
      return;
    }
    const users = readRegisteredUsers().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ users, total: users.length });
  });

  // Admin: Adjust Balance or Suspend/Activate Server-Registered User
  app.patch('/api/admin/users/:uid', (req, res) => {
    const session = resolveSession(req);
    if (!session || (session.role !== 'super_admin' && !session.permissions.includes('users'))) {
      res.status(403).json({ error: 'Admin permission required to update users.' });
      return;
    }
    const uid = sanitizeText(req.params.uid, 80);
    const users = readRegisteredUsers();
    const idx = users.findIndex((u) => u.uid === uid);
    if (idx === -1) {
      res.status(404).json({ error: 'User not found in permanent registry.' });
      return;
    }
    const curr = users[idx];
    const now = Date.now();
    let nextBalance = curr.coinBalance;
    if (req.body?.coinDelta !== undefined) {
      const delta = Number(req.body.coinDelta);
      if (!Number.isFinite(delta) || Math.abs(delta) > 10000000) {
        res.status(400).json({ error: 'Invalid balance adjustment amount.' });
        return;
      }
      nextBalance = Math.max(0, Math.round((curr.coinBalance + delta) * 100) / 100);
    }
    const nextStatus: 'active' | 'suspended' =
      req.body?.status === 'active' || req.body?.status === 'suspended' ? req.body.status : curr.status;

    const updated: StoredRegisteredUser = {
      ...curr,
      coinBalance: nextBalance,
      status: nextStatus,
      updatedAt: now,
    };
    users[idx] = updated;
    writeRegisteredUsers(users);
    broadcastAdminEvent('user_updated', { user: updated }, 'users');
    res.json({ ok: true, user: updated });
  });

  // Admin: Persistent Registration & System Notifications
  app.get('/api/admin/notifications', (req, res) => {
    if (!hasAnyAdminPerm(req, ['notifications', 'dashboard', 'users'])) {
      res.status(403).json({ error: 'Admin permission required to view notifications.' });
      return;
    }
    const notifications = readAdminNotifs().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const unreadCount = notifications.filter((n) => !n.read).length;
    res.json({ notifications, unreadCount });
  });

  app.post('/api/admin/notifications/:id/read', (req, res) => {
    if (!hasAnyAdminPerm(req, ['notifications', 'dashboard', 'users'])) {
      res.status(403).json({ error: 'Admin permission required.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const notifs = readAdminNotifs();
    const idx = notifs.findIndex((n) => n.id === id);
    if (idx !== -1) {
      notifs[idx] = { ...notifs[idx], read: true };
      writeAdminNotifs(notifs);
    }
    res.json({ ok: true, unreadCount: notifs.filter((n) => !n.read).length });
  });

  app.post('/api/admin/notifications/read-all', (req, res) => {
    if (!hasAnyAdminPerm(req, ['notifications', 'dashboard', 'users'])) {
      res.status(403).json({ error: 'Admin permission required.' });
      return;
    }
    const notifs = readAdminNotifs().map((n) => ({ ...n, read: true }));
    writeAdminNotifs(notifs);
    res.json({ ok: true, unreadCount: 0 });
  });

  app.delete('/api/admin/notifications/:id', (req, res) => {
    if (!hasAnyAdminPerm(req, ['notifications', 'dashboard', 'users'])) {
      res.status(403).json({ error: 'Admin permission required.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const notifs = readAdminNotifs().filter((n) => n.id !== id);
    writeAdminNotifs(notifs);
    res.json({ ok: true, unreadCount: notifs.filter((n) => !n.read).length });
  });

  // =========================================================================
  // SERVER-SIDE IFSC VERIFICATION PROXY (Allowlisted host: ifsc.razorpay.com)
  // =========================================================================
  app.get('/api/verify-ifsc/:code', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`ifsc_verify:${ip}`, 30, 5 * 60 * 1000)) {
      res.status(429).json({ ok: false, verified: false, error: 'Too many IFSC checks. Please wait a minute.' });
      return;
    }
    const code = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      res.status(400).json({
        ok: false,
        verified: false,
        error: 'Invalid IFSC format. Must be 11 characters (e.g. SBIN0001234).',
      });
      return;
    }
    try {
      const upstream = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(code)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      });
      if (upstream.status === 404) {
        res.status(404).json({
          ok: false,
          verified: false,
          error: `IFSC code ${code} RBI directory me nahi mila. Kripya sahi IFSC code daalein.`,
        });
        return;
      }
      if (!upstream.ok) {
        res.json({
          ok: true,
          verified: false,
          offline: true,
          ifsc: code,
          error: 'IFSC server abhi busy hai — format valid hai.',
        });
        return;
      }
      const data = (await upstream.json()) as {
        BANK?: string;
        BRANCH?: string;
        CITY?: string;
        STATE?: string;
        ADDRESS?: string;
        IFSC?: string;
      };
      res.json({
        ok: true,
        verified: true,
        ifsc: data.IFSC || code,
        bank: sanitizeText(data.BANK || '', 120),
        branch: sanitizeText(data.BRANCH || '', 120),
        city: sanitizeText(data.CITY || '', 80),
        state: sanitizeText(data.STATE || '', 80),
      });
    } catch {
      res.json({
        ok: true,
        verified: false,
        offline: true,
        ifsc: code,
        error: 'IFSC directory unreachable — format verified locally.',
      });
    }
  });

  // Block direct access to unknown /api/* routes with JSON 404
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(
      '/assets',
      express.static(path.resolve(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  // Global error handler — prevents stack-trace or internal detail leaks
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const isJsonSyntax =
      err instanceof SyntaxError && typeof (err as { status?: number }).status === 'number' && (err as { status?: number }).status === 400;
    if (isJsonSyntax) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    if (!IS_PROD) {
      console.error('[server error]', err instanceof Error ? err.message : 'Unknown error');
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  const httpServer = http.createServer(app);
  attachMultiplayerServer(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ꪻᴇʟʜᴀʀᴀ 𝓒ʟᴜʙ server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
