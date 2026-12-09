import { Router, type RequestHandler } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { createRateLimiter, type RateLimitOptions } from '../../middleware/rate-limit.middleware';
import type { OrchestratorDeps } from '../../orchestration/event-orchestrator';
import { createEventHandlers } from './events.controller';

export interface EventsRouterOptions {
  deps?: OrchestratorDeps;
  rateLimit?: RateLimitOptions | false;
  authMiddleware?: RequestHandler | false;
}

export function createEventsRouter(options: EventsRouterOptions = {}) {
  const router = Router();
  const handlers = createEventHandlers(options.deps);
  const limiter =
    options.rateLimit === false
      ? null
      : createRateLimiter(options.rateLimit ?? { windowMs: 60_000, maxRequests: 10 });

  const middlewares: RequestHandler[] = [];
  if (options.authMiddleware !== false) {
    middlewares.push(options.authMiddleware ?? requireAuth);
  }
  if (limiter) {
    middlewares.push(limiter);
  }

  router.post('/generate', ...middlewares, handlers.generateEventHandler);
  router.post('/generate/stream', ...middlewares, handlers.generateEventStreamHandler);

  return router;
}

export const eventsRouter = createEventsRouter();
