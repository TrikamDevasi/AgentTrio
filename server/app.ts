import express, { type RequestHandler } from 'express';
import { getGeminiModel, getSupabaseConfig } from './config/env';
import { createAuthMiddleware, type AuthSessionProvider } from './middleware/auth.middleware';
import { createCorsMiddleware, type CorsOptions } from './middleware/cors.middleware';
import { createCsrfMiddleware } from './middleware/csrf.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import { notFoundMiddleware } from './middleware/not-found.middleware';
import type { RateLimitOptions } from './middleware/rate-limit.middleware';
import type { AuthServiceDeps } from './modules/auth/auth.controller';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createEventsRouter } from './modules/events/events.routes';
import type { PlansRepository } from './modules/plans/plans.controller';
import { createPlansRouter } from './modules/plans/plans.routes';
import type { OrchestratorDeps } from './orchestration/event-orchestrator';

export interface CreateApiAppOptions {
  deps?: OrchestratorDeps;
  rateLimit?: RateLimitOptions | false;
  authRateLimit?: RateLimitOptions | false;
  cors?: CorsOptions;
  authDeps?: AuthServiceDeps;
  authSessionProvider?: AuthSessionProvider;
  authMiddleware?: RequestHandler | false;
  plansRepo?: PlansRepository;
}

export function createApiApp(options: CreateApiAppOptions = {}) {
  const app = express();

  app.use(createCorsMiddleware(options.cors));
  app.use(createCsrfMiddleware(options.cors?.allowedOrigins));
  app.use(express.json({ limit: '1mb' }));

  const resolvedAuthMiddleware: RequestHandler | false =
    options.authMiddleware !== undefined
      ? options.authMiddleware
      : options.authSessionProvider
        ? createAuthMiddleware(options.authSessionProvider)
        : createAuthMiddleware();

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      hasGeminiKey: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
      hasSupabase: getSupabaseConfig().isConfigured,
      model: getGeminiModel(),
    });
  });

  app.use(
    '/api/auth',
    createAuthRouter({
      deps: options.authDeps,
      authMiddleware: resolvedAuthMiddleware === false ? undefined : resolvedAuthMiddleware,
      rateLimit: options.authRateLimit,
    })
  );

  app.use(
    '/api/plans',
    createPlansRouter({
      repo: options.plansRepo,
      authMiddleware: resolvedAuthMiddleware === false ? undefined : resolvedAuthMiddleware,
    })
  );

  app.use(
    '/api/events',
    createEventsRouter({
      deps: options.deps,
      rateLimit: options.rateLimit,
      authMiddleware: resolvedAuthMiddleware,
    })
  );

  app.use('/api/*', notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
