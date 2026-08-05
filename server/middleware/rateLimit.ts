import type { Context, Next } from 'hono';
import type { Env } from '../types';

/**
 * Minimal sliding-window rate limiter, keyed per Worker isolate.
 *
 * LIMITATION (intentional, documented): Workers run many isolates at the
 * edge, so this in-memory map is NOT a global limit — a determined attacker
 * distributed across PoPs could exceed it. This is a real first line of
 * defense against casual abuse and accidental retry storms, not a substitute
 * for a durable, global limiter.
 *
 * Upgrade path for production: replace this with Cloudflare's native Rate
 * Limiting binding (`unsafe.bindings` rate_limit, or the newer `ratelimit`
 * binding) or a Durable Object-backed counter, either of which is enforced
 * globally at the edge. Tracked as a follow-up before Milestone 1 ships to
 * production traffic.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(opts: { windowMs: number; max: number; keyPrefix: string }) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const ip = c.req.header('cf-connecting-ip') ?? 'unknown';
    const key = `${opts.keyPrefix}:${ip}`;
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
      return next();
    }

    if (bucket.count >= opts.max) {
      return c.json(
        { error: 'Too many requests. Please try again shortly.' },
        429,
        { 'Retry-After': String(Math.ceil((bucket.resetAt - now) / 1000)) },
      );
    }

    bucket.count += 1;
    return next();
  };
}
