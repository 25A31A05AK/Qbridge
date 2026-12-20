import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fingerprintToken,
  hasBeenConsumed,
  issueRecoveryChallenge,
  markTokenConsumed,
  OTP_EXPIRY_MS,
  resetAllAuthSecurityStateForTests,
  TOTP_REPLAY_WINDOW_MS,
  validateRecoveryChallengeState,
} from '../lib/authSecurity';
import { generateSecureId, generateSecureToken, sha256Hex } from '../lib/secureRandom';
import * as supabaseModule from '../lib/supabase';
import {
  requestRecoveryOtp,
  signInWithSupabase,
  signUpWithSupabase,
  unenrollMfaFactor,
  verifyMfaSignIn,
  verifyRecoveryOtpAndUpdatePassword,
} from './supabaseAuthService';
import { requireOwnedUserId } from './supabaseDataService';

function mockConfiguredClient(overrides: Record<string, unknown>) {
  Object.defineProperty(supabaseModule, 'isSupabaseConfigured', {
    value: true,
    configurable: true,
  });
  return vi.spyOn(supabaseModule, 'requireSupabaseClient').mockReturnValue(
    overrides as unknown as ReturnType<typeof supabaseModule.requireSupabaseClient>,
  );
}

describe('Authentication, OTP, 2FA & Replay Protection Regression Tests', () => {
  beforeEach(() => {
    resetAllAuthSecurityStateForTests();
    vi.restoreAllMocks();
  });

  it('clears any returned local session when signup still awaits email confirmation', async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const signUp = vi.fn().mockResolvedValue({
      data: {
        user: { id: 'u1', email_confirmed_at: null },
        session: { access_token: 'temp' },
      },
      error: null,
    });
    mockConfiguredClient({ auth: { signUp, signOut } });

    const res = await signUpWithSupabase({
      fullName: 'Ada Lovelace',
      email: 'ada@qbridge.dev',
      password: 'QuantumBridge#2026',
    });

    expect(res.ok).toBe(true);
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('enforces login attempt limits (5 failures lock out subsequent attempts)', async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' },
    });
    mockConfiguredClient({
      auth: {
        signInWithPassword,
        mfa: {
          getAuthenticatorAssuranceLevel: vi.fn(),
          listFactors: vi.fn(),
        },
      },
    });

    for (let i = 0; i < 5; i += 1) {
      const attempt = await signInWithSupabase('ada@qbridge.dev', 'WrongPass#1234');
      expect(attempt.ok).toBe(false);
    }

    // 6th attempt is blocked locally before touching Supabase Auth
    const locked = await signInWithSupabase('ada@qbridge.dev', 'WrongPass#1234');
    expect(locked.ok).toBe(false);
    expect(locked.retryAfterSec).toBeGreaterThan(0);
    expect(locked.message).toMatch(/too many failed sign-in attempts/i);
    expect(signInWithPassword).toHaveBeenCalledTimes(5);
  });

  it('requires 2FA verification (aal1 -> aal2) when a verified TOTP factor exists', async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: {
        user: { id: 'u1', email_confirmed_at: '2026-12-19T00:00:00Z' },
        session: { access_token: 'aal1-token' },
      },
      error: null,
    });
    const getAuthenticatorAssuranceLevel = vi.fn().mockResolvedValue({
      data: { currentLevel: 'aal1', nextLevel: 'aal2' },
    });
    const listFactors = vi.fn().mockResolvedValue({
      data: { totp: [{ id: 'factor-totp-1', status: 'verified' }] },
    });

    mockConfiguredClient({
      auth: {
        signInWithPassword,
        mfa: { getAuthenticatorAssuranceLevel, listFactors },
      },
    });

    const res = await signInWithSupabase('ada@qbridge.dev', 'QuantumBridge#2026');
    expect(res.ok).toBe(true);
    expect(res.requiresMfa).toBe(true);
    expect(res.mfaFactorId).toBe('factor-totp-1');

    // Data access must also reject while currentLevel is aal1 and nextLevel is aal2
    mockConfiguredClient({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'u1', email_confirmed_at: '2026-12-19T00:00:00Z' } },
          error: null,
        }),
        mfa: { getAuthenticatorAssuranceLevel },
      },
    });
    await expect(requireOwnedUserId('u1')).rejects.toThrow(/two-factor authentication/i);
  });

  it('enforces single-use 2FA TOTP replay protection and 5-attempt lockout', async () => {
    const challenge = vi.fn().mockResolvedValue({ data: { id: 'chal-1' }, error: null });
    const verify = vi
      .fn()
      .mockResolvedValueOnce({ data: {}, error: null });

    mockConfiguredClient({
      auth: {
        mfa: { challenge, verify },
      },
    });

    const first = await verifyMfaSignIn('factor-1', '654321');
    expect(first.ok).toBe(true);

    // Replaying the exact same 6-digit TOTP code is rejected
    const replay = await verifyMfaSignIn('factor-1', '654321');
    expect(replay.ok).toBe(false);
    expect(replay.message).toMatch(/already used/i);
    expect(verify).toHaveBeenCalledTimes(1);

    // Verify 5 wrong TOTP codes lock the factor
    verify.mockResolvedValue({ error: { message: 'Invalid TOTP code' } });
    for (let i = 0; i < 5; i += 1) {
      const fail = await verifyMfaSignIn('factor-2', `10000${i}`);
      expect(fail.ok).toBe(false);
    }
    const locked = await verifyMfaSignIn('factor-2', '999999');
    expect(locked.ok).toBe(false);
    expect(locked.retryAfterSec).toBeGreaterThan(0);
  });

  it('blocks removing an MFA factor while session is still at aal1', async () => {
    const unenroll = vi.fn();
    mockConfiguredClient({
      auth: {
        mfa: {
          getAuthenticatorAssuranceLevel: vi.fn().mockResolvedValue({
            data: { currentLevel: 'aal1', nextLevel: 'aal2' },
          }),
          listFactors: vi.fn().mockResolvedValue({
            data: { totp: [{ id: 'factor-1', status: 'verified' }] },
          }),
          unenroll,
        },
      },
    });

    const res = await unenrollMfaFactor('factor-1');
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/verify your current 2fa/i);
    expect(unenroll).not.toHaveBeenCalled();
  });

  it('enforces short 10-minute OTP expiry, single-use replay protection, and recovery session cleanup', async () => {
    const now = Date.now();
    await issueRecoveryChallenge('ada@qbridge.dev', now);
    expect((await validateRecoveryChallengeState('ada@qbridge.dev', now + 60_000)).valid).toBe(true);
    expect(await validateRecoveryChallengeState('ada@qbridge.dev', now + OTP_EXPIRY_MS + 1000)).toEqual({
      valid: false,
      reason: 'expired',
    });

    resetAllAuthSecurityStateForTests();

    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null });
    const verifyOtp = vi.fn().mockResolvedValue({
      data: { session: { access_token: 'recovery-sess' } },
      error: null,
    });
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const signOut = vi.fn().mockResolvedValue({ error: null });

    mockConfiguredClient({
      auth: { resetPasswordForEmail, verifyOtp, updateUser, signOut },
    });

    const req = await requestRecoveryOtp('ada@qbridge.dev');
    expect(req.ok).toBe(true);

    // Resend within 60s is throttled
    const resendTooSoon = await requestRecoveryOtp('ada@qbridge.dev');
    expect(resendTooSoon.ok).toBe(false);
    expect(resendTooSoon.retryAfterSec).toBeGreaterThan(0);

    // Valid OTP succeeds, updates password, and signs out recovery session
    const resetOk = await verifyRecoveryOtpAndUpdatePassword({
      email: 'ada@qbridge.dev',
      otp: '123456',
      newPassword: 'NewQuantumPassword#2026',
    });
    expect(resetOk.ok).toBe(true);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);

    // Replaying the same OTP is blocked immediately (single-use)
    const replayRes = await verifyRecoveryOtpAndUpdatePassword({
      email: 'ada@qbridge.dev',
      otp: '123456',
      newPassword: 'AnotherPassword#2026',
    });
    expect(replayRes.ok).toBe(false);
    expect(replayRes.message).toMatch(/already been used/i);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  it('destroys recovery session and consumes OTP even when updateUser fails', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({
      data: { session: { access_token: 'recovery-sess' } },
      error: null,
    });
    const updateUser = vi.fn().mockResolvedValue({
      error: { message: 'New password should be different from the old password.' },
    });
    const signOut = vi.fn().mockResolvedValue({ error: null });

    mockConfiguredClient({
      auth: { verifyOtp, updateUser, signOut },
    });

    const first = await verifyRecoveryOtpAndUpdatePassword({
      email: 'bob@qbridge.dev',
      otp: '778899',
      newPassword: 'QuantumBridge#2026',
    });
    expect(first.ok).toBe(false);
    // Recovery session must always be invalidated
    expect(signOut).toHaveBeenCalledTimes(1);

    // Consumed OTP cannot be replayed after partial failure
    const second = await verifyRecoveryOtpAndUpdatePassword({
      email: 'bob@qbridge.dev',
      otp: '778899',
      newPassword: 'AnotherQuantumPassword#2026',
    });
    expect(second.ok).toBe(false);
    expect(second.message).toMatch(/already been used/i);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  it('uses Web Crypto CSPRNG (>=128-bit entropy) and salted SHA-256 digests with TTL expiry', async () => {
    const t1 = generateSecureToken(32);
    const t2 = generateSecureToken(32);
    expect(t1).not.toBe(t2);
    // 32 bytes base64url encoded = 43 characters (256 bits entropy)
    expect(t1).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const id1 = generateSecureId('op');
    const id2 = generateSecureId('op');
    expect(id1).not.toBe(id2);
    expect(id1).toMatch(/^op-[0-9a-f-]{36}$/i);

    const hash = await sha256Hex('qbridge-test');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);

    // Salted per-session pepper rotates on reset so raw codes cannot be rainbow-tabled
    const fp1 = await fingerprintToken('recovery-otp:ada@qbridge.dev', '123456');
    expect(fp1).toMatch(/^[0-9a-f]{64}$/);
    expect(fp1).not.toContain('123456');
    resetAllAuthSecurityStateForTests();
    const fp2 = await fingerprintToken('recovery-otp:ada@qbridge.dev', '123456');
    expect(fp2).not.toBe(fp1);

    // Consumed TOTP token expires cleanly after TOTP_REPLAY_WINDOW_MS
    const t0 = 1_700_000_000_000;
    await markTokenConsumed('mfa-signin', 'factor-1', '123456', TOTP_REPLAY_WINDOW_MS, t0);
    expect(await hasBeenConsumed('mfa-signin', 'factor-1', '123456', t0 + 10_000)).toBe(true);
    expect(
      await hasBeenConsumed('mfa-signin', 'factor-1', '123456', t0 + TOTP_REPLAY_WINDOW_MS + 1),
    ).toBe(false);
  });
});
