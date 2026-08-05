import { describe, expect, it } from 'vitest';
import {
  generateSessionToken,
  sessionExpiryFromNow,
  isSessionExpired,
  buildSessionCookie,
  buildExpiredSessionCookie,
  hashIp,
} from './session';

describe('session tokens', () => {
  it('generates unique, sufficiently long tokens', () => {
    const a = generateSessionToken();
    const b = generateSessionToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(64); // 32 bytes hex-encoded
  });
});

describe('session expiry', () => {
  it('flags a past expiry as expired', () => {
    const past = new Date(Date.now() - 1000).toISOString();
    expect(isSessionExpired(past)).toBe(true);
  });

  it('flags a future expiry as not expired', () => {
    const future = sessionExpiryFromNow().toISOString();
    expect(isSessionExpired(future)).toBe(false);
  });
});

describe('session cookies', () => {
  it('marks the cookie Secure outside local development', () => {
    const cookie = buildSessionCookie('token123', { secure: true });
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('omits Secure for local development over http', () => {
    const cookie = buildSessionCookie('token123', { secure: false });
    expect(cookie).not.toContain('Secure');
  });

  it('expires the cookie immediately on logout', () => {
    const cookie = buildExpiredSessionCookie({ secure: true });
    expect(cookie).toContain('Max-Age=0');
  });
});

describe('IP hashing', () => {
  it('never stores the raw IP and is deterministic for the same pepper', async () => {
    const hash1 = await hashIp('203.0.113.5', 'pepper-a');
    const hash2 = await hashIp('203.0.113.5', 'pepper-a');
    expect(hash1).toBe(hash2);
    expect(hash1).not.toContain('203.0.113.5');
  });

  it('produces a different hash for a different pepper', async () => {
    const hash1 = await hashIp('203.0.113.5', 'pepper-a');
    const hash2 = await hashIp('203.0.113.5', 'pepper-b');
    expect(hash1).not.toBe(hash2);
  });
});
