import fs from 'node:fs';
import path from 'node:path';
import type { Response } from 'express';
import { getPreviewRelayCode } from './mailer.ts';
import { createSeedDatabase } from './seed.ts';
import type {
  CampusStanding,
  DatabaseSchema,
  EventApplication,
  PlayerBadge,
  PlayerProfile,
  SportEvent,
  TrainingProgram,
  UserRecord,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'oneshort-db.json');

let memoryDb: DatabaseSchema | null = null;
const sseClients = new Set<Response>();

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): DatabaseSchema {
  if (memoryDb) return memoryDb;
  ensureDir();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (
        parsed.version === 3 &&
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.events) &&
        Array.isArray(parsed.trainings) &&
        Array.isArray(parsed.drills)
      ) {
        if (!Array.isArray(parsed.sessions)) parsed.sessions = [];
        if (!Array.isArray(parsed.adminSessions)) parsed.adminSessions = [];
        if (!Array.isArray(parsed.eventApplications)) parsed.eventApplications = [];
        if (!Array.isArray(parsed.invitations)) parsed.invitations = [];
        if (!Array.isArray(parsed.trainingBookings)) parsed.trainingBookings = [];
        if (parsed.adminConfig === undefined) parsed.adminConfig = null;
        memoryDb = parsed;
        return memoryDb;
      }
    } catch {
      // Regenerate cleanly if file was older version or malformed
    }
  }
  const seeded = createSeedDatabase();
  memoryDb = seeded;
  saveDb();
  return memoryDb;
}

