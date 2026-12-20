import { generateSecureToken, sha256Hex } from './secureRandom';

/**
 * Client-side authentication security controls complementing Supabase server-side enforcement:
 * - Attempt rate limiting & temporary lockouts for sign-in, OTP verification, and 2FA
 * - Short OTP expiration tracking (10 minutes / 600s)
 * - Single-use token replay protection using SHA-256 salted with a volatile 256-bit CSPRNG
 *   per-session pepper (never stores raw OTPs, codes, or emails in storage)
 */

export const MAX_SIGNIN_ATTEMPTS = 5;
export const SIGNIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
export const MAX_OTP_ATTEMPTS = 5;
export const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes (600s)
export const TOTP_REPLAY_WINDOW_MS = 2 * 60 * 1000; // 2 minutes (covers +-1 TOTP step)
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

interface AttemptBucket {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number;
}

interface IssuedChallenge {
  issuedAt: number;
  expiresAt: number;
  attempts: number;
  consumed: boolean;
}

interface ConsumedEntry {
  expiresAt: number;
}

const memoryStore = new Map<string, string>();
const consumedDigests = new Map<string, ConsumedEntry>();

// Volatile 256-bit CSPRNG session pepper kept only in memory so stored digests
// cannot be offline brute-forced for 6-digit codes via sessionStorage inspection.
let volatileSessionPepper = generateSecureToken(32);

function readStorage(key: string): string | null {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      // Fallback to in-memory map
    }
  }
  return memoryStore.get(key) ?? null;
}

function writeStorage(key: string, value: string): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(key, value);
      return;
    } catch {
      // Fallback to in-memory map
    }
  }
  memoryStore.set(key, value);
}

function removeStorage(key: string): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }
  memoryStore.delete(key);
}

/**
 * Cryptographic SHA-256 token/identifier fingerprint salted with a 256-bit CSPRNG
 * per-session pepper. Never stores raw codes or email addresses.
 */
export async function fingerprintToken(scope: string, rawToken: string): Promise<string> {
  return sha256Hex(`${volatileSessionPepper}:${scope}:${rawToken.trim()}`);
}

async function bucketKey(kind: string, identifier: string): Promise<string> {
  const hash = await fingerprintToken(kind, identifier.toLowerCase());
  return `qbridge:sec:${kind}:${hash}`;
}

export async function checkAttemptLockout(
  kind: 'signin' | 'otp' | 'mfa',
  identifier: string,
  now = Date.now(),
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const key = await bucketKey(kind, identifier);
  const raw = readStorage(key);
  if (!raw) return { allowed: true, retryAfterSec: 0 };

  try {
    const bucket = JSON.parse(raw) as AttemptBucket;
    if (bucket.lockedUntil > now) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil((bucket.lockedUntil - now) / 1000),
      };
    }
    if (now - bucket.firstFailureAt > SIGNIN_LOCKOUT_MS) {
      removeStorage(key);
    }
    return { allowed: true, retryAfterSec: 0 };
  } catch {
    return { allowed: true, retryAfterSec: 0 };
  }
}

export async function recordFailedAttempt(
  kind: 'signin' | 'otp' | 'mfa',
  identifier: string,
  maxAttempts = kind === 'signin' ? MAX_SIGNIN_ATTEMPTS : MAX_OTP_ATTEMPTS,
  lockoutMs = SIGNIN_LOCKOUT_MS,
  now = Date.now(),
): Promise<{ locked: boolean; attemptsRemaining: number; retryAfterSec: number }> {
  const key = await bucketKey(kind, identifier);
  const raw = readStorage(key);
  let bucket: AttemptBucket = {
    failures: 0,
    firstFailureAt: now,
    lockedUntil: 0,
  };

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as AttemptBucket;
      if (now - parsed.firstFailureAt <= lockoutMs) {
        bucket = parsed;
      }
    } catch {
      // Reset malformed bucket
    }
  }

  bucket.failures += 1;
  if (bucket.failures >= maxAttempts) {
    bucket.lockedUntil = now + lockoutMs;
  }

  writeStorage(key, JSON.stringify(bucket));

  return {
    locked: bucket.lockedUntil > now,
    attemptsRemaining: Math.max(0, maxAttempts - bucket.failures),
    retryAfterSec: bucket.lockedUntil > now ? Math.ceil((bucket.lockedUntil - now) / 1000) : 0,
  };
}

