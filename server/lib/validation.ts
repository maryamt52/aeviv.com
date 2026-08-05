import type { z } from 'zod';
import type { Context } from 'hono';

/**
 * A consistent 400 response for a failed Zod parse: the top-level `error`
 * is the first field's actual message (e.g. "Password must be at least 10
 * characters.") instead of a generic "Invalid input." — a client can't act
 * on "invalid input" alone. `issues` still carries the full per-field
 * breakdown for any caller that wants to render it inline per-field.
 */
export function validationErrorResponse(c: Context, error: z.ZodError) {
  const firstMessage = error.issues[0]?.message ?? 'Invalid input.';
  return c.json({ error: firstMessage, issues: error.flatten() }, 400);
}
