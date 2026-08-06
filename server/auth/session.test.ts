import { describe, expect, it } from 'vitest';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
  buildAuthCookies,
  buildExpiredAuthCookies,
} from './session';

describe('Supabase auth cookies', () => {
  it('sets secure httpOnly cookies for access and refresh tokens', () => {
    const cookies = buildAuthCookies(
      { access_token: 'access-token', refresh_token: 'refresh-token', expires_in: 3600 },
      { secure: true },
    );

    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toContain(`${ACCESS_TOKEN_COOKIE_NAME}=access-token`);
    expect(cookies[1]).toContain(`${REFRESH_TOKEN_COOKIE_NAME}=refresh-token`);
    expect(cookies.join('\n')).toContain('HttpOnly');
    expect(cookies.join('\n')).toContain('SameSite=Lax');
    expect(cookies.join('\n')).toContain('Secure');
  });

  it('omits Secure for local development over http', () => {
    const cookies = buildAuthCookies(
      { access_token: 'access-token', refresh_token: 'refresh-token' },
      { secure: false },
    );
    expect(cookies.join('\n')).not.toContain('Secure');
  });

  it('expires both auth cookies on logout', () => {
    const cookies = buildExpiredAuthCookies({ secure: true });
    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toContain(`${ACCESS_TOKEN_COOKIE_NAME}=`);
    expect(cookies[1]).toContain(`${REFRESH_TOKEN_COOKIE_NAME}=`);
    expect(cookies.join('\n')).toContain('Max-Age=0');
  });
});