export async function clearAttemptLockout(
  kind: 'signin' | 'otp' | 'mfa',
  identifier: string,
): Promise<void> {
  const key = await bucketKey(kind, identifier);
  removeStorage(key);
}

export async function issueRecoveryChallenge(email: string, now = Date.now()): Promise<void> {
  const key = await bucketKey('recovery-challenge', email);
  const challenge: IssuedChallenge = {
    issuedAt: now,
    expiresAt: now + OTP_EXPIRY_MS,
    attempts: 0,
    consumed: false,
  };
  writeStorage(key, JSON.stringify(challenge));
  await clearAttemptLockout('otp', email);
}

export async function validateRecoveryChallengeState(
  email: string,
  now = Date.now(),
): Promise<{ valid: boolean; reason?: 'expired' | 'attempts_exceeded' | 'already_used' }> {
  const key = await bucketKey('recovery-challenge', email);
  const raw = readStorage(key);
  if (!raw) {
    return { valid: true };
  }
  try {
    const challenge = JSON.parse(raw) as IssuedChallenge;
    if (challenge.consumed) {
      return { valid: false, reason: 'already_used' };
    }
    if (now > challenge.expiresAt) {
      return { valid: false, reason: 'expired' };
    }
    if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
      return { valid: false, reason: 'attempts_exceeded' };
    }
    return { valid: true };
  } catch {
    return { valid: true };
  }
}

export async function incrementRecoveryChallengeAttempt(email: string): Promise<number> {
  const key = await bucketKey('recovery-challenge', email);
  const raw = readStorage(key);
  if (!raw) return 1;
  try {
    const challenge = JSON.parse(raw) as IssuedChallenge;
    challenge.attempts += 1;
    writeStorage(key, JSON.stringify(challenge));
    return challenge.attempts;
  } catch {
    return 1;
  }
}

export async function consumeRecoveryChallenge(email: string): Promise<void> {
  const key = await bucketKey('recovery-challenge', email);
  const raw = readStorage(key);
  if (raw) {
    try {
      const challenge = JSON.parse(raw) as IssuedChallenge;
      challenge.consumed = true;
      writeStorage(key, JSON.stringify(challenge));
      return;
    } catch {
      // Fall through
    }
  }
  writeStorage(
    key,
    JSON.stringify({
      issuedAt: Date.now(),
      expiresAt: Date.now(),
      attempts: MAX_OTP_ATTEMPTS,
      consumed: true,
    } satisfies IssuedChallenge),
  );
}

function pruneExpiredConsumed(now: number): void {
  for (const [digest, entry] of consumedDigests.entries()) {
    if (entry.expiresAt <= now) {
      consumedDigests.delete(digest);
    }
  }
}

/**
 * Single-use replay guard backed by salted SHA-256 digests with explicit expiration.
 */
export async function hasBeenConsumed(
  scope: string,
  identifier: string,
  code: string,
  now = Date.now(),
): Promise<boolean> {
  pruneExpiredConsumed(now);
  const digest = await fingerprintToken(`${scope}:${identifier.toLowerCase()}`, code);
  const mem = consumedDigests.get(digest);
  if (mem && mem.expiresAt > now) return true;

  const raw = readStorage(`qbridge:used:${digest}`);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as ConsumedEntry;
    if (parsed.expiresAt > now) return true;
    removeStorage(`qbridge:used:${digest}`);
    return false;
  } catch {
    return false;
  }
}

export async function markTokenConsumed(
  scope: string,
  identifier: string,
  code: string,
  ttlMs = OTP_EXPIRY_MS,
  now = Date.now(),
): Promise<void> {
  pruneExpiredConsumed(now);
  const digest = await fingerprintToken(`${scope}:${identifier.toLowerCase()}`, code);
  const entry: ConsumedEntry = { expiresAt: now + ttlMs };
  consumedDigests.set(digest, entry);
  writeStorage(`qbridge:used:${digest}`, JSON.stringify(entry));
}

export function resetAllAuthSecurityStateForTests(): void {
  consumedDigests.clear();
  memoryStore.clear();
  volatileSessionPepper = generateSecureToken(32);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i += 1) {
        const k = window.sessionStorage.key(i);
        if (k && (k.startsWith('qbridge:sec:') || k.startsWith('qbridge:used:'))) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        window.sessionStorage.removeItem(k);
      }
    } catch {
      // Ignore
    }
  }
}
