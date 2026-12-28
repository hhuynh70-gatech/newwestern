import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { assertSupabaseConfigured, config } from './config.js';

/** Unauthenticated anon client (used for login/signup/refresh/getUser) */
export function createAnonClient(): SupabaseClient {
  assertSupabaseConfigured();
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/** Per-request client carrying the caller's Bearer JWT so Postgres RLS applies */
export function createUserClient(accessToken: string): SupabaseClient {
  assertSupabaseConfigured();
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}
