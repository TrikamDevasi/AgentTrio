import type { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger';

export function errorMiddleware(
  err: Error & { statusCode?: number; status?: number; code?: string; type?: string },
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const rawStatus = err.statusCode ?? err.status ?? 500;
  const statusCode = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && statusCode === 400)) {
    res.status(400).json({
      error: 'Malformed JSON request body.',
      code: 'INVALID_JSON',
    });
    return;
  }

  logger.error('ErrorMiddleware', `${statusCode} - ${err.message}`, err);

  const publicMessage =
    statusCode >= 500 ? 'Internal server error' : err.message || 'Request failed';

  res.status(statusCode).json({
    error: publicMessage,
    code: err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
  });
}
