import type { NextFunction, Request, Response } from 'express';
import { getSupabaseAuthClient } from '../config/supabase';
import {
  ACCESS_TOKEN_COOKIE,
  clearAuthCookies,
  parseCookies,
  REFRESH_TOKEN_COOKIE,
  setAuthCookies,
} from '../utils/cookies';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export interface AuthSessionProvider {
  getUser(accessToken: string): Promise<{ user: AuthenticatedUser | null }>;
  refreshSession?(refreshToken: string): Promise<{
    user: AuthenticatedUser | null;
    session?: { access_token: string; refresh_token?: string; expires_in?: number };
  }>;
}

function defaultSupabaseSessionProvider(): AuthSessionProvider | null {
  const client = getSupabaseAuthClient();
  if (!client) return null;

  return {
    async getUser(accessToken: string) {
      const { data, error } = await client.auth.getUser(accessToken);
      if (error || !data.user) {
        return { user: null };
      }
      const nameMeta = data.user.user_metadata?.name;
      const name =
        typeof nameMeta === 'string' && nameMeta.trim()
          ? nameMeta.trim()
          : (data.user.email ?? 'User').split('@')[0];
      return {
        user: {
          id: data.user.id,
          email: data.user.email ?? '',
          name,
        },
      };
    },

    async refreshSession(refreshToken: string) {
      const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });
      if (error || !data.user || !data.session) {
        return { user: null };
      }
      const nameMeta = data.user.user_metadata?.name;
      const name =
        typeof nameMeta === 'string' && nameMeta.trim()
          ? nameMeta.trim()
          : (data.user.email ?? 'User').split('@')[0];
      return {
        user: {
          id: data.user.id,
          email: data.user.email ?? '',
          name,
        },
        session: {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
          expires_in: data.session.expires_in,
        },
      };
    },
  };
}

export function createAuthMiddleware(customProvider?: AuthSessionProvider) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const provider = customProvider ?? defaultSupabaseSessionProvider();
    if (!provider) {
      res.status(503).json({
        success: false,
        error: 'Authentication service is not configured on the server.',
        code: 'SUPABASE_NOT_CONFIGURED',
      });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const accessToken = cookies[ACCESS_TOKEN_COOKIE];
    const refreshToken = cookies[REFRESH_TOKEN_COOKIE];

    if (!accessToken && !refreshToken) {
      res.status(401).json({
        success: false,
        error: 'Authentication required. Please sign in.',
        code: 'UNAUTHENTICATED',
      });
      return;
    }

    try {
      if (accessToken) {
        const result = await provider.getUser(accessToken);
        if (result.user) {
          req.user = result.user;
          next();
          return;
        }
      }

      if (refreshToken && provider.refreshSession) {
        const refreshed = await provider.refreshSession(refreshToken);
        if (refreshed.user && refreshed.session) {
          setAuthCookies(res, refreshed.session);
          req.user = refreshed.user;
          next();
          return;
        }
      }

      clearAuthCookies(res);
      res.status(401).json({
        success: false,
        error: 'Invalid or expired session. Please sign in again.',
        code: 'SESSION_EXPIRED',
      });
    } catch {
      clearAuthCookies(res);
      res.status(401).json({
        success: false,
        error: 'Invalid or expired session. Please sign in again.',
        code: 'SESSION_EXPIRED',
      });
    }
  };
}

export const requireAuth = createAuthMiddleware();
