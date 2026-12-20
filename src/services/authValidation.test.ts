import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: null,
  requireSupabaseClient: () => {
    throw new Error('Supabase is not configured in unit tests.');
  },
}));
import {
  isValidEmail,
  isValidOtpCode,
  normalizeEmail,
  sanitizeDisplayName,
  sanitizeSlug,
  validatePasswordStrength,
} from '../lib/authValidation';
import { ROUTES } from '../routes';
import {
  requestRecoveryOtp,
  signInWithSupabase,
  signUpWithSupabase,
  verifyRecoveryOtpAndUpdatePassword,
} from './supabaseAuthService';

describe('Auth input validation & Supabase service guardrails', () => {
  it('normalizes and validates email addresses', () => {
    expect(normalizeEmail('  Alice.Quantum@Example.COM  ')).toBe('alice.quantum@example.com');
    expect(isValidEmail('alice@qbridge.dev')).toBe(true);
    expect(isValidEmail('invalid-email')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
  });

  it('enforces 12+ chars, upper, lower, number, and special character on passwords', () => {
    expect(validatePasswordStrength('Short1!').valid).toBe(false);
    expect(validatePasswordStrength('alllowercase123!').valid).toBe(false);
    expect(validatePasswordStrength('ALLUPPERCASE123!').valid).toBe(false);
    expect(validatePasswordStrength('NoNumbersHere!!').valid).toBe(false);
    expect(validatePasswordStrength('NoSpecialChars12').valid).toBe(false);
    expect(validatePasswordStrength('QuantumBridge#2026').valid).toBe(true);
  });

  it('validates 6-digit numeric OTP codes and sanitizes names/slugs', () => {
    expect(isValidOtpCode('123456')).toBe(true);
    expect(isValidOtpCode('12345')).toBe(false);
    expect(isValidOtpCode('12ab56')).toBe(false);
    expect(sanitizeDisplayName('  Ada   Lovelace  ')).toBe('Ada Lovelace');
    expect(sanitizeSlug('Bell State |Φ−⟩!')).toBe('bell-state');
  });

  it('registers reset-password route and never simulates auth when Supabase is unconfigured', async () => {
    expect(ROUTES.resetPassword).toBe('/reset-password');

    const signUpRes = await signUpWithSupabase({
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'QuantumBridge#2026',
    });
    expect(signUpRes.ok).toBe(false);

    const signInRes = await signInWithSupabase('ada@example.com', 'QuantumBridge#2026');
    expect(signInRes.ok).toBe(false);

    const recRes = await requestRecoveryOtp('ada@example.com');
    expect(recRes.ok).toBe(false);

    const verifyRes = await verifyRecoveryOtpAndUpdatePassword({
      email: 'ada@example.com',
      otp: '123456',
      newPassword: 'QuantumBridge#2026',
    });
    expect(verifyRes.ok).toBe(false);
  });
});
