import express from 'express';
import { getGeminiModel } from './config/env';
import { createCorsMiddleware, type CorsOptions } from './middleware/cors.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import { notFoundMiddleware } from './middleware/not-found.middleware';
import type { RateLimitOptions } from './middleware/rate-limit.middleware';
import { createEventsRouter } from './modules/events/events.routes';
import type { OrchestratorDeps } from './orchestration/event-orchestrator';

export interface CreateApiAppOptions {
  deps?: OrchestratorDeps;
  rateLimit?: RateLimitOptions | false;
  cors?: CorsOptions;
}

export function createApiApp(options: CreateApiAppOptions = {}) {
  const app = express();

  app.use(createCorsMiddleware(options.cors));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      hasGeminiKey: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
      model: getGeminiModel(),
    });
  });

  app.use(
    '/api/events',
    createEventsRouter({
      deps: options.deps,
      rateLimit: options.rateLimit,
    })
  );
  app.use('/api/*', notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
