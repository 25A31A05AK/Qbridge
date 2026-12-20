import React, { useEffect, useState } from 'react';
import { Atom, MailCheck } from 'lucide-react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../../context/authContextStore';
import { resendVerificationEmail } from '../../services/supabaseAuthService';
import { Button, Card, Pill, Skeleton } from '../ui/Primitives';
import { useToast } from '../ui/toastContext';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isEmailConfirmed, requiresMfa, signOut } = useAuth();
  const location = useLocation();
  const { pushToast } = useToast();
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  if (isLoading) {
    return (
      <div
        className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8"
        aria-busy="true"
        aria-label="Restoring session"
      >
        <Card className="p-8 max-w-lg mx-auto space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#00D2FF]/40 bg-[#00D2FF]/10 text-[#00D2FF]">
              <Atom className="h-4 w-4 animate-spin" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">Verifying QBridge Session</p>
              <p className="text-xs text-[#A1A1AA]">Checking authentication status…</p>
            </div>
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </Card>
      </div>
    );
  }

  if (!user) {
    const redirectTo = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`}
        replace
      />
    );
  }

  if (!isEmailConfirmed) {
    const handleResend = async () => {
      if (!user.email || cooldown > 0 || sending) return;
      setSending(true);
      const res = await resendVerificationEmail(user.email);
      setSending(false);
      if (res.ok) {
        setCooldown(60);
        pushToast({ title: 'Verification email requested', description: res.message, tone: 'success' });
      } else {
        pushToast({ title: 'Unable to resend', description: res.message, tone: 'error' });
      }
    };

    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Card className="p-7 text-center space-y-4 border-[#00D2FF]/35">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#00D2FF]/40 bg-[#00D2FF]/10 text-[#00D2FF]">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <Pill tone="warning">Email Verification Required</Pill>
          <h1 className="text-2xl text-white">Confirm Your Email Address</h1>
          <p className="text-xs text-[#C6C5D5] leading-relaxed">
            Your account ({user.email}) must be verified via the confirmation link sent to your
            inbox before accessing saved progress, projects, or settings.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="primary"
              onClick={handleResend}
              disabled={sending || cooldown > 0}
            >
              {cooldown > 0
                ? `Resend Email (${cooldown}s)`
                : sending
                  ? 'Sending…'
                  : 'Resend Verification Email'}
            </Button>
            <Button variant="secondary" onClick={() => void signOut()}>
              Sign Out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (requiresMfa) {
    const redirectTo = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/sign-in?mfa=required&redirectTo=${encodeURIComponent(redirectTo)}`}
        replace
      />
    );
  }

  return <>{children}</>;
}
