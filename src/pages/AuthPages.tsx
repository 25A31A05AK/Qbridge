import React, { useEffect, useState } from 'react';
import { Atom, Check, Eye, EyeOff, KeyRound, MailCheck, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button, Card, Pill } from '../components/ui/Primitives';
import { useToast } from '../components/ui/toastContext';
import { useAuth } from '../context/authContextStore';
import {
  isValidEmail,
  isValidOtpCode,
  normalizeEmail,
  sanitizeDisplayName,
  validatePasswordStrength,
} from '../lib/authValidation';
import { cn } from '../lib/cn';
import {
  requestRecoveryOtp,
  resendVerificationEmail,
  signInWithSupabase,
  signUpWithSupabase,
  verifyMfaSignIn,
  verifyRecoveryOtpAndUpdatePassword,
} from '../services/supabaseAuthService';

function getSafeRedirectTarget(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/progress';
  }
  return raw;
}

function PasswordRequirements({ password }: { password: string }) {
  const check = validatePasswordStrength(password);
  const items = [
    { ok: check.minLength, label: '12+ characters' },
    { ok: check.hasUpper, label: 'Uppercase' },
    { ok: check.hasLower, label: 'Lowercase' },
    { ok: check.hasNumber, label: 'Number' },
    { ok: check.hasSpecial, label: 'Special character' },
  ];

  return (
    <ul className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]" aria-label="Password requirements">
      {items.map((item) => (
        <li
          key={item.label}
          className={cn(
            'inline-flex items-center gap-1',
            item.ok ? 'text-emerald-300' : 'text-[#A1A1AA]',
          )}
        >
          <Check
            className={cn('h-3 w-3 shrink-0', item.ok ? 'opacity-100' : 'opacity-30')}
            aria-hidden="true"
          />
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function SignInPage() {
  const [searchParams] = useSearchParams();
  const redirectTo = getSafeRedirectTarget(searchParams.get('redirectTo'));
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const {
    isConfigured,
    isAuthenticated,
    requiresMfa,
    mfaFactorId,
    refreshAuthState,
    signOut,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [pendingFactorId, setPendingFactorId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    const authErr = searchParams.get('error');
    const authDesc = searchParams.get('error_description');
    if (authErr || authDesc) {
      setErrorMsg(
        'Your email confirmation link expired or is invalid. Enter your email below and request a new verification link.',
      );
      setNeedsConfirmation(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (requiresMfa && mfaFactorId) {
      setPendingFactorId(mfaFactorId);
    }
  }, [requiresMfa, mfaFactorId]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setNeedsConfirmation(false);

    if (!isValidEmail(email) || !password) {
      setErrorMsg('Email or password is incorrect.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInWithSupabase(email, password);
      if (!result.ok) {
        setErrorMsg(result.message);
        setNeedsConfirmation(Boolean(result.emailNotConfirmed));
        pushToast({ title: 'Sign in failed', description: result.message, tone: 'error' });
        return;
      }

      if (result.requiresEmailConfirmation) {
        pushToast({ title: 'Email confirmation required', description: result.message, tone: 'info' });
        navigate(redirectTo, { replace: true });
        return;
      }

      if (result.requiresMfa && result.mfaFactorId) {
        setPendingFactorId(result.mfaFactorId);
        setPassword('');
        pushToast({
          title: 'Two-factor verification required',
          description: result.message,
          tone: 'info',
        });
        return;
      }

      await refreshAuthState();
      pushToast({ title: 'Welcome back to QBridge', tone: 'success' });
      navigate(redirectTo, { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFactorId || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await verifyMfaSignIn(pendingFactorId, totpCode);
      if (!res.ok) {
        setErrorMsg(res.message);
        pushToast({ title: '2FA verification failed', description: res.message, tone: 'error' });
        return;
      }
      setTotpCode('');
      setPendingFactorId(null);
      await refreshAuthState();
      pushToast({ title: 'Two-factor verification complete', tone: 'success' });
      navigate(redirectTo, { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (resending || resendCooldown > 0 || !isValidEmail(email)) return;
    setResending(true);
    const res = await resendVerificationEmail(email);
    setResending(false);
    if (res.ok) {
      setResendCooldown(60);
      pushToast({ title: 'Verification email sent', description: res.message, tone: 'success' });
    } else {
      pushToast({ title: 'Unable to resend', description: res.message, tone: 'error' });
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Card className="p-7 space-y-6">
        <div className="space-y-2 text-center">
          <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#00D2FF]/40 bg-[#00D2FF]/10 text-[#00D2FF]">
            <Atom className="h-5 w-5" aria-hidden="true" />
          </span>
          <Pill tone="cyan">Supabase Auth</Pill>
          <h1 className="text-3xl text-white">Sign In to QBridge</h1>
          <p className="text-xs text-[#A1A1AA]">
            Sign in with your verified QBridge account to sync progress, saved circuits, and runs.
          </p>
        </div>

        {!isConfigured && (
          <div
            role="status"
            className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
              <code>.env</code> to enable authentication.
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-2"
          >
            <p>{errorMsg}</p>
            {(needsConfirmation || isValidEmail(email)) && (
              <button
                type="button"
                onClick={() => void handleResendConfirmation()}
                disabled={resending || resendCooldown > 0 || !isValidEmail(email)}
                className="font-medium text-[#00D2FF] underline disabled:opacity-50"
              >
                {resendCooldown > 0
                  ? `Resend confirmation email (${resendCooldown}s)`
                  : resending
                    ? 'Sending confirmation…'
                    : 'Resend confirmation email'}
              </button>
            )}
          </div>
        )}

        {pendingFactorId ? (
          <form onSubmit={handleVerifyMfa} className="space-y-4" noValidate>
            <div className="rounded-xl border border-[#00D2FF]/35 bg-[#00D2FF]/10 p-3 text-xs text-[#C6C5D5] flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-[#00D2FF] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Two-factor authentication is enabled on your account. Enter the single-use 6-digit
                code from your authenticator app.
              </span>
            </div>

            <label className="block space-y-1.5 text-xs">
              <span className="text-[#C6C5D5]">Authenticator 6-Digit Code</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm font-mono tracking-[0.25em] text-white placeholder:text-[#A1A1AA]"
              />
            </label>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              size="lg"
              disabled={submitting || totpCode.length !== 6}
            >
              {submitting ? 'Verifying 2FA…' : 'Verify 2FA & Continue'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => {
                setPendingFactorId(null);
                setTotpCode('');
                void signOut();
              }}
            >
              Cancel &amp; Sign Out
            </Button>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <label className="block space-y-1.5 text-xs">
            <span className="text-[#C6C5D5]">Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="learner@example.com"
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
            />
          </label>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="signin-password" className="text-[#C6C5D5]">
                Password
              </label>
              <Link to="/forgot-password" className="text-[#00D2FF] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-white/10 bg-[#09090B] pl-3 pr-10 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            size="lg"
            disabled={submitting}
          >
            {submitting ? 'Signing In…' : 'Sign In'}
          </Button>
        </form>
        )}

        <p className="text-center text-xs text-[#A1A1AA]">
          New to QBridge?{' '}
          <Link to="/sign-up" className="text-[#00D2FF] hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}

export function SignUpPage() {
  const { isConfigured } = useAuth();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  const handleResendSignupEmail = async () => {
    if (resending || resendCooldown > 0 || !submittedEmail) return;
    setResending(true);
    const res = await resendVerificationEmail(submittedEmail);
    setResending(false);
    if (res.ok) {
      setResendCooldown(60);
      pushToast({ title: 'Verification email resent', description: res.message, tone: 'success' });
    } else {
      pushToast({ title: 'Unable to resend', description: res.message, tone: 'error' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    const errors: Record<string, string> = {};
    const safeName = sanitizeDisplayName(fullName);
    const normalized = normalizeEmail(email);
    const pwCheck = validatePasswordStrength(password);

    if (!safeName) {
      errors.fullName = 'Full name is required.';
    }
    if (!isValidEmail(normalized)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!pwCheck.valid && pwCheck.message) {
      errors.password = pwCheck.message;
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptTerms) {
      errors.acceptTerms = 'You must accept the QBridge terms to create an account.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await signUpWithSupabase({
        fullName: safeName,
        email: normalized,
        password,
      });

      if (!res.ok) {
        setSubmitError(res.message);
        pushToast({ title: 'Sign up error', description: res.message, tone: 'error' });
        return;
      }

      setSuccessMessage(res.message);
      setSubmittedEmail(normalized);
      setResendCooldown(60);
      setPassword('');
      setConfirmPassword('');
      pushToast({ title: 'Verification email sent', description: res.message, tone: 'success' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Card className="p-7 space-y-6">
        <div className="space-y-2 text-center">
          <Pill tone="cyan">Supabase Auth</Pill>
          <h1 className="text-3xl text-white">Create QBridge Account</h1>
          <p className="text-xs text-[#A1A1AA]">
            Save circuits, persist simulation runs, and track your course mastery.
          </p>
        </div>

        {!isConfigured && (
          <div
            role="status"
            className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200"
          >
            Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
            <code>.env</code> to enable account creation.
          </div>
        )}

        {successMessage ? (
          <div
            role="status"
            className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-5 text-center space-y-3"
          >
            <MailCheck className="h-7 w-7 text-emerald-300 mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-white">{successMessage}</p>
            <p className="text-xs text-[#C6C5D5] leading-relaxed">
              Confirm your email address using the link sent to <strong>{submittedEmail}</strong>{' '}
              (check Inbox and Spam/Promotions) before signing in.
            </p>
            <div className="flex flex-col items-center gap-2 pt-1">
              <Link to="/sign-in" className="inline-block">
                <Button variant="primary" size="sm">
                  Go to Sign In
                </Button>
              </Link>
              <button
                type="button"
                onClick={() => void handleResendSignupEmail()}
                disabled={resending || resendCooldown > 0}
                className="text-xs text-[#00D2FF] underline disabled:opacity-50"
              >
                {resendCooldown > 0
                  ? `Resend confirmation email (${resendCooldown}s)`
                  : resending
                    ? 'Resending…'
                    : 'Resend confirmation email'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                {submitError}
              </div>
            )}

            <label className="block space-y-1.5 text-xs">
              <span className="text-[#C6C5D5]">Full Name</span>
              <input
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ada Lovelace"
                aria-invalid={Boolean(fieldErrors.fullName)}
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
              />
              {fieldErrors.fullName && (
                <span className="text-rose-300 block">{fieldErrors.fullName}</span>
              )}
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="text-[#C6C5D5]">Email Address</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="learner@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
              />
              {fieldErrors.email && (
                <span className="text-rose-300 block">{fieldErrors.email}</span>
              )}
            </label>

            <div className="space-y-1.5 text-xs">
              <label htmlFor="signup-password" className="text-[#C6C5D5]">
                Password (12+ chars)
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  className="w-full rounded-xl border border-white/10 bg-[#09090B] pl-3 pr-10 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <PasswordRequirements password={password} />
              {fieldErrors.password && (
                <span className="text-rose-300 block">{fieldErrors.password}</span>
              )}
            </div>

            <label className="block space-y-1.5 text-xs">
              <span className="text-[#C6C5D5]">Confirm Password</span>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
              />
              {fieldErrors.confirmPassword && (
                <span className="text-rose-300 block">{fieldErrors.confirmPassword}</span>
              )}
            </label>

            <div className="space-y-1">
              <label className="flex items-start gap-2.5 text-xs text-[#C6C5D5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#00D2FF]"
                />
                <span>
                  I agree to the QBridge Terms of Service and Privacy Policy (email confirmation
                  required before saving progress).
                </span>
              </label>
              {fieldErrors.acceptTerms && (
                <span className="text-xs text-rose-300 block">{fieldErrors.acceptTerms}</span>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              size="lg"
              disabled={submitting}
            >
              {submitting ? 'Creating Account…' : 'Create Account'}
            </Button>
          </form>
        )}

        <p className="text-center text-xs text-[#A1A1AA]">
          Already have an account?{' '}
          <Link to="/sign-in" className="text-[#00D2FF] hover:underline">
            Sign In
          </Link>
        </p>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { pushToast } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || cooldown > 0) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestRecoveryOtp(normalized);
      if (!res.ok) {
        setErrorMessage(res.message);
        pushToast({ title: 'Recovery request failed', description: res.message, tone: 'error' });
        return;
      }
      setStatusMessage(res.message);
      setCooldown(60);
      pushToast({ title: 'Verification code requested', description: res.message, tone: 'success' });
    } finally {
      setSubmitting(false);
    }
  };

  const normalizedForLink = isValidEmail(email) ? normalizeEmail(email) : '';

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Card className="p-7 space-y-5">
        <Pill tone="cyan">Email OTP Recovery</Pill>
        <h1 className="text-3xl text-white">Forgot Password</h1>
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Enter your account email to receive a 6-digit verification code. You will verify that OTP
          on the next step before choosing a new password.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 space-y-2 text-xs text-emerald-200"
          >
            <p>{statusMessage}</p>
            <Link
              to={`/reset-password${normalizedForLink ? `?email=${encodeURIComponent(normalizedForLink)}` : ''}`}
              className="inline-block font-semibold text-[#00D2FF] hover:underline"
            >
              Enter 6-digit code &amp; reset password →
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <label className="block space-y-1.5 text-xs">
            <span className="text-[#C6C5D5]">Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="learner@example.com"
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
            />
          </label>
          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={submitting || cooldown > 0}
          >
            {cooldown > 0
              ? `Resend Available in ${cooldown}s`
              : submitting
                ? 'Sending Code…'
                : 'Send Verification Code'}
          </Button>
        </form>

        <div className="flex items-center justify-between text-xs pt-1">
          <Link to="/sign-in" className="text-[#A1A1AA] hover:text-white">
            Return to Sign In
          </Link>
          <Link
            to={`/reset-password${normalizedForLink ? `?email=${encodeURIComponent(normalizedForLink)}` : ''}`}
            className="text-[#00D2FF] hover:underline"
          >
            Already have a code?
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleRequestNewCode = async () => {
    if (cooldown > 0) return;
    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) {
      setErrorMessage('Enter your email address first to request a new code.');
      return;
    }
    const res = await requestRecoveryOtp(normalized);
    if (res.ok) {
      setCooldown(60);
      setErrorMessage(null);
      pushToast({ title: 'New verification code sent', description: res.message, tone: 'success' });
    } else {
      setErrorMessage(res.message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);

    const normalized = normalizeEmail(email);
    const pwCheck = validatePasswordStrength(newPassword);

    if (!isValidEmail(normalized)) {
      setErrorMessage('Enter a valid email address.');
      return;
    }
    if (!isValidOtpCode(otp)) {
      setErrorMessage('Enter the 6-digit verification code sent to your email.');
      return;
    }
    if (!pwCheck.valid) {
      setErrorMessage(pwCheck.message ?? 'Password does not meet security requirements.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyRecoveryOtpAndUpdatePassword({
        email: normalized,
        otp,
        newPassword,
      });

      if (!res.ok) {
        setErrorMessage(res.message);
        pushToast({ title: 'Reset failed', description: res.message, tone: 'error' });
        return;
      }

      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      pushToast({
        title: 'Password updated',
        description: res.message,
        tone: 'success',
      });
      navigate('/sign-in', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Card className="p-7 space-y-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
          <Pill tone="cyan">OTP Verification Required</Pill>
        </div>
        <h1 className="text-3xl text-white">Reset Password</h1>
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Verify your 6-digit recovery OTP before setting a new password.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-2"
          >
            <p>{errorMessage}</p>
            <button
              type="button"
              onClick={handleRequestNewCode}
              disabled={cooldown > 0}
              className="text-[#00D2FF] underline disabled:opacity-50"
            >
              {cooldown > 0
                ? `Request new code (${cooldown}s)`
                : 'Request a new verification code'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <label className="block space-y-1.5 text-xs">
            <span className="text-[#C6C5D5]">Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="learner@example.com"
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="text-[#C6C5D5]">6-Digit Verification Code (OTP)</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm font-mono tracking-[0.25em] text-white placeholder:text-[#A1A1AA]"
            />
          </label>

          <div className="space-y-1.5 text-xs">
            <label htmlFor="reset-password" className="text-[#C6C5D5]">
              New Password (12+ chars)
            </label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full rounded-xl border border-white/10 bg-[#09090B] pl-3 pr-10 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <PasswordRequirements password={newPassword} />
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="text-[#C6C5D5]">Confirm New Password</span>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2.5 text-sm text-white placeholder:text-[#A1A1AA]"
            />
          </label>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            size="lg"
            disabled={submitting}
          >
            {submitting ? 'Verifying & Updating…' : 'Verify OTP & Update Password'}
          </Button>
        </form>

        <div className="flex items-center justify-between text-xs pt-1">
          <Link to="/forgot-password" className="text-[#00D2FF] hover:underline">
            Request new code
          </Link>
          <Link to="/sign-in" className="text-[#A1A1AA] hover:text-white">
            Back to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
}
