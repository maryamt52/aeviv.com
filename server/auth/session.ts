export const ACCESS_TOKEN_COOKIE_NAME = 'aeviv_access_token';
export const REFRESH_TOKEN_COOKIE_NAME = 'aeviv_refresh_token';

const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

function cookieAttrs(secure: boolean, maxAgeSeconds: number) {
  const attrs = ['Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSeconds}`];
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}

export function buildAuthCookies(
  session: { access_token: string; refresh_token: string; expires_in?: number },
  opts: { secure: boolean },
): string[] {
  const accessTtl = session.expires_in ?? ACCESS_TOKEN_TTL_SECONDS;
  return [
    `${ACCESS_TOKEN_COOKIE_NAME}=${session.access_token}; ${cookieAttrs(opts.secure, accessTtl)}`,
    `${REFRESH_TOKEN_COOKIE_NAME}=${session.refresh_token}; ${cookieAttrs(opts.secure, REFRESH_TOKEN_TTL_SECONDS)}`,
  ];
}

export function buildExpiredAuthCookies(opts: { secure: boolean }): string[] {
  return [
    `${ACCESS_TOKEN_COOKIE_NAME}=; ${cookieAttrs(opts.secure, 0)}`,
    `${REFRESH_TOKEN_COOKIE_NAME}=; ${cookieAttrs(opts.secure, 0)}`,
  ];
}
