import { useEffect, useState } from 'react';
import { type Factor } from '@supabase/supabase-js';
import { Bell, Check, Lock, LogOut, Palette, Shield, ShieldCheck, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button, Card, Pill, Skeleton } from '../components/ui/Primitives';
import { useToast } from '../components/ui/toastContext';
import { useAuth } from '../context/authContextStore';
import {
  enrollTotpFactor,
  getMfaStatus,
  unenrollMfaFactor,
  verifyTotpEnrollment,
} from '../services/supabaseAuthService';
import {
  listNotifications,
  markNotificationRead,
  type NotificationRow,
} from '../services/supabaseDataService';

export function SettingsPage() {
  const { user, refreshAuthState, signOut } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(true);
  const [notifyHints, setNotifyHints] = useState(true);
  const [publicProfile, setPublicProfile] = useState(false);

  // Two-Factor Authentication (TOTP MFA) state
  const [mfaFactors, setMfaFactors] = useState<Factor[]>([]);
  const [mfaAal, setMfaAal] = useState<string | null>(null);
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    getMfaStatus()
      .then((res) => {
        setMfaFactors(res.verifiedTotpFactors);
        setMfaAal(res.currentLevel);
      })
      .catch(() => {
        setMfaFactors([]);
      });
  }, [user]);

  const handleStartEnrollMfa = async () => {
    if (mfaBusy) return;
    setMfaBusy(true);
    try {
      const res = await enrollTotpFactor('QBridge Authenticator');
      if (!res.ok || !res.factorId || !res.qrCode || !res.secret) {
        pushToast({ title: '2FA enrollment error', description: res.message, tone: 'error' });
        return;
      }
      setEnrollData({
        factorId: res.factorId,
        qrCode: res.qrCode,
        secret: res.secret,
      });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleConfirmEnrollMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollData || mfaBusy) return;
    setMfaBusy(true);
    try {
      const res = await verifyTotpEnrollment(enrollData.factorId, mfaCode);
      if (!res.ok) {
        pushToast({ title: 'Invalid 2FA code', description: res.message, tone: 'error' });
        return;
      }
      setEnrollData(null);
      setMfaCode('');
      await refreshAuthState();
      const updated = await getMfaStatus();
      setMfaFactors(updated.verifiedTotpFactors);
      setMfaAal(updated.currentLevel);
      pushToast({ title: 'Two-factor authentication enabled', tone: 'success' });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleUnenrollMfa = async (factorId: string) => {
    if (mfaBusy) return;
    setMfaBusy(true);
    try {
      const res = await unenrollMfaFactor(factorId);
      if (!res.ok) {
        pushToast({ title: 'Unable to disable 2FA', description: res.message, tone: 'error' });
        return;
      }
      await refreshAuthState();
      const updated = await getMfaStatus();
      setMfaFactors(updated.verifiedTotpFactors);
      setMfaAal(updated.currentLevel);
      pushToast({ title: '2FA factor removed', tone: 'info' });
    } finally {
      setMfaBusy(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    try {
      const saved = window.localStorage.getItem(`qbridge:prefs:${user.id}`);
      if (saved) {
        const parsed = JSON.parse(saved) as { notifyHints?: boolean; publicProfile?: boolean };
        if (typeof parsed.notifyHints === 'boolean') setNotifyHints(parsed.notifyHints);
        if (typeof parsed.publicProfile === 'boolean') setPublicProfile(parsed.publicProfile);
      }
    } catch {
      // Ignore storage read errors
    }
    setLoadingNotifs(true);
    listNotifications(user.id)
      .then((rows) => setNotifications(rows))
      .catch(() => setNotifications([]))
      .finally(() => setLoadingNotifs(false));
  }, [user]);

  const handleSavePreferences = () => {
    if (user) {
      try {
        window.localStorage.setItem(
          `qbridge:prefs:${user.id}`,
          JSON.stringify({ notifyHints, publicProfile }),
        );
      } catch {
        // Ignore storage write errors
      }
    }
    pushToast({ title: 'Preferences saved', tone: 'success' });
  };

  const handleMarkRead = async (id: string) => {
    if (!user) return;
    try {
      await markNotificationRead(user.id, id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)),
      );
    } catch (err) {
      pushToast({
        title: 'Unable to update notification',
        description: err instanceof Error ? err.message : 'Request failed',
        tone: 'error',
      });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    pushToast({ title: 'Signed out', tone: 'info' });
    navigate('/sign-in', { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <Pill tone="cyan">Account &amp; Preferences</Pill>
        <h1 className="text-3xl sm:text-4xl text-white">Settings</h1>
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
          <h2 className="text-xl text-white">Notifications</h2>
        </div>

        <label className="flex items-center justify-between gap-4 text-sm text-[#C6C5D5] cursor-pointer">
          <span>In-app diagnosis &amp; challenge reminders</span>
          <input
            type="checkbox"
            checked={notifyHints}
            onChange={(e) => setNotifyHints(e.target.checked)}
            className="h-4 w-4 accent-[#00D2FF]"
          />
        </label>

        {loadingNotifs ? (
          <Skeleton className="h-16 w-full" />
        ) : notifications.length === 0 ? (
          <p className="text-xs text-[#A1A1AA]">No notifications in your inbox.</p>
        ) : (
          <div className="space-y-2 pt-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-white/10 bg-[#09090B] p-3 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-white">{n.title}</div>
                  <div className="text-[#A1A1AA]">{n.message}</div>
                </div>
                {!n.read_at ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleMarkRead(n.id)}
                  >
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Mark read
                  </Button>
                ) : (
                  <Pill tone="neutral" className="text-[10px]">
                    Read
                  </Pill>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
          <h2 className="text-xl text-white">Privacy &amp; Security</h2>
        </div>
        <label className="flex items-center justify-between gap-4 text-sm text-[#C6C5D5] cursor-pointer">
          <span>Allow public visibility on shared challenge projects</span>
          <input
            type="checkbox"
            checked={publicProfile}
            onChange={(e) => setPublicProfile(e.target.checked)}
            className="h-4 w-4 accent-[#00D2FF]"
          />
        </label>
        <p className="text-xs text-[#A1A1AA]">
          All user tables are protected by PostgreSQL Row-Level Security (RLS) bound to your
          authenticated user ID.
        </p>
      </Card>

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
            <h2 className="text-xl text-white">Two-Factor Authentication (2FA)</h2>
          </div>
          <Pill tone={mfaFactors.length > 0 ? 'success' : 'neutral'}>
            {mfaFactors.length > 0 ? `Enabled (${mfaAal ?? 'aal2'})` : 'Not Enabled'}
          </Pill>
        </div>

        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Protect your QBridge account with a time-based one-time password (TOTP) authenticator
          app. Single-use codes expire every 30 seconds and prevent session replay.
        </p>

        {mfaFactors.length > 0 && (
          <div className="space-y-2">
            {mfaFactors.map((factor) => (
              <div
                key={factor.id}
                className="rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-medium text-white">
                    {factor.friendly_name || 'Authenticator App (TOTP)'}
                  </div>
                  <div className="text-[#A1A1AA] font-mono text-[11px]">
                    Status: {factor.status}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={mfaBusy}
                  onClick={() => void handleUnenrollMfa(factor.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                  Disable
                </Button>
              </div>
            ))}
          </div>
        )}

        {enrollData ? (
          <form onSubmit={(e) => void handleConfirmEnrollMfa(e)} className="space-y-4 border-t border-white/10 pt-4">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <img
                src={enrollData.qrCode}
                alt="Scan QR code with your authenticator app"
                className="h-36 w-36 rounded-xl border border-white/15 bg-white p-2 shrink-0"
              />
              <div className="space-y-2 text-xs">
                <p className="text-[#C6C5D5]">
                  1. Scan this QR code in Google Authenticator, 1Password, or Authy.
                </p>
                <p className="text-[#A1A1AA]">
                  Manual key: <code className="text-[#00D2FF] break-all">{enrollData.secret}</code>
                </p>
                <label className="block space-y-1 pt-1">
                  <span className="text-[#C6C5D5]">2. Enter 6-digit verification code</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-40 rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-sm font-mono tracking-[0.2em] text-white"
                  />
                </label>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={mfaBusy || mfaCode.length !== 6}
              >
                {mfaBusy ? 'Verifying…' : 'Verify & Enable 2FA'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEnrollData(null);
                  setMfaCode('');
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled={mfaBusy}
            onClick={() => void handleStartEnrollMfa()}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
            {mfaFactors.length > 0 ? 'Add Another Authenticator' : 'Enable Two-Factor Auth (TOTP)'}
          </Button>
        )}
      </Card>

      <Card className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
          <h2 className="text-xl text-white">Appearance</h2>
        </div>
        <p className="text-xs text-[#A1A1AA]">
          Dark-first developer palette (<code>#000000</code> / <code>#09090B</code> /{' '}
          <code>#1A1B22</code>) with <code>prefers-reduced-motion</code> support enabled
          automatically.
        </p>
      </Card>

      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-amber-300" aria-hidden="true" />
          <h2 className="text-xl text-white">Session &amp; Account</h2>
        </div>
        <div className="text-xs text-[#C6C5D5] space-y-1">
          <div>
            Signed in as: <strong className="text-white">{user?.email}</strong>
          </div>
          <div>
            Email verified:{' '}
            <strong className="text-emerald-300">
              {user?.email_confirmed_at ? 'Confirmed' : 'Pending'}
            </strong>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            variant="primary"
            onClick={handleSavePreferences}
          >
            Save Preferences
          </Button>
          <Button variant="secondary" onClick={() => void handleSignOut()}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </Card>
    </div>
  );
}
