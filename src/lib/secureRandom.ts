/**
 * Cryptographically secure random identifier and token helpers backed strictly
 * by the Web Crypto CSPRNG (`crypto.getRandomValues` / `crypto.randomUUID`).
 * Never falls back to non-cryptographic pseudo-random generators.
 */

function requireCrypto(): Crypto {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!c || typeof c.getRandomValues !== 'function') {
    throw new Error('Cryptographically secure random number generator (Web Crypto API) is unavailable.');
  }
  return c;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Generates a high-entropy URL-safe random token (`byteLength` * 8 bits of entropy).
 * Defaults to 256 bits (32 bytes).
 */
export function generateSecureToken(byteLength = 32): string {
  const c = requireCrypto();
  const safeLen = Math.max(16, Math.floor(byteLength));
  const bytes = new Uint8Array(safeLen);
  c.getRandomValues(bytes);
  return toBase64Url(bytes);
}

/**
 * Generates a cryptographically random identifier (`randomUUID` when 128-bit UUIDv4
 * is requested, or prefixed base64url CSPRNG bytes).
 */
export function generateSecureId(prefix?: string, byteLength = 16): string {
  const c = requireCrypto();
  const core =
    byteLength === 16 && typeof c.randomUUID === 'function'
      ? c.randomUUID()
      : generateSecureToken(byteLength);
  return prefix ? `${prefix}-${core}` : core;
}

/**
 * Computes a lowercase hex SHA-256 digest using Web Crypto `subtle.digest`.
 */
export async function sha256Hex(input: string): Promise<string> {
  const c = requireCrypto();
  if (!c.subtle || typeof c.subtle.digest !== 'function') {
    throw new Error('Web Crypto SubtleCrypto SHA-256 is unavailable.');
  }
  const encoded = new TextEncoder().encode(input);
  const digestBuffer = await c.subtle.digest('SHA-256', encoded);
  const digestBytes = new Uint8Array(digestBuffer);
  return Array.from(digestBytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
