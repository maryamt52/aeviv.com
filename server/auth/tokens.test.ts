import { describe, expect, it } from 'vitest';
import { generateInviteToken, hashToken } from './tokens';

describe('invitation tokens', () => {
  it('generates a 24-character hexadecimal token', () => {
    const token = generateInviteToken();

    expect(token).toMatch(/^[a-f0-9]{24}$/);
  });

  it('hashes tokens deterministically without returning the raw token', async () => {
    const token = '0123456789abcdef01234567';

    await expect(hashToken(token)).resolves.toBe(await hashToken(token));
    await expect(hashToken(token)).resolves.not.toBe(token);
    await expect(hashToken(token)).resolves.toMatch(/^[a-f0-9]{64}$/);
  });
});
