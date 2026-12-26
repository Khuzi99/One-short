import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { loadDb, saveDb } from './store.ts';
import type { UserRecord } from './types.ts';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface AuthenticatedRequest extends Request {
  authUser?: UserRecord;
  authToken?: string;
}

export interface AdminRequest extends Request {
  adminEmail?: string;
  adminToken?: string;
}

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string
): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isEnvAdminConfigured(): boolean {
  return Boolean((process.env.ADMIN_PASSCODE || '').trim());
}

export function isAdminConfigured(): boolean {
  if (isEnvAdminConfigured()) return true;
  const db = loadDb();
  return Boolean(db.adminConfig && db.adminConfig.passwordHash);
}

export function verifyAdminCredentials(emailInput: string, passcodeInput: string): {
  ok: boolean;
  resolvedEmail?: string;
} {
  const email = emailInput.trim().toLowerCase();
  const passcode = passcodeInput;
  if (!email || !passcode) return { ok: false };

  // Environment variable passcode always takes precedence over any claimed fallback hash
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass) {
    const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const emailMatches = envEmail ? safeEqualStrings(email, envEmail) : true;
    const passMatches = safeEqualStrings(passcode, envPass);
    return emailMatches && passMatches
      ? { ok: true, resolvedEmail: envEmail || email }
      : { ok: false };
  }

  const db = loadDb();
  if (!db.adminConfig) return { ok: false };
  const emailMatches = safeEqualStrings(email, db.adminConfig.email.toLowerCase());
  const passMatches = verifyPassword(
    passcode,
    db.adminConfig.passwordHash,
    db.adminConfig.passwordSalt
  );
  return emailMatches && passMatches
    ? { ok: true, resolvedEmail: db.adminConfig.email }
    : { ok: false };
}

export function createAdminSession(email: string): string {
  const db = loadDb();
  const now = Date.now();
  db.adminSessions = (db.adminSessions || []).filter(
    (s) => new Date(s.expiresAt).getTime() > now
  );
  const token = crypto.randomBytes(32).toString('hex');
  db.adminSessions.push({
    token,
    email,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ADMIN_SESSION_TTL_MS).toISOString(),
  });
  saveDb();
  return token;
}

export function revokeAdminSession(token: string): void {
  const db = loadDb();
  db.adminSessions = (db.adminSessions || []).filter((s) => s.token !== token);
  saveDb();
}

export function createSession(userId: string): string {
  const db = loadDb();
  const now = Date.now();
  db.sessions = db.sessions.filter(
    (s) => new Date(s.expiresAt).getTime() > now
  );
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions.push({
    token,
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
  });
  saveDb();
  return token;
}

export function revokeSession(token: string): void {
  const db = loadDb();
  db.sessions = db.sessions.filter((s) => s.token !== token);
  saveDb();
}

function readBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export function resolveSessionUser(req: Request): {
  user: UserRecord;
  token: string;
} | null {
  const token = readBearerToken(req);
  if (!token) return null;
  const db = loadDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    db.sessions = db.sessions.filter((s) => s.token !== token);
    saveDb();
    return null;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { user, token };
}

export function resolveAdminSession(req: Request): {
  email: string;
  token: string;
} | null {
  const header = req.headers['x-admin-authorization'] || req.headers.authorization;
  const raw = Array.isArray(header) ? header[0] : header;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const token = raw.slice('Bearer '.length).trim();
  if (!token) return null;

  const db = loadDb();
  const session = (db.adminSessions || []).find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    db.adminSessions = db.adminSessions.filter((s) => s.token !== token);
    saveDb();
    return null;
  }
  return { email: session.email, token };
}

export function attachAuthOptional(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  const resolved = resolveSessionUser(req);
  if (resolved) {
    req.authUser = resolved.user;
    req.authToken = resolved.token;
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const resolved = resolveSessionUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  req.authUser = resolved.user;
  req.authToken = resolved.token;
  next();
}

export function requireAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction
) {
  const resolved = resolveAdminSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  req.adminEmail = resolved.email;
  req.adminToken = resolved.token;
  next();
}
