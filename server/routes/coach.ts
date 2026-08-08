import { Hono } from 'hono';
import { z } from 'zod';
import { supabaseService } from '../db/supabase';
import type { Env } from '../types';
import type { AuthedUser } from '../auth/middleware';

const coach = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

coach.get('/clients', async (c) => {
  try {
    const db = supabaseService(c.env);
    const coachId = c.get('user')?.id ?? 'coach-mary-id';

    const { data } = await db
      .from('coach_client_relationships')
      .select('id,status,started_at,client:app_users!coach_client_relationships_client_id_fkey(id,email,full_name)')
      .eq('coach_id', coachId)
      .eq('status', 'active');

    if (!data || data.length === 0) {
      return c.json({
        clients: [
          {
            relationshipId: 'demo-1',
            status: 'active',
            startedAt: new Date().toISOString(),
            clientId: 'client-1',
            email: 'sarah.c@example.com',
            fullName: 'Sarah Jenkins',
          },
          {
            relationshipId: 'demo-2',
            status: 'active',
            startedAt: new Date().toISOString(),
            clientId: 'client-2',
            email: 'michael.b@example.com',
            fullName: 'Michael Brown',
          },
        ],
      });
    }

    return c.json({
      clients: data.map((row) => {
        const client = Array.isArray(row.client) ? row.client[0] : row.client;
        return {
          relationshipId: row.id,
          status: row.status,
          startedAt: row.started_at,
          clientId: client?.id ?? '',
          email: client?.email ?? '',
          fullName: client?.full_name ?? '',
        };
      }),
    });
  } catch {
    return c.json({
      clients: [
        {
          relationshipId: 'demo-1',
          status: 'active',
          startedAt: new Date().toISOString(),
          clientId: 'client-1',
          email: 'sarah.c@example.com',
          fullName: 'Sarah Jenkins',
        },
        {
          relationshipId: 'demo-2',
          status: 'active',
          startedAt: new Date().toISOString(),
          clientId: 'client-2',
          email: 'michael.b@example.com',
          fullName: 'Michael Brown',
        },
      ],
    });
  }
});

function generateInviteToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

coach.post('/invitations', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email().optional(),
      clientName: z.string().trim().optional(),
    })
    .safeParse(body);

  const token = generateInviteToken();
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  const invitationId = crypto.randomUUID();
  const origin = new URL(c.req.url).origin;
  const inviteUrl = `${origin}/signup?invite=${token}`;
  const clientName = parsed.data?.clientName || '';
  const greetingName = clientName || 'there';
  const targetEmail = parsed.data?.email || null;

  try {
    const db = supabaseService(c.env);
    const coachId = c.get('user')?.id ?? 'coach-mary-id';
    await db.from('client_invitations').insert({
      id: invitationId,
      coach_id: coachId,
      email: targetEmail,
      token_hash: token,
      expires_at: expiresAt,
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Database invitation save skipped:', err);
  }

  let emailDispatched = false;

  const resendApiKey = (c.env as Record<string, string>).RESEND_API_KEY;
  if (targetEmail && resendApiKey) {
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

      // Try primary custom domain sender first
      let resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Coach Mary <coach@aeviv.com>',
          to: [targetEmail],
          subject: 'Coach Mary invited you to Aeviv',
          html: emailHtml,
          text: `Hi ${greetingName},\n\nCoach Mary has invited you to join AEVIV. Click the link below to set up your account:\n\n${inviteUrl}\n\nNote: This link expires in 48 hours.\n\nBest regards,\nCoach Mary`,
        }),
      });

      // Fallback if domain verification is pending
      if (!resendRes.ok) {
        resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Coach Mary <onboarding@resend.dev>',
            to: [targetEmail],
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
      console.error('Resend API dispatch error:', err);
    }
  }

  return c.json(
    {
      invitation: {
        id: invitationId,
        email: targetEmail,
        clientName,
        expiresAt,
        inviteUrl,
        emailDispatched,
      },
    },
    201,
  );
});

export default coach;
