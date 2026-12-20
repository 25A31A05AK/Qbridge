import { generateSecureId } from './secureRandom';

export interface PasswordCheckResult {
  valid: boolean;
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  message: string | null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const normalized = normalizeEmail(raw);
  return normalized.length <= 254 && EMAIL_PATTERN.test(normalized);
}

export function sanitizeDisplayName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 120);
}

export function sanitizeSlug(raw: string): string {
  const base = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return base || generateSecureId('circuit', 16);
}

export function validatePasswordStrength(password: string): PasswordCheckResult {
  const minLength = password.length >= 12;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const valid = minLength && hasUpper && hasLower && hasNumber && hasSpecial;

  let message: string | null = null;
  if (!minLength) {
    message = 'Password must be at least 12 characters long.';
  } else if (!hasUpper || !hasLower || !hasNumber || !hasSpecial) {
    message =
      'Password must include uppercase, lowercase, number, and special character.';
  }

  return {
    valid,
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    message,
  };
}

export function isValidOtpCode(raw: string): boolean {
  return /^\d{6}$/.test(raw.trim());
}
