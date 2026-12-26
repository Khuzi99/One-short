import { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  GitCompareArrows,
  Link2,
  MapPin,
  Share2,
  Sparkles,
} from 'lucide-react';
import { api } from '../api';
import {
  SPORT_THEME,
  formatPkr,
  type SelfProfile,
  type SportType,
  type TrainingBooking,
  type TrainingProgram,
} from '../types';
import { ImageWithFallback } from './ImageWithFallback';
import { PakistanMap } from './PakistanMap';
import { SportTag } from './SportIcon';

interface TrainingDetailsPageProps {
  training: TrainingProgram;
  user: SelfProfile | null;
  bookings: TrainingBooking[];
  isCompared: boolean;
  onToggleCompare: (id: string) => void;
  onRequireAuth: () => void;
  onTrainingUpdated: (next: TrainingProgram) => void;
  onUserUpdated: (next: SelfProfile) => void;
  onBookingCreated: (booking: TrainingBooking) => void;
  onBack: () => void;
  onToast: (message: string) => void;
}

export function TrainingDetailsPage({
  training,
  user,
  bookings,
  isCompared,
  onToggleCompare,
  onRequireAuth,
  onTrainingUpdated,
  onUserUpdated,
  onBookingCreated,
  onBack,
  onToast,
}: TrainingDetailsPageProps) {
  const [selectedSport, setSelectedSport] = useState<SportType>(
    training.sports[0].sport
  );
  const [bookingBusy, setBookingBusy] = useState<'trial' | 'monthly' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeRow =
    training.sports.find((s) => s.sport === selectedSport) || training.sports[0];

  const handleBook = async (type: 'trial' | 'monthly') => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setBookingBusy(type);
    try {
      const res = await api.bookTraining(training.id, activeRow.sport, type);
      onTrainingUpdated(res.training);
      if (res.user) onUserUpdated(res.user);
      if (!res.alreadyBooked) onBookingCreated(res.booking);
      onToast(
        res.alreadyBooked
          ? `You already booked a ${type} for ${activeRow.sport}.`
          : type === 'trial'
            ? `Trial booked for ${activeRow.sport}! +${res.xpEarned ?? 30} XP`
            : `Monthly batch confirmed! +${res.xpEarned ?? 90} XP`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setBookingBusy(null);
    }
  };

  const hasTrialBooked = bookings.some(
    (b) =>
      b.trainingId === training.id &&
      b.sport === activeRow.sport &&
      b.bookingType === 'trial'
  );
  const hasMonthlyBooked = bookings.some(
    (b) =>
      b.trainingId === training.id &&
      b.sport === activeRow.sport &&
      b.bookingType === 'monthly'
  );

  const directUrl = `${window.location.origin}/?training=${encodeURIComponent(training.id)}`;
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${training.venue}, ${training.address || training.area}, ${training.city}, ${training.province}, Pakistan`
  )}`;
  const whatsAppText = `${training.academy} (${training.coachName})\nSports: ${training.sports.map((s) => s.sport).join(', ')}\nVenue: ${training.venue}, ${training.area}, ${training.city}, ${training.province}\nSchedule: ${training.days.join(', ')} · ${training.timeRange}\nFrom ${formatPkr(training.lowestMonthly)} / month\n\nDetails: ${directUrl}\nMaps: ${googleMapsUrl}`;
  const whatsAppUrl = `https://wa.me/?text=${encodeURIComponent(whatsAppText)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(directUrl);
      onToast('Direct academy link copied.');
    } catch {
      onToast('Copy the URL from your browser address bar.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 pt-5 md:pt-7 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[40px] -ml-2 px-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#9BA9A3] hover:text-[#F2F6F4] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Training</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-3xl overflow-hidden bg-[#121917] border border-[#22302B]">
            <div className="aspect-[16/9] relative bg-[#0B100F]">
              <ImageWithFallback
                src={training.imageUrl}
                alt={training.academy}
                className="w-full h-full object-cover"
                label={training.sports[0].sport}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121917] via-black/25 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-2">
                {training.sports.map((s) => (
                  <SportTag key={s.sport} sport={s.sport} />
                ))}
              </div>
            </div>

            <div className="p-5 md:p-7 space-y-4">
              <p className="text-xs font-semibold text-[#8F9E98]">
                {training.ageGroup} · {training.skillLevel}
                {training.womenOnly && ' · Women-only'}
                {training.isSample && ' · Sample data'}
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-[#F2F6F4]">
                {training.academy}
              </h1>
              <p className="text-sm text-[#00D4FF] font-semibold">
                {training.coachName} — {training.coachExperience}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#D6E0DC]">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 mt-0.5 text-[#00D4FF] shrink-0" />
                  <span>
                    {training.venue} ({training.address})
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 mt-0.5 text-[#FFB020] shrink-0" />
                  <span className="tabular-nums">
                    {training.days.join(', ')} · {training.timeRange}
                  </span>
                </div>
              </div>
              <p className="text-[15px] leading-relaxed text-[#A5B4AE]">
                {training.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#1F2C27]">
                <div className="rounded-2xl bg-[#0D1311] border border-[#1E2A26] p-4">
                  <h2 className="text-xs font-bold text-[#00D4FF]">Facilities</h2>
                  <p className="mt-1.5 text-sm text-[#DCE5E2]">
                    {training.facilities.join(' · ')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0D1311] border border-[#1E2A26] p-4">
                  <h2 className="text-xs font-bold text-[#C6F135]">Drills covered</h2>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#DCE5E2] list-disc pl-4">
                    {training.drillsCovered.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Pricing Table: One Row Per Sport with Calculated Monthly Savings */}
          <section className="rounded-3xl bg-[#121917] border border-[#22302B] p-5 md:p-6 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#F2F6F4]">
              Fees & batch spots by sport
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[620px]">
                <thead>
                  <tr className="border-b border-[#22302B] text-[11px] font-bold text-[#8F9E98]">
                    <th className="py-2.5 pr-3">Sport</th>
                    <th className="py-2.5 pr-3">Per session</th>
                    <th className="py-2.5 pr-3">Monthly price</th>
                    <th className="py-2.5 pr-3">Reg. fee</th>
                    <th className="py-2.5 pr-3">Sessions/mo</th>
                    <th className="py-2.5 pr-3">Monthly / session</th>
                    <th className="py-2.5 text-right">Spots left</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C2723] text-sm">
                  {training.sports.map((row) => {
                    const color = SPORT_THEME[row.sport].color;
                    return (
                      <tr key={row.sport}>
                        <td className="py-3.5 pr-3 font-bold" style={{ color }}>
                          {row.sport}
                        </td>
                        <td className="py-3.5 pr-3 tabular-nums text-[#F2F6F4]">
                          {formatPkr(row.costPerSession)}
                        </td>
                        <td className="py-3.5 pr-3">
                          <div className="font-bold tabular-nums text-[#F2F6F4]">
                            {formatPkr(row.monthlyPrice)}
                          </div>
                          {row.monthlySavings > 0 && (
                            <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00E58F]/16 border border-[#00E58F]/45 text-[11px] font-bold text-[#00E58F] tabular-nums">
                              <Sparkles className="w-3 h-3" />
                              Monthly saves you {formatPkr(row.monthlySavings)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-3 tabular-nums text-[#A5B4AE]">
                          {formatPkr(row.registrationFee)}
                        </td>
                        <td className="py-3.5 pr-3 tabular-nums text-[#D6E0DC]">
                          {row.sessionsPerMonth}
                        </td>
                        <td className="py-3.5 pr-3 tabular-nums text-[#00D4FF] font-semibold">
                          {row.monthlyCostPerSession !== null
                            ? formatPkr(row.monthlyCostPerSession)
                            : 'Fee not confirmed'}
                        </td>
                        <td className="py-3.5 text-right font-extrabold tabular-nums text-[#00E58F]">
                          {row.batchSpotsLeft}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold text-[#F2F6F4]">
                Map location
              </h2>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl bg-[#0F1E22] border border-[#23454E] text-[#00D4FF] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#14282E] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Google Maps</span>
              </a>
            </div>
            <PakistanMap
              compact
              label={`${training.venue} · ${training.city}, ${training.province}`}
              pins={[
                {
                  id: training.id,
                  title: training.academy,
                  subtitle: training.address,
                  area: training.area,
                  city: training.city,
                  province: training.province,
                  sport: training.sports[0].sport,
                  priceLabel: formatPkr(training.lowestMonthly),
                },
              ]}
            />
          </section>
        </div>

        {/* Sticky Action Column */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-3xl bg-[#121917] border border-[#22302B] p-5 md:p-6 space-y-5">
            {training.sports.length > 1 && (
              <div>
                <label className="block text-xs font-semibold text-[#8F9E98] mb-1.5">
                  Select sport batch
                </label>
                <select
                  value={selectedSport}
                  onChange={(e) => setSelectedSport(e.target.value as SportType)}
                  className="w-full min-h-[46px] px-3 rounded-xl border border-[#263530] bg-[#0B100F] text-sm font-semibold text-[#F2F6F4]"
                >
                  {training.sports.map((s) => (
                    <option key={s.sport} value={s.sport}>
                      {s.sport} — {formatPkr(s.monthlyPrice)} / mo
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <p className="text-xs text-[#8F9E98]">Monthly batch ({activeRow.sport})</p>
              <p className="font-display text-3xl font-extrabold text-[#F2F6F4] tabular-nums">
                {formatPkr(activeRow.monthlyPrice)}
              </p>
              {activeRow.monthlySavings > 0 && (
                <p className="text-xs font-bold text-[#00E58F] tabular-nums">
                  Monthly saves you {formatPkr(activeRow.monthlySavings)} vs paying per session
                </p>
              )}
              <p className="text-xs text-[#9BA9A3] tabular-nums pt-1">
                {activeRow.batchSpotsLeft} batch spots left · {activeRow.sessionsPerMonth} sessions/month
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/40 text-[#FF8AAB] text-xs font-medium">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                disabled={bookingBusy !== null || hasMonthlyBooked}
                onClick={() => handleBook('monthly')}
                className="w-full min-h-[54px] rounded-2xl bg-[#00E58F] text-[#052217] font-extrabold text-base hover:brightness-105 cursor-pointer disabled:opacity-60"
              >
                {hasMonthlyBooked
                  ? 'Joined Monthly'
                  : bookingBusy === 'monthly'
                    ? 'Booking...'
                    : 'Join Monthly (+90 XP)'}
              </button>

              <button
                type="button"
                disabled={bookingBusy !== null || hasTrialBooked}
                onClick={() => handleBook('trial')}
                className="w-full min-h-[50px] rounded-2xl bg-[#00D4FF]/15 border border-[#00D4FF]/50 text-[#00D4FF] font-extrabold text-sm hover:bg-[#00D4FF]/22 cursor-pointer disabled:opacity-60"
              >
                {hasTrialBooked
                  ? 'Trial Booked'
                  : bookingBusy === 'trial'
                    ? 'Booking...'
                    : 'Book a Trial (+30 XP)'}
              </button>

              <button
                type="button"
                onClick={() => onToggleCompare(training.id)}
                className={`w-full min-h-[48px] rounded-2xl border font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
                  isCompared
                    ? 'bg-[#23322D] border-[#00D4FF] text-[#00D4FF]'
                    : 'bg-[#1D2925] border-[#2C3E38] text-[#F2F6F4]'
                }`}
              >
                <GitCompareArrows className="w-4 h-4" />
                <span>{isCompared ? 'Added to Compare' : 'Compare'}</span>
              </button>

              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] rounded-2xl bg-[#1D2925] border border-[#2C3E38] text-[#F2F6F4] font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#24342F] transition-colors"
              >
                <Share2 className="w-4 h-4 text-[#00E58F]" />
                <span>Share to WhatsApp</span>
              </a>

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
