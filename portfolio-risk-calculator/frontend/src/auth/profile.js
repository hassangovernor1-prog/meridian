// The user's profile: display name, starting capital, risk preference and
// onboarding status. Stored in the `profiles` table for accounts, or in this
// browser in development mode.

import { StateError } from '../state/schema.js';

export const RISK_LEVELS = Object.freeze([
  { id: 'conservative', label: 'Conservative', description: 'Protecting capital matters more than growth. Large drops are hard to accept.' },
  { id: 'moderate', label: 'Moderate', description: 'A balance of growth and stability. Some declines are acceptable.' },
  { id: 'growth', label: 'Growth', description: 'Long-term growth is the priority. Sizable temporary declines are acceptable.' },
  { id: 'aggressive', label: 'Aggressive', description: 'Maximum growth. Very large temporary declines are acceptable.' },
]);

export const DEVICE_PROFILE_KEY = 'meridian:profile:v1';

export const emptyProfile = () => ({
  displayName: '',
  initialCapital: null,
  riskTolerance: null,
  onboardedAt: null,
});

/** Checks the fields a user can edit and returns a clean copy of the ones given. */
export function cleanProfilePatch(patch) {
  const out = {};
  if ('displayName' in patch) {
    const name = typeof patch.displayName === 'string' ? patch.displayName.trim().replace(/\s+/g, ' ') : '';
    if (name.length > 60) throw new StateError('Use 60 characters or fewer for your name.');
    out.displayName = name;
  }
  if ('initialCapital' in patch) {
    const v = patch.initialCapital;
    if (v !== null && (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1e12)) {
      throw new StateError('Starting capital must be a number of 0 or more.');
    }
    out.initialCapital = v;
  }
  if ('riskTolerance' in patch) {
    if (patch.riskTolerance !== null && !RISK_LEVELS.some((r) => r.id === patch.riskTolerance)) {
      throw new StateError('Choose a risk preference.');
    }
    out.riskTolerance = patch.riskTolerance;
  }
  if ('onboardedAt' in patch) out.onboardedAt = patch.onboardedAt;
  return out;
}

export const profileFromRow = (row) => ({
  displayName: row.display_name ?? '',
  initialCapital: row.initial_capital === null || row.initial_capital === undefined ? null : Number(row.initial_capital),
  riskTolerance: row.risk_tolerance ?? null,
  onboardedAt: row.onboarded_at ?? null,
});

export function profileToRow(patch) {
  const row = {};
  if ('displayName' in patch) row.display_name = patch.displayName || null;
  if ('initialCapital' in patch) row.initial_capital = patch.initialCapital;
  if ('riskTolerance' in patch) row.risk_tolerance = patch.riskTolerance;
  if ('onboardedAt' in patch) row.onboarded_at = patch.onboardedAt;
  return row;
}

/** Profile storage for development mode. */
export function createDeviceProfileStore(storage = globalThis.localStorage) {
  return {
    async load() {
      try {
        const raw = JSON.parse(storage.getItem(DEVICE_PROFILE_KEY) ?? 'null');
        return raw && typeof raw === 'object' ? { ...emptyProfile(), ...cleanProfilePatch(raw) } : emptyProfile();
      } catch {
        return emptyProfile();
      }
    },
    async update(current, patch) {
      const next = { ...current, ...cleanProfilePatch(patch) };
      storage.setItem(DEVICE_PROFILE_KEY, JSON.stringify(next));
      return next;
    },
  };
}

/** Profile storage in the `profiles` table. */
export function createAccountProfileStore(client, userId) {
  return {
    async load() {
      const { data, error } = await client.from('profiles').select('display_name, initial_capital, risk_tolerance, onboarded_at').eq('id', userId).maybeSingle();
      if (error) throw new Error(error.code === 'PGRST205' ? 'The account database isn’t reachable yet.' : error.message);
      if (!data) throw new Error('Your account has no profile record. It was probably created before the database was set up.');
      return profileFromRow(data);
    },
    async update(current, patch) {
      const clean = cleanProfilePatch(patch);
      const { data, error } = await client
        .from('profiles')
        .update(profileToRow(clean))
        .eq('id', userId)
        .select('display_name, initial_capital, risk_tolerance, onboarded_at')
        .single();
      if (error) throw new Error(error.message);
      return profileFromRow(data);
    },
  };
}