export function saveDb(): void {
  if (!memoryDb) return;
  ensureDir();
  const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(memoryDb, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function getCurrentIsoWeek(): string {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const diff = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const week = Math.ceil((diff + start.getUTCDay() + 1) / 7);
  return `${now.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function computeLevel(xp: number): number {
  return Math.max(1, Math.floor(xp / 300) + 1);
}

export function awardPlayerXp(
  user: UserRecord,
  amount: number,
  badgeCandidate?: Omit<PlayerBadge, 'earnedAt'>
) {
  user.xp = Math.max(0, (user.xp || 0) + amount);
  user.level = computeLevel(user.xp);

  const week = getCurrentIsoWeek();
  if (user.lastActiveWeek !== week) {
    user.weeklyStreak = (user.weeklyStreak || 0) + 1;
    user.lastActiveWeek = week;
  } else if (!user.weeklyStreak) {
    user.weeklyStreak = 1;
  }

  if (!Array.isArray(user.badges)) user.badges = [];
  if (badgeCandidate && !user.badges.some((b) => b.id === badgeCandidate.id)) {
    user.badges.push({ ...badgeCandidate, earnedAt: new Date().toISOString() });
  }
  if (user.weeklyStreak >= 4 && !user.badges.some((b) => b.id === 'bdg-streak')) {
    user.badges.push({
      id: 'bdg-streak',
      label: 'Hot Streak',
      description: '4+ week active streak',
      earnedAt: new Date().toISOString(),
    });
  }
  if (
    user.drillsCompleted.length >= 3 &&
    !user.badges.some((b) => b.id === 'bdg-drills')
  ) {
    user.badges.push({
      id: 'bdg-drills',
      label: 'Drill Grinder',
      description: 'Completed 3+ skill drills',
      earnedAt: new Date().toISOString(),
    });
  }
}

/**
 * Public projection strictly strips email, password hashes/salts, and private phone numbers.
 */
export function toPublicPlayer(user: UserRecord): PlayerProfile {
  return {
    id: user.id,
    name: user.name,
    handle: user.handle,
    bio: user.bio,
    campus: user.campus || 'Independent',
    province: user.province || 'Islamabad Capital Territory',
    city: user.city || 'Islamabad',
    sports: user.sports,
    positions: user.positions,
    skillLevel: user.skillLevel,
    area: user.area,
    availability: user.availability,
    showUpScore: user.showUpScore,
    gamesPlayed: user.gamesPlayed,
    gamesHosted: user.gamesHosted,
    drillsCompleted: user.drillsCompleted || [],
    xp: user.xp || 0,
    level: user.level || computeLevel(user.xp || 0),
    weeklyStreak: user.weeklyStreak || 0,
    lastActiveWeek: user.lastActiveWeek || getCurrentIsoWeek(),
    badges: user.badges || [],
    womenOnlyEligible: user.womenOnlyEligible,
    isSample: user.isSample,
    createdAt: user.createdAt,
  };
}

/**
 * Private owner projection for /api/auth/me only: never sends password hash/salt or raw phone.
 */
export function toSelfProfile(user: UserRecord) {
  const digits = (user.phonePrivate || '').replace(/\D/g, '');
  const phoneHint = digits.length >= 4 ? `•••• ${digits.slice(-4)}` : null;
  return {
    ...toPublicPlayer(user),
    email: user.email,
    hasPrivatePhone: digits.length > 0,
    privatePhoneHint: phoneHint,
  };
}

/**
 * Applicant-safe view of their own event application (never sends codeHash/codeSalt/relayCode).
 */
export function toApplicantApplication(app: EventApplication) {
  return {
    id: app.id,
    applicantName: app.applicantName,
    applicantEmailMasked: app.applicantEmailMasked,
    emailDeliveryMode: app.emailDeliveryMode,
    emailVerified: app.emailVerified,
    codeExpiresAt: app.codeExpiresAt,
    status: app.status,
    adminNote: app.adminNote,
    reviewedAt: app.reviewedAt,
    approvedEventId: app.approvedEventId,
    eventDraft: app.eventDraft,
    isSample: app.isSample,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  };
}

/**
 * Admin-only view of an event application (never sends codeHash/codeSalt).
 */
export function toAdminApplication(app: EventApplication) {
  return {
    ...toApplicantApplication(app),
    previewRelayCode:
      !app.emailVerified && app.emailDeliveryMode === 'admin_relay'
        ? getPreviewRelayCode(app.id)
        : null,
  };
}

export function serializeEvent(event: SportEvent) {
  const totalSpotsLeft = event.sports.reduce(
    (sum, s) => sum + Math.max(0, s.spotsLeft),
    0
  );
  const confirmedFees = event.sports.flatMap((s) => {
    const vals: number[] = [];
    if (s.minFee !== null && Number.isFinite(s.minFee)) vals.push(s.minFee);
    if (s.maxFee !== null && Number.isFinite(s.maxFee)) vals.push(s.maxFee);
    return vals;
  });
  const minOverallFee =
    confirmedFees.length > 0 ? Math.min(...confirmedFees) : null;
  const maxOverallFee =
    confirmedFees.length > 0 ? Math.max(...confirmedFees) : null;

  return {
    ...event,
    spotsLeft: totalSpotsLeft,
    isFull: totalSpotsLeft === 0,
    minOverallFee,
    maxOverallFee,
  };
}

export function serializeTraining(training: TrainingProgram) {
  const monthlyPrices = training.sports
    .map((s) => s.monthlyPrice)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const lowestMonthly =
    monthlyPrices.length > 0 ? Math.min(...monthlyPrices) : null;
  const totalBatchSpotsLeft = training.sports.reduce(
    (sum, s) => sum + Math.max(0, s.batchSpotsLeft),
    0
  );

  const enrichedSports = training.sports.map((s) => {
    const monthlyCostPerSession =
      s.monthlyPrice !== null && s.sessionsPerMonth > 0
        ? Math.round(s.monthlyPrice / s.sessionsPerMonth)
        : null;
    const payPerSessionTotal =
      s.costPerSession !== null && s.sessionsPerMonth > 0
        ? s.costPerSession * s.sessionsPerMonth
        : null;
    const monthlySavings =
      payPerSessionTotal !== null &&
      s.monthlyPrice !== null &&
      payPerSessionTotal > s.monthlyPrice
        ? payPerSessionTotal - s.monthlyPrice
        : 0;
    return {
      ...s,
      monthlyCostPerSession,
      monthlySavings,
    };
  });

  return {
    ...training,
    sports: enrichedSports,
    lowestMonthly,
    totalBatchSpotsLeft,
  };
}

export function getCampusLeaderboard(db: DatabaseSchema): CampusStanding[] {
  const map = new Map<
    string,
    { province: string; city: string; totalXp: number; playerCount: number; showUpSum: number }
  >();
  for (const u of db.users) {
    const campus = (u.campus || '').trim();
    if (!campus || campus === 'Independent') continue;
    const curr = map.get(campus) || {
      province: u.province || 'Islamabad Capital Territory',
      city: u.city || 'Islamabad',
      totalXp: 0,
      playerCount: 0,
      showUpSum: 0,
    };
    curr.totalXp += u.xp || 0;
    curr.playerCount += 1;
    curr.showUpSum += u.showUpScore || 90;
    map.set(campus, curr);
  }
  return Array.from(map.entries())
    .map(([campus, v]) => ({
      campus,
      province: v.province,
      city: v.city,
      totalXp: v.totalXp,
      playerCount: v.playerCount,
      avgShowUp: Math.round(v.showUpSum / Math.max(1, v.playerCount)),
    }))
    .sort((a, b) => b.totalXp - a.totalXp);
}

export function addSseClient(res: Response) {
  sseClients.add(res);
  res.on('close', () => {
    sseClients.delete(res);
  });
}

export function broadcastMessage(payload: Record<string, unknown>) {
  const serialized = JSON.stringify(payload);
  for (const client of sseClients) {
    try {
      client.write(`data: ${serialized}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

export function broadcastEventUpdate(event: SportEvent, reason: string) {
  broadcastMessage({
    type: 'event_updated',
    reason,
    event: serializeEvent(event),
  });
}

export function broadcastEventCreated(event: SportEvent) {
  broadcastMessage({
    type: 'event_created',
    event: serializeEvent(event),
  });
}

export function broadcastTrainingUpdate(training: TrainingProgram) {
  broadcastMessage({
    type: 'training_updated',
    training: serializeTraining(training),
  });
}
