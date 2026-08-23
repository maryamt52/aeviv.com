import { Hono } from 'hono';
import authRoutes from './routes/auth';
import coachRoutes from './routes/coach';
import clientRecordRoutes from './routes/clientRecords';
import exerciseRoutes from './routes/exercises';
import formRoutes from './routes/forms';
import programRoutes from './routes/programs';
import type { Env } from './types';
import type { AuthedUser } from './auth/middleware';

const app = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

// Direct Server-Level Redirect from Root / to /login
app.get('/', (c) => c.redirect('/login'));

app.route('/api/auth', authRoutes);
app.route('/api/coach', coachRoutes);
app.route('/api/client-records', clientRecordRoutes);
app.route('/api/exercises', exerciseRoutes);
app.route('/api/forms', formRoutes);
app.route('/api/programs', programRoutes);

app.get('/api/health', (c) => c.json({ ok: true, env: c.env.APP_ENV }));

// Anything under /api that didn't match above is a real 404, not the SPA shell.
app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404));

// Every other request falls through to the static SPA build safely across all custom domains.
app.all('*', async (c) => {
  const url = new URL(c.req.url);
  const headers = new Headers(c.req.raw.headers);
  headers.delete('host');

  let assetResponse = await c.env.ASSETS.fetch(new Request(url.toString(), { method: c.req.method, headers }));
  if (assetResponse.status === 404 || assetResponse.status === 403) {
    const rootUrl = new URL('/', c.req.url);
    assetResponse = await c.env.ASSETS.fetch(new Request(rootUrl.toString(), { method: 'GET', headers }));
  }
  return assetResponse;
});

export default app;
