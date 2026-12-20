import { type AuthenticatorAssuranceLevels, type Factor } from '@supabase/supabase-js';
import {
  checkAttemptLockout,
  clearAttemptLockout,
  consumeRecoveryChallenge,
  hasBeenConsumed,
  incrementRecoveryChallengeAttempt,
  issueRecoveryChallenge,
  markTokenConsumed,
  MAX_OTP_ATTEMPTS,
  MAX_SIGNIN_ATTEMPTS,
  OTP_EXPIRY_MS,
  recordFailedAttempt,
  RESEND_COOLDOWN_MS,
  SIGNIN_LOCKOUT_MS,
  TOTP_REPLAY_WINDOW_MS,
  validateRecoveryChallengeState,
} from '../lib/authSecurity';
import { isSupabaseConfigured, requireSupabaseClient } from '../lib/supabase';
import {
  isValidEmail,
  isValidOtpCode,
  normalizeEmail,
  sanitizeDisplayName,
  validatePasswordStrength,
} from '../lib/authValidation';

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
}

export interface AuthActionResult {
  ok: boolean;
  message: string;
  retryAfterSec?: number;
}

export interface MfaStatusResult {
  currentLevel: AuthenticatorAssuranceLevels | null;
  nextLevel: AuthenticatorAssuranceLevels | null;
  requiresMfa: boolean;
  verifiedTotpFactors: Factor[];
}

function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:5173';
}

function isRateLimitError(err: { status?: number; message?: string }): boolean {
  return (
    err.status === 429 ||
    /rate limit|too many requests/i.test(err.message ?? '')
  );
}

export async function getMfaStatus(): Promise<MfaStatusResult> {
  if (!isSupabaseConfigured) {
    return {
      currentLevel: null,
      nextLevel: null,
      requiresMfa: false,
      verifiedTotpFactors: [],
    };
  }

  const client = requireSupabaseClient();
  const [aalRes, factorsRes] = await Promise.all([
    client.auth.mfa.getAuthenticatorAssuranceLevel(),
    client.auth.mfa.listFactors(),
  ]);

  const currentLevel = aalRes.data?.currentLevel ?? null;
  const nextLevel = aalRes.data?.nextLevel ?? null;
  const verifiedTotpFactors = (factorsRes.data?.totp ?? []).filter(
    (f) => f.status === 'verified',
  );
  const requiresMfa =
    nextLevel === 'aal2' && currentLevel !== 'aal2' && verifiedTotpFactors.length > 0;

  return {
    currentLevel,
    nextLevel,
    requiresMfa,
    verifiedTotpFactors,
  };
}

export async function signUpWithSupabase(
  input: SignUpInput,
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      message:
        'Authentication service is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    };
  }

  const email = normalizeEmail(input.email);
  const fullName = sanitizeDisplayName(input.fullName);
  const pwCheck = validatePasswordStrength(input.password);

  if (!fullName || !isValidEmail(email) || !pwCheck.valid) {
    return {
      ok: false,
      message: 'Please complete all required fields with a valid email and strong password.',
    };
  }

  const signupThrottle = await checkAttemptLockout('otp', `signup:${email}`);
  if (!signupThrottle.allowed) {
    return {
      ok: false,
      retryAfterSec: signupThrottle.retryAfterSec,
      message: `Too many registration attempts. Try again in ${signupThrottle.retryAfterSec}s.`,
    };
  }

  const client = requireSupabaseClient();
  const { data, error } = await client.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        full_name: fullName,
      },
      emailRedirectTo: `${getAppOrigin()}/sign-in`,
    },
  });

  if (error) {
    await recordFailedAttempt('otp', `signup:${email}`, MAX_OTP_ATTEMPTS, RESEND_COOLDOWN_MS);
    if (isRateLimitError(error)) {
      return {
        ok: false,
        message: 'Too many attempts right now. Please wait a minute before trying again.',
      };
    }
    return {
      ok: false,
      message:
        'Unable to complete registration right now. Please check your details or try signing in.',
    };
  }

  // Ensure an unconfirmed signup never leaves a stale local session if confirmation is pending
  if (data.session && !data.user?.email_confirmed_at) {
    await client.auth.signOut();
  }

  await clearAttemptLockout('otp', `signup:${email}`);
  return {
    ok: true,
    message: 'Check your email to verify your QBridge account.',
  };
}

export async function signInWithSupabase(
  rawEmail: string,
  password: string,
): Promise<
  AuthActionResult & {
    requiresEmailConfirmation?: boolean;
    emailNotConfirmed?: boolean;
    requiresMfa?: boolean;
    mfaFactorId?: string;
  }
> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      message:
        'Authentication service is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    };
  }

  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email) || !password) {
    return {
      ok: false,
      message: 'Email or password is incorrect.',
    };
  }

  const lock = await checkAttemptLockout('signin', email);
  if (!lock.allowed) {
    return {
      ok: false,
      retryAfterSec: lock.retryAfterSec,
      message: `Too many failed sign-in attempts. Wait ${lock.retryAfterSec}s before trying again.`,
    };
  }

  const client = requireSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (isRateLimitError(error)) {
      return {
        ok: false,
        message: 'Too many sign-in attempts. Please wait a moment and try again.',
      };
    }
    const errCode = (error as { code?: string }).code ?? '';
    if (
      errCode === 'email_not_confirmed' ||
      /email not confirmed/i.test(error.message ?? '')
    ) {
      return {
        ok: false,
        emailNotConfirmed: true,
        message:
          'Your email is not verified yet. Open the confirmation link in your inbox (or spam) before signing in.',
      };
    }

    const attempt = await recordFailedAttempt(
      'signin',
      email,
      MAX_SIGNIN_ATTEMPTS,
      SIGNIN_LOCKOUT_MS,
    );
    if (attempt.locked) {
      return {
        ok: false,
        retryAfterSec: attempt.retryAfterSec,
        message: `Too many failed sign-in attempts. Try again in ${Math.ceil(attempt.retryAfterSec / 60)} minute(s).`,
      };
    }

    return {
      ok: false,
      message: 'Email or password is incorrect.',
    };
  }

  if (!data.session || !data.user) {
    return {
      ok: false,
      message: 'Email or password is incorrect.',
    };
  }

  await clearAttemptLockout('signin', email);

  if (!data.user.email_confirmed_at) {
    return {
      ok: true,
      requiresEmailConfirmation: true,
      message: 'Please verify your email address before accessing protected pages.',
    };
  }

  const mfa = await getMfaStatus();
  if (mfa.requiresMfa && mfa.verifiedTotpFactors[0]) {
    return {
      ok: true,
      requiresMfa: true,
      mfaFactorId: mfa.verifiedTotpFactors[0].id,
      message: 'Enter the 6-digit code from your authenticator app to complete sign-in.',
    };
  }

  return {
    ok: true,
    message: 'Signed in successfully.',
  };
}

export async function verifyMfaSignIn(
  factorId: string,
  rawCode: string,
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) {
    return { ok: false, message: 'Authentication service is not configured.' };
  }

  const code = rawCode.trim();
  if (!factorId.trim() || !isValidOtpCode(code)) {
    return { ok: false, message: 'Enter a valid 6-digit authenticator code.' };
  }

  const lock = await checkAttemptLockout('mfa', factorId);
  if (!lock.allowed) {
    return {
      ok: false,
      retryAfterSec: lock.retryAfterSec,
      message: `Too many 2FA attempts. Wait ${lock.retryAfterSec}s before trying again.`,
    };
  }

  if (await hasBeenConsumed('mfa-signin', factorId, code)) {
    return {
      ok: false,
      message: 'This 2FA code was already used. Wait for the next 30-second code.',
    };
  }

  const client = requireSupabaseClient();
  const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({
    factorId,
  });

  if (challengeError || !challenge?.id) {
    return {
      ok: false,
      message: 'Unable to start 2FA verification challenge. Try signing in again.',
    };
  }

  const { error: verifyError } = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code,
  });

  if (verifyError) {
    const attempt = await recordFailedAttempt('mfa', factorId, MAX_OTP_ATTEMPTS, SIGNIN_LOCKOUT_MS);
    if (attempt.locked) {
      return {
        ok: false,
        retryAfterSec: attempt.retryAfterSec,
        message: 'Too many failed 2FA attempts. Sign-in verification temporarily locked.',
      };
    }
    return {
      ok: false,
      message: `Invalid or expired 2FA code (${attempt.attemptsRemaining} attempt(s) remaining).`,
    };
  }

  await markTokenConsumed('mfa-signin', factorId, code, TOTP_REPLAY_WINDOW_MS);
  await clearAttemptLockout('mfa', factorId);

  return {
    ok: true,
    message: 'Two-factor authentication verified.',
  };
}

