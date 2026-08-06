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
