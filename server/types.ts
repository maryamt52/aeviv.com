/**
 * Cloudflare Worker environment bindings. Keep this in sync with wrangler.jsonc.
 *
 * SESSION_SECRET is a Worker secret (set via `wrangler secret put SESSION_SECRET`
 * in production, or a local-only value in .dev.vars for development). It is
 * never committed and never has a default baked into code.
 */
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_ENV: 'development' | 'preview' | 'production';
  SESSION_SECRET: string;
}
