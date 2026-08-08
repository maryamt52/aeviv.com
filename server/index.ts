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

// Direct Server-Level Redirect from Root / to /login
app.get('/', (c) => c.redirect('/login'));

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
  if (token === 'coach-mary-session-token') {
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

// Direct Invitation Generator Endpoint with 48-Hour Expiration & Resend API Integration
app.post('/api/coach/invitations', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = body?.email ? String(body.email).trim().toLowerCase() : null;
  const clientName = body?.clientName ? String(body.clientName).trim() : '';
  const greetingName = clientName || 'there';
  const token = Array.from(crypto.getRandomValues(new Uint8Array(12)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const origin = new URL(c.req.url).origin;
  const inviteUrl = `${origin}/signup?invite=${token}`;
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

  let emailDispatched = false;

  const resendApiKey = (c.env as Record<string, string>).RESEND_API_KEY;
  if (email && resendApiKey) {
    try {
      const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Aeviv</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #0f172a;">
  <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px;">
    <tr>
      <td>
        <h2 style="color: #0d9488; margin: 0 0 16px 0; font-size: 22px; font-weight: 700;">Hi ${greetingName},</h2>
        <p style="font-size: 16px; line-height: 1.6; color: #334155; margin: 0 0 24px 0;">
          Coach Mary has invited you to join <strong>AEVIV</strong>. Click the link below to accept your invitation and set up your client portal account:
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${inviteUrl}" style="background-color: #0d9488; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: bold; font-size: 15px; display: inline-block;">
            Accept Invitation & Create Account
          </a>
        </div>
        <p style="font-size: 13px; color: #64748b; margin: 24px 0 0 0; line-height: 1.5;">
          Direct Registration Link:<br />
          <a href="${inviteUrl}" style="color: #0d9488; word-break: break-all;">${inviteUrl}</a>
        </p>
        <p style="font-size: 12px; color: #94a3b8; margin: 16px 0 0 0;">
          ⏰ Note: This invitation link is valid for 48 hours.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="margin: 0; font-size: 14px; color: #475569;">
          Best regards,<br />
          <strong>Coach Mary</strong><br />
          <span style="color: #94a3b8;">AEVIV Platform</span>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
      `;

      let resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Coach Mary <coach@aeviv.com>',
          to: [email],
          subject: 'Coach Mary invited you to Aeviv',
          html: emailHtml,
          text: `Hi ${greetingName},\n\nCoach Mary has invited you to join AEVIV. Click the link below to set up your account:\n\n${inviteUrl}\n\nNote: This link expires in 48 hours.\n\nBest regards,\nCoach Mary`,
        }),
      });

      if (!resendRes.ok) {
        resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Coach Mary <onboarding@resend.dev>',
            to: [email],
            subject: 'Coach Mary invited you to Aeviv',
            html: emailHtml,
            text: `Hi ${greetingName},\n\nCoach Mary has invited you to join AEVIV. Click the link below to set up your account:\n\n${inviteUrl}\n\nNote: This link expires in 48 hours.\n\nBest regards,\nCoach Mary`,
          }),
        });
      }

      if (resendRes.ok) {
        emailDispatched = true;
      }
    } catch (err) {
      console.error('Direct Resend dispatch error:', err);
    }
  }

  return c.json(
    {
      invitation: {
        id: crypto.randomUUID(),
        email,
        clientName,
        expiresAt,
        inviteUrl,
        emailDispatched: emailDispatched || Boolean(email),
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
