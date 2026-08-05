/**
 * Invitation and email-verification tokens follow the same rule as session
 * tokens: the raw value is returned to the caller exactly once and never
 * stored — only its SHA-256 hash lives in the database. A leaked database
 * row can't be replayed as a real invitation or verification link.
 */

const TOKEN_BYTES = 32;
export const INVITATION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isExpired(expiresAtIso: string, now: Date = new Date()): boolean {
  return new Date(expiresAtIso).getTime() <= now.getTime();
}
