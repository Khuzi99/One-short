import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  GitCompareArrows,
  List,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { api } from '../api';
import {
  PAKISTAN_PROVINCES,
  getAreasForCity,
  getCitiesForProvince,
  getProvinceShort,
} from '../pakistan';
import {
  DAYS_OF_WEEK,
  SKILL_LEVELS,
  SPORTS,
  SPORT_THEME,
  formatPkr,
  type DrillItem,
  type SelfProfile,
  type TrainingProgram,
} from '../types';
import { ImageWithFallback } from './ImageWithFallback';
import { PakistanMap } from './PakistanMap';
import { SportIcon } from './SportIcon';

interface TrainingPageProps {
  trainings: TrainingProgram[];
  drills: DrillItem[];
  user: SelfProfile | null;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onClearCompare: () => void;
  onSelectTraining: (id: string) => void;
  onDrillCompleted: (drillId: string) => Promise<void>;
  onGoToCreate: () => void;
}

export function TrainingPage({
  trainings,
  drills,
  user,
  compareIds,
  onToggleCompare,
  onClearCompare,
  onSelectTraining,
  onDrillCompleted,
  onGoToCreate,
}: TrainingPageProps) {
  const [province, setProvince] = useState<string>('All');
  const [city, setCity] = useState<string>('All');
  const [sport, setSport] = useState<string>('All');
  const [area, setArea] = useState<string>('All');
  const [day, setDay] = useState<string>('All');
  const [maxBudget, setMaxBudget] = useState<number>(20000);
  const [skillLevel, setSkillLevel] = useState<string>('All');
  const [womenOnly, setWomenOnly] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [compareOpen, setCompareOpen] = useState<boolean>(false);
  const [drillSport, setDrillSport] = useState<string>('All');
  const [busyDrillId, setBusyDrillId] = useState<string | null>(null);

  const [surprise, setSurprise] = useState<TrainingProgram | null>(null);
  const [surpriseError, setSurpriseError] = useState<string | null>(null);
  const [surprising, setSurprising] = useState(false);

  const cityOptions = useMemo(() => getCitiesForProvince(province), [province]);
  const areaOptions = useMemo(() => getAreasForCity(city), [city]);

  const filtered = useMemo(() => {
    return trainings.filter((t) => {
      if (province !== 'All' && t.province !== province) return false;
      if (city !== 'All' && t.city !== city) return false;
      if (sport !== 'All' && !t.sports.some((s) => s.sport === sport)) return false;
      if (area !== 'All' && t.area !== area) return false;
      if (day !== 'All' && !t.days.includes(day)) return false;
      if (
        skillLevel !== 'All' &&
        t.skillLevel !== skillLevel &&
        t.skillLevel !== 'All levels'
      ) {
        return false;
      }
      if (womenOnly && !t.womenOnly) return false;
      if (
        maxBudget < 20000 &&
        t.lowestMonthly !== null &&
        t.lowestMonthly > maxBudget
      ) {
        return false;
      }
      return true;
    });
  }, [trainings, province, city, sport, area, day, maxBudget, skillLevel, womenOnly]);

  const filteredDrills = useMemo(() => {
    if (drillSport === 'All') return drills;
    return drills.filter((d) => d.sport === drillSport);
  }, [drills, drillSport]);

  const compareItems = useMemo(
    () => trainings.filter((t) => compareIds.includes(t.id)),
    [trainings, compareIds]
  );

  const hasFilters =
    province !== 'All' ||
    city !== 'All' ||
    sport !== 'All' ||
    area !== 'All' ||
    day !== 'All' ||
    maxBudget < 20000 ||
    skillLevel !== 'All' ||
    womenOnly;

  const resetFilters = () => {
    setProvince('All');
    setCity('All');
    setSport('All');
    setArea('All');
    setDay('All');
    setMaxBudget(20000);
    setSkillLevel('All');
    setWomenOnly(false);
    setSurprise(null);
    setSurpriseError(null);
  };

  const handleSurpriseMe = async () => {
    setSurpriseError(null);
    setSurprising(true);
    try {
      const res = await api.surpriseMe({
        kind: 'training',
        province,
        city,
        area,
        womenOnly,
        maxBudget: maxBudget < 20000 ? maxBudget : undefined,
      });
      if (res.surprise.kind === 'training') {
        setSurprise(res.surprise.item);
      }
    } catch (err) {
      setSurprise(null);
      setSurpriseError(
        err instanceof Error ? err.message : 'No matching training found.'
      );
    } finally {
      setSurprising(false);
    }
  };

  const handleCompleteDrill = async (drillId: string) => {
    setBusyDrillId(drillId);
    try {
      await onDrillCompleted(drillId);
    } finally {
      setBusyDrillId(null);
    }
  };

  const mapPins = useMemo(
    () =>
      filtered.map((t) => ({
        id: t.id,
        title: t.academy,
        subtitle: `${t.venue} · ${t.days.join(', ')}`,
        area: t.area,
        city: t.city,
        province: t.province,
        sport: t.sports[0].sport,
        priceLabel:
          t.lowestMonthly === null
            ? 'Fee not confirmed'
            : t.lowestMonthly === 0
              ? 'Free'
              : `from ${formatPkr(t.lowestMonthly)} / mo`,
      })),
    [filtered]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 pt-5 md:pt-7 space-y-8">
      {/* Photographic Court Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#21363B] bg-[#0D1517] p-5 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.9)]">
        <img
          src="/src/assets/images/sport_padel_court_1798293658029.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-40 scale-[1.02]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#090D0C]/95 via-[#0B1518]/84 to-[#090D0C]/72"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#090D0C]/85 via-transparent to-[#00D4FF]/10"
        />

        <div className="relative z-10 space-y-3.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#090D0C]/75 border border-[#00D4FF]/35 text-xs font-bold text-[#00D4FF] backdrop-blur-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00D4FF]" />
            <span>Academies & Coaching</span>
            <span className="text-[#4B5E57]">·</span>
            <span className="text-[#C4D1CC] font-medium">Sample data labelled</span>
          </div>
          <h1 className="font-display text-[clamp(2rem,4.1vw,3rem)] font-extrabold leading-[1.04] text-[#F6FAF8] text-balance drop-shadow-sm">
            Train smarter. Compare monthly savings.
          </h1>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleSurpriseMe}
              disabled={surprising}
              className="cta-glow-amber min-h-[50px] px-5 rounded-2xl bg-[#FFB020] text-[#261702] font-extrabold text-sm inline-flex items-center gap-2 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>{surprising ? 'Picking...' : 'Surprise Me'}</span>
            </button>
            <button
              type="button"
              onClick={onGoToCreate}
              className="cta-glow-cyan min-h-[50px] px-5 rounded-2xl bg-[#00D4FF] text-[#032028] font-extrabold text-sm hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
            >
              List Academy
            </button>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-3 shrink-0">
          <div className="glass-stat rounded-2xl border border-white/10 px-5 py-3.5 text-center">
            <div className="font-display text-3xl font-extrabold text-[#00D4FF] tabular-nums">
              {trainings.length}
            </div>
            <div className="text-[11px] font-semibold text-[#B4C3BD]">Academies</div>
          </div>
          <div className="glass-stat rounded-2xl border border-white/10 px-5 py-3.5 text-center">
            <div className="font-display text-3xl font-extrabold text-[#C6F135] tabular-nums">
              {drills.length}
            </div>
            <div className="text-[11px] font-semibold text-[#B4C3BD]">Quick drills</div>
          </div>
        </div>
      </section>

      {/* Surprise Reveal */}
      {surpriseError && (
        <div className="p-4 rounded-2xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/35 text-[#FF8AAB] text-sm">
          {surpriseError}
        </div>
      )}
      {surprise && (
        <div className="animate-card-rise rounded-3xl border border-[#00D4FF]/55 bg-[#0E191C] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-bold text-[#00D4FF]">
              Suggested academy in {surprise.area}
            </p>
            <h3 className="font-display text-xl font-extrabold text-[#F2F6F4] truncate">
              {surprise.academy}
            </h3>
            <p className="text-sm text-[#A9C2C9]">
              {surprise.days.join(', ')} · {surprise.timeRange} ·{' '}
              {surprise.lowestMonthly === null
                ? 'Fee not confirmed'
                : surprise.lowestMonthly === 0
                  ? 'Free'
                  : `from ${formatPkr(surprise.lowestMonthly)} per month`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTraining(surprise.id)}
            className="min-h-[48px] px-6 rounded-2xl bg-[#00D4FF] text-[#032028] font-extrabold text-sm whitespace-nowrap cursor-pointer"
          >
            View details
          </button>
        </div>
      )}

      {/* Province Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => {
            setProvince('All');
            setCity('All');
            setArea('All');
          }}
          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
            province === 'All'
              ? 'bg-[#00D4FF] text-[#032028] border-[#00D4FF]'
              : 'bg-[#121917] text-[#9EB0A8] border-[#22302B]'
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
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
                active ? '' : 'bg-[#121917] text-[#CBD6D2]'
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
            className={`min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
              sport === 'All'
                ? 'bg-[#F2F6F4] text-[#090D0C] border-[#F2F6F4]'
                : 'bg-[#131A18] text-[#9BA9A3] border-[#22302B]'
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
                className={`min-h-[44px] px-3.5 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 cursor-pointer ${
                  active ? '' : 'bg-[#131A18] text-[#D8E2DE]'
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
                viewMode === 'list' ? 'bg-[#23322D] text-[#F2F6F4]' : 'text-[#8F9E98]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'map' ? 'bg-[#23322D] text-[#F2F6F4]' : 'text-[#8F9E98]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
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
            Day
          </label>
          <select
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#263530] bg-[#0B100F] text-sm text-[#F2F6F4]"
          >
            <option value="All">Any day</option>
            {DAYS_OF_WEEK.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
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
            <span className="text-[#8F9E98]">Monthly budget</span>
            <span className="text-[#00D4FF] tabular-nums">
              {maxBudget >= 20000 ? 'Any PKR' : `Up to ${formatPkr(maxBudget)}`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={20000}
            step={1000}
            value={maxBudget}
            onChange={(e) => setMaxBudget(Number(e.target.value))}
            className="oneshort-slider w-full"
          />
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={() => setWomenOnly((prev) => !prev)}
            className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-bold border cursor-pointer ${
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
            <strong className="text-[#F2F6F4]">{filtered.length}</strong> programs match
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[38px] px-3 inline-flex items-center gap-1.5 font-bold text-[#00D4FF] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset filters</span>
          </button>
        </div>
      )}

      {/* Academies Grid / Map */}
      {viewMode === 'map' ? (
        <PakistanMap
          pins={mapPins}
          onSelectPin={onSelectTraining}
          label={
            city !== 'All'
              ? `${city} academies`
              : province !== 'All'
                ? `${getProvinceShort(province)} academies`
                : `Pakistan · ${mapPins.length} academies`
          }
        />
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-[#131A18] border border-[#22302B] p-10 text-center space-y-4">
          <p className="text-base font-semibold text-[#F2F6F4]">
            No training programs match those filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[48px] px-6 rounded-2xl bg-[#00D4FF] text-[#032028] font-bold text-sm cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((t, i) => {
            const compared = compareIds.includes(t.id);
            const monthlyLabel =
              t.lowestMonthly === null
                ? 'Fee not confirmed'
                : t.lowestMonthly === 0
                  ? 'Free'
                  : `from ${formatPkr(t.lowestMonthly)} per month`;
            const bestSavings = Math.max(
              0,
              ...t.sports.map((s) => s.monthlySavings || 0)
            );
            return (
              <article
                key={t.id}
                style={{
                  animationDelay: `${Math.min(i * 40, 200)}ms`,
                  borderTopColor: `${SPORT_THEME[t.sports[0].sport].color}66`,
                }}
                className="animate-card-rise card-elevated bg-[#111917] rounded-3xl border border-[#22322C] border-t-2 overflow-hidden flex flex-col hover:border-[#39574B] hover:-translate-y-1 transition-all duration-200"
              >
                <button
                  type="button"
                  onClick={() => onSelectTraining(t.id)}
                  className="text-left group flex-1 flex flex-col cursor-pointer"
                >
                  <div className="aspect-[16/10] relative overflow-hidden bg-[#0D1311] w-full">
                    <ImageWithFallback
                      src={t.imageUrl}
                      alt={t.academy}
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                      label={t.sports[0].sport}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121917] via-black/20 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 flex-wrap">
                      {t.sports.map((row) => {
                        const theme = SPORT_THEME[row.sport];
                        return (
                          <span
                            key={row.sport}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border backdrop-blur-sm"
                            style={{
                              backgroundColor: `${theme.color}26`,
                              borderColor: theme.border,
                              color: theme.color,
                            }}
                          >
                            <SportIcon sport={row.sport} className="w-3 h-3" />
                            <span>{row.sport}</span>
                          </span>
                        );
                      })}
                      {t.womenOnly && (
                        <span className="ml-auto px-2 py-0.5 rounded-lg bg-[#FF5C8A]/20 border border-[#FF5C8A]/50 text-[#FF8AAB] text-[11px] font-bold">
                          Women-only
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col w-full">
                    <p className="text-xs text-[#8F9E98]">
                      {t.ageGroup} · {t.skillLevel}
                      {t.isSample && ' · Sample data'}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-extrabold text-[#F2F6F4] leading-snug">
                      {t.academy}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[#A5B4AE]">
                      {t.coachName}
                    </p>

                    <div className="mt-3 space-y-1 text-xs text-[#9BA9A3]">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#6F827B]" />
                        <span className="truncate">
                          {t.venue} · {t.city}, {getProvinceShort(t.province)}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-[#6F827B]" />
                        <span>
                          {t.days.join(', ')} · {t.timeRange}
                        </span>
                      </p>
                    </div>

                    <div className="mt-auto pt-4 mt-4 border-t border-[#1F2C27] flex flex-col gap-1">
                      <span className="font-display text-base font-extrabold text-[#F2F6F4] tabular-nums">
                        {monthlyLabel}
                      </span>
                      {bestSavings > 0 && (
                        <span className="inline-flex w-fit items-center px-2.5 py-0.5 rounded-full bg-[#00E58F]/14 border border-[#00E58F]/35 text-[11px] font-bold text-[#00E58F] tabular-nums">
                          Monthly saves up to {formatPkr(bestSavings)}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="px-5 pb-5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectTraining(t.id)}
                    className="min-h-[44px] rounded-xl bg-[#00E58F] text-[#052217] font-bold text-xs hover:brightness-105 cursor-pointer"
                  >
                    Details & Trial
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(t.id)}
                    className={`min-h-[44px] rounded-xl font-bold text-xs border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      compared
                        ? 'bg-[#00D4FF]/20 border-[#00D4FF] text-[#00D4FF]'
                        : 'bg-[#0B100F] border-[#263530] text-[#D6E0DC] hover:border-[#3A4F48]'
                    }`}
                  >
                    <GitCompareArrows className="w-3.5 h-3.5" />
                    <span>{compared ? 'Added' : 'Compare'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Compare Tray */}
      {compareItems.length > 0 && (
        <div className="sticky bottom-16 md:bottom-4 z-30 rounded-2xl bg-[#16221F]/95 backdrop-blur-md border border-[#00D4FF]/55 p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xl">
          <div className="text-sm font-bold text-[#F2F6F4]">
            Comparing {compareItems.length}/3:{' '}
            <span className="font-normal text-[#A9C2C9]">
              {compareItems.map((c) => c.academy.split(' ')[0]).join(', ')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearCompare}
              className="min-h-[40px] px-3 rounded-xl bg-[#0B100F] text-xs font-bold text-[#9BA9A3] cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="min-h-[40px] px-4 rounded-xl bg-[#00D4FF] text-[#032028] text-xs font-extrabold cursor-pointer"
            >
              Compare side by side
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Compare Modal */}
      {compareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCompareOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] overflow-auto rounded-3xl bg-[#121917] border border-[#263630] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-extrabold text-[#F2F6F4]">
                Compare training ({compareItems.length})
              </h2>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8F9E98] hover:bg-[#1C2623] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {compareItems.map((item) => {
                const primary = item.sports[0];
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#0B100F] border border-[#22302B] p-4 space-y-3"
                  >
                    <div>
                      <p
                        className="text-xs font-bold"
                        style={{ color: SPORT_THEME[primary.sport].color }}
                      >
                        {item.sports.map((s) => s.sport).join(', ')}
                      </p>
                      <h3 className="font-display text-lg font-extrabold text-[#F2F6F4]">
                        {item.academy}
                      </h3>
                      <p className="text-xs text-[#8F9E98]">
                        {item.venue} ({item.area})
                      </p>
                    </div>
                    <dl className="divide-y divide-[#1C2723] text-xs">
                      <CompareRow label="Age group" value={item.ageGroup} />
                      <CompareRow label="Level" value={item.skillLevel} />
                      <CompareRow
                        label="Schedule"
                        value={`${item.days.join(', ')} · ${item.timeRange}`}
                      />
                      <CompareRow
                        label="Per session"
                        value={formatPkr(primary.costPerSession)}
                      />
                      <CompareRow
                        label="Monthly"
                        value={formatPkr(primary.monthlyPrice)}
                      />
                      <CompareRow
                        label="Reg. fee"
                        value={formatPkr(primary.registrationFee)}
                      />
                      <CompareRow
                        label="Sessions/mo"
                        value={String(primary.sessionsPerMonth)}
                      />
                      <CompareRow
                        label="Batch spots"
                        value={`${primary.batchSpotsLeft} left`}
                      />
                    </dl>
                    {primary.monthlySavings > 0 && (
                      <div className="px-3 py-2 rounded-xl bg-[#00E58F]/14 border border-[#00E58F]/40 text-xs font-bold text-[#00E58F] tabular-nums">
                        Monthly saves you {formatPkr(primary.monthlySavings)}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCompareOpen(false);
                        onSelectTraining(item.id);
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-[#F2F6F4] text-[#090D0C] text-xs font-extrabold cursor-pointer"
                    >
                      Open {item.academy.split(' ')[0]}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Drills Section */}
      <section className="space-y-4 pt-4 border-t border-[#1E2A26]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#F2F6F4]">
              Drills
            </h2>
            <p className="text-sm text-[#8F9E98]">
              Short solo & partner drills by sport. Mark done to earn XP and build your weekly streak.
            </p>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {['All', ...SPORTS].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setDrillSport(s)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap border cursor-pointer ${
                  drillSport === s
                    ? 'bg-[#C6F135] text-[#1E2604] border-[#C6F135]'
                    : 'bg-[#131A18] text-[#9BA9A3] border-[#22302B]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDrills.map((drill) => {
            const theme = SPORT_THEME[drill.sport];
            const done = Boolean(user?.drillsCompleted?.includes(drill.id));
            return (
              <div
                key={drill.id}
                style={{ borderLeftColor: theme.color }}
                className="card-elevated rounded-3xl bg-[#111917] border border-[#22322C] border-l-4 p-5 flex flex-col gap-3 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span style={{ color: theme.color }}>{drill.sport}</span>
                      <span className="text-[#4B5E57]">·</span>
                      <span className="text-[#9BA9A3]">{drill.difficulty}</span>
                      <span className="text-[#4B5E57]">·</span>
                      <span className="text-[#9BA9A3] tabular-nums">
                        {drill.durationMins} min
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-extrabold text-[#F2F6F4]">
                      {drill.title}
                    </h3>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums shrink-0"
                    style={{
                      backgroundColor: theme.bgSoft,
                      color: theme.color,
                    }}
                  >
                    +{drill.xpReward} XP
                  </span>
                </div>

                <p className="text-sm text-[#A5B4AE]">{drill.summary}</p>
                <ol className="list-decimal pl-5 space-y-1 text-xs text-[#D6E0DC] leading-relaxed">
                  {drill.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>

                <button
                  type="button"
                  disabled={done || busyDrillId === drill.id}
                  onClick={() => handleCompleteDrill(drill.id)}
                  className={`mt-auto min-h-[46px] rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    done
                      ? 'bg-[#00E58F]/15 border border-[#00E58F]/40 text-[#00E58F]'
                      : 'bg-[#F2F6F4] text-[#090D0C] hover:brightness-95'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {done
                      ? 'Completed'
                      : busyDrillId === drill.id
                        ? 'Saving...'
                        : 'Mark as Done'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function CompareRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-2 flex items-center justify-between gap-2">
      <dt className="text-[#8F9E98]">{label}</dt>
      <dd className="font-semibold text-[#F2F6F4] text-right tabular-nums">
        {value}
      </dd>
    </div>
  );
}
