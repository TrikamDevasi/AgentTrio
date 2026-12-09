import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { env, getCorsOrigins, getGeminiModel, getSupabaseConfig } from './config/env';
import { createAuthMiddleware, type AuthSessionProvider } from './middleware/auth.middleware';
import { createCorsMiddleware, type CorsOptions } from './middleware/cors.middleware';
import { createCsrfMiddleware } from './middleware/csrf.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import { notFoundMiddleware } from './middleware/not-found.middleware';
import { createRateLimiter, type RateLimitOptions } from './middleware/rate-limit.middleware';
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

function buildCspHeader(allowedOrigins: string[]): string {
  const isProd = env.NODE_ENV === 'production';
  const connectSources = ["'self'", ...allowedOrigins];
  if (!isProd) {
    connectSources.push('ws:', 'wss:');
  }
  return [
    "default-src 'self'",
    isProd ? "script-src 'self'" : "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    `connect-src ${connectSources.join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; ');
}

function createSecurityHeadersMiddleware(customAllowedOrigins?: string[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const allowedOrigins = customAllowedOrigins ?? getCorsOrigins();
    res.setHeader('Content-Security-Policy', buildCspHeader(allowedOrigins));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  };
}

export function createApiApp(options: CreateApiAppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (env.NODE_ENV === 'production' || process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }

  app.use(createSecurityHeadersMiddleware(options.cors?.allowedOrigins));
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

  const plansLimiter =
    options.rateLimit === false
      ? undefined
      : createRateLimiter({
          windowMs: 60_000,
          maxRequests: 60,
          message: 'Too many plan requests. Please wait a moment before trying again.',
        });

  app.use(
    '/api/plans',
    ...(plansLimiter ? [plansLimiter] : []),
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
