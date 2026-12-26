import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  MessageSquareText,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import {
  PAKISTAN_PROVINCES,
  getAreasForCity,
  getCitiesForProvince,
  getProvinceForCity,
} from '../pakistan';
import {
  DAYS_OF_WEEK,
  SKILL_LEVELS,
  SPORTS,
  type EventApplicationView,
  type FeeBasis,
  type SelfProfile,
  type SkillLevel,
  type SportType,
  type TrainingProgram,
} from '../types';

interface CreatePageProps {
  user: SelfProfile | null;
  onRequireAuth: () => void;
  onApplicationSubmitted: (application: EventApplicationView) => void;
  onApplicationUpdated: (application: EventApplicationView) => void;
  onTrainingCreated: (training: TrainingProgram) => void;
  onOpenAdmin: () => void;
  onToast: (message: string) => void;
}

interface EditableEventSport {
  sport: SportType;
  format: string;
  minFee: string;
  maxFee: string;
  feeBasis: FeeBasis;
  spotsLeft: string;
}

interface EditableTrainingSport {
  sport: SportType;
  costPerSession: string;
  monthlyPrice: string;
  registrationFee: string;
  sessionsPerMonth: string;
  batchSpotsLeft: string;
}

const SAMPLE_MESSAGES = {
  event:
    'Kal raat 9 baje F-7 Total Football pe multi-sport night hai: 5v5 futsal (Rs 500 - 3000 per team, 2 spots left) aur padel doubles (fee confirm nahi hai abhi, 1 spot).',
  training:
    'HerPlay Women Football & Padel Batch in E-7 Hillside Sports Park. Tue/Thu/Sat 7:30 AM. Futsal Rs 900 per session ya Rs 7200 monthly (12 sessions). Padel price TBD.',
};

