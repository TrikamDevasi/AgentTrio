import type { NextFunction, Request, Response } from 'express';
import { getCorsOrigins } from '../config/env';

export interface CorsOptions {
  allowedOrigins?: string[];
}

export function createCorsMiddleware(options: CorsOptions = {}) {
  return (req: Request, res: Response, next: NextFunction) => {
    const allowedOrigins = options.allowedOrigins ?? getCorsOrigins();
    const requestOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';

    if (!requestOrigin) {
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    const hostHeader = req.headers.host;
    const isSameOrigin =
      Boolean(hostHeader) &&
      (requestOrigin === `http://${hostHeader}` || requestOrigin === `https://${hostHeader}`);

    const isAllowed = allowedOrigins.includes(requestOrigin) || isSameOrigin;

    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }

    if (req.method === 'OPTIONS') {
      if (!isAllowed) {
        res.status(403).json({
          error: 'Origin not permitted by CORS policy.',
          code: 'CORS_FORBIDDEN',
        });
        return;
      }
      res.status(204).end();
      return;
    }

    next();
  };
}
