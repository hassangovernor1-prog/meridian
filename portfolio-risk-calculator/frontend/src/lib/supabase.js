// The Supabase client, when accounts are configured.
//
// VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY come from
// frontend/.env.local (or the hosting provider). The publishable key is
// designed to be public: every request is still limited by the database's
// row level security. Without both values Meridian runs in development mode
// and saves to this browser only.

import { createClient } from '@supabase/supabase-js';

const env = import.meta.env ?? {};
const url = env.VITE_SUPABASE_URL?.trim() || '';
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || '';

/** Set when the configuration is present but unusable, so the app can say why. */
export let configError = null;
if (key.startsWith('sb_secret_') || key.includes('service_role')) {
  configError = 'The Supabase key in this build is a secret key. Use the publishable key (sb_publishable_…) and delete the secret one.';
} else if (url && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) {
  configError = 'VITE_SUPABASE_URL must look like https://<project>.supabase.co.';
}

export const isSupabaseConfigured = Boolean(url && key) && configError === null;

export const supabase = isSupabaseConfigured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;