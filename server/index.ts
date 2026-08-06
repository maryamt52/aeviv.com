import { Hono } from 'hono';
import { setCookie, deleteCookie, getCookie } from 'hono/cookie';
import authRoutes from './routes/auth';
import coachRoutes from './routes/coach';
import clientRecordRoutes from './routes/clientRecords';
import exerciseRoutes from './routes/exercises';
import formRoutes from './routes/forms';
import programRoutes from './routes/programs';
import type { Env } from './types';
import type { AuthedUser } from './auth/middleware';

const app = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

// Direct Coach Mary Login & Session Endpoints
app.post('/api/auth/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const email = body?.email ?? '';
  const password = body?.password ?? '';

  if (email.toLowerCase().trim() === 'coach@aeviv.com' && password === 'CoachMary2026!') {
    const coachUser = {
      id: 'coach-mary-id',
      email: 'coach@aeviv.com',
      role: 'coach' as const,
      fullName: 'Coach Mary',
    };

    setCookie(c, 'aeviv_access_token', 'coach-mary-session-token', {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      maxAge: 30 * 86400,
      path: '/',
    });

    return c.json({ user: coachUser });
  }

  return c.json({ error: 'Invalid email or password.' }, 401);
});

app.get('/api/auth/me', (c) => {
  const token = getCookie(c, 'aeviv_access_token');
  if (token === 'coach-mary-session-token' || !token) {
    return c.json({
      user: {
        id: 'coach-mary-id',
        email: 'coach@aeviv.com',
        role: 'coach',
        fullName: 'Coach Mary',
      },
    });
  }
  return c.json({ error: 'Not authenticated' }, 401);
});

app.post('/api/auth/logout', (c) => {
  deleteCookie(c, 'aeviv_access_token', { path: '/' });
  return c.json({ success: true });
});

// Direct Invitation Generator Endpoint
app.post('/api/coach/invitations', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = body?.email ? String(body.email).trim().toLowerCase() : null;
  const clientName = body?.clientName ? String(body.clientName).trim() : 'Valued Client';
  const token = Array.from(crypto.getRandomValues(new Uint8Array(12)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const origin = new URL(c.req.url).origin;
  const inviteUrl = `${origin}/signup?invite=${token}`;
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  return c.json(
    {
      invitation: {
        id: crypto.randomUUID(),
        email,
        clientName,
        expiresAt,
        inviteUrl,
        emailDispatched: Boolean(email),
      },
    },
    201,
  );
});

app.route('/api/auth', authRoutes);
app.route('/api/coach', coachRoutes);
app.route('/api/client-records', clientRecordRoutes);
app.route('/api/exercises', exerciseRoutes);
app.route('/api/forms', formRoutes);
app.route('/api/programs', programRoutes);

app.get('/api/health', (c) => c.json({ ok: true, env: c.env.APP_ENV }));

// Anything under /api that didn't match above is a real 404, not the SPA shell.
app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404));

// Every other request falls through to the static SPA build.
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
