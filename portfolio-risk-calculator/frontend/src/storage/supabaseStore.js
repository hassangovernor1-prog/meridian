// Account storage: Meridian's data in Supabase (Postgres), one user at a time.
//
// Every request runs as the signed-in user, so row level security limits it
// to their own rows (supabase/migrations/*_meridian_accounts.sql). Portfolio
// saves go through the save_portfolio function, which writes a portfolio and
// its transaction changes in one transaction and refuses a save based on an
// out-of-date version, so two tabs or devices can't overwrite each other.
//
// Implements the store interface described in docs/ARCHITECTURE.md section 5.

import { SCHEMA_VERSION, parseState } from '../state/schema.js';
import { diffStates, portfolioToRecord, rowToPortfolio, transactionToRow } from './supabaseRows.js';

export class ConflictError extends Error {
  constructor() {
    super('This data was changed in another tab or on another device.');
    this.name = 'ConflictError';
  }
}

export class StoreError extends Error {
  constructor(message) {
    super(message);
    this.name = 'StoreError';
  }
}

const PAGE_SIZE = 1000; // Supabase returns at most 1000 rows per request
const INSERT_CHUNK = 500; // save_portfolio accepts up to 1000 rows per call
const REFRESH_AFTER_MS = 60_000;

const PORTFOLIO_COLUMNS = 'id, name, is_demo, next_seq, targets, price_marks, version, created_at';
const TRANSACTION_COLUMNS = 'id, portfolio_id, seq, type, trade_date, ticker, shares, price, amount, fee, note, created_at';

export function describeError(error) {
  if (error.code === 'PGRST205' || error.code === 'PGRST202') {
    return 'The account database isn’t reachable yet: its API can’t see the tables. Restarting the Supabase project usually fixes this.';
  }
  if (error.code === '42501') return 'The database refused this request (permission denied).';
  if (error.code === '23505') return 'That record already exists.';
  if (error.code === '23514') return 'The database rejected a value that breaks one of its rules.';
  if (error.message?.includes('Failed to fetch')) return 'Couldn’t reach the database. Check your connection and try again.';
  return error.message || 'Unknown database error.';
}

/** Reads every row of a query, a page at a time, so nothing is cut off at 1000. */
async function fetchAll(buildQuery) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery().range(from, from + PAGE_SIZE - 1);
    if (error) throw new StoreError(describeError(error));
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

export function createSupabaseStore(client, userId, { target = globalThis.window } = {}) {
  let saved = null; // The state the server is known to hold
  const versions = new Map(); // portfolio id -> version on the server
  let watchlistId = null;
  let preferences = {};
  let lastLoad = 0;

  const check = ({ error }) => {
    if (error) throw new StoreError(describeError(error));
  };

  async function ensureWatchlist() {
    if (watchlistId) return watchlistId;
    const created = await client.from('watchlists').insert({ name: 'Watchlist' }).select('id').single();
    if (created.error?.code === '23505') {
      const existing = await client.from('watchlists').select('id').eq('name', 'Watchlist').single();
      check(existing);
      watchlistId = existing.data.id;
    } else {
      check(created);
      watchlistId = created.data.id;
    }
    return watchlistId;
  }

  async function savePortfolio(op) {
    const { portfolio } = op;
    let expected = op.isNew ? null : versions.get(portfolio.id);
    if (!op.isNew && expected === undefined) throw new ConflictError();
    const record = portfolioToRecord(portfolio);
    const rows = [...op.insert].sort((a, b) => a.seq - b.seq).map(transactionToRow);
    let remove = op.remove;
    let offset = 0;
    do {
      const { data, error } = await client.rpc('save_portfolio', {
        p_portfolio: record,
        p_expected_version: expected,
        p_insert: rows.slice(offset, offset + INSERT_CHUNK),
        p_delete: remove,
      });
      if (error) {
        if (error.hint === 'version_conflict') throw new ConflictError();
        throw new StoreError(describeError(error));
      }
      expected = data;
      versions.set(portfolio.id, data);
      remove = [];
      offset += INSERT_CHUNK;
    } while (offset < rows.length);
  }

  async function apply(op) {
    switch (op.kind) {
      case 'savePortfolio':
        return savePortfolio(op);
      case 'deletePortfolio':
        check(await client.from('portfolios').delete().eq('id', op.id));
        versions.delete(op.id);
        return undefined;
      case 'addWatch': {
        const id = await ensureWatchlist();
        const result = await client.from('watchlist_items').insert({ watchlist_id: id, ticker: op.ticker, ...(op.addedAt ? { added_at: op.addedAt } : {}) });
        if (result.error?.code !== '23505') check(result);
        return undefined;
      }
      case 'removeWatch':
        if (watchlistId) check(await client.from('watchlist_items').delete().eq('watchlist_id', watchlistId).eq('ticker', op.ticker));
        return undefined;
      case 'preferences':
        preferences = { ...preferences, activePortfolioId: op.activePortfolioId };
        check(await client.from('profiles').update({ preferences }).eq('id', userId));
        return undefined;
      default:
        throw new Error(`Unknown operation ${op.kind}`);
    }
  }

  return {
    kind: 'account',
    label: 'Saved to your account',

    async load() {
      const portfolios = await fetchAll(() => client.from('portfolios').select(PORTFOLIO_COLUMNS).order('created_at').order('id'));
      const transactions = await fetchAll(() => client.from('transactions').select(TRANSACTION_COLUMNS).order('portfolio_id').order('seq'));
      const lists = await client.from('watchlists').select('id').order('created_at').limit(1);
      check(lists);
      watchlistId = lists.data[0]?.id ?? null;
      const items = watchlistId
        ? await fetchAll(() => client.from('watchlist_items').select('ticker, added_at').eq('watchlist_id', watchlistId).order('added_at'))
        : [];
      const profile = await client.from('profiles').select('preferences').eq('id', userId).maybeSingle();
      check(profile);
      preferences = profile.data?.preferences ?? {};

      const byPortfolio = new Map();
      for (const t of transactions) {
        if (!byPortfolio.has(t.portfolio_id)) byPortfolio.set(t.portfolio_id, []);
        byPortfolio.get(t.portfolio_id).push(t);
      }
      const raw = {
        schemaVersion: SCHEMA_VERSION,
        activePortfolioId: preferences.activePortfolioId ?? null,
        portfolios: portfolios.map((row) => rowToPortfolio(row, byPortfolio.get(row.id) ?? [])),
        watchlist: items.map((i) => ({ ticker: i.ticker, addedAt: i.added_at })),
      };
      let state;
      try {
        state = parseState(raw);
      } catch (error) {
        throw new StoreError(`Your saved data didn’t pass Meridian’s checks: ${error.message}`);
      }
      versions.clear();
      for (const row of portfolios) versions.set(row.id, row.version);
      saved = state;
      lastLoad = Date.now();
      return { state, notice: null };
    },

    async save(_previous, next) {
      for (const op of diffStates(saved, next)) await apply(op);
      saved = next;
    },

    // Reloads when the tab comes back into view after a while, to pick up
    // changes made on another device.
    subscribe(onChange) {
      if (!target?.document?.addEventListener) return () => {};
      const handler = () => {
        if (target.document.visibilityState === 'visible' && Date.now() - lastLoad > REFRESH_AFTER_MS) onChange();
      };
      target.document.addEventListener('visibilitychange', handler);
      return () => target.document.removeEventListener('visibilitychange', handler);
    },
  };
}