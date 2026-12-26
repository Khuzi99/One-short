import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { extractListingFromInput, rankPlayersForSpot } from './server/ai.ts';
import {
  attachAuthOptional,
  createAdminSession,
  createSession,
  hashPassword,
  isAdminConfigured,
  isEnvAdminConfigured,
  requireAdmin,
  requireAuth,
  resolveAdminSession,
  revokeAdminSession,
  revokeSession,
  verifyAdminCredentials,
  verifyPassword,
  type AdminRequest,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  clearPreviewRelayCode,
  generateRandomCode,
  hashVerificationCode,
  isSmtpConfigured,
  maskEmail,
  sendApplicationCodeEmail,
  setPreviewRelayCode,
  verifyHashedCode,
} from './server/mailer.ts';
import { ALL_CITIES, getProvinceForCity, isValidCity, isValidProvince } from './server/pakistan.ts';
import { SPORT_IMAGES } from './server/seed.ts';
import {
  addSseClient,
  awardPlayerXp,
  broadcastEventCreated,
  broadcastEventUpdate,
  broadcastMessage,
  broadcastTrainingUpdate,
  getCampusLeaderboard,
  getCurrentIsoWeek,
  loadDb,
  saveDb,
  serializeEvent,
  serializeTraining,
  toAdminApplication,
  toApplicantApplication,
  toPublicPlayer,
  toSelfProfile,
} from './server/store.ts';
import type {
  EventApplication,
  EventSportRow,
  FeeBasis,
  SkillLevel,
  SportEvent,
  SportType,
  TrainingProgram,
  TrainingSportRow,
  UserRecord,
} from './server/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const MAX_CODE_ATTEMPTS = 5;

const VALID_SPORTS: SportType[] = [
  'Futsal',
  'Cricket',
  'Padel',
  'Badminton',
  'Basketball',
  'Tennis',
];
const VALID_SKILLS: SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Competitive',
  'All levels',
];

function isValidSport(val: unknown): val is SportType {
  return typeof val === 'string' && (VALID_SPORTS as string[]).includes(val);
}

function isValidSkill(val: unknown): val is SkillLevel {
  return typeof val === 'string' && (VALID_SKILLS as string[]).includes(val);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeEmail(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().toLowerCase().slice(0, 160);
}

function isPlausibleEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sanitizeNullableFee(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0 || n > 200000) return null;
  return Math.round(n);
}

function normalizeProvinceAndCity(rawProvince: unknown, rawCity: unknown): {
  province: string;
  city: string;
} {
  const cityIn = sanitizeText(rawCity, 60);
  const provIn = sanitizeText(rawProvince, 60);
  const matchedCity = ALL_CITIES.find((c) => c.name.toLowerCase() === cityIn.toLowerCase());
  if (matchedCity) {
    return {
      province: matchedCity.province,
      city: matchedCity.name,
    };
  }
  const city = isValidCity(cityIn) ? cityIn : 'Islamabad';
  const province = isValidProvince(provIn) ? provIn : getProvinceForCity(city);
  return { province, city };
}

function sanitizeEventSportsRows(rawSports: unknown): EventSportRow[] {
  const fallback: EventSportRow[] = [
    {
      sport: 'Futsal',
      format: '5v5',
      minFee: null,
      maxFee: null,
      feeBasis: 'per player',
      totalSpots: 4,
      spotsLeft: 4,
    },
  ];
  if (!Array.isArray(rawSports) || rawSports.length === 0) return fallback;

  const rows: EventSportRow[] = rawSports
    .filter((s) => s && typeof s === 'object' && isValidSport((s as { sport?: unknown }).sport))
    .slice(0, 6)
    .map((s) => {
      const obj = s as Record<string, unknown>;
      const spots = Math.max(1, Math.min(100, Math.round(Number(obj.spotsLeft) || 1)));
      const feeBasis: FeeBasis = obj.feeBasis === 'per team' ? 'per team' : 'per player';
      return {
        sport: obj.sport as SportType,
        format: sanitizeText(obj.format, 40) || 'Open',
        minFee: sanitizeNullableFee(obj.minFee),
        maxFee: sanitizeNullableFee(obj.maxFee),
        feeBasis,
        totalSpots: spots,
        spotsLeft: spots,
      };
    });

  return rows.length > 0 ? rows : fallback;
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; statusCode?: number; message?: string };
  const msg = anyErr?.message || 'Unexpected server error.';
  const rawStatus = anyErr?.statusCode || anyErr?.status || 500;
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 500,
      message: 'Gemini API key could not be verified. Check Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || rawStatus === 429) {
    return {
      status: 429,
      message: 'AI quota limit reached right now. Please try again shortly.',
    };
  }
  return {
    status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
    message: msg,
  };
}

