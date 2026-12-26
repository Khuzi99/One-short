import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
  Share2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { api } from '../api';
import {
  SPORT_THEME,
  formatEventDate,
  formatFeeRange,
  formatPkr,
  formatTime12h,
  type RankedCandidateMatch,
  type SelfProfile,
  type SportEvent,
  type SportType,
} from '../types';
import { ImageWithFallback } from './ImageWithFallback';
import { PakistanMap } from './PakistanMap';
import { SportTag } from './SportIcon';

interface EventDetailsPageProps {
  eventId: string;
  eventFromList: SportEvent | null;
  user: SelfProfile | null;
  onRequireAuth: () => void;
  onEventUpdated: (updated: SportEvent) => void;
  onUserUpdated: (updated: SelfProfile) => void;
  onBack: () => void;
  onToast: (message: string) => void;
}

export function EventDetailsPage({
  eventId,
  eventFromList,
  user,
  onRequireAuth,
  onEventUpdated,
  onUserUpdated,
  onBack,
  onToast,
}: EventDetailsPageProps) {
  const [event, setEvent] = useState<SportEvent | null>(eventFromList);
  const [loading, setLoading] = useState(!eventFromList);
  const [error, setError] = useState<string | null>(null);
  const [selectedSport, setSelectedSport] = useState<SportType | ''>('');
  const [joining, setJoining] = useState(false);

  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<RankedCandidateMatch[] | null>(null);
  const [invitingId, setInvitingId] = useState<string | null>(null);

  useEffect(() => {
    if (eventFromList && eventFromList.id === eventId) {
      setEvent(eventFromList);
      if (!selectedSport && eventFromList.sports[0]) {
        setSelectedSport(eventFromList.sports[0].sport);
      }
    }
  }, [eventFromList, eventId, selectedSport]);

  useEffect(() => {
    let active = true;
    api
      .getEvent(eventId)
      .then((res) => {
        if (active) {
          setEvent(res.event);
          setSelectedSport(res.event.sports[0]?.sport || '');
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not load event.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  const isJoined = Boolean(
    user && event?.participants.some((p) => p.playerId === user.id)
  );

  const handleJoinToggle = async () => {
    if (!event) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setJoining(true);
    try {
      if (isJoined) {
        const res = await api.leaveEvent(event.id);
        setEvent(res.event);
        onEventUpdated(res.event);
        onToast('Left event. Spot reopened.');
      } else {
        const res = await api.joinEvent(
          event.id,
          selectedSport || event.sports[0].sport
        );
        setEvent(res.event);
        onEventUpdated(res.event);
        if (res.user) onUserUpdated(res.user);
        onToast(
          res.xpEarned
            ? `Joined! +${res.xpEarned} XP added to your card.`
            : 'Spot confirmed.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your spot.');
    } finally {
      setJoining(false);
    }
  };

  const handleFillMySpot = async () => {
    if (!event) return;
    setMatchError(null);
    setMatching(true);
    try {
      const res = await api.fillSpotMatches(event.id);
      setMatches(res.matches);
    } catch (err) {
      setMatchError(
        err instanceof Error ? err.message : 'Could not rank player matches.'
      );
    } finally {
      setMatching(false);
    }
  };

  const handleInvite = async (match: RankedCandidateMatch) => {
    if (!event) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    setInvitingId(match.player.id);
    try {
      await api.inviteCandidate(event.id, match.player.id, match.explanation);
      setMatches((prev) =>
        prev
          ? prev.map((m) =>
              m.player.id === match.player.id
                ? { ...m, alreadyInvited: true }
                : m
            )
          : prev
      );
      onToast(`Invite sent to ${match.player.name}.`);
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Could not send invite.');
    } finally {
      setInvitingId(null);
    }
  };

  const getDirectUrl = () => {
    if (!event) return '';
    return `${window.location.origin}/?event=${encodeURIComponent(event.id)}`;
  };

  const getGoogleMapsUrl = () => {
    if (!event) return 'https://www.google.com/maps';
    const q = `${event.venue}, ${event.address || event.area}, ${event.city}, ${event.province}, Pakistan`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  };

  const buildWhatsAppText = () => {
    if (!event) return '';
    const sportLines = event.sports
      .map(
        (s) =>
          `• ${s.sport} (${s.format}): ${formatFeeRange(s.minFee, s.maxFee)} ${s.feeBasis} — ${s.spotsLeft} left`
      )
      .join('\n');
    return `${event.title}\nVenue: ${event.venue}, ${event.area}, ${event.city}, ${event.province}\nWhen: ${formatEventDate(event.date)} at ${formatTime12h(event.time)}\nOrganiser: ${event.organiser}\n\nSports:\n${sportLines}\n\nOpen event: ${getDirectUrl()}\nMaps: ${getGoogleMapsUrl()}`;
  };

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppText());
      onToast('WhatsApp invite copied.');
    } catch {
      onToast('Tap Share to WhatsApp to send directly.');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(getDirectUrl());
      onToast('Direct event link copied.');
    } catch {
      onToast('Copy the URL from your browser address bar.');
    }
  };

  if (loading && !event) {
    return (
      <div className="max-w-5xl mx-auto px-4 md:px-6 pt-8">
        <div className="h-72 rounded-3xl bg-[#131A18] animate-pulse" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-8 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-[#9BA9A3] hover:text-[#F2F6F4] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Events</span>
        </button>
        <div className="p-6 rounded-3xl bg-[#131A18] border border-[#22302B] text-sm text-[#FF8AAB]">
          {error || 'Event not found.'}
        </div>
      </div>
    );
  }

  const whatsAppUrl = `https://wa.me/?text=${encodeURIComponent(buildWhatsAppText())}`;
  const googleMapsUrl = getGoogleMapsUrl();

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 pt-5 md:pt-7 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[40px] -ml-2 px-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#9BA9A3] hover:text-[#F2F6F4] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Events</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-3xl overflow-hidden bg-[#121917] border border-[#22302B]">
            <div className="aspect-[16/9] relative bg-[#0B100F]">
              <ImageWithFallback
                src={event.imageUrl}
                alt={event.title}
                className="w-full h-full object-cover"
                label={event.sports[0].sport}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121917] via-black/25 to-transparent" />
              {event.isLive && (
                <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#090D0C]/85 border border-[#FF3B6B] text-[#FF5C8A] text-xs font-extrabold">
                  <span className="w-2 h-2 rounded-full bg-[#FF3B6B] animate-live-dot" />
                  LIVE NOW
                </div>
              )}
              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-2">
                {event.sports.map((s) => (
                  <SportTag key={s.sport} sport={s.sport} />
                ))}
              </div>
            </div>

            <div className="p-5 md:p-7 space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#8F9E98]">
                  Organised by <span className="text-[#F2F6F4]">{event.organiser}</span>
                  {' · '}
                  {event.skillLevel}
                  {event.womenOnly && ' · Women-only'}
                  {event.isSample && ' · Sample data'}
                </p>
                <h1 className="mt-1.5 font-display text-3xl md:text-4xl font-extrabold text-[#F2F6F4] leading-tight">
                  {event.title}
                </h1>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#D6E0DC]">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 mt-0.5 text-[#00E58F] shrink-0" />
                  <span className="tabular-nums font-medium">
                    {formatEventDate(event.date)} · {formatTime12h(event.time)}
                    {event.endTime ? ` – ${formatTime12h(event.endTime)}` : ''}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 mt-0.5 text-[#FFB020] shrink-0" />
                  <span>Deadline: {event.registrationDeadline}</span>
                </div>
                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <MapPin className="w-4 h-4 mt-0.5 text-[#00D4FF] shrink-0" />
                  <span>
                    {event.venue} · {event.address}
                  </span>
                </div>
              </div>

              <p className="text-[15px] leading-relaxed text-[#A5B4AE]">
                {event.description}
              </p>

              {/* Prizes & Rules */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#1F2C27]">
                <div className="rounded-2xl bg-[#0D1311] border border-[#1E2A26] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#FFB020]">
                    <Award className="w-4 h-4" />
                    <span>Prizes</span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#E7EEEC]">{event.prizes}</p>
                </div>
                <div className="rounded-2xl bg-[#0D1311] border border-[#1E2A26] p-4">
                  <p className="text-xs font-bold text-[#00D4FF]">Rules</p>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#C6D3CE] list-disc pl-4">
                    {event.rules.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* One Row Per Sport Table */}
          <section className="rounded-3xl bg-[#121917] border border-[#22302B] p-5 md:p-6">
            <h2 className="font-display text-xl font-extrabold text-[#F2F6F4] mb-4">
              Sports & fee breakdown
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#22302B] text-[11px] font-bold text-[#8F9E98]">
                    <th className="py-2.5 pr-3">Sport</th>
                    <th className="py-2.5 pr-3">Format</th>
                    <th className="py-2.5 pr-3">Min fee</th>
                    <th className="py-2.5 pr-3">Max fee</th>
                    <th className="py-2.5 pr-3">Fee basis</th>
                    <th className="py-2.5 text-right">Spots left</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C2723] text-sm">
                  {event.sports.map((row) => {
                    const color = SPORT_THEME[row.sport].color;
                    return (
                      <tr key={row.sport}>
                        <td className="py-3.5 pr-3 font-bold" style={{ color }}>
                          {row.sport}
                        </td>
                        <td className="py-3.5 pr-3 text-[#D6E0DC]">{row.format}</td>
                        <td className="py-3.5 pr-3 font-semibold tabular-nums text-[#F2F6F4]">
                          {formatPkr(row.minFee)}
                        </td>
                        <td className="py-3.5 pr-3 font-semibold tabular-nums text-[#F2F6F4]">
                          {formatPkr(row.maxFee)}
                        </td>
                        <td className="py-3.5 pr-3 text-[#A5B4AE] capitalize">
                          {row.feeBasis}
                        </td>
                        <td
                          className="py-3.5 text-right font-extrabold tabular-nums"
                          style={{ color: row.spotsLeft === 0 ? '#6F827B' : '#00E58F' }}
                        >
                          {row.spotsLeft}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Interactive Map Location */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold text-[#F2F6F4]">
                Map location
              </h2>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl bg-[#15221E] border border-[#284239] text-[#00E58F] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#1B2C26] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Google Maps</span>
              </a>
            </div>
            <PakistanMap
              compact
              label={`${event.venue} · ${event.city}, ${event.province}`}
              pins={[
                {
                  id: event.id,
                  title: event.title,
                  subtitle: event.address,
                  area: event.area,
                  city: event.city,
                  province: event.province,
                  sport: event.sports[0].sport,
                  priceLabel: formatFeeRange(event.minOverallFee, event.maxOverallFee),
                  badge: event.isLive ? 'LIVE' : undefined,
                },
              ]}
            />
          </section>

          {/* Fill My Spot Ranked Matches */}
          {(matching || matches !== null || matchError) && (
            <section className="rounded-3xl bg-[#121917] border border-[#00E58F]/35 p-5 md:p-6 space-y-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#F2F6F4]">
                  Best matches to fill the spot
                </h2>
                <p className="text-sm text-[#8F9E98]">
                  One-line match explanation from real profile stats. Phone numbers are never shown.
                </p>
              </div>
              {matchError && (
                <div className="p-3.5 rounded-xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/40 text-[#FF8AAB] text-sm">
                  {matchError}
                </div>
              )}
              {matching ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#9BA9A3]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#00E58F]" />
                  <span>Ranking Pakistan players...</span>
                </div>
              ) : matches && matches.length === 0 ? (
                <p className="text-sm text-[#8F9E98]">
                  No more eligible players found right now.
                </p>
              ) : (
                <ul className="divide-y divide-[#1E2A26]">
                  {matches?.map((match) => (
                    <li
                      key={match.player.id}
                      className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[#00E58F] tabular-nums">
                            #{match.rank}
                          </span>
                          <span className="font-bold text-[15px] text-[#F2F6F4]">
                            {match.player.name}
                          </span>
                          <span className="text-xs font-bold text-[#FFB020] tabular-nums">
                            {match.player.showUpScore}% show-up
                          </span>
                          {match.player.isSample && (
                            <span className="text-xs text-[#6F827B]">Sample</span>
                          )}
                        </div>
                        <p className="text-sm text-[#D6E0DC]">{match.explanation}</p>
                        <p className="text-xs text-[#8F9E98]">
                          {match.player.skillLevel} · {match.player.area} ·{' '}
                          {match.player.campus}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={
                          match.alreadyInvited || invitingId === match.player.id
                        }
                        onClick={() => handleInvite(match)}
                        className={`min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          match.alreadyInvited
                            ? 'bg-[#00E58F]/15 text-[#00E58F] border border-[#00E58F]/40'
                            : 'bg-[#F2F6F4] text-[#090D0C] hover:brightness-95'
                        }`}
                      >
                        {match.alreadyInvited ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Invited</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-4 h-4" />
                            <span>Invite</span>
                          </>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Roster */}
          <section className="rounded-3xl bg-[#121917] border border-[#22302B] p-5 md:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-xl font-extrabold text-[#F2F6F4]">
                Players in ({event.participants.length})
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-[#8F9E98]">
                <ShieldCheck className="w-4 h-4 text-[#00E58F]" />
                <span>No phones shown</span>
              </span>
            </div>
            <ul className="divide-y divide-[#1C2723]">
              {event.participants.map((p) => (
                <li key={p.playerId} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#F2F6F4]">
                      {p.name}
                      {p.playerId === event.hostId && (
                        <span className="ml-2 text-xs text-[#00E58F]">Host</span>
                      )}
                    </div>
                    <div className="text-xs text-[#8F9E98]">
                      {p.sport} · {p.position} · {p.area}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-extrabold text-[#00E58F]">
                      {p.showUpScore}%
                    </div>
                    <div className="text-[11px] text-[#7E8E88]">show-up</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Sticky Action Column */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-3xl bg-[#121917] border border-[#22302B] p-5 md:p-6 space-y-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-[#8F9E98]">Overall fee</p>
                <p className="font-display text-2xl font-extrabold text-[#F2F6F4] tabular-nums">
                  {formatFeeRange(event.minOverallFee, event.maxOverallFee)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#8F9E98]">Spots left</p>
                <p className="font-display text-3xl font-extrabold tabular-nums text-[#00E58F]">
                  {event.spotsLeft}
                </p>
              </div>
            </div>

            {!isJoined && event.sports.length > 1 && (
              <div>
                <label className="block text-xs font-semibold text-[#8F9E98] mb-1.5">
                  Choose sport to join
                </label>
                <select
                  value={selectedSport}
                  onChange={(e) => setSelectedSport(e.target.value as SportType)}
                  className="w-full min-h-[46px] px-3 rounded-xl border border-[#263530] bg-[#0B100F] text-sm font-semibold text-[#F2F6F4]"
                >
                  {event.sports.map((s) => (
                    <option key={s.sport} value={s.sport} disabled={s.spotsLeft === 0}>
                      {s.sport} — {s.spotsLeft} left
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/40 text-[#FF8AAB] text-xs font-medium">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                disabled={joining || (!isJoined && event.isFull)}
                onClick={handleJoinToggle}
                className={`w-full min-h-[54px] rounded-2xl font-extrabold text-base active:scale-[0.98] transition-all cursor-pointer disabled:opacity-55 ${
                  isJoined
                    ? 'bg-[#1D2925] text-[#F2F6F4] hover:bg-[#263630]'
                    : 'bg-[#00E58F] text-[#052217] hover:brightness-105'
                }`}
              >
                {joining
                  ? 'Updating...'
                  : isJoined
                    ? 'Leave event'
                    : event.isFull
                      ? 'Event full'
                      : 'Join (+50 XP)'}
              </button>

              <button
                type="button"
                disabled={matching}
                onClick={handleFillMySpot}
                className="w-full min-h-[52px] rounded-2xl bg-[#00D4FF]/15 border border-[#00D4FF]/50 text-[#00D4FF] font-extrabold text-sm hover:bg-[#00D4FF]/22 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {matching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Matching...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Fill my spot</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-5 gap-2">
                <a
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="col-span-4 min-h-[48px] rounded-2xl bg-[#1D2925] border border-[#2C3E38] text-[#F2F6F4] font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#24342F] transition-colors"
                >
                  <Share2 className="w-4 h-4 text-[#00E58F]" />
                  <span>Share to WhatsApp</span>
                </a>
                <button
                  type="button"
                  aria-label="Copy WhatsApp invite"
                  onClick={handleCopyShare}
                  className="col-span-1 min-h-[48px] rounded-2xl bg-[#1D2925] border border-[#2C3E38] text-[#F2F6F4] inline-flex items-center justify-center hover:bg-[#24342F] cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="min-h-[44px] rounded-xl bg-[#0F1715] border border-[#23322D] text-[#D6E0DC] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:border-[#00E58F]/50 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#00E58F]" />
                  <span>Copy link</span>
                </button>
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] rounded-xl bg-[#0F1715] border border-[#23322D] text-[#D6E0DC] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:border-[#00D4FF]/50"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#00D4FF]" />
                  <span>Directions</span>
                </a>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
