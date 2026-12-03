'use strict';

// Tiny in-memory per-user rate limiter for the expensive endpoints (outbound
// fetches, imports). No dependency: a Map of userId -> { count, resetAt }.
// Entries expire lazily; the map is cleared when it grows past MAX_ENTRIES.

const MAX_ENTRIES = 10000;

/**
 * @param {{ windowMs?: number, limit?: number, message?: string }} [options]
 * @returns {import('express').RequestHandler}
 */
function createRateLimit({
  windowMs = 60_000,
  limit = 30,
  message = 'Too many requests, please slow down.',
} = {}) {
  /** @type {Map<number, { count: number, resetAt: number }>} */
  const buckets = new Map();

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const userId = req.userId;
    if (userId === undefined) return next(); // unauthenticated: auth answers 401
    let bucket = buckets.get(userId);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(userId, bucket);
      if (buckets.size > MAX_ENTRIES) buckets.clear();
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      res.setHeader('Retry-After', Math.ceil((bucket.resetAt - now) / 1000));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

module.exports = { createRateLimit };
