import type { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger';

export function errorMiddleware(
  err: Error & { statusCode?: number; code?: string },
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  logger.error('ErrorMiddleware', `${statusCode} - ${err.message}`, err);

  res.status(statusCode).json({
    error: err.message || 'Internal server error',
    code: err.code || 'INTERNAL_ERROR',
  });
}
