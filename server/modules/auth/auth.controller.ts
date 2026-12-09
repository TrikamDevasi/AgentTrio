import type { Request, Response } from 'express';
import { getSupabaseAdminClient, getSupabaseAuthClient } from '../../config/supabase';
import type { AuthenticatedUser } from '../../middleware/auth.middleware';
import { clearAuthCookies, setAuthCookies } from '../../utils/cookies';
import { logger } from '../../utils/logger';
import { validateLoginInput, validateRegisterInput } from './auth.validation';

export interface AuthServiceDeps {
  createUser(params: {
    name: string;
    email: string;
    password: string;
  }): Promise<
    | { ok: true; user: AuthenticatedUser }
    | { ok: false; status: 409 | 500; error: string }
  >;
  signInWithPassword(params: {
    email: string;
    password: string;
  }): Promise<{
    user: AuthenticatedUser | null;
    session?: { access_token: string; refresh_token?: string; expires_in?: number };
    error?: string;
  }>;
}

function createSupabaseAuthDeps(): AuthServiceDeps | null {
  const admin = getSupabaseAdminClient();
  const auth = getSupabaseAuthClient();
  if (!admin || !auth) return null;

  return {
    async createUser({ name, email, password }) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name },
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (
          msg.includes('already') ||
          msg.includes('exists') ||
          msg.includes('duplicate') ||
          error.status === 422 ||
          error.status === 409
        ) {
          return {
            ok: false,
            status: 409,
            error: 'An account with this email already exists.',
          };
        }
        return {
          ok: false,
          status: 500,
          error: 'Unable to create account right now. Please try again.',
        };
      }

      if (!data.user) {
        return { ok: false, status: 500, error: 'Unable to create account.' };
      }

      return {
        ok: true,
        user: {
          id: data.user.id,
          email: data.user.email ?? email,
          name,
        },
      };
    },

    async signInWithPassword({ email, password }) {
      const { data, error } = await auth.auth.signInWithPassword({ email, password });
      if (error || !data.user || !data.session) {
        return { user: null, error: 'Invalid email or password.' };
      }
      const nameMeta = data.user.user_metadata?.name;
      const name =
        typeof nameMeta === 'string' && nameMeta.trim()
          ? nameMeta.trim()
          : (data.user.email ?? email).split('@')[0];
      return {
        user: {
          id: data.user.id,
          email: data.user.email ?? email,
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

export function createAuthHandlers(customDeps?: AuthServiceDeps) {
  const register = async (req: Request, res: Response) => {
    const deps = customDeps ?? createSupabaseAuthDeps();
    if (!deps) {
      res.status(503).json({
        success: false,
        error: 'Supabase authentication is not configured on the server.',
        code: 'SUPABASE_NOT_CONFIGURED',
      });
      return;
    }

    const check = validateRegisterInput(req.body);
    if (!check.valid || !check.sanitized) {
      res.status(400).json({
        success: false,
        error: Object.values(check.errors).join(' '),
        fieldErrors: check.errors,
      });
      return;
    }

    try {
      const created = await deps.createUser(check.sanitized);
      if (!created.ok) {
        res.status(created.status).json({
          success: false,
          error: created.error,
        });
        return;
      }

      const signedIn = await deps.signInWithPassword({
        email: check.sanitized.email,
        password: check.sanitized.password,
      });

      if (!signedIn.user || !signedIn.session) {
        res.status(500).json({
          success: false,
          error: 'Account created, but session initialization failed. Please sign in.',
        });
        return;
      }

      setAuthCookies(res, signedIn.session);
      logger.info('AuthController', `Registered user ${created.user.id}`);

      res.status(201).json({
        success: true,
        data: { user: created.user },
      });
    } catch (err) {
      logger.error('AuthController', 'Registration error', err);
      res.status(500).json({
        success: false,
        error: 'Unable to complete registration. Please try again.',
      });
    }
  };

  const login = async (req: Request, res: Response) => {
    const deps = customDeps ?? createSupabaseAuthDeps();
    if (!deps) {
      res.status(503).json({
        success: false,
        error: 'Supabase authentication is not configured on the server.',
        code: 'SUPABASE_NOT_CONFIGURED',
      });
      return;
    }

    const check = validateLoginInput(req.body);
    if (!check.valid || !check.sanitized) {
      res.status(400).json({
        success: false,
        error: Object.values(check.errors).join(' '),
        fieldErrors: check.errors,
      });
      return;
    }

    try {
      const signedIn = await deps.signInWithPassword(check.sanitized);
      if (!signedIn.user || !signedIn.session) {
        res.status(401).json({
          success: false,
          error: 'Invalid email or password.',
        });
        return;
      }

      setAuthCookies(res, signedIn.session);
      logger.info('AuthController', `Signed in user ${signedIn.user.id}`);

      res.status(200).json({
        success: true,
        data: { user: signedIn.user },
      });
    } catch (err) {
      logger.error('AuthController', 'Login error', err);
      res.status(500).json({
        success: false,
        error: 'Unable to sign in right now. Please try again.',
      });
    }
  };

  const logout = (_req: Request, res: Response) => {
    clearAuthCookies(res);
    res.status(200).json({ success: true });
  };

  const me = (req: Request, res: Response) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required. Please sign in.',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: { user: req.user },
    });
  };

  return { register, login, logout, me };
}
