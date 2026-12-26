/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { api, setAuthToken } from './api';
import { AdminPanelSheet } from './components/AdminPanelSheet';
import { AuthSheet } from './components/AuthSheet';
import { CreatePage } from './components/CreatePage';
import { EventDetailsPage } from './components/EventDetailsPage';
import { EventsPage } from './components/EventsPage';
import { Layout } from './components/Layout';
import { ProfilePage } from './components/ProfilePage';
import { TrainingDetailsPage } from './components/TrainingDetailsPage';
import { TrainingPage } from './components/TrainingPage';
import type {
  CampusStanding,
  DrillItem,
  EventApplicationView,
  PageRoute,
  SelfProfile,
  SportEvent,
  SpotInvitation,
  TrainingBooking,
  TrainingProgram,
} from './types';

export default function App() {
  const [route, setRoute] = useState<PageRoute>('events');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedTrainingId, setSelectedTrainingId] = useState<string | null>(null);

  const [events, setEvents] = useState<SportEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [trainings, setTrainings] = useState<TrainingProgram[]>([]);
  const [drills, setDrills] = useState<DrillItem[]>([]);
  const [campuses, setCampuses] = useState<CampusStanding[]>([]);

  const [compareIds, setCompareIds] = useState<string[]>([]);

  const [user, setUser] = useState<SelfProfile | null>(null);
  const [invitations, setInvitations] = useState<SpotInvitation[]>([]);
  const [bookings, setBookings] = useState<TrainingBooking[]>([]);
  const [applications, setApplications] = useState<EventApplicationView[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await api.getLeaderboard();
      setCampuses(res.campuses);
    } catch {
      // Quietly ignore transient refresh failures
    }
  }, []);

  const refreshMe = useCallback(async () => {
    if (!user) return;
    try {
      const me = await api.me();
      setUser(me.user);
      setInvitations(me.invitations);
      setBookings(me.bookings);
      setApplications(me.applications || []);
    } catch {
      // Keep current state
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    setEventsLoading(true);
    Promise.all([
      api.getEvents(),
      api.getTrainings(),
      api.getDrills(),
      api.getLeaderboard(),
    ])
      .then(([evRes, trRes, drRes, lbRes]) => {
        if (!active) return;
        setEvents(evRes.events);
        setTrainings(trRes.trainings);
        setDrills(drRes.drills);
        setCampuses(lbRes.campuses);
        setEventsError(null);

        // Apply deep-link query params once initial catalog loads
        const params = new URLSearchParams(window.location.search);
        const eventParam = params.get('event');
        const trainingParam = params.get('training');
        const tabParam = params.get('tab');
        if (eventParam && evRes.events.some((e) => e.id === eventParam)) {
          setSelectedEventId(eventParam);
          setRoute('event-detail');
        } else if (trainingParam && trRes.trainings.some((t) => t.id === trainingParam)) {
          setSelectedTrainingId(trainingParam);
          setRoute('training-detail');
        } else if (
          tabParam === 'events' ||
          tabParam === 'training' ||
          tabParam === 'create' ||
          tabParam === 'profile'
        ) {
          setRoute(tabParam);
        }
      })
      .catch((err) => {
        if (!active) return;
        setEventsError(
          err instanceof Error ? err.message : 'Could not load Pakistan games.'
        );
      })
      .finally(() => {
        if (active) setEventsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const source = new EventSource('/api/events/stream');
    source.onmessage = (msg) => {
      try {
        const data = JSON.parse(msg.data) as {
          type: string;
          event?: SportEvent;
          training?: TrainingProgram;
        };
        if ((data.type === 'event_updated' || data.type === 'event_created') && data.event) {
          const ev = data.event;
          setEvents((prev) =>
            prev.some((item) => item.id === ev.id)
              ? prev.map((item) => (item.id === ev.id ? ev : item))
              : [ev, ...prev]
          );
        }
        if ((data.type === 'training_updated' || data.type === 'training_created') && data.training) {
          const tr = data.training;
          setTrainings((prev) =>
            prev.some((item) => item.id === tr.id)
              ? prev.map((item) => (item.id === tr.id ? tr : item))
              : [tr, ...prev]
          );
        }
      } catch {
        // Ignore non-JSON pings
      }
    };
    return () => source.close();
  }, []);

  const syncUrl = (search: string) => {
    const nextUrl = `${window.location.pathname}${search}`;
    window.history.replaceState({}, '', nextUrl);
  };

  const navigateTab = (next: 'events' | 'training' | 'create' | 'profile') => {
    setRoute(next);
    syncUrl(next === 'events' ? '' : `?tab=${encodeURIComponent(next)}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (next === 'profile') {
      void loadLeaderboard();
      void refreshMe();
    }
  };

  const openEventDetails = (eventId: string) => {
    setSelectedEventId(eventId);
    setRoute('event-detail');
    syncUrl(`?event=${encodeURIComponent(eventId)}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openTrainingDetails = (trainingId: string) => {
    setSelectedTrainingId(trainingId);
    setRoute('training-detail');
    syncUrl(`?training=${encodeURIComponent(trainingId)}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 academies at once');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleDrillCompleted = async (drillId: string) => {
    if (!user) {
      setAuthOpen(true);
      showToast('Sign in to track drills and earn XP');
      return;
    }
    try {
      const res = await api.completeDrill(drillId);
      setUser(res.user);
      setCampuses(res.campuses);
      showToast(
        res.alreadyDone ? 'Drill already logged on your card' : `Drill complete! +${res.xpEarned} XP`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not mark drill complete.');
    }
  };

  const handleAuthenticated = (
    token: string,
    nextUser: SelfProfile,
    nextInvitations: SpotInvitation[],
    nextBookings: TrainingBooking[],
    nextApplications: EventApplicationView[]
  ) => {
    setAuthToken(token);
    setUser(nextUser);
    setInvitations(nextInvitations);
    setBookings(nextBookings);
    setApplications(nextApplications);
    setAuthOpen(false);
    void loadLeaderboard();
    showToast(`Welcome, ${nextUser.name.split(' ')[0]}!`);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    }
    setAuthToken(null);
    setUser(null);
    setInvitations([]);
    setBookings([]);
    setApplications([]);
    showToast('Signed out');
  };

  const handleEventUpdated = (updated: SportEvent) => {
    setEvents((prev) =>
      prev.some((e) => e.id === updated.id)
        ? prev.map((e) => (e.id === updated.id ? updated : e))
        : [updated, ...prev]
    );
  };

  const handleTrainingUpdated = (updated: TrainingProgram) => {
    setTrainings((prev) =>
      prev.some((t) => t.id === updated.id)
        ? prev.map((t) => (t.id === updated.id ? updated : t))
        : [updated, ...prev]
    );
  };

  const handleApplicationUpdated = (updated: EventApplicationView) => {
    setApplications((prev) =>
      prev.some((a) => a.id === updated.id)
        ? prev.map((a) => (a.id === updated.id ? updated : a))
        : [updated, ...prev]
    );
  };

  const handleUserUpdated = (nextUser: SelfProfile) => {
    setUser(nextUser);
    void loadLeaderboard();
  };

  const selectedEvent = selectedEventId
    ? events.find((e) => e.id === selectedEventId) || null
    : null;
  const selectedTraining = selectedTrainingId
    ? trainings.find((t) => t.id === selectedTrainingId) || null
    : null;

  return (
    <Layout
      route={route}
      onNavigate={navigateTab}
      user={user}
      onOpenAuth={() => setAuthOpen(true)}
    >
      {route === 'events' && (
        <EventsPage
          events={events}
          loading={eventsLoading}
          error={eventsError}
          onSelectEvent={openEventDetails}
          onGoToCreate={() => navigateTab('create')}
        />
      )}

      {route === 'training' && (
        <TrainingPage
          trainings={trainings}
          drills={drills}
          user={user}
          compareIds={compareIds}
          onToggleCompare={handleToggleCompare}
          onClearCompare={() => setCompareIds([])}
          onSelectTraining={openTrainingDetails}
          onDrillCompleted={handleDrillCompleted}
          onGoToCreate={() => navigateTab('create')}
        />
      )}

      {route === 'create' && (
        <CreatePage
          user={user}
          onRequireAuth={() => setAuthOpen(true)}
          onApplicationSubmitted={(appItem) =>
            setApplications((prev) => [appItem, ...prev])
          }
          onApplicationUpdated={handleApplicationUpdated}
          onTrainingCreated={(created) => {
            handleTrainingUpdated(created);
            showToast('Training program published');
            openTrainingDetails(created.id);
          }}
          onOpenAdmin={() => setAdminOpen(true)}
          onToast={showToast}
        />
      )}

      {route === 'profile' && (
        <ProfilePage
          user={user}
          events={events}
          trainings={trainings}
          invitations={invitations}
          bookings={bookings}
          applications={applications}
          campuses={campuses}
          onOpenAuth={() => setAuthOpen(true)}
          onOpenAdmin={() => setAdminOpen(true)}
          onUserUpdated={handleUserUpdated}
          onApplicationUpdated={handleApplicationUpdated}
          onLogout={handleLogout}
          onSelectEvent={openEventDetails}
          onSelectTraining={openTrainingDetails}
          onToast={showToast}
        />
      )}

      {route === 'event-detail' && selectedEventId && (
        <EventDetailsPage
          eventId={selectedEventId}
          eventFromList={selectedEvent}
          user={user}
          onRequireAuth={() => setAuthOpen(true)}
          onEventUpdated={handleEventUpdated}
          onUserUpdated={handleUserUpdated}
          onBack={() => navigateTab('events')}
          onToast={showToast}
        />
      )}

      {route === 'training-detail' && selectedTraining && (
        <TrainingDetailsPage
          training={selectedTraining}
          user={user}
          bookings={bookings}
          isCompared={compareIds.includes(selectedTraining.id)}
          onToggleCompare={handleToggleCompare}
          onRequireAuth={() => setAuthOpen(true)}
          onTrainingUpdated={handleTrainingUpdated}
          onUserUpdated={handleUserUpdated}
          onBookingCreated={(bk) => {
            setBookings((prev) =>
              prev.some((item) => item.id === bk.id) ? prev : [bk, ...prev]
            );
          }}
          onBack={() => navigateTab('training')}
          onToast={showToast}
        />
      )}

      <AuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <AdminPanelSheet
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        onEventApproved={(approvedEvent) => {
          handleEventUpdated(approvedEvent);
          void refreshMe();
          void loadLeaderboard();
        }}
        onToast={showToast}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-2xl bg-[#16241F] border border-[#00E58F]/50 text-[#F2F6F4] text-sm font-bold shadow-2xl flex items-center gap-2 whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 text-[#00E58F] shrink-0" />
          {toast}
        </div>
      )}
    </Layout>
  );
}
