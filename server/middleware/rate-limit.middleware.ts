import type { NextFunction, Request, Response } from 'express';

export interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
  maxBuckets?: number;
  message?: string;
}

interface ClientBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: RateLimitOptions = {}) {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 10;
  const maxBuckets = options.maxBuckets ?? 10_000;
  const message =
    options.message ?? 'Too many requests. Please wait before trying again.';
  const buckets = new Map<string, ClientBucket>();

  const pruneExpired = (now: number) => {
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
    while (buckets.size >= maxBuckets) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  };

  return (req: Request, res: Response, next: NextFunction) => {
    // Rely on Express req.ip (which only trusts X-Forwarded-For when trust proxy is configured)
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';

    const now = Date.now();
    const existing = buckets.get(clientIp);

    if (!existing || existing.resetAt <= now) {
      if (buckets.size >= maxBuckets) {
        pruneExpired(now);
      }
      const resetAt = now + windowMs;
      buckets.set(clientIp, { count: 1, resetAt });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: message,
        code: 'RATE_LIMITED',
      });
      return;
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - existing.count)));
    next();
  };
}