export async function enrollTotpFactor(friendlyName = 'QBridge Authenticator'): Promise<{
  ok: boolean;
  message: string;
  factorId?: string;
  qrCode?: string;
  secret?: string;
}> {
  if (!isSupabaseConfigured) {
    return { ok: false, message: 'Authentication service is not configured.' };
  }

  const client = requireSupabaseClient();
  const { data, error } = await client.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: sanitizeDisplayName(friendlyName) || 'QBridge Authenticator',
  });

  if (error || !data) {
    return {
      ok: false,
      message: error?.message || 'Unable to start authenticator enrollment.',
    };
  }

  return {
    ok: true,
    message: 'Scan the QR code in your authenticator app and enter the 6-digit code.',
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
  };
}

export async function verifyTotpEnrollment(
  factorId: string,
  rawCode: string,
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) {
    return { ok: false, message: 'Authentication service is not configured.' };
  }
  const code = rawCode.trim();
  if (!factorId.trim() || !isValidOtpCode(code)) {
    return { ok: false, message: 'Enter the 6-digit code from your authenticator app.' };
  }

  const lock = await checkAttemptLockout('mfa', `enroll:${factorId}`);
  if (!lock.allowed) {
    return {
      ok: false,
      retryAfterSec: lock.retryAfterSec,
      message: `Too many verification attempts. Wait ${lock.retryAfterSec}s.`,
    };
  }

  if (await hasBeenConsumed('mfa-enroll', factorId, code)) {
    return {
      ok: false,
      message: 'This code was already used. Enter a newly generated 6-digit code.',
    };
  }

  const client = requireSupabaseClient();
  const { data: challenge, error: challengeErr } = await client.auth.mfa.challenge({
    factorId,
  });

  if (challengeErr || !challenge?.id) {
    return { ok: false, message: 'Unable to issue 2FA challenge.' };
  }

  const { error: verifyErr } = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code,
  });

  if (verifyErr) {
    const attempt = await recordFailedAttempt(
      'mfa',
      `enroll:${factorId}`,
      MAX_OTP_ATTEMPTS,
      SIGNIN_LOCKOUT_MS,
    );
    return {
      ok: false,
      retryAfterSec: attempt.retryAfterSec,
      message: attempt.locked
        ? 'Too many incorrect 2FA codes. Enrollment locked temporarily.'
        : `Incorrect 2FA code (${attempt.attemptsRemaining} attempt(s) left).`,
    };
  }

  await markTokenConsumed('mfa-enroll', factorId, code, TOTP_REPLAY_WINDOW_MS);
  await clearAttemptLockout('mfa', `enroll:${factorId}`);
  return {
    ok: true,
    message: 'Two-factor authentication is now enabled on your account.',
  };
}

export async function unenrollMfaFactor(factorId: string): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) {
    return { ok: false, message: 'Authentication service is not configured.' };
  }
  const client = requireSupabaseClient();
  const status = await getMfaStatus();
  if (status.requiresMfa) {
    return {
      ok: false,
      message: 'Verify your current 2FA factor before modifying two-factor settings.',
    };
  }

  const { error } = await client.auth.mfa.unenroll({ factorId });
  if (error) {
    return { ok: false, message: error.message || 'Unable to disable 2FA factor.' };
  }
  return { ok: true, message: 'Two-factor authentication factor removed.' };
}

export async function signOutFromSupabase(): Promise<void> {
  if (!isSupabaseConfigured) return;
  const client = requireSupabaseClient();
  await client.auth.signOut();
}

export async function resendVerificationEmail(
  rawEmail: string,
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      message: 'Authentication service is not configured.',
    };
  }
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return {
      ok: false,
      message: 'Enter a valid email address.',
    };
  }

  const throttle = await checkAttemptLockout('otp', `resend:${email}`);
  if (!throttle.allowed) {
    return {
      ok: false,
      retryAfterSec: throttle.retryAfterSec,
      message: `Please wait ${throttle.retryAfterSec}s before requesting another verification email.`,
    };
  }

  const client = requireSupabaseClient();
  const { error } = await client.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${getAppOrigin()}/sign-in`,
    },
  });

  // Record resend cooldown to prevent abuse
  await recordFailedAttempt('otp', `resend:${email}`, 1, RESEND_COOLDOWN_MS);

  if (error && isRateLimitError(error)) {
    return {
      ok: false,
      message: 'Please wait before requesting another verification email.',
    };
  }

  if (error) {
    return {
      ok: false,
      message: 'Unable to send verification email right now. Please try again shortly.',
    };
  }

  return {
    ok: true,
    message: 'If your account is awaiting verification, a new confirmation email has been sent.',
  };
}

export async function requestRecoveryOtp(
  rawEmail: string,
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      message:
        'Authentication service is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    };
  }

  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return {
      ok: false,
      message: 'Please enter a valid email address.',
    };
  }

  const throttle = await checkAttemptLockout('otp', `recovery-send:${email}`);
  if (!throttle.allowed) {
    return {
      ok: false,
      retryAfterSec: throttle.retryAfterSec,
      message: `Please wait ${throttle.retryAfterSec}s before requesting another recovery code.`,
    };
  }

  const client = requireSupabaseClient();
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${getAppOrigin()}/reset-password`,
  });

  if (error) {
    if (isRateLimitError(error)) {
      return {
        ok: false,
        message: 'Too many recovery requests. Please wait 60 seconds and try again.',
      };
    }
    if ((error.status ?? 0) >= 500) {
      return {
        ok: false,
        message: 'Unable to process recovery request right now. Please try again later.',
      };
    }
  }

  // Enforce 60s resend throttle & short 10-minute OTP validity window
  await recordFailedAttempt('otp', `recovery-send:${email}`, 1, RESEND_COOLDOWN_MS);
  await issueRecoveryChallenge(email);

  return {
    ok: true,
    message: 'If an account exists, a 6-digit code (valid for 10 minutes) has been sent.',
  };
}

