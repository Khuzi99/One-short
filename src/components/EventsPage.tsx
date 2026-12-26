import { useMemo, useState } from 'react';
import {
  Calendar,
  List,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { api } from '../api';
import {
  PAKISTAN_PROVINCES,
  getAreasForCity,
  getCitiesForProvince,
  getProvinceShort,
} from '../pakistan';
import {
  SKILL_LEVELS,
  SPORTS,
  SPORT_THEME,
  formatEventDate,
  formatFeeRange,
  formatPkr,
  formatTime12h,
  getTodayIslamabad,
  type SportEvent,
} from '../types';
import { ImageWithFallback } from './ImageWithFallback';
import { PakistanMap } from './PakistanMap';
import { SportIcon } from './SportIcon';

interface EventsPageProps {
  events: SportEvent[];
  loading: boolean;
  error: string | null;
  onSelectEvent: (eventId: string) => void;
  onGoToCreate: () => void;
}

export function EventsPage({
  events,
  loading,
  error,
  onSelectEvent,
  onGoToCreate,
}: EventsPageProps) {
  const [province, setProvince] = useState<string>('All');
  const [city, setCity] = useState<string>('All');
  const [sport, setSport] = useState<string>('All');
  const [area, setArea] = useState<string>('All');
  const [date, setDate] = useState<string>('');
  const [maxBudget, setMaxBudget] = useState<number>(5000);
  const [skillLevel, setSkillLevel] = useState<string>('All');
  const [womenOnly, setWomenOnly] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);

  const [surpriseEvent, setSurpriseEvent] = useState<SportEvent | null>(null);
  const [surpriseError, setSurpriseError] = useState<string | null>(null);
  const [surprising, setSurprising] = useState(false);

  const today = getTodayIslamabad();
  const cityOptions = useMemo(() => getCitiesForProvince(province), [province]);
  const areaOptions = useMemo(() => getAreasForCity(city), [city]);

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (province !== 'All' && e.province !== province) return false;
      if (city !== 'All' && e.city !== city) return false;
      if (sport !== 'All' && !e.sports.some((s) => s.sport === sport)) return false;
      if (area !== 'All' && e.area !== area) return false;
      if (date && e.date !== date) return false;
      if (
        skillLevel !== 'All' &&
        e.skillLevel !== skillLevel &&
        e.skillLevel !== 'All levels'
      ) {
        return false;
      }
      if (womenOnly && !e.womenOnly) return false;
      if (
        maxBudget < 5000 &&
        e.minOverallFee !== null &&
        e.minOverallFee > maxBudget
      ) {
        return false;
      }
      return true;
    });
  }, [events, province, city, sport, area, date, maxBudget, skillLevel, womenOnly]);

  const liveEvents = useMemo(() => filtered.filter((e) => e.isLive), [filtered]);
  const todayEvents = useMemo(
    () => filtered.filter((e) => !e.isLive && e.date === today),
    [filtered, today]
  );
  const weekEvents = useMemo(
    () => filtered.filter((e) => !e.isLive && e.date !== today),
    [filtered, today]
  );

  const hasFilters =
    province !== 'All' ||
    city !== 'All' ||
    sport !== 'All' ||
    area !== 'All' ||
    Boolean(date) ||
    maxBudget < 5000 ||
    skillLevel !== 'All' ||
    womenOnly;

  const resetFilters = () => {
    setProvince('All');
    setCity('All');
    setSport('All');
    setArea('All');
    setDate('');
    setMaxBudget(5000);
    setSkillLevel('All');
    setWomenOnly(false);
    setSurpriseEvent(null);
    setSurpriseError(null);
  };

  const handleSurpriseMe = async () => {
    setSurpriseError(null);
    setSurprising(true);
    try {
      const res = await api.surpriseMe({
        kind: 'event',
        province,
        city,
        area,
        womenOnly,
        maxBudget: maxBudget < 5000 ? maxBudget : undefined,
      });
      if (res.surprise.kind === 'event') {
        setSurpriseEvent(res.surprise.item);
      }
    } catch (err) {
      setSurpriseEvent(null);
      setSurpriseError(
        err instanceof Error ? err.message : 'No matching event found right now.'
      );
    } finally {
      setSurprising(false);
    }
  };

  const mapPins = useMemo(
    () =>
      filtered.map((e) => ({
        id: e.id,
        title: e.title,
        subtitle: `${e.venue} · ${formatEventDate(e.date)} ${formatTime12h(e.time)}`,
        area: e.area,
        city: e.city,
        province: e.province,
        sport: e.sports[0].sport,
        priceLabel: formatFeeRange(e.minOverallFee, e.maxOverallFee),
        badge: e.isLive ? 'LIVE' : undefined,
      })),
    [filtered]
  );

  const totalOpenSpots = events.reduce((acc, e) => acc + e.spotsLeft, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 pt-5 md:pt-7 space-y-6">
      {/* Photographic Floodlit Stadium Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#243831] bg-[#0E1513] p-5 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.9)]">
        <img
          src="/src/assets/images/hero_islamabad_turf_1798293656190.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45 scale-[1.02]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#090D0C]/95 via-[#0B1411]/82 to-[#090D0C]/70"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#090D0C]/85 via-transparent to-[#00E58F]/10"
        />

        <div className="relative z-10 space-y-3.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#090D0C]/75 border border-[#00E58F]/35 text-xs font-bold text-[#00E58F] backdrop-blur-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00E58F]" />
            <span>One Short Pakistan</span>
            <span className="text-[#4B5E57]">·</span>
            <span className="text-[#C4D1CC] font-medium">All provinces & cities · Sample data</span>
          </div>
          <h1 className="font-display text-[clamp(2rem,4.3vw,3.15rem)] font-extrabold leading-[1.04] tracking-tight text-[#F6FAF8] text-balance drop-shadow-sm">
            Find tonight’s match anywhere in Pakistan.
          </h1>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleSurpriseMe}
              disabled={surprising}
              className="cta-glow-amber min-h-[50px] px-5 rounded-2xl bg-[#FFB020] text-[#261702] font-extrabold text-sm inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-65"
            >
              <Shuffle className="w-4 h-4" />
              <span>{surprising ? 'Picking...' : 'Surprise Me'}</span>
            </button>
            <button
              type="button"
              onClick={onGoToCreate}
              className="cta-glow-emerald min-h-[50px] px-5 rounded-2xl bg-[#00E58F] text-[#052217] font-extrabold text-sm hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
            >
              Post Event / Poster
            </button>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-3 lg:gap-3.5 shrink-0">
          <StatTile value={liveEvents.length} label="Live now" color="#FF5C8A" />
          <StatTile value={totalOpenSpots} label="Open spots" color="#00E58F" />
          <StatTile value={events.length} label="Events" color="#00D4FF" />
        </div>
      </section>

      {/* Surprise Me Reveal Card */}
      {surpriseError && (
        <div className="p-4 rounded-2xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/35 text-[#FF8AAB] text-sm font-medium">
          {surpriseError}
        </div>
      )}
      {surpriseEvent && (
        <div className="animate-card-rise rounded-3xl border border-[#FFB020]/55 bg-[#1B170E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-bold text-[#FFB020]">
              Surprise pick in {surpriseEvent.area}
            </p>
            <h3 className="font-display text-xl font-extrabold text-[#F2F6F4] truncate">
              {surpriseEvent.title}
            </h3>
            <p className="text-sm text-[#CFC6B2] tabular-nums">
              {formatEventDate(surpriseEvent.date)} · {formatTime12h(surpriseEvent.time)} ·{' '}
              {formatFeeRange(surpriseEvent.minOverallFee, surpriseEvent.maxOverallFee)} ·{' '}
              {surpriseEvent.spotsLeft} spots left
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectEvent(surpriseEvent.id)}
            className="min-h-[48px] px-6 rounded-2xl bg-[#FFB020] text-[#261702] font-extrabold text-sm whitespace-nowrap hover:brightness-105 cursor-pointer"
          >
            Open game
          </button>
        </div>
      )}

      {/* Province Selector Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => {
            setProvince('All');
            setCity('All');
            setArea('All');
          }}
          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
            province === 'All'
              ? 'bg-[#00E58F] text-[#052217] border-[#00E58F]'
              : 'bg-[#121917] text-[#9EB0A8] border-[#22302B] hover:border-[#394D46]'
          }`}
        >
          All Pakistan
        </button>
        {PAKISTAN_PROVINCES.map((p) => {
          const active = province === p.name;
          return (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                setProvince(p.name);
                setCity('All');
                setArea('All');
              }}
              style={
                active
                  ? { backgroundColor: p.color, borderColor: p.color, color: '#090D0C' }
                  : { borderColor: `${p.color}44` }
              }
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                active ? '' : 'bg-[#121917] text-[#CBD6D2] hover:brightness-110'
              }`}
            >
              {p.shortName}
            </button>
          );
        })}
      </div>

      {/* Sport Filter Strip + List/Map Switch */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSport('All')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
              sport === 'All'
                ? 'bg-[#F2F6F4] text-[#090D0C] border-[#F2F6F4]'
                : 'bg-[#131A18] text-[#9BA9A3] border-[#22302B] hover:border-[#394D46]'
            }`}
          >
            All sports
          </button>
          {SPORTS.map((s) => {
            const active = sport === s;
            const theme = SPORT_THEME[s];
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSport(s)}
                style={
                  active
                    ? {
                        backgroundColor: theme.color,
                        color: theme.textDark,
                        borderColor: theme.color,
                      }
                    : { borderColor: theme.border }
                }
                className={`min-h-[44px] px-3.5 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  active ? '' : 'bg-[#131A18] text-[#D8E2DE] hover:brightness-110'
                }`}
              >
                <SportIcon sport={s} className="w-3.5 h-3.5" />
                <span>{s}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className="md:hidden min-h-[44px] px-4 rounded-xl bg-[#131A18] border border-[#24332D] text-sm font-bold text-[#F2F6F4] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#131A18] border border-[#22302B]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#23322D] text-[#F2F6F4]'
                  : 'text-[#8F9E98]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-[#23322D] text-[#F2F6F4]'
                  : 'text-[#8F9E98]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters Panel */}
      <div
        className={`${
          filtersOpen ? 'grid' : 'hidden md:grid'
        } grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-[#111917] p-4 rounded-2xl border border-[#22302B]`}
      >
        <div>
          <label className="block text-[11px] font-semibold text-[#8F9E98] mb-1">
            City
          </label>
          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setArea('All');
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#263530] bg-[#0B100F] text-sm text-[#F2F6F4]"
          >
            <option value="All">{province === 'All' ? 'All cities' : 'All in province'}</option>
            {cityOptions.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#8F9E98] mb-1">
            Area
          </label>
          <select
            value={area}
            disabled={city === 'All'}
            onChange={(e) => setArea(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#263530] bg-[#0B100F] text-sm text-[#F2F6F4] disabled:opacity-50"
          >
            <option value="All">{city === 'All' ? 'Select city first' : 'All areas'}</option>
            {areaOptions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#8F9E98] mb-1">
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#263530] bg-[#0B100F] text-sm text-[#F2F6F4]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#8F9E98] mb-1">
            Skill level
          </label>
          <select
            value={skillLevel}
            onChange={(e) => setSkillLevel(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#263530] bg-[#0B100F] text-sm text-[#F2F6F4]"
          >
            <option value="All">Any level</option>
            {SKILL_LEVELS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col justify-center">
          <div className="flex items-center justify-between text-[11px] font-semibold mb-2">
            <span className="text-[#8F9E98]">Max budget</span>
            <span className="text-[#00E58F] tabular-nums">
              {maxBudget >= 5000 ? 'Any PKR' : `Up to ${formatPkr(maxBudget)}`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={5000}
            step={250}
            value={maxBudget}
            onChange={(e) => setMaxBudget(Number(e.target.value))}
            className="oneshort-slider w-full"
          />
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={() => setWomenOnly((prev) => !prev)}
            className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
              womenOnly
                ? 'bg-[#FF5C8A] text-[#2B0812] border-[#FF5C8A]'
                : 'bg-[#0B100F] text-[#D6E0DC] border-[#263530]'
            }`}
          >
            {womenOnly ? 'Women-only: ON' : 'Women-only'}
          </button>
        </div>
      </div>

      {hasFilters && (
        <div className="flex items-center justify-between text-xs text-[#9BA9A3]">
          <span className="tabular-nums">
            <strong className="text-[#F2F6F4]">{filtered.length}</strong> events match
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[38px] px-3 inline-flex items-center gap-1.5 font-bold text-[#00E58F] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset filters</span>
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/35 text-[#FF8AAB] text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-3xl bg-[#131A18] border border-[#1E2A26] animate-pulse"
            />
          ))}
        </div>
      ) : viewMode === 'map' ? (
        <PakistanMap
          pins={mapPins}
          onSelectPin={onSelectEvent}
          label={
            city !== 'All'
              ? `${city} · ${mapPins.length} events`
              : province !== 'All'
                ? `${getProvinceShort(province)} · ${mapPins.length} events`
                : `Pakistan · ${mapPins.length} events`
          }
        />
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-[#131A18] border border-[#22302B] p-10 text-center space-y-4">
          <p className="text-base font-semibold text-[#F2F6F4]">
            No events match those filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[48px] px-6 rounded-2xl bg-[#00E58F] text-[#052217] font-bold text-sm cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Happening Now Section */}
          {liveEvents.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FF3B6B]/18 border border-[#FF3B6B]/55 text-[#FF5C8A] text-xs font-extrabold tracking-wide">
                  <span className="w-2 h-2 rounded-full bg-[#FF3B6B] animate-live-dot" />
                  LIVE
                </span>
                <h2 className="font-display text-2xl font-extrabold text-[#F2F6F4]">
                  Happening Now
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {liveEvents.map((e, i) => (
                  <EventCard
                    key={e.id}
                    event={e}
                    index={i}
                    onSelect={() => onSelectEvent(e.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Today Section */}
          {todayEvents.length > 0 && (
            <section className="space-y-3.5">
              <h2 className="font-display text-2xl font-extrabold text-[#F2F6F4]">
                Today
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {todayEvents.map((e, i) => (
                  <EventCard
                    key={e.id}
                    event={e}
                    index={i}
                    onSelect={() => onSelectEvent(e.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* This Week Section */}
          {weekEvents.length > 0 && (
            <section className="space-y-3.5">
              <h2 className="font-display text-2xl font-extrabold text-[#F2F6F4]">
                This Week
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {weekEvents.map((e, i) => (
                  <EventCard
                    key={e.id}
                    event={e}
                    index={i}
                    onSelect={() => onSelectEvent(e.id)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function StatTile({
  value,
  label,
  color,
}: {
  value: number;
  label: string;
  color: string;
}) {
  return (
    <div className="glass-stat rounded-2xl border border-white/10 px-3.5 py-3.5 text-center min-w-[88px]">
      <div
        className="font-display text-2xl md:text-3xl font-extrabold tabular-nums"
        style={{ color }}
      >
        {value}
      </div>
      <div className="text-[11px] font-semibold text-[#B4C3BD]">{label}</div>
    </div>
  );
}

function EventCard({
  event,
  index,
  onSelect,
}: {
  event: SportEvent;
  index: number;
  onSelect: () => void;
}) {
  const primaryColor = SPORT_THEME[event.sports[0].sport].color;
  const urgent = event.spotsLeft > 0 && event.spotsLeft <= 2;

  return (
    <button
      type="button"
      onClick={onSelect}
      style={{
        animationDelay: `${Math.min(index * 45, 220)}ms`,
        borderTopColor: `${primaryColor}66`,
      }}
      className="animate-card-rise card-elevated text-left group bg-[#111917] rounded-3xl border border-[#22322C] border-t-2 overflow-hidden flex flex-col hover:border-[#39574B] hover:-translate-y-1 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E58F]"
    >
      <div className="aspect-[16/10] relative overflow-hidden bg-[#0D1311]">
        <ImageWithFallback
          src={event.imageUrl}
          alt={event.title}
          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
          label={event.sports[0].sport}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#121917] via-black/20 to-transparent" />

        {event.isLive && (
          <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#090D0C]/85 border border-[#FF3B6B]/70 text-[#FF5C8A] text-[11px] font-extrabold">
            <span className="w-2 h-2 rounded-full bg-[#FF3B6B] animate-live-dot" />
            LIVE
          </div>
        )}

        {/* Sport Icons strip at bottom of image */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 flex-wrap">
          {event.sports.map((row) => {
            const theme = SPORT_THEME[row.sport];
            return (
              <span
                key={row.sport}
                title={row.sport}
                className="w-8 h-8 rounded-xl flex items-center justify-center border backdrop-blur-sm"
                style={{
                  backgroundColor: `${theme.color}26`,
                  borderColor: theme.border,
                  color: theme.color,
                }}
              >
                <SportIcon sport={row.sport} className="w-4 h-4" />
              </span>
            );
          })}
          {event.womenOnly && (
            <span className="ml-auto px-2 py-0.5 rounded-lg bg-[#FF5C8A]/20 border border-[#FF5C8A]/50 text-[#FF8AAB] text-[11px] font-bold">
              Women-only
            </span>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col w-full">
        <div className="text-xs text-[#8F9E98] flex flex-wrap items-center gap-1.5">
          <span className="font-semibold" style={{ color: primaryColor }}>
            {event.sports.length > 1
              ? `${event.sports.length} sports`
              : event.sports[0].sport}
          </span>
          <span>·</span>
          <span>{event.city}</span>
          <span>·</span>
          <span>{getProvinceShort(event.province)}</span>
          {event.isSample && (
            <>
              <span>·</span>
              <span>Sample data</span>
            </>
          )}
        </div>

        <h3 className="mt-1.5 font-display text-xl font-extrabold text-[#F2F6F4] leading-snug">
          {event.title}
        </h3>

        <div className="mt-2.5 space-y-1 text-sm text-[#A5B4AE]">
          <p className="flex items-center gap-1.5 tabular-nums">
            <Calendar className="w-4 h-4 shrink-0 text-[#6F827B]" />
            <span>
              {formatEventDate(event.date)} · {formatTime12h(event.time)}
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4 shrink-0 text-[#6F827B]" />
            <span className="truncate">
              {event.venue} · {event.area}, {event.city}
            </span>
          </p>
        </div>

        <div className="mt-auto pt-4 mt-4 border-t border-[#1F2C27] flex items-center justify-between gap-2">
          <span className="font-display text-base font-extrabold text-[#F2F6F4] tabular-nums">
            {formatFeeRange(event.minOverallFee, event.maxOverallFee)}
          </span>

          <span
            className="inline-flex items-center gap-1.5 text-sm font-extrabold tabular-nums shrink-0"
            style={{
              color: event.isFull
                ? '#7E8E88'
                : urgent
                  ? '#FFB020'
                  : '#00E58F',
            }}
          >
            <Users className="w-4 h-4" />
            {event.isFull ? 'Full' : `${event.spotsLeft} left`}
          </span>
        </div>
      </div>
    </button>
  );
}
