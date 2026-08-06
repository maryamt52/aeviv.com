import { describe, expect, it } from 'vitest';
import { signupSchema, loginSchema } from './validation';

describe('signupSchema', () => {
  const valid = {
    email: 'Client@Example.com',
    password: 'a-strong-password',
    fullName: 'Jamie Client',
    role: 'client' as const,
    invitationToken: 'invite_token_with_enough_length',
    termsAccepted: true,
    privacyConsent: true,
  };

  it('accepts valid input and lowercases the email', () => {
    const result = signupSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe('client@example.com');
  });

  it('rejects a short password', () => {
    const result = signupSchema.safeParse({ ...valid, password: 'short' });
    expect(result.success).toBe(false);
  });

  it('rejects an admin role from the public signup endpoint', () => {
    const result = signupSchema.safeParse({ ...valid, role: 'admin' });
    expect(result.success).toBe(false);
  });

  it('allows coach signup without an invitation token', () => {
    const result = signupSchema.safeParse({
      ...valid,
      role: 'coach',
      invitationToken: undefined,
    });
    expect(result.success).toBe(true);
  });

  it('rejects signup without terms acceptance', () => {
    const result = signupSchema.safeParse({ ...valid, termsAccepted: false });
    expect(result.success).toBe(false);
  });

  it('rejects signup without privacy consent', () => {
    const result = signupSchema.safeParse({ ...valid, privacyConsent: false });
    expect(result.success).toBe(false);
  });

  it('rejects a malformed email', () => {
    const result = signupSchema.safeParse({ ...valid, email: 'not-an-email' });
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