export async function verifyRecoveryOtpAndUpdatePassword(params: {
  email: string;
  otp: string;
  newPassword: string;
}): Promise<AuthActionResult> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      message: 'Authentication service is not configured.',
    };
  }

  const email = normalizeEmail(params.email);
  const otp = params.otp.trim();
  const pwCheck = validatePasswordStrength(params.newPassword);

  if (!isValidEmail(email)) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  if (!isValidOtpCode(otp)) {
    return { ok: false, message: 'Enter the 6-digit verification code from your email.' };
  }
  if (!pwCheck.valid) {
    return {
      ok: false,
      message: pwCheck.message ?? 'Password does not meet complexity requirements.',
    };
  }

  const lock = await checkAttemptLockout('otp', email);
  if (!lock.allowed) {
    return {
      ok: false,
      retryAfterSec: lock.retryAfterSec,
      message: `Too many OTP attempts. Request a new code after ${lock.retryAfterSec}s.`,
    };
  }

  const challengeState = await validateRecoveryChallengeState(email);
  if (!challengeState.valid) {
    const reasonMsg =
      challengeState.reason === 'expired'
        ? 'Verification code expired (10-minute limit). Request a new 6-digit code.'
        : challengeState.reason === 'already_used'
          ? 'This recovery challenge has already been used. Request a new verification code.'
          : 'Maximum OTP attempts exceeded. Request a new verification code.';
    return { ok: false, message: reasonMsg };
  }

  if (await hasBeenConsumed('recovery-otp', email, otp)) {
    return {
      ok: false,
      message: 'This verification code has already been used. Request a new code.',
    };
  }

  const client = requireSupabaseClient();

  // Step 1: Mandatory OTP verification before any password update
  const { data: verifyData, error: verifyError } = await client.auth.verifyOtp({
    email,
    token: otp,
    type: 'recovery',
  });

  if (verifyError || !verifyData.session) {
    const attemptsUsed = await incrementRecoveryChallengeAttempt(email);
    const attemptRes = await recordFailedAttempt('otp', email, MAX_OTP_ATTEMPTS, SIGNIN_LOCKOUT_MS);
    if (attemptRes.locked || attemptsUsed >= MAX_OTP_ATTEMPTS) {
      await consumeRecoveryChallenge(email);
      return {
        ok: false,
        retryAfterSec: attemptRes.retryAfterSec,
        message: 'Too many invalid OTP attempts. Request a new 6-digit code.',
      };
    }

    return {
      ok: false,
      message: isRateLimitError(verifyError ?? {})
        ? 'Too many verification attempts. Please wait and request a new code.'
        : `Verification code is invalid or expired (${attemptRes.attemptsRemaining} attempt(s) remaining).`,
    };
  }

  // Step 2: Enforce single-use replay protection immediately once OTP verifies
  await markTokenConsumed('recovery-otp', email, otp, OTP_EXPIRY_MS);
  await consumeRecoveryChallenge(email);

  // Step 3: Update password and always destroy recovery session afterward
  let updateError: { message?: string } | null = null;
  try {
    const res = await client.auth.updateUser({
      password: params.newPassword,
    });
    updateError = res.error;
  } finally {
    await client.auth.signOut();
  }

  if (updateError) {
    return {
      ok: false,
      message:
        updateError.message || 'Unable to update password. Request a new verification code.',
    };
  }

  await clearAttemptLockout('otp', email);
  await clearAttemptLockout('signin', email);

  return {
    ok: true,
    message: 'Password updated successfully. Sign in with your new password.',
  };
}
