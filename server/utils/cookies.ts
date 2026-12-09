import type { CookieOptions, Response } from 'express';
import { env, getCookieDomain, getCorsOrigins } from '../config/env';

export const ACCESS_TOKEN_COOKIE = 'agent_trio_access_token';
export const REFRESH_TOKEN_COOKIE = 'agent_trio_refresh_token';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }

  return result;
}

function buildBaseCookieOptions(maxAge?: number): CookieOptions {
  const isProd = env.NODE_ENV === 'production';
  const domain = getCookieDomain();
  const isCrossOriginProd = isProd && getCorsOrigins().length > 0;
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isCrossOriginProd ? 'none' : 'lax',
    path: '/',
    ...(domain ? { domain } : {}),
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}

export function setAuthCookies(
  res: Response,
  session: { access_token: string; refresh_token?: string; expires_in?: number }
): void {
  const accessMaxAgeMs =
    typeof session.expires_in === 'number' && session.expires_in > 0
      ? session.expires_in * 1000
      : 60 * 60 * 1000;

  res.cookie(ACCESS_TOKEN_COOKIE, session.access_token, buildBaseCookieOptions(accessMaxAgeMs));

  if (session.refresh_token) {
    res.cookie(REFRESH_TOKEN_COOKIE, session.refresh_token, buildBaseCookieOptions(SEVEN_DAYS_MS));
  }
}

export function clearAuthCookies(res: Response): void {
  const clearOpts = buildBaseCookieOptions();
  res.clearCookie(ACCESS_TOKEN_COOKIE, clearOpts);
  res.clearCookie(REFRESH_TOKEN_COOKIE, clearOpts);
}