export function CreatePage({
  user,
  onRequireAuth,
  onApplicationSubmitted,
  onApplicationUpdated,
  onTrainingCreated,
  onOpenAdmin,
  onToast,
}: CreatePageProps) {
  const [kind, setKind] = useState<'event' | 'training'>('event');
  const [message, setMessage] = useState('');
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [posterBase64, setPosterBase64] = useState<string | null>(null);
  const [posterMime, setPosterMime] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [detectedSource, setDetectedSource] = useState<string | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [hasExtracted, setHasExtracted] = useState(false);

  // Verification step state
  const [pendingApp, setPendingApp] = useState<EventApplicationView | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Common fields
  const [title, setTitle] = useState('');
  const [province, setProvince] = useState(PAKISTAN_PROVINCES[0].name);
  const [city, setCity] = useState(PAKISTAN_PROVINCES[0].cities[0].name);
  const [venue, setVenue] = useState('');
  const [area, setArea] = useState('');
  const [applicantEmail, setApplicantEmail] = useState(user?.email || '');
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('Intermediate');
  const [womenOnly, setWomenOnly] = useState(false);
  const [description, setDescription] = useState('');

  const cityOptions = getCitiesForProvince(province);
  const areaOptions = getAreasForCity(city);

  // Event-specific fields
  const [organiser, setOrganiser] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [registrationDeadline, setRegistrationDeadline] = useState('');
  const [prizes, setPrizes] = useState('');
  const [rulesText, setRulesText] = useState('');
  const [eventSports, setEventSports] = useState<EditableEventSport[]>([
    { sport: 'Futsal', format: '5v5', minFee: '', maxFee: '', feeBasis: 'per player', spotsLeft: '2' },
  ]);

  // Training-specific fields
  const [academy, setAcademy] = useState('');
  const [coachName, setCoachName] = useState('');
  const [coachExperience, setCoachExperience] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [days, setDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [timeRange, setTimeRange] = useState('');
  const [facilitiesText, setFacilitiesText] = useState('');
  const [drillsText, setDrillsText] = useState('');
  const [trainingSports, setTrainingSports] = useState<EditableTrainingSport[]>([
    { sport: 'Futsal', costPerSession: '', monthlyPrice: '', registrationFee: '', sessionsPerMonth: '8', batchSpotsLeft: '4' },
  ]);

  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setExtractError('Upload a JPG, PNG, or WebP poster image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPosterPreview(dataUrl);
      setPosterMime(file.type);
      setPosterBase64(dataUrl);
      setExtractError(null);
    };
    reader.readAsDataURL(file);
  };

  const clearPoster = () => {
    setPosterPreview(null);
    setPosterBase64(null);
    setPosterMime(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleExtract = async () => {
    setExtractError(null);
    setPublishError(null);
    if (!message.trim() && !posterBase64) {
      setExtractError('Paste a WhatsApp message or upload a poster first.');
      return;
    }
    setExtracting(true);
    try {
      const { extracted } = await api.extractListing({
        kind,
        message: message.trim() || undefined,
        imageBase64: posterBase64 || undefined,
        imageMimeType: posterMime || undefined,
      });

      setHasExtracted(true);
      setDetectedSource(extracted.detectedSource);
      setQuestions(extracted.questions || []);

      if (extracted.kind === 'event') {
        setTitle(extracted.title ?? '');
        setOrganiser(extracted.organiser ?? '');
        if (extracted.city) {
          setCity(extracted.city);
          setProvince(extracted.province || getProvinceForCity(extracted.city));
        } else if (extracted.province) {
          setProvince(extracted.province);
          const first = getCitiesForProvince(extracted.province)[0];
          if (first) setCity(first.name);
        }
        setVenue(extracted.venue ?? '');
        setArea(extracted.area ?? '');
        setDate(extracted.date ?? '');
        setTime(extracted.time ?? '');
        setRegistrationDeadline(extracted.registrationDeadline ?? '');
        setPrizes(extracted.prizes ?? '');
        setRulesText((extracted.rules || []).join('\n'));
        if (extracted.skillLevel) setSkillLevel(extracted.skillLevel);
        if (extracted.womenOnly !== null) setWomenOnly(extracted.womenOnly);
        if (extracted.notes) setDescription(extracted.notes);
        if (extracted.sports.length > 0) {
          setEventSports(
            extracted.sports.map((s) => ({
              sport: s.sport,
              format: s.format ?? '',
              minFee: s.minFee !== null ? String(s.minFee) : '',
              maxFee: s.maxFee !== null ? String(s.maxFee) : '',
              feeBasis: s.feeBasis ?? 'per player',
              spotsLeft: s.spotsLeft !== null ? String(s.spotsLeft) : '',
            }))
          );
        }
      } else {
        setTitle(extracted.title ?? '');
        setAcademy(extracted.academy ?? '');
        setCoachName(extracted.coachName ?? '');
        setCoachExperience(extracted.coachExperience ?? '');
        if (extracted.city) {
          setCity(extracted.city);
          setProvince(extracted.province || getProvinceForCity(extracted.city));
        } else if (extracted.province) {
          setProvince(extracted.province);
          const first = getCitiesForProvince(extracted.province)[0];
          if (first) setCity(first.name);
        }
        setVenue(extracted.venue ?? '');
        setArea(extracted.area ?? '');
        setAgeGroup(extracted.ageGroup ?? '');
        setTimeRange(extracted.timeRange ?? '');
        if (extracted.days.length > 0) setDays(extracted.days);
        if (extracted.skillLevel) setSkillLevel(extracted.skillLevel);
        if (extracted.womenOnly !== null) setWomenOnly(extracted.womenOnly);
        setFacilitiesText((extracted.facilities || []).join(', '));
        setDrillsText((extracted.drillsCovered || []).join(', '));
        if (extracted.notes) setDescription(extracted.notes);
        if (extracted.sports.length > 0) {
          setTrainingSports(
            extracted.sports.map((s) => ({
              sport: s.sport,
              costPerSession: s.costPerSession !== null ? String(s.costPerSession) : '',
              monthlyPrice: s.monthlyPrice !== null ? String(s.monthlyPrice) : '',
              registrationFee: s.registrationFee !== null ? String(s.registrationFee) : '',
              sessionsPerMonth: s.sessionsPerMonth !== null ? String(s.sessionsPerMonth) : '8',
              batchSpotsLeft: s.batchSpotsLeft !== null ? String(s.batchSpotsLeft) : '4',
            }))
          );
        }
      }
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'Could not extract details.'
      );
    } finally {
      setExtracting(false);
    }
  };

  const toggleDay = (d: string) => {
    setDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPublishError(null);
    if (!user) {
      onRequireAuth();
      return;
    }

    if (!venue.trim() || !city) {
      setPublishError('Please provide the venue, province, and city.');
      return;
    }

    setPublishing(true);
    try {
      if (kind === 'event') {
        if (!date || !time) {
          setPublishError('Date and start time are required for events.');
          setPublishing(false);
          return;
        }
        const emailToUse = (applicantEmail || user.email || '').trim();
        if (!emailToUse || !emailToUse.includes('@')) {
          setPublishError('Enter a valid Gmail address to receive your verification code.');
          setPublishing(false);
          return;
        }
        const res = await api.submitEventApplication({
          applicantEmail: emailToUse,
          title,
          organiser: organiser || user.name,
          province,
          city,
          venue,
          area: area.trim() || 'Main City',
          date,
          time,
          registrationDeadline,
          prizes,
          rules: rulesText
            .split('\n')
            .map((r) => r.trim())
            .filter(Boolean),
          skillLevel,
          womenOnly,
          description,
          sports: eventSports.map((s) => ({
            sport: s.sport,
            format: s.format || 'Open',
            minFee: s.minFee.trim() === '' ? null : Number(s.minFee),
            maxFee: s.maxFee.trim() === '' ? null : Number(s.maxFee),
            feeBasis: s.feeBasis,
            spotsLeft: Number(s.spotsLeft) || 1,
          })),
        });
        setPendingApp(res.application);
        setCodeInput('');
        setVerifyError(null);
        onApplicationSubmitted(res.application);
        onToast(
          res.emailSent
            ? 'Verification code sent to your Gmail'
            : 'Application created — verify code via Admin Panel'
        );
      } else {
        const res = await api.createTraining({
          title,
          academy: academy || user.name,
          coachName: coachName || user.name,
          coachExperience,
          province,
          city,
          venue,
          area: area.trim() || 'Main City',
          ageGroup: ageGroup || 'All ages',
          skillLevel,
          days,
          timeRange: timeRange || 'TBD',
          womenOnly,
          facilities: facilitiesText
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          drillsCovered: drillsText
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          description,
          sports: trainingSports.map((s) => ({
            sport: s.sport,
            costPerSession: s.costPerSession.trim() === '' ? null : Number(s.costPerSession),
            monthlyPrice: s.monthlyPrice.trim() === '' ? null : Number(s.monthlyPrice),
            registrationFee: s.registrationFee.trim() === '' ? null : Number(s.registrationFee),
            sessionsPerMonth: Number(s.sessionsPerMonth) || 8,
            batchSpotsLeft: Number(s.batchSpotsLeft) || 4,
          })),
        });
        onTrainingCreated(res.training);
      }
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Could not submit.');
    } finally {
      setPublishing(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!pendingApp) return;
    setVerifyError(null);
    setVerifyingCode(true);
    try {
      const res = await api.verifyApplicationCode(pendingApp.id, codeInput.trim());
      setPendingApp(res.application);
      onApplicationUpdated(res.application);
      onToast('Code verified! Sent to admin approval queue');
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleResendCode = async () => {
    if (!pendingApp) return;
    setVerifyError(null);
    setResendingCode(true);
    try {
      const res = await api.resendApplicationCode(pendingApp.id);
      setPendingApp(res.application);
      onToast(
        res.emailSent ? 'Fresh 6-digit code sent' : 'Fresh code generated in system'
      );
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Could not resend code.');
    } finally {
      setResendingCode(false);
    }
  };

  if (pendingApp) {
    return (
      <div className="max-w-xl mx-auto px-4 md:px-6 pt-8 pb-16 space-y-6">
        <div className="rounded-3xl border border-[#24362F] bg-[#121917] p-6 md:p-8 space-y-5">
          {pendingApp.emailVerified ? (
            <>
              <div className="w-12 h-12 rounded-2xl bg-[#00E58F]/15 border border-[#00E58F]/40 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-[#00E58F]" />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl font-extrabold text-[#F2F6F4]">
                  Application sent for Admin approval
                </h1>
                <p className="text-sm text-[#A5B4AE] leading-relaxed">
                  Your Gmail code matched for <strong>{pendingApp.eventDraft.title}</strong> ({pendingApp.eventDraft.city}, {pendingApp.eventDraft.province}). An admin will review and approve it with their credentials before it goes live across Pakistan.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="min-h-[48px] px-5 rounded-2xl bg-[#FFB020] text-[#261702] font-extrabold text-sm cursor-pointer"
                >
                  Open Admin Panel
                </button>
                <button
                  type="button"
                  onClick={() => setPendingApp(null)}
                  className="min-h-[48px] px-5 rounded-2xl bg-[#1A2521] border border-[#2B3D36] text-[#F2F6F4] font-bold text-sm cursor-pointer"
                >
                  Submit another event
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#00D4FF]">
                  Step 2 of 2 · Verify Code
                </p>
                <h1 className="font-display text-2xl font-extrabold text-[#F2F6F4]">
                  Enter your 6-digit verification code
                </h1>
                <p className="text-sm text-[#A5B4AE] leading-relaxed">
                  Application for <strong>{pendingApp.eventDraft.title}</strong> ({pendingApp.eventDraft.city}, {pendingApp.eventDraft.province}) · Gmail: <strong>{pendingApp.applicantEmailMasked}</strong>
                </p>
              </div>

              {pendingApp.emailDeliveryMode === 'smtp_sent' ? (
                <div className="rounded-2xl border border-[#00E58F]/35 bg-[#00E58F]/[0.08] p-3.5 text-xs text-[#C7F6E3]">
                  A random 6-digit code was sent from the system to your Gmail inbox. Check Spam/Promotions if you don&apos;t see it within a minute.
                </div>
              ) : (
                <div className="rounded-2xl border border-[#FFB020]/35 bg-[#FFB020]/[0.08] p-3.5 text-xs text-[#FFE5AE] leading-relaxed">
                  A random 6-digit code was generated and hashed in the system. System Gmail SMTP is not configured in Settings → Secrets yet, so an admin can inspect the code inside the <strong>Admin Approval Panel</strong> or approve directly.
                </div>
              )}

              <div className="space-y-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full min-h-[58px] px-4 rounded-2xl bg-[#090D0C] border border-[#2B3D36] text-center font-display text-2xl font-extrabold tracking-[0.4em] text-[#00E58F] focus:outline-none focus:border-[#00E58F]"
                />
                {verifyError && (
                  <p className="text-sm font-semibold text-[#FF5C8A]">{verifyError}</p>
                )}
                <button
                  type="button"
                  disabled={verifyingCode || codeInput.length !== 6}
                  onClick={() => void handleVerifyCode()}
                  className="w-full min-h-[52px] rounded-2xl bg-[#00E58F] text-[#052217] font-extrabold text-sm hover:brightness-105 disabled:opacity-50 cursor-pointer"
                >
                  {verifyingCode ? 'Matching code...' : 'Verify Code & Send to Admin'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1E2B26] text-xs">
                <button
                  type="button"
                  disabled={resendingCode}
                  onClick={() => void handleResendCode()}
                  className="font-bold text-[#00D4FF] hover:underline cursor-pointer disabled:opacity-50"
                >
                  {resendingCode ? 'Sending...' : 'Resend random code'}
                </button>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="font-bold text-[#FFB020] hover:underline cursor-pointer"
                >
                  Open Admin Panel
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 pt-5 md:pt-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-2">
          <h1 className="font-display text-3xl md:text-4xl font-extrabold text-[#F2F6F4]">
            {kind === 'event' ? 'Apply to Post Event' : 'Create Training'}
          </h1>
          <p className="text-sm text-[#8F9E98]">
            {kind === 'event'
              ? 'Submit events anywhere in Pakistan. You will verify a random 6-digit code in Gmail, then an admin approves before it goes live.'
              : 'Paste a WhatsApp invite (English / Roman Urdu) or upload a poster. Missing prices stay unconfirmed — never guessed.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAdmin}
          className="min-h-[42px] px-4 rounded-xl bg-[#1A2421] border border-[#FFB020]/40 text-[#FFB020] text-xs font-extrabold whitespace-nowrap shrink-0 hover:bg-[#222D28] cursor-pointer"
        >
          Admin Approval Panel
        </button>
      </div>

      {/* Mode Switch: Event vs Training */}
      <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#121917] border border-[#22302B]">
        {(['event', 'training'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setKind(k);
              setQuestions([]);
              setHasExtracted(false);
              setExtractError(null);
            }}
            className={`min-h-[48px] rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
              kind === k
                ? k === 'event'
                  ? 'bg-[#00E58F] text-[#052217]'
                  : 'bg-[#00D4FF] text-[#032028]'
                : 'text-[#8F9E98] hover:text-[#F2F6F4]'
            }`}
          >
            {k === 'event' ? 'Event / Tournament' : 'Training / Academy'}
          </button>
        ))}
      </div>

      {/* AI Extractor Card (WhatsApp + Poster) */}
      <section className="rounded-3xl bg-[#121917] border border-[#22302B] p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#F2F6F4]">
            <MessageSquareText className="w-4 h-4 text-[#00E58F]" />
            <span>WhatsApp message or poster image</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(SAMPLE_MESSAGES[kind])}
            className="min-h-[34px] px-3 rounded-lg bg-[#1B2723] text-xs font-semibold text-[#00E58F] cursor-pointer"
          >
            Load sample text
          </button>
        </div>

        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            kind === 'event'
              ? 'Paste WhatsApp invite in English or Roman Urdu...'
              : 'Paste academy message with fees, days, and coach info...'
          }
          className="w-full p-4 rounded-2xl border border-[#263530] bg-[#0B100F] text-sm text-[#F2F6F4] placeholder:text-[#5F706A] focus:outline-none focus:ring-2 focus:ring-[#00E58F]"
        />

        {/* Poster Upload */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-[48px] px-4 rounded-xl bg-[#0B100F] border border-dashed border-[#364B43] text-sm font-bold text-[#D6E0DC] inline-flex items-center justify-center gap-2 hover:border-[#00D4FF] cursor-pointer"
          >
            <ImagePlus className="w-4 h-4 text-[#00D4FF]" />
            <span>{posterPreview ? 'Change poster image' : 'Upload poster image'}</span>
          </button>
          {posterPreview && (
            <div className="flex items-center gap-3">
              <img
                src={posterPreview}
                alt="Uploaded poster preview"
                className="w-14 h-14 rounded-xl object-cover border border-[#2A3B35]"
              />
              <button
                type="button"
                onClick={clearPoster}
                className="text-xs font-bold text-[#FF5C8A] hover:underline cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        {extractError && (
          <div className="p-3.5 rounded-xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/40 text-[#FF8AAB] text-sm">
            {extractError}
          </div>
        )}

        <button
          type="button"
          onClick={handleExtract}
          disabled={extracting}
          className="w-full min-h-[52px] rounded-2xl bg-[#F2F6F4] text-[#090D0C] font-extrabold text-sm inline-flex items-center justify-center gap-2 hover:brightness-95 cursor-pointer disabled:opacity-60"
        >
          {extracting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Reading with AI...</span>
            </>
          ) : (
            <span>Extract into editable form</span>
          )}
        </button>
      </section>

      {/* Missing Details Callout */}
      {hasExtracted && questions.length > 0 && (
        <section className="rounded-3xl bg-[#241B0B] border border-[#FFB020]/50 p-5 space-y-2">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#FFB020] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#FFD27D]">
                Missing details — nothing was guessed
              </h3>
              <p className="text-xs text-[#DFC492] mt-0.5">
                Source: {detectedSource}. Unstated fees remain blank (&quot;Fee not confirmed&quot;) unless you enter them.
              </p>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-[#FBE9C4]">
                {questions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {hasExtracted && questions.length === 0 && (
        <div className="rounded-2xl bg-[#00E58F]/12 border border-[#00E58F]/40 p-4 flex items-center gap-2.5 text-sm font-medium text-[#00E58F]">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>Extracted cleanly from {detectedSource}. Review below and publish.</span>
        </div>
      )}

      {/* Editable Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-[#121917] border border-[#22302B] p-5 md:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputBlock label={kind === 'event' ? 'Event title' : 'Program title'}>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === 'event' ? 'e.g. Margalla Night Cup' : 'e.g. Youth Turf Batch'}
              className={fieldCls}
            />
          </InputBlock>
          <InputBlock label={kind === 'event' ? 'Organiser' : 'Academy name'}>
            <input
              type="text"
              value={kind === 'event' ? organiser : academy}
              onChange={(e) =>
                kind === 'event' ? setOrganiser(e.target.value) : setAcademy(e.target.value)
              }
              placeholder={kind === 'event' ? 'Organiser name' : 'Academy name'}
              className={fieldCls}
            />
          </InputBlock>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputBlock label="Province *">
            <select
              value={province}
              onChange={(e) => {
                const nextProv = e.target.value;
                setProvince(nextProv);
                const nextCity = getCitiesForProvince(nextProv)[0]?.name || 'Islamabad';
                setCity(nextCity);
                setArea(getAreasForCity(nextCity)[0] || '');
              }}
              className={fieldCls}
            >
              {PAKISTAN_PROVINCES.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </InputBlock>

          <InputBlock label="City *">
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setArea(getAreasForCity(e.target.value)[0] || '');
              }}
              className={fieldCls}
            >
              {cityOptions.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </InputBlock>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputBlock label="Venue *">
            <input
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Turf, court, or ground name"
              className={fieldCls}
            />
          </InputBlock>
          <InputBlock label="Area / Sector">
            <input
              type="text"
              list="pk-area-suggestions"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder={areaOptions[0] || 'e.g. Gulberg, Clifton, F-7'}
              className={fieldCls}
            />
            <datalist id="pk-area-suggestions">
              {areaOptions.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </InputBlock>
        </div>

        {kind === 'event' && (
          <InputBlock label="Your Gmail address (for 6-digit verification code) *">
            <input
              type="email"
              required
              value={applicantEmail}
              onChange={(e) => setApplicantEmail(e.target.value)}
              placeholder={user?.email || 'yourname@gmail.com'}
              className={fieldCls}
            />
          </InputBlock>
        )}

        {kind === 'event' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <InputBlock label="Date *">
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={fieldCls}
                />
              </InputBlock>
              <InputBlock label="Start time *">
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className={fieldCls}
                />
              </InputBlock>
              <InputBlock label="Skill level">
                <select
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                  className={fieldCls}
                >
                  {SKILL_LEVELS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </InputBlock>
            </div>

            {/* Multi-sport Event Rows */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#00E58F]">
                  Sports included ({eventSports.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setEventSports((prev) => [
                      ...prev,
                      {
                        sport: 'Padel',
                        format: 'Doubles',
                        minFee: '',
                        maxFee: '',
                        feeBasis: 'per player',
                        spotsLeft: '2',
                      },
                    ])
                  }
                  className="text-xs font-bold text-[#00D4FF] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add sport
                </button>
              </div>
              {eventSports.map((row, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#0B100F] border border-[#22302B] p-4 grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end"
                >
                  <select
                    value={row.sport}
                    onChange={(e) =>
                      setEventSports((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, sport: e.target.value as SportType } : x
                        )
                      )
                    }
                    className={miniFieldCls}
                  >
                    {SPORTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Format"
                    value={row.format}
                    onChange={(e) =>
                      setEventSports((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, format: e.target.value } : x))
                      )
                    }
                    className={miniFieldCls}
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Min Rs (blank=TBC)"
                    value={row.minFee}
                    onChange={(e) =>
                      setEventSports((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, minFee: e.target.value } : x))
                      )
                    }
                    className={miniFieldCls}
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max Rs"
                    value={row.maxFee}
                    onChange={(e) =>
                      setEventSports((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, maxFee: e.target.value } : x))
                      )
                    }
                    className={miniFieldCls}
                  />
                  <select
                    value={row.feeBasis}
                    onChange={(e) =>
                      setEventSports((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, feeBasis: e.target.value as FeeBasis } : x
                        )
                      )
                    }
                    className={miniFieldCls}
                  >
                    <option value="per player">Per player</option>
                    <option value="per team">Per team</option>
                  </select>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      placeholder="Spots"
                      value={row.spotsLeft}
                      onChange={(e) =>
                        setEventSports((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, spotsLeft: e.target.value } : x
                          )
                        )
                      }
                      className={miniFieldCls}
                    />
                    {eventSports.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEventSports((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-2 text-[#FF5C8A] cursor-pointer"
                        aria-label="Remove sport"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputBlock label="Registration deadline">
                <input
                  type="text"
                  value={registrationDeadline}
                  onChange={(e) => setRegistrationDeadline(e.target.value)}
                  placeholder="e.g. Tomorrow, 5:00 PM"
                  className={fieldCls}
                />
              </InputBlock>
              <InputBlock label="Prizes">
                <input
                  type="text"
                  value={prizes}
                  onChange={(e) => setPrizes(e.target.value)}
                  placeholder="e.g. Rs 20,000 + trophy"
                  className={fieldCls}
                />
              </InputBlock>
            </div>

            <InputBlock label="Rules (one per line)">
              <textarea
                rows={2}
                value={rulesText}
                onChange={(e) => setRulesText(e.target.value)}
                placeholder="No metal studs&#10;Arrive 15 mins early"
                className="w-full p-3 rounded-xl border border-[#263530] bg-[#0B100F] text-sm text-[#F2F6F4]"
              />
            </InputBlock>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputBlock label="Coach name">
                <input
                  type="text"
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  className={fieldCls}
                />
              </InputBlock>
              <InputBlock label="Coach experience">
                <input
                  type="text"
                  value={coachExperience}
                  onChange={(e) => setCoachExperience(e.target.value)}
                  placeholder="e.g. 8 years, certified coach"
                  className={fieldCls}
                />
              </InputBlock>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <InputBlock label="Age group">
                <input
                  type="text"
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value)}
                  placeholder="e.g. 16+ Adults"
                  className={fieldCls}
                />
              </InputBlock>
              <InputBlock label="Time range">
                <input
                  type="text"
                  value={timeRange}
                  onChange={(e) => setTimeRange(e.target.value)}
                  placeholder="e.g. 6:00 PM – 7:30 PM"
                  className={fieldCls}
                />
              </InputBlock>
              <InputBlock label="Skill level">
                <select
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                  className={fieldCls}
                >
                  {SKILL_LEVELS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </InputBlock>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#A5B4AE] mb-2">
                Days
              </span>
              <div className="flex flex-wrap gap-2">
                {DAYS_OF_WEEK.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      days.includes(d)
                        ? 'bg-[#00D4FF] text-[#032028] border-[#00D4FF]'
                        : 'bg-[#0B100F] text-[#9BA9A3] border-[#263530]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* Multi-sport Training Rows */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#00D4FF]">
                  Sports & pricing ({trainingSports.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setTrainingSports((prev) => [
                      ...prev,
                      {
                        sport: 'Padel',
                        costPerSession: '',
                        monthlyPrice: '',
                        registrationFee: '',
                        sessionsPerMonth: '8',
                        batchSpotsLeft: '4',
                      },
                    ])
                  }
                  className="text-xs font-bold text-[#00E58F] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add sport
                </button>
              </div>
              {trainingSports.map((row, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#0B100F] border border-[#22302B] p-4 grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end"
                >
                  <select
                    value={row.sport}
                    onChange={(e) =>
                      setTrainingSports((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, sport: e.target.value as SportType } : x
                        )
                      )
                    }
                    className={miniFieldCls}
                  >
                    {SPORTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    placeholder="Per session Rs"
                    value={row.costPerSession}
                    onChange={(e) =>
                      setTrainingSports((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, costPerSession: e.target.value } : x
                        )
                      )
                    }
                    className={miniFieldCls}
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Monthly Rs"
                    value={row.monthlyPrice}
                    onChange={(e) =>
                      setTrainingSports((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, monthlyPrice: e.target.value } : x
                        )
                      )
                    }
                    className={miniFieldCls}
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Reg fee Rs"
                    value={row.registrationFee}
                    onChange={(e) =>
                      setTrainingSports((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, registrationFee: e.target.value } : x
                        )
                      )
                    }
                    className={miniFieldCls}
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Sessions/mo"
                    value={row.sessionsPerMonth}
                    onChange={(e) =>
                      setTrainingSports((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, sessionsPerMonth: e.target.value } : x
                        )
                      )
                    }
                    className={miniFieldCls}
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      placeholder="Spots"
                      value={row.batchSpotsLeft}
                      onChange={(e) =>
                        setTrainingSports((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, batchSpotsLeft: e.target.value } : x
                          )
                        )
                      }
                      className={miniFieldCls}
                    />
                    {trainingSports.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setTrainingSports((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-2 text-[#FF5C8A] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputBlock label="Facilities (comma separated)">
                <input
                  type="text"
                  value={facilitiesText}
                  onChange={(e) => setFacilitiesText(e.target.value)}
                  placeholder="Floodlights, parking, lockers"
                  className={fieldCls}
                />
              </InputBlock>
              <InputBlock label="Drills covered (comma separated)">
                <input
                  type="text"
                  value={drillsText}
                  onChange={(e) => setDrillsText(e.target.value)}
                  placeholder="Footwork, passing, finishing"
                  className={fieldCls}
                />
              </InputBlock>
            </div>
          </>
        )}

        <label className="flex items-center gap-3 min-h-[48px] px-4 rounded-xl bg-[#0B100F] border border-[#22302B] cursor-pointer">
          <input
            type="checkbox"
            checked={womenOnly}
            onChange={(e) => setWomenOnly(e.target.checked)}
            className="w-5 h-5 rounded accent-[#FF5C8A]"
          />
          <span className="text-sm font-semibold text-[#F2F6F4]">
            Women-only {kind}
          </span>
        </label>

        {publishError && (
          <div className="p-3.5 rounded-xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/40 text-[#FF8AAB] text-sm">
            {publishError}
          </div>
        )}

        <button
          type="submit"
          disabled={publishing}
          className="w-full min-h-[54px] rounded-2xl bg-[#00E58F] text-[#052217] font-extrabold text-base hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
        >
          {publishing
            ? 'Submitting...'
            : user
              ? kind === 'event'
                ? 'Apply & Send Verification Code'
                : 'Publish Training Program'
              : 'Sign in to submit'}
        </button>
      </form>
    </div>
  );
}

const fieldCls =
  'w-full min-h-[46px] px-3.5 rounded-xl border border-[#263530] bg-[#0B100F] text-sm text-[#F2F6F4] focus:outline-none focus:ring-2 focus:ring-[#00E58F]';
const miniFieldCls =
  'w-full min-h-[42px] px-2.5 rounded-lg border border-[#263530] bg-[#121917] text-xs text-[#F2F6F4]';

function InputBlock({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#A5B4AE] mb-1.5">
        {label}
      </label>
      {children}
    </div>
  );
}
