import type {
  AdminStatus,
  CampusStanding,
  DrillItem,
  EventApplicationView,
  ExtractionResult,
  RankedCandidateMatch,
  SelfProfile,
  SportEvent,
  SpotInvitation,
  TrainingBooking,
  TrainingProgram,
} from './types';

let authToken: string | null = null;
let adminToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function setAdminToken(token: string | null) {
  adminToken = token;
}

export function hasAdminToken(): boolean {
  return Boolean(adminToken);
}

async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: { useAdmin?: boolean } = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.useAdmin) {
    if (adminToken) {
      headers.set('X-Admin-Authorization', `Bearer ${adminToken}`);
    }
  } else if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    const message =
      typeof data.error === 'string'
        ? data.error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getEvents(params?: { province?: string; city?: string }) {
    const qs = new URLSearchParams();
    if (params?.province && params.province !== 'All') qs.set('province', params.province);
    if (params?.city && params.city !== 'All') qs.set('city', params.city);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ events: SportEvent[] }>(`/api/events${suffix}`);
  },

  getEvent(id: string) {
    return apiRequest<{
      event: SportEvent;
      invitations: Array<{
        id: string;
        candidateId: string;
        candidateName: string;
        reason: string;
        status: string;
        createdAt: string;
      }>;
    }>(`/api/events/${encodeURIComponent(id)}`);
  },

  submitEventApplication(payload: Record<string, unknown>) {
    return apiRequest<{
      application: EventApplicationView;
      emailSent: boolean;
      deliveryMode: 'smtp_sent' | 'admin_relay';
    }>('/api/event-applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifyApplicationCode(applicationId: string, code: string) {
    return apiRequest<{
      application: EventApplicationView;
      alreadyVerified?: boolean;
    }>(`/api/event-applications/${encodeURIComponent(applicationId)}/verify`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  resendApplicationCode(applicationId: string) {
    return apiRequest<{
      application: EventApplicationView;
      emailSent: boolean;
      deliveryMode: 'smtp_sent' | 'admin_relay';
    }>(`/api/event-applications/${encodeURIComponent(applicationId)}/resend`, {
      method: 'POST',
    });
  },

  getMyApplications() {
    return apiRequest<{ applications: EventApplicationView[] }>(
      '/api/event-applications/mine'
    );
  },

  joinEvent(id: string, sport?: string) {
    return apiRequest<{
      event: SportEvent;
      user?: SelfProfile;
      xpEarned?: number;
      alreadyJoined?: boolean;
    }>(`/api/events/${encodeURIComponent(id)}/join`, {
      method: 'POST',
      body: JSON.stringify({ sport }),
    });
  },

  leaveEvent(id: string) {
    return apiRequest<{ event: SportEvent }>(
      `/api/events/${encodeURIComponent(id)}/leave`,
      { method: 'POST' }
    );
  },

  inviteCandidate(eventId: string, candidateId: string, reason: string) {
    return apiRequest<{ invitation: SpotInvitation; alreadyInvited?: boolean }>(
      `/api/events/${encodeURIComponent(eventId)}/invite`,
      {
        method: 'POST',
        body: JSON.stringify({ candidateId, reason }),
      }
    );
  },

  getTrainings(params?: { province?: string; city?: string }) {
    const qs = new URLSearchParams();
    if (params?.province && params.province !== 'All') qs.set('province', params.province);
    if (params?.city && params.city !== 'All') qs.set('city', params.city);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ trainings: TrainingProgram[] }>(`/api/trainings${suffix}`);
  },

  createTraining(payload: Record<string, unknown>) {
    return apiRequest<{ training: TrainingProgram }>('/api/trainings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  bookTraining(id: string, sport: string, bookingType: 'trial' | 'monthly') {
    return apiRequest<{
      booking: TrainingBooking;
      training: TrainingProgram;
      user?: SelfProfile;
      xpEarned?: number;
      alreadyBooked?: boolean;
    }>(`/api/trainings/${encodeURIComponent(id)}/book`, {
      method: 'POST',
      body: JSON.stringify({ sport, bookingType }),
    });
  },

  getDrills() {
    return apiRequest<{ drills: DrillItem[] }>('/api/drills');
  },

  completeDrill(drillId: string) {
    return apiRequest<{
      user: SelfProfile;
      xpEarned: number;
      alreadyDone: boolean;
      campuses: CampusStanding[];
    }>(`/api/drills/${encodeURIComponent(drillId)}/complete`, {
      method: 'POST',
    });
  },

  getLeaderboard(province?: string) {
    const suffix =
      province && province !== 'All'
        ? `?province=${encodeURIComponent(province)}`
        : '';
    return apiRequest<{ campuses: CampusStanding[] }>(`/api/leaderboard${suffix}`);
  },

  surpriseMe(params: {
    maxBudget?: number;
    province?: string;
    city?: string;
    area?: string;
    womenOnly?: boolean;
    kind: 'event' | 'training' | 'any';
  }) {
    return apiRequest<{
      surprise:
        | { kind: 'event'; item: SportEvent }
        | { kind: 'training'; item: TrainingProgram };
    }>('/api/surprise', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  extractListing(payload: {
    kind: 'event' | 'training';
    message?: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) {
    return apiRequest<{ extracted: ExtractionResult }>('/api/ai/extract', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  fillSpotMatches(eventId: string) {
    return apiRequest<{ matches: RankedCandidateMatch[] }>('/api/ai/fill-spot', {
      method: 'POST',
      body: JSON.stringify({ eventId }),
    });
  },

  login(email: string, password: string) {
    return apiRequest<{
      token: string;
      user: SelfProfile;
      invitations: SpotInvitation[];
      bookings: TrainingBooking[];
      applications: EventApplicationView[];
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  register(payload: Record<string, unknown>) {
    return apiRequest<{
      token: string;
      user: SelfProfile;
      invitations: SpotInvitation[];
      bookings: TrainingBooking[];
      applications: EventApplicationView[];
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  demoLogin() {
    return apiRequest<{
      token: string;
      user: SelfProfile;
      invitations: SpotInvitation[];
      bookings: TrainingBooking[];
      applications: EventApplicationView[];
    }>('/api/auth/demo', { method: 'POST' });
  },

  me() {
    return apiRequest<{
      user: SelfProfile;
      invitations: SpotInvitation[];
      bookings: TrainingBooking[];
      applications: EventApplicationView[];
    }>('/api/auth/me');
  },

  logout() {
    return apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  updateProfile(payload: Record<string, unknown>) {
    return apiRequest<{ user: SelfProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // ---- Admin API (separate in-memory bearer token) ----
  getAdminStatus() {
    return apiRequest<AdminStatus>('/api/admin/status', {}, { useAdmin: true });
  },

  setupAdmin(email: string, passcode: string) {
    return apiRequest<{ adminToken: string; email: string; smtpConfigured: boolean }>(
      '/api/admin/setup',
      {
        method: 'POST',
        body: JSON.stringify({ email, passcode }),
      }
    );
  },

  adminLogin(email: string, passcode: string) {
    return apiRequest<{ adminToken: string; email: string; smtpConfigured: boolean }>(
      '/api/admin/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, passcode }),
      }
    );
  },

  adminLogout() {
    return apiRequest<{ ok: boolean }>(
      '/api/admin/logout',
      { method: 'POST' },
      { useAdmin: true }
    );
  },

  getAdminApplications() {
    return apiRequest<{
      applications: EventApplicationView[];
      smtpConfigured: boolean;
    }>('/api/admin/applications', {}, { useAdmin: true });
  },

  approveApplication(applicationId: string, note?: string) {
    return apiRequest<{
      application: EventApplicationView;
      event: SportEvent;
    }>(
      `/api/admin/applications/${encodeURIComponent(applicationId)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      },
      { useAdmin: true }
    );
  },

  rejectApplication(applicationId: string, note: string) {
    return apiRequest<{ application: EventApplicationView }>(
      `/api/admin/applications/${encodeURIComponent(applicationId)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      },
      { useAdmin: true }
    );
  },
};
