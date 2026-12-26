import { useState, type FormEvent } from 'react';
import {
  Award,
  Calendar,
  Dumbbell,
  Flame,
  GraduationCap,
  Lock,
  LogOut,
  MapPin,
  Pencil,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { api } from '../api';
import {
  ALL_CAMPUSES,
  PAKISTAN_PROVINCES,
  getAreasForCity,
  getCitiesForProvince,
  getProvinceShort,
} from '../pakistan';
import {
  AVAILABILITY_OPTIONS,
  SKILL_LEVELS,
  SPORTS,
  SPORT_THEME,
  formatEventDate,
  formatTime12h,
  type CampusStanding,
  type EventApplicationView,
  type SelfProfile,
  type SkillLevel,
  type SportEvent,
  type SportType,
  type SpotInvitation,
  type TrainingBooking,
  type TrainingProgram,
} from '../types';
import { SportIcon } from './SportIcon';

interface ProfilePageProps {
  user: SelfProfile | null;
  events: SportEvent[];
  trainings: TrainingProgram[];
  invitations: SpotInvitation[];
  bookings: TrainingBooking[];
  applications: EventApplicationView[];
  campuses: CampusStanding[];
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  onUserUpdated: (user: SelfProfile) => void;
  onApplicationUpdated: (application: EventApplicationView) => void;
  onLogout: () => void;
  onSelectEvent: (eventId: string) => void;
  onSelectTraining: (trainingId: string) => void;
  onToast: (message: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ProfilePage({
  user,
  events,
  trainings,
  invitations,
  bookings,
  applications,
  campuses,
  onOpenAuth,
  onOpenAdmin,
  onUserUpdated,
  onApplicationUpdated,
  onLogout,
  onSelectEvent,
  onSelectTraining,
  onToast,
}: ProfilePageProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lbProvince, setLbProvince] = useState<string>('All');

  const [verifyAppId, setVerifyAppId] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [province, setProvince] = useState(user?.province || PAKISTAN_PROVINCES[0].name);
  const [city, setCity] = useState(user?.city || 'Islamabad');
  const [area, setArea] = useState(user?.area || 'F-7');
  const [campus, setCampus] = useState(user?.campus || ALL_CAMPUSES[0]);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(
    user?.skillLevel || 'Intermediate'
  );
  const [sports, setSports] = useState<SportType[]>(user?.sports || ['Futsal']);
  const [positions, setPositions] = useState<Record<string, string>>(
    user?.positions || {}
  );
  const [availability, setAvailability] = useState<string[]>(
    user?.availability || []
  );
  const [womenOnlyEligible, setWomenOnlyEligible] = useState(
    Boolean(user?.womenOnlyEligible)
  );
  const [phonePrivate, setPhonePrivate] = useState('');

  const startEditing = () => {
    if (!user) return;
    setName(user.name);
    setBio(user.bio);
    setProvince(user.province || PAKISTAN_PROVINCES[0].name);
    setCity(user.city || 'Islamabad');
    setArea(user.area);
    setCampus(user.campus || ALL_CAMPUSES[0]);
    setSkillLevel(user.skillLevel);
    setSports(user.sports.length ? user.sports : ['Futsal']);
    setPositions({ ...user.positions });
    setAvailability([...user.availability]);
    setWomenOnlyEligible(user.womenOnlyEligible);
    setPhonePrivate('');
    setSaveError(null);
    setEditing(true);
  };

  const toggleSport = (sport: SportType) => {
    setSports((prev) =>
      prev.includes(sport)
        ? prev.length > 1
          ? prev.filter((s) => s !== sport)
          : prev
        : [...prev, sport]
    );
  };

  const toggleAvailability = (slot: string) => {
    setAvailability((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        bio: bio.trim(),
        province,
        city,
        area: area.trim() || 'Main City',
        campus,
        skillLevel,
        sports,
        positions,
        availability,
        womenOnlyEligible,
      };
      if (phonePrivate.trim()) {
        payload.phonePrivate = phonePrivate.trim();
      }
      const res = await api.updateProfile(payload);
      onUserUpdated(res.user);
      setEditing(false);
      setPhonePrivate('');
      onToast('Player card updated');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Could not save your profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickVerify = async (appId: string) => {
    setVerifyBusy(true);
    try {
      const res = await api.verifyApplicationCode(appId, verifyCode.trim());
      onApplicationUpdated(res.application);
      setVerifyAppId(null);
      setVerifyCode('');
      onToast('Gmail code verified! Awaiting admin approval');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Code did not match.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const visibleCampuses =
    lbProvince === 'All'
      ? campuses
      : campuses.filter((c) => c.province === lbProvince);
  const maxCampusXp = Math.max(1, ...visibleCampuses.map((c) => c.totalXp));

  const renderLeaderboard = (userCampus?: string) => (
    <section className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#F2F6F4] flex items-center gap-2">
            <Trophy className="w-6 h-6 text-[#FFB020]" />
            Pakistan University Leaderboard
          </h2>
          <p className="text-sm text-[#8F9E98] mt-0.5">
            Campuses ranked by total XP across all provinces (includes sample data)
          </p>
        </div>

        <select
          value={lbProvince}
          onChange={(e) => setLbProvince(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl bg-[#111816] border border-[#24362F] text-xs font-bold text-[#F2F6F4]"
        >
          <option value="All">All Pakistan</option>
          {PAKISTAN_PROVINCES.map((p) => (
            <option key={p.name} value={p.name}>
              {p.shortName}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-3xl border border-[#22322C] bg-[#111816] divide-y divide-[#1C2824] overflow-hidden">
        {visibleCampuses.length === 0 ? (
          <p className="p-6 text-sm text-[#8F9E98] text-center">
            No campus XP recorded for this province yet.
          </p>
        ) : (
          visibleCampuses.map((c, idx) => {
            const rank = idx + 1;
            const isMine = Boolean(userCampus && c.campus === userCampus);
            const barWidth = Math.max(8, Math.round((c.totalXp / maxCampusXp) * 100));
            const medalColor =
              rank === 1
                ? '#FFB020'
                : rank === 2
                  ? '#00D4FF'
                  : rank === 3
                    ? '#00E58F'
                    : '#7E8E88';
            return (
              <div
                key={c.campus}
                className={`p-4 md:px-5 flex items-center gap-4 ${
                  isMine ? 'bg-[#00E58F]/[0.07]' : ''
                }`}
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center font-display font-extrabold text-base tabular-nums shrink-0 border"
                  style={{
                    color: medalColor,
                    borderColor: `${medalColor}44`,
                    backgroundColor: `${medalColor}16`,
                  }}
                >
                  {rank}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-sm md:text-base text-[#F2F6F4] truncate">
                      {c.campus}
                      {isMine && (
                        <span className="ml-2 text-[11px] font-extrabold uppercase tracking-wider text-[#00E58F]">
                          Your campus
                        </span>
                      )}
                    </span>
                    <span className="font-display font-extrabold text-base text-[#00E58F] tabular-nums shrink-0">
                      {c.totalXp.toLocaleString('en-PK')} XP
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#192420] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: isMine
                          ? '#00E58F'
                          : rank === 1
                            ? '#FFB020'
                            : '#00D4FF',
                      }}
                    />
                  </div>
                  <p className="text-xs text-[#8F9E98] tabular-nums">
                    {c.city}, {getProvinceShort(c.province)} · {c.playerCount}{' '}
                    {c.playerCount === 1 ? 'player' : 'players'} · Avg show-up {c.avgShowUp}%
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-8 md:pt-12 pb-16 space-y-10">
        <section className="rounded-3xl border border-[#22322C] bg-[#111816] p-6 md:p-9 text-center space-y-5 relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[200px] rounded-full bg-[#00E58F]/10 blur-3xl" />
          <div className="relative space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#00E58F]">
              Collectible Player Card · Pakistan
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-[#F2F6F4]">
              Claim your player card
            </h1>
            <p className="text-sm md:text-base text-[#A2B1AB] max-w-lg mx-auto leading-relaxed">
              Track your show-up score, earn XP and badges from games and drills,
              keep your weekly streak alive, and push your university to #1 in Pakistan.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[54px] px-8 rounded-2xl bg-[#00E58F] text-[#052217] font-bold text-base hover:brightness-105 cursor-pointer"
              >
                Sign in or create account
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[54px] px-6 rounded-2xl bg-[#1A2421] border border-[#FFB020]/45 text-[#FFB020] font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                Admin Approval Panel
              </button>
            </div>
            <p className="text-xs text-[#7E8E88] flex items-center justify-center gap-1.5 pt-1">
              <Lock className="w-3.5 h-3.5 text-[#00E58F]" />
              Phone numbers stay strictly private and are never shown publicly.
            </p>
          </div>
        </section>

        {renderLeaderboard()}
      </div>
    );
  }

  const primarySport: SportType = user.sports[0] || 'Futsal';
  const theme = SPORT_THEME[primarySport];
  const primaryPosition =
    user.positions[primarySport] || Object.values(user.positions)[0] || 'All-round';

  const xpIntoLevel = user.xp % 300;
  const xpProgress = Math.min(100, Math.round((xpIntoLevel / 300) * 100));
  const xpToNext = 300 - xpIntoLevel;

  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (Math.max(0, Math.min(100, user.showUpScore)) / 100) * ringCircumference;

  const joinedEvents = events.filter((ev) =>
    ev.participants.some((p) => p.playerId === user.id)
  );
  const hostedEvents = events.filter((ev) => ev.hostId === user.id);

  const editCities = getCitiesForProvince(province);
  const editAreas = getAreasForCity(city);

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 pt-5 md:pt-8 pb-16 space-y-8">
      {/* Collectible Player Card */}
      <section
        className="relative rounded-[28px] border bg-[#111816] overflow-hidden animate-card-rise"
        style={{
          borderColor: theme.border,
          boxShadow: `0 20px 60px -28px ${theme.color}55`,
        }}
      >
        <div
          className="h-2 w-full"
          style={{
            background: `linear-gradient(90deg, ${theme.color}, ${theme.color}66 60%, transparent)`,
          }}
        />
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: theme.color }}
        />

        <div className="relative p-5 md:p-7 space-y-6">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider"
                style={{ backgroundColor: theme.color, color: theme.textDark }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                LVL {user.level}
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border"
                style={{
                  color: theme.color,
                  borderColor: theme.border,
                  backgroundColor: theme.bgSoft,
                }}
              >
                <SportIcon sport={primarySport} className="w-3.5 h-3.5" />
                {primarySport}
              </span>
              {user.isSample && (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#1D2824] text-[#9FB0A9] border border-[#2C3C36]">
                  Sample data
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[40px] px-3 rounded-xl bg-[#182320] border border-[#FFB020]/40 text-[#FFB020] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </button>
              <button
                type="button"
                onClick={startEditing}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#182320] border border-[#283933] text-[#F2F6F4] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                className="min-h-[40px] px-3 rounded-xl bg-[#182320] border border-[#283933] text-[#B8C5C0] hover:text-[#FF5C8A] flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div
              className="w-20 h-20 md:w-24 md:h-24 rounded-2xl flex items-center justify-center font-display text-3xl md:text-4xl font-extrabold shrink-0 border-2"
              style={{
                backgroundColor: theme.bgSoft,
                borderColor: theme.color,
                color: theme.color,
              }}
            >
              {getInitials(user.name)}
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-[#F2F6F4] leading-tight">
                {user.name}
              </h1>
              <p className="text-sm font-semibold text-[#9EB0A8] flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>@{user.handle}</span>
                <span className="inline-flex items-center gap-1 text-[#DCE5E1]">
                  <MapPin className="w-3.5 h-3.5 text-[#00E58F]" />
                  {user.area}, {user.city} ({getProvinceShort(user.province)})
                </span>
                <span className="inline-flex items-center gap-1 text-[#DCE5E1]">
                  <GraduationCap className="w-3.5 h-3.5 text-[#00D4FF]" />
                  {user.campus}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold pt-1">
                <span style={{ color: theme.color }}>Position: {primaryPosition}</span>
                <span className="text-[#CBD6D2]">Level: {user.skillLevel}</span>
                {user.womenOnlyEligible && (
                  <span className="text-[#FF5C8A]">Women-only eligible</span>
                )}
              </div>
              {user.bio && (
                <p className="text-sm text-[#A5B4AE] pt-1 max-w-xl leading-relaxed">
                  {user.bio}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#0C1210] border border-[#1E2B26] p-3.5 flex items-center gap-3">
              <div className="relative w-[68px] h-[68px] shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 72 72">
                  <circle cx="36" cy="36" r={ringRadius} fill="none" stroke="#1D2A25" strokeWidth="6" />
                  <circle
                    cx="36"
                    cy="36"
                    r={ringRadius}
                    fill="none"
                    stroke={theme.color}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center font-display text-sm font-extrabold text-[#F2F6F4] tabular-nums">
                  {user.showUpScore}%
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#82938C]">Show-up</p>
                <p className="text-xs font-semibold text-[#C9D5D0] mt-0.5">Reliable</p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0C1210] border border-[#1E2B26] p-3.5 flex flex-col justify-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#82938C]">Total XP</p>
              <p className="font-display text-2xl font-extrabold text-[#00E58F] tabular-nums mt-1">
                {user.xp.toLocaleString('en-PK')}
              </p>
              <p className="text-[11px] text-[#8F9E98] mt-0.5">{xpToNext} to LVL {user.level + 1}</p>
            </div>

            <div className="rounded-2xl bg-[#0C1210] border border-[#1E2B26] p-3.5 flex flex-col justify-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#82938C]">Weekly streak</p>
              <p className="font-display text-2xl font-extrabold text-[#FFB020] tabular-nums mt-1 flex items-center gap-1.5">
                <Flame className="w-5 h-5" />
                {user.weeklyStreak} wk
              </p>
              <p className="text-[11px] text-[#8F9E98] mt-0.5">Keep playing weekly</p>
            </div>

            <div className="rounded-2xl bg-[#0C1210] border border-[#1E2B26] p-3.5 flex flex-col justify-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#82938C]">Activity</p>
              <p className="font-display text-2xl font-extrabold text-[#00D4FF] tabular-nums mt-1">
                {user.gamesPlayed}
              </p>
              <p className="text-[11px] text-[#8F9E98] mt-0.5 tabular-nums">
                {user.drillsCompleted.length} drills · {user.gamesHosted} hosted
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#CBD6D2]">Level {user.level} progress</span>
              <span className="tabular-nums" style={{ color: theme.color }}>
                {xpIntoLevel} / 300 XP
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#192420] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${xpProgress}%`, backgroundColor: theme.color }}
              />
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 border-t border-[#1E2B26]">
            <div className="flex flex-wrap gap-2">
              {user.sports.map((sp) => {
                const st = SPORT_THEME[sp];
                const pos = user.positions[sp];
                return (
                  <span
                    key={sp}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border"
                    style={{
                      color: st.color,
                      borderColor: st.border,
                      backgroundColor: st.bgSoft,
                    }}
                  >
                    <SportIcon sport={sp} className="w-3.5 h-3.5" />
                    {sp}
                    {pos ? ` · ${pos}` : ''}
                  </span>
                );
              })}
            </div>

            <div className="text-xs text-[#8F9E98] flex items-center gap-1.5 shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#00E58F]" />
              {user.hasPrivatePhone && user.privatePhoneHint
                ? `Private phone saved (${user.privatePhoneHint})`
                : 'No private phone · Never shown publicly'}
            </div>
          </div>
        </div>
      </section>

      {/* Edit Profile Form */}
      {editing && (
        <section className="rounded-3xl border border-[#2A3C35] bg-[#111816] p-5 md:p-7 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-[#F2F6F4]">
              Edit your player card
            </h2>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="p-2 rounded-xl text-[#8F9E98] hover:text-[#F2F6F4] cursor-pointer"
              aria-label="Close edit form"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider">Display name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider">University / Campus</span>
                <select
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
                >
                  {ALL_CAMPUSES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value="Independent">Independent</option>
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider">Province</span>
                <select
                  value={province}
                  onChange={(e) => {
                    const nextProv = e.target.value;
                    setProvince(nextProv);
                    const nextCity = getCitiesForProvince(nextProv)[0]?.name || 'Islamabad';
                    setCity(nextCity);
                    setArea(getAreasForCity(nextCity)[0] || '');
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
                >
                  {PAKISTAN_PROVINCES.map((p) => (
                    <option key={p.name} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider">City</span>
                <select
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setArea(getAreasForCity(e.target.value)[0] || '');
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
                >
                  {editCities.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider">Area / Sector</span>
                <input
                  type="text"
                  list="profile-area-opts"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
                />
                <datalist id="profile-area-opts">
                  {editAreas.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider">Skill level</span>
                <select
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
                >
                  {SKILL_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>{lv}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider">Short bio</span>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
              />
            </label>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider block">Your sports</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {SPORTS.map((sp) => {
                  const st = SPORT_THEME[sp];
                  const active = sports.includes(sp);
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => toggleSport(sp)}
                      className="min-h-[44px] px-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                      style={{
                        backgroundColor: active ? st.color : '#0C1210',
                        borderColor: active ? st.color : '#25352F',
                        color: active ? st.textDark : '#C5D1CC',
                      }}
                    >
                      <SportIcon sport={sp} className="w-4 h-4" />
                      {sp}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {sports.map((sp) => (
                <label key={sp} className="space-y-1 block">
                  <span className="text-xs font-bold text-[#9FB0A9]">{sp} position</span>
                  <input
                    type="text"
                    value={positions[sp] || ''}
                    onChange={(e) => setPositions((prev) => ({ ...prev, [sp]: e.target.value }))}
                    placeholder="e.g. Striker, Keeper, Fast bowler"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider block">Availability</span>
              <div className="flex flex-wrap gap-2">
                {AVAILABILITY_OPTIONS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => toggleAvailability(slot)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      availability.includes(slot)
                        ? 'bg-[#00E58F]/15 border-[#00E58F] text-[#00E58F]'
                        : 'bg-[#0C1210] border-[#25352F] text-[#A2B1AB]'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#0C1210] border border-[#25352F] cursor-pointer">
              <input
                type="checkbox"
                checked={womenOnlyEligible}
                onChange={(e) => setWomenOnlyEligible(e.target.checked)}
                className="w-4 h-4 accent-[#FF5C8A]"
              />
              <span className="text-sm font-semibold text-[#DCE5E1]">
                Show me as eligible for women-only games & batches
              </span>
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-[#9FB0A9] uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#00E58F]" />
                Update private phone (never displayed publicly)
              </span>
              <input
                type="tel"
                value={phonePrivate}
                onChange={(e) => setPhonePrivate(e.target.value)}
                placeholder={user.privatePhoneHint ? `Saved: ${user.privatePhoneHint}` : '03XX-XXXXXXX'}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#0C1210] border border-[#25352F] text-[#F2F6F4] text-sm"
              />
            </label>

            {saveError && <p className="text-sm font-semibold text-[#FF5C8A]">{saveError}</p>}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[50px] px-6 rounded-2xl bg-[#00E58F] text-[#052217] font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[50px] px-6 rounded-2xl bg-[#182320] border border-[#283933] text-[#DCE5E1] font-bold text-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* My Event Applications */}
      {applications.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#F2F6F4] flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#00D4FF]" />
            My Event Applications ({applications.length})
          </h2>
          <div className="space-y-2.5">
            {applications.map((appItem) => (
              <div
                key={appItem.id}
                className="rounded-2xl border border-[#22322C] bg-[#111816] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#F2F6F4]">
                      {appItem.eventDraft.title}
                    </p>
                    <p className="text-xs text-[#8F9E98]">
                      {appItem.eventDraft.city}, {getProvinceShort(appItem.eventDraft.province)} · {appItem.applicantEmailMasked}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                      appItem.status === 'approved'
                        ? 'bg-[#00E58F]/20 text-[#00E58F]'
                        : appItem.status === 'pending_approval'
                          ? 'bg-[#FFB020]/20 text-[#FFB020]'
                          : appItem.status === 'pending_verification'
                            ? 'bg-[#00D4FF]/20 text-[#00D4FF]'
                            : 'bg-[#FF5C8A]/20 text-[#FF5C8A]'
                    }`}
                  >
                    {appItem.status.replace('_', ' ')}
                  </span>
                </div>

                {appItem.status === 'pending_verification' && (
                  <div className="flex flex-wrap gap-2">
                    {verifyAppId === appItem.id ? (
                      <>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={verifyCode}
                          onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="6-digit code"
                          className="min-h-[38px] w-32 px-3 rounded-xl bg-[#090D0C] border border-[#2C3F38] text-xs font-bold tracking-widest text-[#00E58F]"
                        />
                        <button
                          type="button"
                          disabled={verifyBusy || verifyCode.length !== 6}
                          onClick={() => void handleQuickVerify(appItem.id)}
                          className="min-h-[38px] px-4 rounded-xl bg-[#00E58F] text-[#052217] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          Verify
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyAppId(appItem.id);
                          setVerifyCode('');
                        }}
                        className="min-h-[36px] px-3.5 rounded-xl bg-[#00D4FF]/15 border border-[#00D4FF]/40 text-[#00D4FF] text-xs font-bold cursor-pointer"
                      >
                        Enter 6-digit code
                      </button>
                    )}
                  </div>
                )}

                {appItem.status === 'approved' && appItem.approvedEventId && (
                  <button
                    type="button"
                    onClick={() => onSelectEvent(appItem.approvedEventId!)}
                    className="text-xs font-bold text-[#00E58F] hover:underline cursor-pointer"
                  >
                    View live event →
                  </button>
                )}

                {appItem.adminNote && (
                  <p className="text-xs text-[#9FB0A9]">Admin note: {appItem.adminNote}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Badges */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#F2F6F4] flex items-center gap-2">
          <Award className="w-6 h-6 text-[#FFB020]" />
          Badges
        </h2>
        {user.badges.length === 0 ? (
          <div className="rounded-2xl border border-[#1E2B26] bg-[#111816] p-5 text-sm text-[#8F9E98]">
            Join an event, book a batch, or finish 3 drills to unlock your first badge.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {user.badges.map((badge) => (
              <div key={badge.id} className="rounded-2xl border border-[#2A3B34] bg-[#111816] p-4 space-y-1">
                <p className="font-bold text-sm text-[#FFB020]">{badge.label}</p>
                <p className="text-xs text-[#9FB0A9]">{badge.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {renderLeaderboard(user.campus)}

      {/* Joined & Hosted Events + Training Bookings + Invites */}
      <div className="grid md:grid-cols-2 gap-6">
        <section className="space-y-3">
          <h2 className="font-display text-xl font-extrabold text-[#F2F6F4] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#00E58F]" />
            Joined events ({joinedEvents.length})
          </h2>
          {joinedEvents.length === 0 ? (
            <div className="rounded-2xl border border-[#1E2B26] bg-[#111816] p-5 text-sm text-[#8F9E98]">
              You have not joined any games yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {joinedEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEvent(ev.id)}
                  className="w-full text-left rounded-2xl border border-[#22322C] bg-[#111816] hover:border-[#00E58F]/50 p-4 cursor-pointer"
                >
                  <p className="font-bold text-sm text-[#F2F6F4]">{ev.title}</p>
                  <p className="text-xs text-[#8F9E98] mt-1">
                    {formatEventDate(ev.date)} · {formatTime12h(ev.time)} · {ev.venue} ({ev.city})
                  </p>
                </button>
              ))}
            </div>
          )}

          <h2 className="font-display text-xl font-extrabold text-[#F2F6F4] pt-3">
            Hosted by you ({hostedEvents.length})
          </h2>
          {hostedEvents.length === 0 ? (
            <div className="rounded-2xl border border-[#1E2B26] bg-[#111816] p-5 text-sm text-[#8F9E98]">
              No approved hosted events yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {hostedEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEvent(ev.id)}
                  className="w-full text-left rounded-2xl border border-[#22322C] bg-[#111816] hover:border-[#00E58F]/50 p-4 cursor-pointer"
                >
                  <p className="font-bold text-sm text-[#F2F6F4]">{ev.title}</p>
                  <p className="text-xs text-[#8F9E98] mt-1 tabular-nums">
                    {ev.spotsLeft} spots left · {ev.city}, {getProvinceShort(ev.province)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-extrabold text-[#F2F6F4] flex items-center gap-2">
            <Dumbbell className="w-5 h-5 text-[#00D4FF]" />
            Training bookings ({bookings.length})
          </h2>
          {bookings.length === 0 ? (
            <div className="rounded-2xl border border-[#1E2B26] bg-[#111816] p-5 text-sm text-[#8F9E98]">
              No trials or monthly batches booked yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {bookings.map((bk) => {
                const tr = trainings.find((t) => t.id === bk.trainingId);
                return (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => onSelectTraining(bk.trainingId)}
                    className="w-full text-left rounded-2xl border border-[#22322C] bg-[#111816] hover:border-[#00D4FF]/50 p-4 cursor-pointer"
                  >
                    <p className="font-bold text-sm text-[#F2F6F4]">
                      {tr ? tr.title : 'Training session'}
                    </p>
                    <p className="text-xs text-[#9FB0A9] mt-1">
                      <span className="capitalize font-bold text-[#00D4FF]">{bk.bookingType}</span> · {bk.sport}
                      {tr ? ` · ${tr.city}` : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          <h2 className="font-display text-xl font-extrabold text-[#F2F6F4] pt-3">
            Spot invitations ({invitations.length})
          </h2>
          {invitations.length === 0 ? (
            <div className="rounded-2xl border border-[#1E2B26] bg-[#111816] p-5 text-sm text-[#8F9E98]">
              No spot invitations right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {invitations.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => onSelectEvent(inv.eventId)}
                  className="w-full text-left rounded-2xl border border-[#22322C] bg-[#111816] hover:border-[#FFB020]/50 p-4 cursor-pointer"
                >
                  <p className="font-bold text-sm text-[#F2F6F4]">{inv.eventTitle}</p>
                  <p className="text-xs text-[#FFB020] font-semibold mt-0.5">
                    Invited by {inv.invitedByName}
                  </p>
                  <p className="text-xs text-[#9FB0A9] mt-1">{inv.reason}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
