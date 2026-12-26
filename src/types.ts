export type SportType =
  | 'Futsal'
  | 'Cricket'
  | 'Padel'
  | 'Badminton'
  | 'Basketball'
  | 'Tennis';

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Competitive' | 'All levels';

export type FeeBasis = 'per player' | 'per team';

export type PageRoute =
  | 'events'
  | 'training'
  | 'create'
  | 'profile'
  | 'event-detail'
  | 'training-detail';

export const SPORTS: SportType[] = [
  'Futsal',
  'Cricket',
  'Padel',
  'Badminton',
  'Basketball',
  'Tennis',
];

export const SKILL_LEVELS: SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Competitive',
  'All levels',
];

export const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const ISLAMABAD_AREAS = [
  'E-7', 'F-6', 'F-7', 'F-8', 'F-10', 'F-11', 'G-6', 'G-8', 'G-9', 'G-11', 'I-8',
  'Bahria Town Phase 4', 'DHA Phase 2',
];

export { ALL_CAMPUSES as ISLAMABAD_CAMPUSES } from './pakistan';

export const AVAILABILITY_OPTIONS = [
  'Weekday mornings',
  'Weekday evenings',
  'Weekday nights',
  'Weekend mornings',
  'Weekend afternoons',
  'Weekend evenings',
  'Weekend nights',
];

export const SPORT_THEME: Record<
  SportType,
  { color: string; bgSoft: string; border: string; textDark: string }
> = {
  Futsal: {
    color: '#00E58F',
    bgSoft: 'rgba(0, 229, 143, 0.14)',
    border: 'rgba(0, 229, 143, 0.42)',
    textDark: '#052217',
  },
  Cricket: {
    color: '#FFB020',
    bgSoft: 'rgba(255, 176, 32, 0.14)',
    border: 'rgba(255, 176, 32, 0.42)',
    textDark: '#261702',
  },
  Padel: {
    color: '#00D4FF',
    bgSoft: 'rgba(0, 212, 255, 0.14)',
    border: 'rgba(0, 212, 255, 0.42)',
    textDark: '#032028',
  },
  Badminton: {
    color: '#FF5C8A',
    bgSoft: 'rgba(255, 92, 138, 0.15)',
    border: 'rgba(255, 92, 138, 0.45)',
    textDark: '#2B0812',
  },
  Basketball: {
    color: '#FF7A2F',
    bgSoft: 'rgba(255, 122, 47, 0.15)',
    border: 'rgba(255, 122, 47, 0.45)',
    textDark: '#2A1104',
  },
  Tennis: {
    color: '#C6F135',
    bgSoft: 'rgba(198, 241, 53, 0.14)',
    border: 'rgba(198, 241, 53, 0.42)',
    textDark: '#1E2604',
  },
};

export interface PlayerBadge {
  id: string;
  label: string;
  description: string;
  earnedAt: string;
}

export interface PublicPlayer {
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
  badges: PlayerBadge[];
  womenOnlyEligible: boolean;
  isSample: boolean;
  createdAt: string;
}

export interface SelfProfile extends PublicPlayer {
  email: string;
  hasPrivatePhone: boolean;
  privatePhoneHint: string | null;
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
  date: string;
  time: string;
  endTime: string;
  durationMins: number;
  isLive?: boolean;
  registrationDeadline: string;
  prizes: string;
  rules: string[];
  skillLevel: SkillLevel;
  womenOnly: boolean;
  sports: EventSportRow[];
  spotsLeft: number;
  isFull: boolean;
  minOverallFee: number | null;
  maxOverallFee: number | null;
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

export interface EventApplicationView {
  id: string;
  applicantName: string;
  applicantEmailMasked: string;
  emailDeliveryMode: 'smtp_sent' | 'admin_relay';
  emailVerified: boolean;
  codeExpiresAt: string;
  status: ApplicationStatus;
  adminNote: string;
  reviewedAt: string | null;
  approvedEventId: string | null;
  eventDraft: {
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
  };
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  /** Only ever populated for authenticated admins when SMTP is not configured. */
  previewRelayCode?: string | null;
}

export interface AdminStatus {
  configured: boolean;
  envManaged: boolean;
  smtpConfigured: boolean;
  authenticated: boolean;
  email: string | null;
}

export interface TrainingSportRow {
  sport: SportType;
  costPerSession: number | null;
  monthlyPrice: number | null;
  registrationFee: number | null;
  sessionsPerMonth: number;
  batchSpotsLeft: number;
  totalBatchSpots: number;
  monthlyCostPerSession: number | null;
  monthlySavings: number;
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
  lowestMonthly: number | null;
  totalBatchSpotsLeft: number;
  imageUrl: string;
  description: string;
  isSample: boolean;
  createdAt: string;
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

export interface CampusStanding {
  campus: string;
  province: string;
  city: string;
  totalXp: number;
  playerCount: number;
  avgShowUp: number;
}

export interface RankedCandidateMatch {
  player: PublicPlayer;
  rank: number;
  fitScore: number;
  explanation: string;
  alreadyInvited: boolean;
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

export function getTodayIslamabad(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function formatEventDate(isoDate: string): string {
  if (!isoDate) return '';
  const today = getTodayIslamabad();
  const [ty, tm, td] = today.split('-').map(Number);
  const tomorrowDate = new Date(Date.UTC(ty, tm - 1, td + 1));
  const tomorrow = tomorrowDate.toISOString().slice(0, 10);

  if (isoDate === today) return 'Today';
  if (isoDate === tomorrow) return 'Tomorrow';

  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dateObj);
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatPkr(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'Fee not confirmed';
  }
  if (value === 0) return 'Free';
  return `Rs ${Math.round(value).toLocaleString('en-PK')}`;
}

export function formatFeeRange(
  minFee: number | null | undefined,
  maxFee: number | null | undefined
): string {
  if (minFee === null || minFee === undefined) return 'Fee not confirmed';
  if (maxFee === null || maxFee === undefined || minFee === maxFee) {
    return formatPkr(minFee);
  }
  if (minFee === 0 && maxFee === 0) return 'Free';
  const left = minFee === 0 ? 'Free' : `Rs ${Math.round(minFee).toLocaleString('en-PK')}`;
  const right = `Rs ${Math.round(maxFee).toLocaleString('en-PK')}`;
  return `${left} – ${right}`;
}
