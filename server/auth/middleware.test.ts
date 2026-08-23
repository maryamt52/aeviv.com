import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { requireAuth } from './middleware';
import type { Env } from '../types';

describe('requireAuth middleware', () => {
  it('rejects protected requests without a session', async () => {
    const app = new Hono<{ Bindings: Env }>();
    app.get('/protected', requireAuth, (c) => c.json({ ok: true }));

    const response = await app.request('https://aeviv.com/protected');

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Not authenticated.' });
  });

  it('allows the local development coach session only on localhost', async () => {
    const app = new Hono<{ Bindings: Env }>();
    app.get('/protected', requireAuth, (c) => c.json({ user: c.get('user') }));

    const localResponse = await app.request('http://localhost/protected', {
      headers: { Cookie: 'aeviv_access_token=coach-mary-session-token' },
    });
    expect(localResponse.status).toBe(200);
    await expect(localResponse.json()).resolves.toMatchObject({
      user: { email: 'coach@aeviv.com', role: 'coach' },
    });

    const productionResponse = await app.request('https://aeviv.com/protected', {
      headers: { Cookie: 'aeviv_access_token=coach-mary-session-token' },
    });
    expect(productionResponse.status).toBe(401);
  });
});
