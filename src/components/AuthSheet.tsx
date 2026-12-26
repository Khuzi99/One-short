import { useState, type FormEvent } from 'react';
import { Lock, X } from 'lucide-react';
import { api } from '../api';
import {
  ALL_CAMPUSES,
  PAKISTAN_PROVINCES,
  getAreasForCity,
  getCitiesForProvince,
} from '../pakistan';
import {
  SKILL_LEVELS,
  SPORTS,
  SPORT_THEME,
  type EventApplicationView,
  type SelfProfile,
  type SkillLevel,
  type SportType,
  type SpotInvitation,
  type TrainingBooking,
} from '../types';

interface AuthSheetProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (
    token: string,
    user: SelfProfile,
    invitations: SpotInvitation[],
    bookings: TrainingBooking[],
    applications: EventApplicationView[]
  ) => void;
}

export function AuthSheet({ open, onClose, onAuthenticated }: AuthSheetProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [province, setProvince] = useState(PAKISTAN_PROVINCES[0].name);
  const [city, setCity] = useState(PAKISTAN_PROVINCES[0].cities[0].name);
  const [area, setArea] = useState(PAKISTAN_PROVINCES[0].cities[0].areas[0]);
  const [campus, setCampus] = useState(ALL_CAMPUSES[0]);
  const [selectedSports, setSelectedSports] = useState<SportType[]>(['Futsal']);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('Intermediate');
  const [womenOnlyEligible, setWomenOnlyEligible] = useState(false);
  const [phonePrivate, setPhonePrivate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const citiesForProvince = getCitiesForProvince(province);
  const areasForCity = getAreasForCity(city);

  const handleProvinceChange = (nextProv: string) => {
    setProvince(nextProv);
    const nextCities = getCitiesForProvince(nextProv);
    const nextCity = nextCities[0]?.name || 'Islamabad';
    setCity(nextCity);
    const nextAreas = getAreasForCity(nextCity);
    setArea(nextAreas[0] || 'Main City');
  };

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    const nextAreas = getAreasForCity(nextCity);
    setArea(nextAreas[0] || 'Main City');
  };

  const toggleSport = (sport: SportType) => {
    setSelectedSports((prev) =>
      prev.includes(sport)
        ? prev.length > 1
          ? prev.filter((s) => s !== sport)
          : prev
        : [...prev, sport]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await api.login(email.trim(), password);
        onAuthenticated(res.token, res.user, res.invitations, res.bookings, res.applications || []);
      } else {
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
          province,
          city,
          area,
          campus,
          sports: selectedSports,
          skillLevel,
          womenOnlyEligible,
          phonePrivate: phonePrivate.trim(),
        });
        onAuthenticated(res.token, res.user, res.invitations, res.bookings, res.applications || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.demoLogin();
      onAuthenticated(res.token, res.user, res.invitations, res.bookings, res.applications || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open sample account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to One Short"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-[#101715] border border-[#22322C] p-5 md:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#F2F6F4]">
              {mode === 'login' ? 'Sign in to One Short' : 'Create player card'}
            </h2>
            <p className="text-xs text-[#8F9E98] mt-1">
              Find games, apply to post events, and earn campus XP across Pakistan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-[#17221E] text-[#9EB0A8] hover:text-[#F2F6F4] cursor-pointer"
            aria-label="Close sign-in sheet"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#090D0C] border border-[#1E2B26]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`min-h-[42px] rounded-xl text-sm font-bold transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-[#00E58F] text-[#052217]' : 'text-[#9FB0A9]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`min-h-[42px] rounded-xl text-sm font-bold transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-[#00E58F] text-[#052217]' : 'text-[#9FB0A9]'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
                Full name
              </span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#090D0C] border border-[#24362F] text-sm text-[#F2F6F4] focus:outline-none focus:border-[#00E58F]"
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
              Email
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#090D0C] border border-[#24362F] text-sm text-[#F2F6F4] focus:outline-none focus:border-[#00E58F]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
              Password
            </span>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#090D0C] border border-[#24362F] text-sm text-[#F2F6F4] focus:outline-none focus:border-[#00E58F]"
            />
          </label>

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
                    Province
                  </span>
                  <select
                    value={province}
                    onChange={(e) => handleProvinceChange(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#090D0C] border border-[#24362F] text-xs text-[#F2F6F4]"
                  >
                    {PAKISTAN_PROVINCES.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.shortName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
                    City
                  </span>
                  <select
                    value={city}
                    onChange={(e) => handleCityChange(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#090D0C] border border-[#24362F] text-xs text-[#F2F6F4]"
                  >
                    {citiesForProvince.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
                    Area
                  </span>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#090D0C] border border-[#24362F] text-xs text-[#F2F6F4]"
                  >
                    {(areasForCity.length > 0 ? areasForCity : ['Main City']).map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
                    Skill
                  </span>
                  <select
                    value={skillLevel}
                    onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#090D0C] border border-[#24362F] text-xs text-[#F2F6F4]"
                  >
                    {SKILL_LEVELS.map((lv) => (
                      <option key={lv} value={lv}>
                        {lv}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
                  University / Campus
                </span>
                <select
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#090D0C] border border-[#24362F] text-xs text-[#F2F6F4]"
                >
                  {ALL_CAMPUSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="Independent">Independent / Non-student</option>
                </select>
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9] block">
                  Sports you play
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {SPORTS.map((sp) => {
                    const st = SPORT_THEME[sp];
                    const active = selectedSports.includes(sp);
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => toggleSport(sp)}
                        className="min-h-[38px] px-2 rounded-xl border text-xs font-bold cursor-pointer"
                        style={{
                          backgroundColor: active ? st.color : '#090D0C',
                          borderColor: active ? st.color : '#24362F',
                          color: active ? st.textDark : '#C2CFC9',
                        }}
                      >
                        {sp}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#DCE5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={womenOnlyEligible}
                  onChange={(e) => setWomenOnlyEligible(e.target.checked)}
                  className="w-4 h-4 accent-[#FF5C8A]"
                />
                Include me in women-only games & batches
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[#9FB0A9] flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[#00E58F]" />
                  Private phone (optional — never shown publicly)
                </span>
                <input
                  type="tel"
                  value={phonePrivate}
                  onChange={(e) => setPhonePrivate(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#090D0C] border border-[#24362F] text-xs text-[#F2F6F4]"
                />
              </label>
            </>
          )}

          {error && <p className="text-sm font-semibold text-[#FF5C8A]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[52px] rounded-2xl bg-[#00E58F] text-[#052217] font-extrabold text-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create my player card'}
          </button>
        </form>

        <div className="pt-3 border-t border-[#1E2B26] space-y-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={handleDemo}
            className="w-full min-h-[46px] rounded-2xl bg-[#16221E] border border-[#2A3E36] text-[#E6EFEA] font-bold text-xs hover:bg-[#1C2C26] cursor-pointer"
          >
            Try sample player account (Hamza Tariq · Islamabad)
          </button>
        </div>
      </div>
    </div>
  );
}
