import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  MailCheck,
  MapPin,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { api, setAdminToken } from '../api';
import { getProvinceShort } from '../pakistan';
import {
  formatEventDate,
  formatFeeRange,
  formatTime12h,
  type AdminStatus,
  type EventApplicationView,
  type SportEvent,
} from '../types';

interface AdminPanelSheetProps {
  open: boolean;
  onClose: () => void;
  onEventApproved: (event: SportEvent) => void;
  onToast: (message: string) => void;
}

export function AdminPanelSheet({
  open,
  onClose,
  onEventApproved,
  onToast,
}: AdminPanelSheetProps) {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [applications, setApplications] = useState<EventApplicationView[]>([]);
  const [appsBusy, setAppsBusy] = useState(false);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setAppsBusy(true);
    try {
      const res = await api.getAdminApplications();
      setApplications(res.applications);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not load applications.');
    } finally {
      setAppsBusy(false);
    }
  }, [onToast]);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const st = await api.getAdminStatus();
      setStatus(st);
      if (st.authenticated) {
        await loadApplications();
      }
    } catch {
      // Keep UI usable
    } finally {
      setLoading(false);
    }
  }, [loadApplications]);

  useEffect(() => {
    if (open) {
      void loadStatus();
    }
  }, [open, loadStatus]);

  if (!open) return null;

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (status && !status.configured && !status.envManaged) {
        const res = await api.setupAdmin(email.trim(), passcode);
        setAdminToken(res.adminToken);
        setStatus({
          configured: true,
          envManaged: false,
          smtpConfigured: res.smtpConfigured,
          authenticated: true,
          email: res.email,
        });
        onToast('Admin credentials created');
      } else {
        const res = await api.adminLogin(email.trim(), passcode);
        setAdminToken(res.adminToken);
        setStatus((prev) => ({
          configured: true,
          envManaged: prev?.envManaged || false,
          smtpConfigured: res.smtpConfigured,
          authenticated: true,
          email: res.email,
        }));
        onToast('Signed in as Admin');
      }
      setPasscode('');
      await loadApplications();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.adminLogout();
    } catch {
      // Clear local admin token anyway
    }
    setAdminToken(null);
    setApplications([]);
    setStatus((prev) => (prev ? { ...prev, authenticated: false, email: null } : null));
    onToast('Admin signed out');
  };

  const handleApprove = async (appItem: EventApplicationView) => {
    setActionBusyId(appItem.id);
    try {
      const res = await api.approveApplication(appItem.id);
      setApplications((prev) =>
        prev.map((a) => (a.id === appItem.id ? res.application : a))
      );
      onEventApproved(res.event);
      onToast(`Approved "${res.event.title}"`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not approve event.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectConfirm = async (appId: string) => {
    setActionBusyId(appId);
    try {
      const res = await api.rejectApplication(
        appId,
        rejectNote.trim() || 'Please add clearer venue, time, and fee details.'
      );
      setApplications((prev) => prev.map((a) => (a.id === appId ? res.application : a)));
      setRejectId(null);
      setRejectNote('');
      onToast('Application marked rejected');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not reject application.');
    } finally {
      setActionBusyId(null);
    }
  };

  const pendingApprovalCount = applications.filter((a) => a.status === 'pending_approval').length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Event Approval Panel"
    >
      <div className="w-full max-w-3xl max-h-[92vh] rounded-t-3xl md:rounded-3xl bg-[#0E1513] border border-[#24362F] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1E2B26] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FFB020]/15 border border-[#FFB020]/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#FFB020]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-[#F2F6F4] truncate">
                Admin Event Approval
              </h2>
              <p className="text-xs text-[#8F9E98] truncate">
                {status?.authenticated
                  ? `${status.email} · ${pendingApprovalCount} awaiting review`
                  : 'Specific admin credentials required'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {status?.authenticated && (
              <>
                <button
                  type="button"
                  onClick={() => void loadApplications()}
                  className="p-2 rounded-xl bg-[#16211E] border border-[#253630] text-[#CBD6D2] hover:text-[#00E58F] cursor-pointer"
                  aria-label="Refresh applications"
                >
                  <RefreshCw className={`w-4 h-4 ${appsBusy ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="min-h-[36px] px-3 rounded-xl bg-[#16211E] border border-[#253630] text-[#B8C5C0] hover:text-[#FF5C8A] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Out
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#16211E] text-[#9EB0A8] hover:text-[#F2F6F4] cursor-pointer"
              aria-label="Close admin panel"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <p className="text-sm text-[#8F9E98] text-center py-10">Checking admin status...</p>
          ) : !status?.authenticated ? (
            <form onSubmit={handleAuthSubmit} className="max-w-md mx-auto space-y-4 py-4">
              <div className="rounded-2xl border border-[#2A3B34] bg-[#131C19] p-4 space-y-1.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#FFB020] flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" />
                  {status && !status.configured && !status.envManaged
                    ? 'First-Time Admin Setup'
                    : 'Admin Sign-In'}
                </p>
                <p className="text-xs text-[#9FB0A9] leading-relaxed">
                  {status && !status.configured && !status.envManaged
                    ? 'No admin passcode is set yet. Create your dedicated admin email and passcode once — it is hashed securely on the server and locks setup afterward.'
                    : 'Enter your dedicated admin email and passcode to review and approve pending Pakistan events.'}
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
                  Admin Email
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#090D0C] border border-[#263831] text-[#F2F6F4] text-sm focus:outline-none focus:border-[#FFB020]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#9FB0A9]">
                  Admin Passcode
                </span>
                <input
                  type="password"
                  required
                  minLength={status && !status.configured ? 8 : 1}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder={status && !status.configured ? 'Minimum 8 characters' : 'Enter admin passcode'}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#090D0C] border border-[#263831] text-[#F2F6F4] text-sm focus:outline-none focus:border-[#FFB020]"
                />
              </label>

              {authError && (
                <p className="text-sm font-semibold text-[#FF5C8A]">{authError}</p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full min-h-[52px] rounded-2xl bg-[#FFB020] text-[#261702] font-extrabold text-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                {authBusy
                  ? 'Checking...'
                  : status && !status.configured && !status.envManaged
                    ? 'Claim Admin Access'
                    : 'Sign in as Admin'}
              </button>

              <p className="text-[11px] text-[#7E8E88] flex items-center justify-center gap-1.5">
                <Lock className="w-3 h-3 text-[#00E58F]" />
                You can also set ADMIN_EMAIL and ADMIN_PASSCODE in Settings → Secrets.
              </p>
            </form>
          ) : (
            <div className="space-y-4">
              {!status.smtpConfigured && (
                <div className="rounded-2xl border border-[#00D4FF]/35 bg-[#00D4FF]/[0.08] p-3.5 text-xs text-[#CBE9F2] leading-relaxed">
                  <strong>System email not configured yet:</strong> To deliver random 6-digit
                  codes directly to applicants&apos; Gmail inboxes, add{' '}
                  <code>SMTP_USER</code> and <code>SMTP_PASS</code> (a dedicated Gmail App
                  Password) in Settings → Secrets. Until then, pending verification codes
                  appear strictly here for admins only.
                </div>
              )}

              {applications.length === 0 ? (
                <div className="rounded-2xl border border-[#1E2B26] bg-[#131C19] p-8 text-center text-sm text-[#8F9E98]">
                  No event applications in the queue right now.
                </div>
              ) : (
                applications.map((item) => {
                  const d = item.eventDraft;
                  const minFees = d.sports
                    .map((s) => s.minFee)
                    .filter((v): v is number => v !== null);
                  const maxFees = d.sports
                    .map((s) => s.maxFee)
                    .filter((v): v is number => v !== null);
                  const minF = minFees.length ? Math.min(...minFees) : null;
                  const maxF = maxFees.length ? Math.max(...maxFees) : minF;

                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-[#24362F] bg-[#131C19] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                                item.status === 'pending_approval'
                                  ? 'bg-[#FFB020]/20 text-[#FFB020]'
                                  : item.status === 'pending_verification'
                                    ? 'bg-[#00D4FF]/20 text-[#00D4FF]'
                                    : item.status === 'approved'
                                      ? 'bg-[#00E58F]/20 text-[#00E58F]'
                                      : 'bg-[#FF5C8A]/20 text-[#FF5C8A]'
                              }`}
                            >
                              {item.status.replace('_', ' ')}
                            </span>
                            {item.emailVerified && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00E58F]">
                                <MailCheck className="w-3.5 h-3.5" />
                                Gmail verified
                              </span>
                            )}
                            {item.isSample && (
                              <span className="text-[10px] font-bold text-[#8F9E98] px-2 py-0.5 rounded bg-[#1B2622]">
                                Sample
                              </span>
                            )}
                          </div>
                          <h3 className="font-display font-extrabold text-base text-[#F2F6F4]">
                            {d.title}
                          </h3>
                          <p className="text-xs text-[#9EB0A8] flex items-center gap-1 flex-wrap">
                            <MapPin className="w-3.5 h-3.5 text-[#00E58F]" />
                            {d.venue}, {d.area} ·{' '}
                            <strong className="text-[#E6EFEA]">
                              {d.city}, {getProvinceShort(d.province)}
                            </strong>
                          </p>
                        </div>

                        <div className="text-right text-xs text-[#9EB0A8] shrink-0">
                          <p className="font-bold text-[#F2F6F4] tabular-nums">
                            {formatFeeRange(minF, maxF)}
                          </p>
                          <p className="mt-0.5">
                            {formatEventDate(d.date)} · {formatTime12h(d.time)}
                          </p>
                        </div>
                      </div>

                      <div className="text-xs text-[#A5B4AE] flex flex-wrap gap-x-4 gap-y-1">
                        <span>Applicant: {item.applicantName}</span>
                        <span>Email: {item.applicantEmailMasked}</span>
                        <span>Sports: {d.sports.map((s) => `${s.sport} (${s.format})`).join(', ')}</span>
                      </div>

                      {!item.emailVerified && item.previewRelayCode && (
                        <div className="rounded-xl border border-[#FFB020]/40 bg-[#FFB020]/10 px-3.5 py-2.5 flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-[#FFE0A3]">
                            Preview relay code (SMTP not configured):
                          </span>
                          <span className="font-display text-lg font-extrabold tracking-[0.22em] text-[#FFB020] tabular-nums">
                            {item.previewRelayCode}
                          </span>
                        </div>
                      )}

                      {item.adminNote && (
                        <p className="text-xs text-[#9FB0A9] italic">
                          Note: {item.adminNote}
                        </p>
                      )}

                      {item.status !== 'approved' && item.status !== 'rejected' && (
                        <div className="pt-2 border-t border-[#1E2B26] space-y-2.5">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={actionBusyId === item.id}
                              onClick={() => void handleApprove(item)}
                              className="min-h-[42px] px-4 rounded-xl bg-[#00E58F] text-[#052217] font-extrabold text-xs flex items-center gap-1.5 hover:brightness-105 disabled:opacity-60 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Approve & Publish Live
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === item.id}
                              onClick={() =>
                                setRejectId(rejectId === item.id ? null : item.id)
                              }
                              className="min-h-[42px] px-4 rounded-xl bg-[#1A2622] border border-[#FF5C8A]/40 text-[#FF5C8A] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <XCircle className="w-4 h-4" />
                              Reject
                            </button>
                          </div>

                          {rejectId === item.id && (
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={rejectNote}
                                onChange={(e) => setRejectNote(e.target.value)}
                                placeholder="Short reason for rejecting..."
                                className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#090D0C] border border-[#2C3F38] text-xs text-[#F2F6F4]"
                              />
                              <button
                                type="button"
                                onClick={() => void handleRejectConfirm(item.id)}
                                className="min-h-[40px] px-4 rounded-xl bg-[#FF5C8A] text-[#2B0812] text-xs font-extrabold cursor-pointer"
                              >
                                Confirm Reject
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
