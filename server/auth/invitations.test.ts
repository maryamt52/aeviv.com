import { describe, expect, it } from 'vitest';
import { generateToken, hashToken, isExpired } from './invitations';

describe('invitation tokens', () => {
  it('generates unique tokens', () => {
    expect(generateToken()).not.toBe(generateToken());
  });

  it('hashes deterministically without exposing the raw token', async () => {
    const token = generateToken();
    const hash1 = await hashToken(token);
    const hash2 = await hashToken(token);
    expect(hash1).toBe(hash2);
    expect(hash1).not.toContain(token);
  });

  it('produces different hashes for different tokens', async () => {
    expect(await hashToken('a')).not.toBe(await hashToken('b'));
  });
});

describe('isExpired', () => {
  it('flags a past date as expired', () => {
    expect(isExpired(new Date(Date.now() - 1000).toISOString())).toBe(true);
  });

  it('flags a future date as not expired', () => {
    expect(isExpired(new Date(Date.now() + 1000).toISOString())).toBe(false);
  });
});
