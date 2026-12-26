export type SportType =
  | 'Futsal'
  | 'Cricket'
  | 'Padel'
  | 'Badminton'
  | 'Basketball'
  | 'Tennis';

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Competitive' | 'All levels';

export type FeeBasis = 'per player' | 'per team';

export interface PlayerBadge {
  id: string;
  label: string;
  description: string;
  earnedAt: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  handle: string;
  bio: string;
  campus: string;
  province: string;
  city: string;
  sports: SportType[];
  positions: Record<string, string>;
  skillLevel: SkillLevel;
  area: string;
  availability: string[];
  showUpScore: number;
  gamesPlayed: number;
  gamesHosted: number;
  drillsCompleted: string[];
  xp: number;
  level: number;
  weeklyStreak: number;
  lastActiveWeek: string;
  badges: PlayerBadge[];
  womenOnlyEligible: boolean;
  isSample: boolean;
  createdAt: string;
}

export interface UserRecord extends PlayerProfile {
  email: string;
  passwordHash: string;
  passwordSalt: string;
  /** Strictly private: never exposed on public endpoints or AI prompts. */
  phonePrivate?: string;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface AdminConfig {
  email: string;
  passwordHash: string;
  passwordSalt: string;
  claimedAt: string;
}

export interface AdminSessionRecord {
  token: string;
  email: string;
  createdAt: string;
  expiresAt: string;
}

export interface EventSportRow {
  sport: SportType;
  format: string;
  minFee: number | null;
  maxFee: number | null;
  feeBasis: FeeBasis;
  totalSpots: number;
  spotsLeft: number;
}

export interface EventParticipant {
  playerId: string;
  name: string;
  area: string;
  skillLevel: SkillLevel;
  sport: SportType;
  position: string;
  showUpScore: number;
  joinedAt: string;
  isSample: boolean;
}

export interface SportEvent {
  id: string;
  title: string;
  organiser: string;
  province: string;
  city: string;
  venue: string;
  area: string;
  address: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  durationMins: number;
  isLive?: boolean;
  registrationDeadline: string;
  prizes: string;
  rules: string[];
  skillLevel: SkillLevel;
  womenOnly: boolean;
  sports: EventSportRow[];
  hostId: string;
  description: string;
  imageUrl: string;
  participants: EventParticipant[];
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | 'pending_verification'
  | 'pending_approval'
  | 'approved'
  | 'rejected';

export interface EventApplicationDraft {
  title: string;
  organiser: string;
  province: string;
  city: string;
  venue: string;
  area: string;
  address: string;
  date: string;
  time: string;
  endTime: string;
  registrationDeadline: string;
  prizes: string;
  rules: string[];
  skillLevel: SkillLevel;
  womenOnly: boolean;
  description: string;
  sports: EventSportRow[];
  imageUrl: string;
}

export interface EventApplication {
  id: string;
  applicantUserId: string;
  applicantName: string;
  applicantEmail: string;
  applicantEmailMasked: string;
  codeHash: string;
  codeSalt: string;
  codeExpiresAt: string;
  codeAttempts: number;
  lastSentAt: string;
  emailDeliveryMode: 'smtp_sent' | 'admin_relay';
  emailVerified: boolean;
  status: ApplicationStatus;
  adminNote: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  approvedEventId: string | null;
  eventDraft: EventApplicationDraft;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrainingSportRow {
  sport: SportType;
  costPerSession: number | null;
  monthlyPrice: number | null;
  registrationFee: number | null;
  sessionsPerMonth: number;
  batchSpotsLeft: number;
  totalBatchSpots: number;
}

export interface TrainingBooking {
  id: string;
  trainingId: string;
  userId: string;
  userName: string;
  sport: SportType;
  bookingType: 'trial' | 'monthly';
  createdAt: string;
}

export interface TrainingProgram {
  id: string;
  title: string;
  academy: string;
  coachName: string;
  coachExperience: string;
  province: string;
  city: string;
  venue: string;
  area: string;
  address: string;
  ageGroup: string;
  skillLevel: SkillLevel;
  days: string[];
  timeRange: string;
  womenOnly: boolean;
  facilities: string[];
  drillsCovered: string[];
  sports: TrainingSportRow[];
  imageUrl: string;
  description: string;
  isSample: boolean;
  createdAt: string;
}

export interface DrillItem {
  id: string;
  sport: SportType;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  durationMins: number;
  xpReward: number;
  summary: string;
  steps: string[];
}

export interface SpotInvitation {
  id: string;
  eventId: string;
  eventTitle: string;
  eventSport: SportType;
  eventDate: string;
  eventTime: string;
  eventArea: string;
  candidateId: string;
  candidateName: string;
  invitedById: string;
  invitedByName: string;
  reason: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface DatabaseSchema {
  version: number;
  users: UserRecord[];
  sessions: SessionRecord[];
  adminConfig: AdminConfig | null;
  adminSessions: AdminSessionRecord[];
  events: SportEvent[];
  eventApplications: EventApplication[];
  trainings: TrainingProgram[];
  trainingBookings: TrainingBooking[];
  drills: DrillItem[];
  invitations: SpotInvitation[];
}

export interface EventExtractionResult {
  kind: 'event';
  title: string | null;
  organiser: string | null;
  province: string | null;
  city: string | null;
  venue: string | null;
  area: string | null;
  date: string | null;
  time: string | null;
  registrationDeadline: string | null;
  prizes: string | null;
  rules: string[];
  skillLevel: SkillLevel | null;
  womenOnly: boolean | null;
  sports: Array<{
    sport: SportType;
    format: string | null;
    minFee: number | null;
    maxFee: number | null;
    feeBasis: FeeBasis | null;
    spotsLeft: number | null;
  }>;
  notes: string | null;
  missingFields: string[];
  questions: string[];
  detectedSource: string;
}

export interface TrainingExtractionResult {
  kind: 'training';
  title: string | null;
  academy: string | null;
  coachName: string | null;
  coachExperience: string | null;
  province: string | null;
  city: string | null;
  venue: string | null;
  area: string | null;
  ageGroup: string | null;
  skillLevel: SkillLevel | null;
  days: string[];
  timeRange: string | null;
  womenOnly: boolean | null;
  facilities: string[];
  drillsCovered: string[];
  sports: Array<{
    sport: SportType;
    costPerSession: number | null;
    monthlyPrice: number | null;
    registrationFee: number | null;
    sessionsPerMonth: number | null;
    batchSpotsLeft: number | null;
  }>;
  notes: string | null;
  missingFields: string[];
  questions: string[];
  detectedSource: string;
}

export type ExtractionResult = EventExtractionResult | TrainingExtractionResult;

export interface CampusStanding {
  campus: string;
  province: string;
  city: string;
  totalXp: number;
  playerCount: number;
  avgShowUp: number;
}