function buildEndTime(startHHMM: string, durationMins: number): string {
  const [hStr, mStr] = startHHMM.split(':');
  const total = Number(hStr || 18) * 60 + Number(mStr || 0) + durationMins;
  const endH = Math.floor(total / 60) % 24;
  const endM = total % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  loadDb();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ---- Real-time SSE stream ----
  app.get('/api/events/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);
    addSseClient(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);
    req.on('close', () => clearInterval(keepAlive));
  });

  // ---- User Auth & Profile ----
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const invitations = db.invitations
      .filter((inv) => inv.candidateId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const bookings = db.trainingBookings
      .filter((b) => b.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const applications = db.eventApplications
      .filter((a) => a.applicantUserId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toApplicantApplication);
    res.json({ user: toSelfProfile(user), invitations, bookings, applications });
  });

  app.post('/api/auth/demo', (_req, res) => {
    const db = loadDb();
    const sample = db.users.find((u) => u.id === 'usr-hamza') || db.users[0];
    if (!sample) {
      res.status(404).json({ error: 'Sample account unavailable.' });
      return;
    }
    const token = createSession(sample.id);
    const invitations = db.invitations.filter((inv) => inv.candidateId === sample.id);
    const bookings = db.trainingBookings.filter((b) => b.userId === sample.id);
    const applications = db.eventApplications
      .filter((a) => a.applicantUserId === sample.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toApplicantApplication);
    res.json({ token, user: toSelfProfile(sample), invitations, bookings, applications });
  });

  app.post('/api/auth/register', (req, res) => {
    const db = loadDb();
    const name = sanitizeText(req.body?.name, 80);
    const email = sanitizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const { province, city } = normalizeProvinceAndCity(req.body?.province, req.body?.city);
    const area = sanitizeText(req.body?.area, 60) || 'Main City';
    const campus = sanitizeText(req.body?.campus, 80) || 'Independent';
    const skillLevel: SkillLevel = isValidSkill(req.body?.skillLevel)
      ? req.body.skillLevel
      : 'Intermediate';
    const rawSports = Array.isArray(req.body?.sports) ? req.body.sports : ['Futsal'];
    const sports = rawSports.filter(isValidSport);
    const womenOnlyEligible = Boolean(req.body?.womenOnlyEligible);
    const phonePrivate = sanitizeText(req.body?.phonePrivate, 30);

    if (!name || !email || !isPlausibleEmail(email) || password.length < 6) {
      res.status(400).json({
        error: 'Enter your name, a valid email, and a password of at least 6 characters.',
      });
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const handleBase = name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12);
    const newUser: UserRecord = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name,
      handle: `${handleBase || 'player'}.${crypto.randomInt(10, 99)}`,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      phonePrivate: phonePrivate || undefined,
      bio: '',
      campus,
      province,
      city,
      sports: sports.length > 0 ? sports : ['Futsal'],
      positions: {},
      skillLevel,
      area,
      availability: ['Weekday evenings', 'Weekend evenings'],
      showUpScore: 100,
      gamesPlayed: 0,
      gamesHosted: 0,
      drillsCompleted: [],
      xp: 50,
      level: 1,
      weeklyStreak: 1,
      lastActiveWeek: getCurrentIsoWeek(),
      badges: [
        {
          id: 'bdg-welcome',
          label: 'Fresh Signing',
          description: 'Joined One Short Pakistan',
          earnedAt: new Date().toISOString(),
        },
      ],
      womenOnlyEligible,
      isSample: false,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    saveDb();
    const token = createSession(newUser.id);
    res.status(201).json({
      token,
      user: toSelfProfile(newUser),
      invitations: [],
      bookings: [],
      applications: [],
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const db = loadDb();
    const email = sanitizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createSession(user.id);
    const invitations = db.invitations.filter((inv) => inv.candidateId === user.id);
    const bookings = db.trainingBookings.filter((b) => b.userId === user.id);
    const applications = db.eventApplications
      .filter((a) => a.applicantUserId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toApplicantApplication);
    res.json({ token, user: toSelfProfile(user), invitations, bookings, applications });
  });

  app.post('/api/auth/logout', attachAuthOptional, (req: AuthenticatedRequest, res) => {
    if (req.authToken) revokeSession(req.authToken);
    res.json({ ok: true });
  });

  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      user.name = sanitizeText(req.body.name, 80);
    }
    if (typeof req.body?.bio === 'string') {
      user.bio = sanitizeText(req.body.bio, 260);
    }
    if (req.body?.province || req.body?.city) {
      const loc = normalizeProvinceAndCity(
        req.body?.province || user.province,
        req.body?.city || user.city
      );
      user.province = loc.province;
      user.city = loc.city;
    }
    if (typeof req.body?.area === 'string' && req.body.area.trim()) {
      user.area = sanitizeText(req.body.area, 60);
    }
    if (typeof req.body?.campus === 'string' && req.body.campus.trim()) {
      user.campus = sanitizeText(req.body.campus, 80);
    }
    if (isValidSkill(req.body?.skillLevel)) {
      user.skillLevel = req.body.skillLevel;
    }
    if (Array.isArray(req.body?.sports)) {
      const filtered = req.body.sports.filter(isValidSport);
      if (filtered.length > 0) user.sports = filtered;
    }
    if (req.body?.positions && typeof req.body.positions === 'object') {
      const nextPos: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.body.positions)) {
        if (isValidSport(k) && typeof v === 'string') {
          nextPos[k] = sanitizeText(v, 40);
        }
      }
      user.positions = nextPos;
    }
    if (Array.isArray(req.body?.availability)) {
      user.availability = req.body.availability
        .filter((x: unknown) => typeof x === 'string')
        .map((x: string) => sanitizeText(x, 40))
        .slice(0, 8);
    }
    if (typeof req.body?.womenOnlyEligible === 'boolean') {
      user.womenOnlyEligible = req.body.womenOnlyEligible;
    }
    if (typeof req.body?.phonePrivate === 'string' && req.body.phonePrivate.trim()) {
      user.phonePrivate = sanitizeText(req.body.phonePrivate, 30);
    }
    saveDb();
    res.json({ user: toSelfProfile(user) });
  });

  // ---- Admin Auth & Setup ----
  app.get('/api/admin/status', (req, res) => {
    const session = resolveAdminSession(req);
    res.json({
      configured: isAdminConfigured(),
      envManaged: isEnvAdminConfigured(),
      smtpConfigured: isSmtpConfigured(),
      authenticated: Boolean(session),
      email: session?.email || null,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (isEnvAdminConfigured()) {
      res.status(403).json({
        error: 'Admin credentials are managed via server environment variables.',
      });
      return;
    }
    const db = loadDb();
    if (db.adminConfig) {
      res.status(409).json({ error: 'Admin account is already set up. Please sign in.' });
      return;
    }
    const email = sanitizeEmail(req.body?.email);
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!email || !isPlausibleEmail(email) || passcode.length < 8) {
      res.status(400).json({
        error: 'Enter a valid admin email and a passcode of at least 8 characters.',
      });
      return;
    }
    const { hash, salt } = hashPassword(passcode);
    db.adminConfig = {
      email,
      passwordHash: hash,
      passwordSalt: salt,
      claimedAt: new Date().toISOString(),
    };
    saveDb();
    const adminToken = createAdminSession(email);
    res.status(201).json({
      adminToken,
      email,
      smtpConfigured: isSmtpConfigured(),
    });
  });

  app.post('/api/admin/login', (req, res) => {
    if (!isAdminConfigured()) {
      res.status(409).json({
        error: 'Admin credentials have not been set up yet. Complete first-time setup first.',
      });
      return;
    }
    const email = sanitizeEmail(req.body?.email);
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const check = verifyAdminCredentials(email, passcode);
    if (!check.ok || !check.resolvedEmail) {
      res.status(401).json({ error: 'Invalid admin email or passcode.' });
      return;
    }
    const adminToken = createAdminSession(check.resolvedEmail);
    res.json({
      adminToken,
      email: check.resolvedEmail,
      smtpConfigured: isSmtpConfigured(),
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const resolved = resolveAdminSession(req);
    if (resolved) revokeAdminSession(resolved.token);
    res.json({ ok: true });
  });

  // ---- Event Applications (Verify Gmail Code -> Admin Approval) ----
  app.get('/api/event-applications/mine', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const apps = db.eventApplications
      .filter((a) => a.applicantUserId === req.authUser!.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toApplicantApplication);
    res.json({ applications: apps });
  });

  app.post('/api/event-applications', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const applicantEmail = sanitizeEmail(req.body?.applicantEmail || user.email);
    if (!applicantEmail || !isPlausibleEmail(applicantEmail)) {
      res.status(400).json({ error: 'Enter a valid Gmail address to receive your verification code.' });
      return;
    }

    const title = sanitizeText(req.body?.title, 100);
    const venue = sanitizeText(req.body?.venue, 100);
    const { province, city } = normalizeProvinceAndCity(req.body?.province, req.body?.city);
    const area = sanitizeText(req.body?.area, 60) || 'Main City';
    const date = sanitizeText(req.body?.date, 20);
    const time = sanitizeText(req.body?.time, 10);

    if (!title || !venue || !date || !time) {
      res.status(400).json({
        error: 'Please fill in event name, venue, date, and start time before applying.',
      });
      return;
    }

    const sports = sanitizeEventSportsRows(req.body?.sports);
    const primarySport = sports[0].sport;
    const womenOnly = Boolean(req.body?.womenOnly);
    const imageUrl =
      womenOnly && primarySport === 'Futsal'
        ? SPORT_IMAGES.WomenFootball
        : SPORT_IMAGES[primarySport] || SPORT_IMAGES.Futsal;

    const code = generateRandomCode();
    const { hash, salt } = hashVerificationCode(code);
    const expiresMs = Date.now() + CODE_TTL_MS;
    const nowIso = new Date().toISOString();
    const appId = `app-${crypto.randomUUID().slice(0, 8)}`;

    let delivery: { sent: boolean; mode: 'smtp_sent' | 'admin_relay'; recipientMasked: string } = {
      sent: false,
      mode: 'admin_relay',
      recipientMasked: maskEmail(applicantEmail),
    };

    try {
      delivery = await sendApplicationCodeEmail({
        toEmail: applicantEmail,
        code,
        eventTitle: title,
        city,
        province,
        expiresMins: 15,
      });
    } catch {
      delivery = {
        sent: false,
        mode: 'admin_relay',
        recipientMasked: maskEmail(applicantEmail),
      };
    }

    if (delivery.mode === 'admin_relay') {
      setPreviewRelayCode(appId, code, expiresMs);
    }

    const newApp: EventApplication = {
      id: appId,
      applicantUserId: user.id,
      applicantName: user.name,
      applicantEmail,
      applicantEmailMasked: delivery.recipientMasked,
      codeHash: hash,
      codeSalt: salt,
      codeExpiresAt: new Date(expiresMs).toISOString(),
      codeAttempts: 0,
      lastSentAt: nowIso,
      emailDeliveryMode: delivery.mode,
      emailVerified: false,
      status: 'pending_verification',
      adminNote: '',
      reviewedAt: null,
      reviewedBy: null,
      approvedEventId: null,
      eventDraft: {
        title,
        organiser: sanitizeText(req.body?.organiser, 80) || user.name,
        province,
        city,
        venue,
        area,
        address: sanitizeText(req.body?.address, 140) || `${venue}, ${area}, ${city}, ${province}`,
        date,
        time,
        endTime: buildEndTime(time, 120),
        registrationDeadline: sanitizeText(req.body?.registrationDeadline, 80) || '1 hour before kickoff',
        prizes: sanitizeText(req.body?.prizes, 140) || 'Community bragging rights',
        rules: Array.isArray(req.body?.rules)
          ? req.body.rules.map((r: unknown) => sanitizeText(r, 120)).filter(Boolean).slice(0, 8)
          : ['Arrive 15 minutes before start'],
        skillLevel: isValidSkill(req.body?.skillLevel) ? req.body.skillLevel : 'All levels',
        womenOnly,
        description: sanitizeText(req.body?.description, 600),
        sports,
        imageUrl,
      },
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.eventApplications.unshift(newApp);
    saveDb();

    res.status(201).json({
      application: toApplicantApplication(newApp),
      emailSent: delivery.sent,
      deliveryMode: delivery.mode,
    });
  });

  app.post('/api/event-applications/:id/verify', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const appItem = db.eventApplications.find((a) => a.id === req.params.id);
    if (!appItem) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (appItem.applicantUserId !== req.authUser!.id) {
      res.status(403).json({ error: 'You can only verify your own application.' });
      return;
    }
    if (appItem.emailVerified) {
      res.json({ application: toApplicantApplication(appItem), alreadyVerified: true });
      return;
    }
    if (new Date(appItem.codeExpiresAt).getTime() <= Date.now()) {
      res.status(400).json({ error: 'Verification code expired. Please resend a new code.' });
      return;
    }
    if (appItem.codeAttempts >= MAX_CODE_ATTEMPTS) {
      res.status(429).json({ error: 'Too many wrong attempts. Please resend a new code.' });
      return;
    }

    const code = sanitizeText(req.body?.code, 10).replace(/\D/g, '');
    if (code.length !== 6) {
      res.status(400).json({ error: 'Enter the 6-digit verification code.' });
      return;
    }

    appItem.codeAttempts += 1;
    const valid = verifyHashedCode(code, appItem.codeHash, appItem.codeSalt);
    if (!valid) {
      appItem.updatedAt = new Date().toISOString();
      saveDb();
      const left = Math.max(0, MAX_CODE_ATTEMPTS - appItem.codeAttempts);
      res.status(400).json({
        error: `Code does not match. ${left} ${left === 1 ? 'attempt' : 'attempts'} left.`,
      });
      return;
    }

    appItem.emailVerified = true;
    appItem.status = 'pending_approval';
    appItem.codeHash = '';
    appItem.codeSalt = '';
    appItem.updatedAt = new Date().toISOString();
    clearPreviewRelayCode(appItem.id);
    saveDb();

    res.json({ application: toApplicantApplication(appItem) });
  });

  app.post('/api/event-applications/:id/resend', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const appItem = db.eventApplications.find((a) => a.id === req.params.id);
    if (!appItem) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (appItem.applicantUserId !== req.authUser!.id) {
      res.status(403).json({ error: 'You can only resend codes for your own application.' });
      return;
    }
    if (appItem.emailVerified) {
      res.status(400).json({ error: 'Your email is already verified.' });
      return;
    }
    const elapsed = Date.now() - new Date(appItem.lastSentAt).getTime();
    if (elapsed < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting a new code.` });
      return;
    }

    const code = generateRandomCode();
    const { hash, salt } = hashVerificationCode(code);
    const expiresMs = Date.now() + CODE_TTL_MS;
    const nowIso = new Date().toISOString();

    let delivery: { sent: boolean; mode: 'smtp_sent' | 'admin_relay'; recipientMasked: string } = {
      sent: false,
      mode: 'admin_relay',
      recipientMasked: appItem.applicantEmailMasked,
    };

    try {
      delivery = await sendApplicationCodeEmail({
        toEmail: appItem.applicantEmail,
        code,
        eventTitle: appItem.eventDraft.title,
        city: appItem.eventDraft.city,
        province: appItem.eventDraft.province,
        expiresMins: 15,
      });
    } catch {
      delivery = {
        sent: false,
        mode: 'admin_relay',
        recipientMasked: appItem.applicantEmailMasked,
      };
    }

    appItem.codeHash = hash;
    appItem.codeSalt = salt;
    appItem.codeExpiresAt = new Date(expiresMs).toISOString();
    appItem.codeAttempts = 0;
    appItem.lastSentAt = nowIso;
    appItem.emailDeliveryMode = delivery.mode;
    appItem.updatedAt = nowIso;
    if (delivery.mode === 'admin_relay') {
      setPreviewRelayCode(appItem.id, code, expiresMs);
    } else {
      clearPreviewRelayCode(appItem.id);
    }
    saveDb();

    res.json({
      application: toApplicantApplication(appItem),
      emailSent: delivery.sent,
      deliveryMode: delivery.mode,
    });
  });

  // ---- Admin Approval Queue ----
  app.get('/api/admin/applications', requireAdmin, (_req: AdminRequest, res) => {
    const db = loadDb();
    const order = { pending_approval: 0, pending_verification: 1, rejected: 2, approved: 3 };
    const list = [...db.eventApplications]
      .sort((a, b) => {
        const diff = (order[a.status] ?? 9) - (order[b.status] ?? 9);
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      })
      .map(toAdminApplication);
    res.json({
      applications: list,
      smtpConfigured: isSmtpConfigured(),
    });
  });

  app.post('/api/admin/applications/:id/approve', requireAdmin, (req: AdminRequest, res) => {
    const db = loadDb();
    const appItem = db.eventApplications.find((a) => a.id === req.params.id);
    if (!appItem) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (appItem.status === 'approved') {
      res.status(409).json({ error: 'This event is already approved.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const d = appItem.eventDraft;
    const newEvent: SportEvent = {
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      title: d.title,
      organiser: d.organiser,
      province: d.province,
      city: d.city,
      venue: d.venue,
      area: d.area,
      address: d.address,
      date: d.date,
      time: d.time,
      endTime: d.endTime,
      durationMins: 120,
      isLive: false,
      registrationDeadline: d.registrationDeadline,
      prizes: d.prizes,
      rules: d.rules,
      skillLevel: d.skillLevel,
      womenOnly: d.womenOnly,
      sports: d.sports,
      hostId: appItem.applicantUserId,
      description: d.description,
      imageUrl: d.imageUrl,
      participants: [],
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.events.unshift(newEvent);

    const applicant = db.users.find((u) => u.id === appItem.applicantUserId);
    if (applicant) {
      applicant.gamesHosted += 1;
      awardPlayerXp(applicant, 80, {
        id: 'bdg-host',
        label: 'Event Organizer',
        description: 'Hosted an approved event',
      });
    }

    appItem.status = 'approved';
    appItem.adminNote = sanitizeText(req.body?.note, 220) || 'Approved and published.';
    appItem.reviewedAt = nowIso;
    appItem.reviewedBy = req.adminEmail || 'admin';
    appItem.approvedEventId = newEvent.id;
    appItem.updatedAt = nowIso;
    clearPreviewRelayCode(appItem.id);
    saveDb();

    broadcastEventCreated(newEvent);

    res.json({
      application: toAdminApplication(appItem),
      event: serializeEvent(newEvent),
    });
  });

  app.post('/api/admin/applications/:id/reject', requireAdmin, (req: AdminRequest, res) => {
    const db = loadDb();
    const appItem = db.eventApplications.find((a) => a.id === req.params.id);
    if (!appItem) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    appItem.status = 'rejected';
    appItem.adminNote =
      sanitizeText(req.body?.note, 240) || 'Needs more venue/fee details before publishing.';
    appItem.reviewedAt = nowIso;
    appItem.reviewedBy = req.adminEmail || 'admin';
    appItem.updatedAt = nowIso;
    clearPreviewRelayCode(appItem.id);
    saveDb();
    res.json({ application: toAdminApplication(appItem) });
  });

  // ---- Players & University Leaderboard (Zero private data exposed) ----
  app.get('/api/players', (_req, res) => {
    const db = loadDb();
    res.json({ players: db.users.map(toPublicPlayer) });
  });

  app.get('/api/leaderboard', (req, res) => {
    const db = loadDb();
    const province = sanitizeText(req.query.province, 60);
    let campuses = getCampusLeaderboard(db);
    if (province && province !== 'All') {
      campuses = campuses.filter((c) => c.province === province);
    }
    res.json({ campuses });
  });

  // ---- Events (Nationwide, approved only) ----
  app.get('/api/events', (req, res) => {
    const db = loadDb();
    const province = sanitizeText(req.query.province, 60);
    const city = sanitizeText(req.query.city, 60);
    const sport = sanitizeText(req.query.sport, 30);
    const area = sanitizeText(req.query.area, 60);
    const date = sanitizeText(req.query.date, 20);
    const skillLevel = sanitizeText(req.query.skillLevel, 30);
    const womenOnly = req.query.womenOnly === 'true';

    let list = db.events.map(serializeEvent);
    if (province && province !== 'All') {
      list = list.filter((e) => e.province === province);
    }
    if (city && city !== 'All') {
      list = list.filter((e) => e.city === city);
    }
    if (sport && sport !== 'All') {
      list = list.filter((e) => e.sports.some((s) => s.sport === sport));
    }
    if (area && area !== 'All') {
      list = list.filter((e) => e.area === area);
    }
    if (date) {
      list = list.filter((e) => e.date === date);
    }
    if (skillLevel && skillLevel !== 'All') {
      list = list.filter((e) => e.skillLevel === skillLevel || e.skillLevel === 'All levels');
    }
    if (womenOnly) {
      list = list.filter((e) => e.womenOnly);
    }

    list.sort((a, b) => {
      if (Boolean(a.isLive) !== Boolean(b.isLive)) return a.isLive ? -1 : 1;
      return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
    });
    res.json({ events: list });
  });

  app.get('/api/events/:id', (req, res) => {
    const db = loadDb();
    const ev = db.events.find((e) => e.id === req.params.id);
    if (!ev) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const invitations = db.invitations
      .filter((i) => i.eventId === ev.id)
      .map((i) => ({
        id: i.id,
        candidateId: i.candidateId,
        candidateName: i.candidateName,
        reason: i.reason,
        status: i.status,
        createdAt: i.createdAt,
      }));
    res.json({ event: serializeEvent(ev), invitations });
  });

  // Direct event publishing is restricted strictly to authenticated admins
  app.post('/api/events', requireAdmin, (req: AdminRequest, res) => {
    const db = loadDb();
    const title = sanitizeText(req.body?.title, 100);
    const venue = sanitizeText(req.body?.venue, 100);
    const { province, city } = normalizeProvinceAndCity(req.body?.province, req.body?.city);
    const area = sanitizeText(req.body?.area, 60) || 'Main City';
    const date = sanitizeText(req.body?.date, 20);
    const time = sanitizeText(req.body?.time, 10);
    if (!title || !venue || !date || !time) {
      res.status(400).json({ error: 'Title, venue, date, and start time are required.' });
      return;
    }
    const sports = sanitizeEventSportsRows(req.body?.sports);
    const primarySport = sports[0].sport;
    const womenOnly = Boolean(req.body?.womenOnly);
    const nowIso = new Date().toISOString();
    const newEvent: SportEvent = {
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      title,
      organiser: sanitizeText(req.body?.organiser, 80) || req.adminEmail || 'One Short Admin',
      province,
      city,
      venue,
      area,
      address: `${venue}, ${area}, ${city}, ${province}`,
      date,
      time,
      endTime: buildEndTime(time, 120),
      durationMins: 120,
      isLive: false,
      registrationDeadline: sanitizeText(req.body?.registrationDeadline, 80) || '1 hour before kickoff',
      prizes: sanitizeText(req.body?.prizes, 140) || 'Community bragging rights',
      rules: Array.isArray(req.body?.rules)
        ? req.body.rules.map((r: unknown) => sanitizeText(r, 120)).filter(Boolean).slice(0, 8)
        : ['Arrive 15 minutes early'],
      skillLevel: isValidSkill(req.body?.skillLevel) ? req.body.skillLevel : 'All levels',
      womenOnly,
      sports,
      hostId: 'admin',
      description: sanitizeText(req.body?.description, 600),
      imageUrl: womenOnly && primarySport === 'Futsal' ? SPORT_IMAGES.WomenFootball : SPORT_IMAGES[primarySport],
      participants: [],
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.events.unshift(newEvent);
    saveDb();
    broadcastEventCreated(newEvent);
    res.status(201).json({ event: serializeEvent(newEvent) });
  });

  app.post('/api/events/:id/join', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const ev = db.events.find((e) => e.id === req.params.id);
    if (!ev) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const user = req.authUser!;
    if (ev.participants.some((p) => p.playerId === user.id)) {
      res.json({ event: serializeEvent(ev), alreadyJoined: true });
      return;
    }
    const chosenSport = sanitizeText(req.body?.sport, 30);
    const sportRow =
      ev.sports.find((s) => s.sport === chosenSport && s.spotsLeft > 0) ||
      ev.sports.find((s) => s.spotsLeft > 0);
    if (!sportRow) {
      res.status(409).json({ error: 'All spots for this event are currently full.' });
      return;
    }

    sportRow.spotsLeft -= 1;
    ev.participants.push({
      playerId: user.id,
      name: user.name,
      area: user.area,
      skillLevel: user.skillLevel,
      sport: sportRow.sport,
      position: user.positions[sportRow.sport] || 'All-round',
      showUpScore: user.showUpScore,
      joinedAt: new Date().toISOString(),
      isSample: user.isSample,
    });
    ev.updatedAt = new Date().toISOString();
    user.gamesPlayed += 1;
    awardPlayerXp(user, 50, {
      id: 'bdg-first-game',
      label: 'Match Starter',
      description: 'Joined a game on One Short',
    });
    saveDb();
    broadcastEventUpdate(ev, 'player_joined');
    res.json({ event: serializeEvent(ev), user: toSelfProfile(user), xpEarned: 50 });
  });

  app.post('/api/events/:id/leave', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const ev = db.events.find((e) => e.id === req.params.id);
    if (!ev) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const user = req.authUser!;
    const idx = ev.participants.findIndex((p) => p.playerId === user.id);
    if (idx === -1) {
      res.status(404).json({ error: 'You are not in this event roster.' });
      return;
    }
    const removed = ev.participants.splice(idx, 1)[0];
    const row = ev.sports.find((s) => s.sport === removed.sport) || ev.sports[0];
    if (row) row.spotsLeft += 1;
    ev.updatedAt = new Date().toISOString();
    saveDb();
    broadcastEventUpdate(ev, 'player_left');
    res.json({ event: serializeEvent(ev) });
  });

  app.post('/api/events/:id/invite', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const ev = db.events.find((e) => e.id === req.params.id);
    if (!ev) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const candidateId = sanitizeText(req.body?.candidateId, 60);
    const candidate = db.users.find((u) => u.id === candidateId);
    if (!candidate) {
      res.status(404).json({ error: 'Candidate player not found.' });
      return;
    }
    const existing = db.invitations.find(
      (i) => i.eventId === ev.id && i.candidateId === candidate.id
    );
    if (existing) {
      res.json({ invitation: existing, alreadyInvited: true });
      return;
    }
    const invitation = {
      id: `inv-${crypto.randomUUID().slice(0, 8)}`,
      eventId: ev.id,
      eventTitle: ev.title,
      eventSport: ev.sports[0].sport,
      eventDate: ev.date,
      eventTime: ev.time,
      eventArea: `${ev.area}, ${ev.city}`,
      candidateId: candidate.id,
      candidateName: candidate.name,
      invitedById: req.authUser!.id,
      invitedByName: req.authUser!.name,
      reason: sanitizeText(req.body?.reason, 220) || 'Recommended match for your game.',
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    db.invitations.unshift(invitation);
    saveDb();
    res.status(201).json({ invitation });
  });

  // ---- Training & Drills ----
  app.get('/api/trainings', (req, res) => {
    const db = loadDb();
    const province = sanitizeText(req.query.province, 60);
    const city = sanitizeText(req.query.city, 60);
    const sport = sanitizeText(req.query.sport, 30);
    const area = sanitizeText(req.query.area, 60);
    let list = db.trainings.map(serializeTraining);
    if (province && province !== 'All') list = list.filter((t) => t.province === province);
    if (city && city !== 'All') list = list.filter((t) => t.city === city);
    if (sport && sport !== 'All') list = list.filter((t) => t.sports.some((s) => s.sport === sport));
    if (area && area !== 'All') list = list.filter((t) => t.area === area);
    res.json({ trainings: list });
  });

  app.post('/api/trainings', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const title = sanitizeText(req.body?.title, 100);
    const academy = sanitizeText(req.body?.academy, 80);
    const venue = sanitizeText(req.body?.venue, 100);
    const { province, city } = normalizeProvinceAndCity(req.body?.province, req.body?.city);
    const area = sanitizeText(req.body?.area, 60) || 'Main City';
    if (!title || !academy || !venue) {
      res.status(400).json({ error: 'Program title, academy name, and venue are required.' });
      return;
    }

    const rawSports = Array.isArray(req.body?.sports) ? req.body.sports : [];
    const sports: TrainingSportRow[] = rawSports
      .filter((s: unknown) => s && typeof s === 'object' && isValidSport((s as { sport?: unknown }).sport))
      .slice(0, 5)
      .map((s: Record<string, unknown>) => {
        const spots = Math.max(1, Math.min(80, Math.round(Number(s.batchSpotsLeft) || 4)));
        return {
          sport: s.sport as SportType,
          costPerSession: sanitizeNullableFee(s.costPerSession),
          monthlyPrice: sanitizeNullableFee(s.monthlyPrice),
          registrationFee: sanitizeNullableFee(s.registrationFee),
          sessionsPerMonth: Math.max(1, Math.min(31, Math.round(Number(s.sessionsPerMonth) || 8))),
          batchSpotsLeft: spots,
          totalBatchSpots: spots,
        };
      });

    if (sports.length === 0) {
      res.status(400).json({ error: 'Add at least one sport row.' });
      return;
    }

    const womenOnly = Boolean(req.body?.womenOnly);
    const primary = sports[0].sport;
    const training: TrainingProgram = {
      id: `trn-${crypto.randomUUID().slice(0, 8)}`,
      title,
      academy,
      coachName: sanitizeText(req.body?.coachName, 80) || 'Head Coach',
      coachExperience: sanitizeText(req.body?.coachExperience, 160) || 'Experienced academy trainer',
      province,
      city,
      venue,
      area,
      address: `${venue}, ${area}, ${city}, ${province}`,
      ageGroup: sanitizeText(req.body?.ageGroup, 40) || 'All ages',
      skillLevel: isValidSkill(req.body?.skillLevel) ? req.body.skillLevel : 'All levels',
      days: Array.isArray(req.body?.days)
        ? req.body.days.map((d: unknown) => sanitizeText(d, 10)).filter(Boolean).slice(0, 7)
        : ['Mon', 'Wed', 'Fri'],
      timeRange: sanitizeText(req.body?.timeRange, 50) || '6:00 PM – 7:30 PM',
      womenOnly,
      facilities: Array.isArray(req.body?.facilities)
        ? req.body.facilities.map((f: unknown) => sanitizeText(f, 50)).filter(Boolean).slice(0, 8)
        : [],
      drillsCovered: Array.isArray(req.body?.drillsCovered)
        ? req.body.drillsCovered.map((f: unknown) => sanitizeText(f, 80)).filter(Boolean).slice(0, 8)
        : [],
      sports,
      imageUrl: womenOnly && primary === 'Futsal' ? SPORT_IMAGES.WomenFootball : SPORT_IMAGES[primary] || SPORT_IMAGES.Futsal,
      description: sanitizeText(req.body?.description, 500),
      isSample: false,
      createdAt: new Date().toISOString(),
    };

    db.trainings.unshift(training);
    saveDb();
    broadcastMessage({ type: 'training_created', training: serializeTraining(training) });
    res.status(201).json({ training: serializeTraining(training) });
  });

  app.post('/api/trainings/:id/book', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const tr = db.trainings.find((t) => t.id === req.params.id);
    if (!tr) {
      res.status(404).json({ error: 'Training program not found.' });
      return;
    }
    const sport = isValidSport(req.body?.sport) ? req.body.sport : tr.sports[0].sport;
    const bookingType: 'trial' | 'monthly' = req.body?.bookingType === 'monthly' ? 'monthly' : 'trial';
    const user = req.authUser!;

    const row = tr.sports.find((s) => s.sport === sport) || tr.sports[0];
    if (bookingType === 'monthly' && row.batchSpotsLeft <= 0) {
      res.status(409).json({ error: 'This monthly batch is currently full.' });
      return;
    }

    const existing = db.trainingBookings.find(
      (b) => b.trainingId === tr.id && b.userId === user.id && b.sport === row.sport && b.bookingType === bookingType
    );
    if (existing) {
      res.json({ booking: existing, training: serializeTraining(tr), alreadyBooked: true });
      return;
    }

    const booking = {
      id: `bk-${crypto.randomUUID().slice(0, 8)}`,
      trainingId: tr.id,
      userId: user.id,
      userName: user.name,
      sport: row.sport,
      bookingType,
      createdAt: new Date().toISOString(),
    };
    db.trainingBookings.unshift(booking);
    if (bookingType === 'monthly') row.batchSpotsLeft -= 1;
    const xp = bookingType === 'monthly' ? 90 : 30;
    awardPlayerXp(user, xp, {
      id: 'bdg-academy',
      label: 'In Training',
      description: 'Booked an academy session',
    });
    saveDb();
    broadcastTrainingUpdate(tr);
    res.status(201).json({
      booking,
      training: serializeTraining(tr),
      user: toSelfProfile(user),
      xpEarned: xp,
    });
  });

  app.get('/api/drills', (_req, res) => {
    const db = loadDb();
    res.json({ drills: db.drills });
  });

  app.post('/api/drills/:id/complete', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const drill = db.drills.find((d) => d.id === req.params.id);
    if (!drill) {
      res.status(404).json({ error: 'Drill not found.' });
      return;
    }
    const user = req.authUser!;
    if (user.drillsCompleted.includes(drill.id)) {
      res.json({
        user: toSelfProfile(user),
        xpEarned: 0,
        alreadyDone: true,
        campuses: getCampusLeaderboard(db),
      });
      return;
    }
    user.drillsCompleted.push(drill.id);
    awardPlayerXp(user, drill.xpReward);
    saveDb();
    res.json({
      user: toSelfProfile(user),
      xpEarned: drill.xpReward,
      alreadyDone: false,
      campuses: getCampusLeaderboard(db),
    });
  });

  // ---- Surprise Me (Nationwide) ----
  app.post('/api/surprise', (req, res) => {
    const db = loadDb();
    const maxBudget = Number(req.body?.maxBudget);
    const province = sanitizeText(req.body?.province, 60);
    const city = sanitizeText(req.body?.city, 60);
    const area = sanitizeText(req.body?.area, 60);
    const womenOnly = Boolean(req.body?.womenOnly);
    const kind =
      req.body?.kind === 'training' ? 'training' : req.body?.kind === 'event' ? 'event' : 'any';

    const pool: Array<{ kind: 'event'; item: ReturnType<typeof serializeEvent> } | { kind: 'training'; item: ReturnType<typeof serializeTraining> }> = [];

    if (kind === 'event' || kind === 'any') {
      const evs = db.events.map(serializeEvent).filter((e) => {
        if (province && province !== 'All' && e.province !== province) return false;
        if (city && city !== 'All' && e.city !== city) return false;
        if (area && area !== 'All' && e.area !== area) return false;
        if (womenOnly && !e.womenOnly) return false;
        if (Number.isFinite(maxBudget) && maxBudget >= 0 && e.minOverallFee !== null && e.minOverallFee > maxBudget) return false;
        return e.spotsLeft > 0;
      });
      for (const item of evs) pool.push({ kind: 'event', item });
    }
    if (kind === 'training' || kind === 'any') {
      const trs = db.trainings.map(serializeTraining).filter((t) => {
        if (province && province !== 'All' && t.province !== province) return false;
        if (city && city !== 'All' && t.city !== city) return false;
        if (area && area !== 'All' && t.area !== area) return false;
        if (womenOnly && !t.womenOnly) return false;
        if (Number.isFinite(maxBudget) && maxBudget >= 0 && t.lowestMonthly !== null && t.lowestMonthly > maxBudget) return false;
        return t.totalBatchSpotsLeft > 0;
      });
      for (const item of trs) pool.push({ kind: 'training', item });
    }

    if (pool.length === 0) {
      res.status(404).json({
        error: 'No matching games or sessions inside that budget and region. Try widening your filter.',
      });
      return;
    }

    const picked = pool[crypto.randomInt(0, pool.length)];
    res.json({ surprise: picked });
  });

  // ---- AI Extraction & Fill-my-spot ----
  app.post('/api/ai/extract', async (req, res) => {
    const kind: 'event' | 'training' = req.body?.kind === 'training' ? 'training' : 'event';
    const message = sanitizeText(req.body?.message, 2500);
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : undefined;
    const imageMimeType = typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : undefined;

    if (!message && !imageBase64) {
      res.status(400).json({ error: 'Paste a WhatsApp message or upload a poster image first.' });
      return;
    }
    if (imageBase64 && imageMimeType && !['image/jpeg', 'image/png', 'image/webp'].includes(imageMimeType)) {
      res.status(400).json({ error: 'Only JPG, PNG, and WebP poster images are supported.' });
      return;
    }

    try {
      const extracted = await extractListingFromInput({
        kind,
        message,
        imageBase64,
        imageMimeType,
      });
      res.json({ extracted });
    } catch (err) {
      const info = extractErrorMessage(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/ai/fill-spot', async (req, res) => {
    const db = loadDb();
    const eventId = sanitizeText(req.body?.eventId, 60);
    const ev = db.events.find((e) => e.id === eventId);
    if (!ev) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const joinedIds = new Set(ev.participants.map((p) => p.playerId));
    const candidates = db.users
      .filter((u) => !joinedIds.has(u.id))
      .filter((u) => (!ev.womenOnly ? true : u.womenOnlyEligible))
      .map(toPublicPlayer);

    const ranked = await rankPlayersForSpot(ev, candidates);
    const invitedSet = new Set(
      db.invitations.filter((i) => i.eventId === ev.id).map((i) => i.candidateId)
    );
    const results = ranked
      .map((item) => {
        const player = candidates.find((c) => c.id === item.playerId);
        if (!player) return null;
        return {
          player,
          rank: item.rank,
          fitScore: item.fitScore,
          explanation: item.explanation,
          alreadyInvited: invitedSet.has(player.id),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    res.json({ matches: results });
  });

  // ---- Vite Dev or Static Production ----
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    const srcAssetsPath = path.resolve(process.cwd(), 'src/assets');
    if (fs.existsSync(srcAssetsPath)) {
      app.use('/src/assets', express.static(srcAssetsPath));
    }
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`One Short Pakistan running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
