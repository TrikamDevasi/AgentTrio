import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './env';

let adminClient: SupabaseClient | null = null;
let authClient: SupabaseClient | null = null;
let cachedConfigKey = '';

function ensureClients() {
  const cfg = getSupabaseConfig();
  if (!cfg.isConfigured) {
    return { admin: null, auth: null };
  }

  const configKey = `${cfg.url}|${cfg.anonKey}|${cfg.serviceRoleKey}`;
  if (configKey !== cachedConfigKey || !adminClient || !authClient) {
    cachedConfigKey = configKey;
    adminClient = createClient(cfg.url, cfg.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    authClient = createClient(cfg.url, cfg.anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }

  return { admin: adminClient, auth: authClient };
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  return ensureClients().admin;
}

export function getSupabaseAuthClient(): SupabaseClient | null {
  return ensureClients().auth;
}
