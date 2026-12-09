import { Router } from 'express';
import { createRateLimiter, type RateLimitOptions } from '../../middleware/rate-limit.middleware';
import type { OrchestratorDeps } from '../../orchestration/event-orchestrator';
import { createEventHandlers } from './events.controller';

export interface EventsRouterOptions {
  deps?: OrchestratorDeps;
  rateLimit?: RateLimitOptions | false;
}

export function createEventsRouter(options: EventsRouterOptions = {}) {
  const router = Router();
  const handlers = createEventHandlers(options.deps);
  const limiter =
    options.rateLimit === false ? null : createRateLimiter(options.rateLimit ?? { windowMs: 60_000, maxRequests: 10 });

  if (limiter) {
    router.post('/generate', limiter, handlers.generateEventHandler);
    router.post('/generate/stream', limiter, handlers.generateEventStreamHandler);
  } else {
    router.post('/generate', handlers.generateEventHandler);
    router.post('/generate/stream', handlers.generateEventStreamHandler);
  }

  return router;
}

export const eventsRouter = createEventsRouter();
