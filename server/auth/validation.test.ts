import { describe, expect, it } from 'vitest';
import { signupSchema, loginSchema } from './validation';

describe('signupSchema', () => {
  const valid = {
    inviteToken: 'some-invite-token',
    password: 'a-strong-password',
    fullName: 'Jamie Client',
    termsAccepted: true,
    privacyConsent: true,
  };

  it('accepts valid input', () => {
    const result = signupSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it('rejects a missing invite token', () => {
    const result = signupSchema.safeParse({ ...valid, inviteToken: '' });
    expect(result.success).toBe(false);
  });

  it('rejects a short password', () => {
    const result = signupSchema.safeParse({ ...valid, password: 'short' });
    expect(result.success).toBe(false);
  });

  it('rejects a single-word full name', () => {
    const result = signupSchema.safeParse({ ...valid, fullName: 'Jamie' });
    expect(result.success).toBe(false);
  });

  it('rejects a one-letter first or last name', () => {
    expect(signupSchema.safeParse({ ...valid, fullName: 'J Client' }).success).toBe(false);
    expect(signupSchema.safeParse({ ...valid, fullName: 'Jamie C' }).success).toBe(false);
  });

  it('accepts a two-letter first and last name', () => {
    expect(signupSchema.safeParse({ ...valid, fullName: 'Jo Li' }).success).toBe(true);
  });

  it('rejects signup without terms acceptance', () => {
    const result = signupSchema.safeParse({ ...valid, termsAccepted: false });
    expect(result.success).toBe(false);
  });

  it('rejects signup without privacy consent', () => {
    const result = signupSchema.safeParse({ ...valid, privacyConsent: false });
    expect(result.success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepts a valid login payload', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true);
  });

  it('rejects an empty password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false);
  });
});
