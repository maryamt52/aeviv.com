/**
 * Cloudflare Worker environment bindings. Keep this in sync with wrangler.jsonc.
 * Supabase values are Worker secrets/vars and must never be hard-coded.
 */
export interface Env {
  ASSETS: Fetcher;
  APP_ENV: 'development' | 'preview' | 'production';
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  RESEND_API_KEY?: string;
}
