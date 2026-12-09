import type { NextFunction, Request, Response } from 'express';
import { getCorsOrigins } from '../config/env';
import { ACCESS_TOKEN_COOKIE, parseCookies, REFRESH_TOKEN_COOKIE } from '../utils/cookies';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isAllowedOrigin(candidate: string, req: Request, allowedOrigins: string[]): boolean {
  if (allowedOrigins.includes(candidate)) return true;
  const host = req.headers.host;
  if (!host) return false;
  return candidate === `http://${host}` || candidate === `https://${host}`;
}

export function createCsrfMiddleware(customAllowedOrigins?: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const allowedOrigins = customAllowedOrigins ?? getCorsOrigins();
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';

    if (originHeader) {
      if (!isAllowedOrigin(originHeader, req, allowedOrigins)) {
        res.status(403).json({
          success: false,
          error: 'Cross-origin state-changing request rejected by CSRF policy.',
          code: 'CSRF_FORBIDDEN',
        });
        return;
      }
      next();
      return;
    }

    const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer.trim() : '';
    if (refererHeader) {
      try {
        const refOrigin = new URL(refererHeader).origin;
        if (!isAllowedOrigin(refOrigin, req, allowedOrigins)) {
          res.status(403).json({
            success: false,
            error: 'Referer origin rejected by CSRF policy.',
            code: 'CSRF_FORBIDDEN',
          });
          return;
        }
        next();
        return;
      } catch {
        res.status(403).json({
          success: false,
          error: 'Invalid Referer header.',
          code: 'CSRF_FORBIDDEN',
        });
        return;
      }
    }

    // If cookies are attached without any Origin/Referer in a non-CORS state-changing call, reject
    const cookies = parseCookies(req.headers.cookie);
    const hasAuthCookie = Boolean(cookies[ACCESS_TOKEN_COOKIE] || cookies[REFRESH_TOKEN_COOKIE]);
    if (hasAuthCookie && req.headers['sec-fetch-site'] === 'cross-site') {
      res.status(403).json({
        success: false,
        error: 'Cross-site request blocked by CSRF protection.',
        code: 'CSRF_FORBIDDEN',
      });
      return;
    }

    next();
  };
}
