import { Router, type RequestHandler } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { createRateLimiter, type RateLimitOptions } from '../../middleware/rate-limit.middleware';
import { createAuthHandlers, type AuthServiceDeps } from './auth.controller';

export interface AuthRouterOptions {
  deps?: AuthServiceDeps;
  authMiddleware?: RequestHandler;
  rateLimit?: RateLimitOptions | false;
}

export function createAuthRouter(options: AuthRouterOptions = {}) {
  const router = Router();
  const handlers = createAuthHandlers(options.deps);
  const protect = options.authMiddleware ?? requireAuth;

  const limiter =
    options.rateLimit === false
      ? null
      : createRateLimiter(options.rateLimit ?? { windowMs: 15 * 60_000, maxRequests: 15 });

  if (limiter) {
    router.post('/register', limiter, handlers.register);
    router.post('/login', limiter, handlers.login);
  } else {
    router.post('/register', handlers.register);
    router.post('/login', handlers.login);
  }

  router.post('/logout', handlers.logout);
  router.get('/me', protect, handlers.me);

  return router;
}
