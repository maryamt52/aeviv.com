import { Hono } from 'hono';
import authRoutes from './routes/auth';
import coachRoutes from './routes/coach';
import programsRoutes from './routes/programs';
import templatesRoutes from './routes/templates';
import exercisesRoutes from './routes/exercises';
import clientWorkoutsRoutes from './routes/clientWorkouts';
import invitationsRoutes from './routes/invitations';
import type { Env } from './types';
import type { AuthedUser } from './auth/middleware';

const app = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

app.route('/api/auth', authRoutes);
// Mounted at the bare /api root: its own routes already carry full prefixes
// (/coach/invitations, /auth/coach-invitations, /invitations/:token) since
// it spans both the coach and auth namespaces.
app.route('/api', invitationsRoutes);
app.route('/api/coach', coachRoutes);
app.route('/api/coach/programs', programsRoutes);
app.route('/api/coach/templates', templatesRoutes);
app.route('/api/exercises', exercisesRoutes);
app.route('/api/client', clientWorkoutsRoutes);

app.get('/api/health', (c) => c.json({ ok: true, env: c.env.APP_ENV }));

// Anything under /api that didn't match above is a real 404, not the SPA shell.
app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404));

// Every other request falls through to the static SPA build.
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
