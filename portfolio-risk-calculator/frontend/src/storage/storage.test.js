// Tests for the account store against an in-memory stand-in for Supabase,
// plus the row mapping and import helpers. The real database rules are
// tested separately in tests/supabase_rls.test.mjs.
// Run with: npm test (from frontend/)

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { RISK_LEVELS, cleanProfilePatch, profileFromRow, profileToRow } from '../auth/profile.js';
import { buildLedger } from '../portfolio/ledger.js';
import * as actions from '../state/actions.js';
import { emptyState } from '../state/schema.js';
import { diffStates, rowToTransaction, transactionToRow } from './supabaseRows.js';
import { ConflictError, createSupabaseStore } from './supabaseStore.js';

const NOW = new Date('2026-12-18T12:00:00');
const USER = 'user-1';

/** A small in-memory imitation of the parts of supabase-js the store uses. */
function fakeSupabase() {
  const db = { portfolios: [], transactions: [], watchlists: [], watchlist_items: [], profiles: [{ id: USER, preferences: {} }] };
  const calls = [];
  function from(table) {
    const q = { table, op: 'select', filters: [], range: null, limit: null, payload: null, single: false, maybe: false };
    const api = {
      select: () => api,
      order: () => api,
      eq: (col, val) => (q.filters.push([col, val]), api),
      range: (a, b) => ((q.range = [a, b]), api),
      limit: (n) => ((q.limit = n), api),
      insert: (payload) => ((q.op = 'insert'), (q.payload = payload), api),
      update: (payload) => ((q.op = 'update'), (q.payload = payload), api),
      delete: () => ((q.op = 'delete'), api),
      single: () => ((q.single = true), api),
      maybeSingle: () => ((q.maybe = true), api),
      then: (resolve, reject) => Promise.resolve().then(() => run(q)).then(resolve, reject),
    };
    return api;
  }
  const match = (q) => (row) => q.filters.every(([c, v]) => row[c] === v);
  function run(q) {
    calls.push({ table: q.table, op: q.op, range: q.range });
    const rows = db[q.table];
    if (q.op === 'insert') {
      const items = (Array.isArray(q.payload) ? q.payload : [q.payload]).map((r) => ({ id: randomUUID(), created_at: NOW.toISOString(), ...r }));
      if (q.table === 'watchlists' && rows.some((r) => r.name === items[0].name)) return { data: null, error: { code: '23505', message: 'duplicate' } };
      rows.push(...items);
      return { data: q.single ? items[0] : items, error: null };
    }
    const hit = rows.filter(match(q));
    if (q.op === 'update') {
      hit.forEach((r) => Object.assign(r, q.payload));
      return { data: hit, error: null };
    }
    if (q.op === 'delete') {
      db[q.table] = rows.filter((r) => !match(q)(r));
      if (q.table === 'portfolios') db.transactions = db.transactions.filter((t) => !hit.some((p) => p.id === t.portfolio_id));
      return { data: hit, error: null };
    }
    let out = hit;
    if (q.range) out = out.slice(q.range[0], q.range[1] + 1);
    if (q.limit !== null) out = out.slice(0, q.limit);
    if (q.single) return { data: out[0] ?? null, error: out[0] ? null : { code: 'PGRST116', message: 'no rows' } };
    if (q.maybe) return { data: out[0] ?? null, error: null };
    return { data: out, error: null };
  }
  // Mirrors save_portfolio in the SQL migration.
  async function rpc(name, args) {
    calls.push({ rpc: name, insert: args.p_insert?.length ?? 0, expected: args.p_expected_version });
    const p = args.p_portfolio;
    let row = db.portfolios.find((r) => r.id === p.id);
    if (args.p_expected_version === null) {
      if (row) return { data: null, error: { code: '23505', message: 'duplicate key' } };
      row = { ...p, version: 1, created_at: p.created_at ?? NOW.toISOString() };
      db.portfolios.push(row);
    } else {
      if (!row || row.version !== args.p_expected_version) return { data: null, error: { code: 'P0001', hint: 'version_conflict', message: 'changed' } };
      Object.assign(row, p, { version: row.version + 1 });
    }
    db.transactions = db.transactions.filter((t) => !(t.portfolio_id === p.id && (args.p_delete ?? []).includes(t.id)));
    for (const t of args.p_insert ?? []) db.transactions.push({ ...t, portfolio_id: p.id });
    return { data: row.version, error: null };
  }
  return { client: { from, rpc }, db, calls };
}

const deposit = (amount, date = '2025-01-02') => ({ type: 'DEPOSIT', date, amount });

test('a portfolio survives a save and reload unchanged', async () => {
  const fake = fakeSupabase();
  const store = createSupabaseStore(fake.client, USER, { target: null });
  const { state: empty } = await store.load();
  assert.deepEqual(empty, emptyState());

  let { state, id } = actions.createPortfolio(empty, 'Main', NOW);
  state = actions.addTransaction(state, id, deposit(1_000), { now: NOW });
  state = actions.addTransaction(state, id, { type: 'BUY', date: '2025-01-03', ticker: 'AAPL', shares: 2.5, price: 100.25, fee: 1 }, { now: NOW });
  state = actions.setTargets(state, id, { AAPL: 60 });
  await store.save(empty, state);

  const reloaded = (await createSupabaseStore(fake.client, USER, { target: null }).load()).state;
  assert.equal(reloaded.activePortfolioId, id);
  const [a, b] = [state.portfolios[0], reloaded.portfolios[0]];
  assert.equal(b.name, 'Main');
  assert.deepEqual(b.targets, { AAPL: 60 });
  assert.deepEqual(
    b.transactions.map(({ createdAt: _c, ...t }) => t),
    a.transactions.map(({ createdAt: _c, ...t }) => t),
  );
  assert.equal(buildLedger(b.transactions).cash, buildLedger(a.transactions).cash);
});

test('only the changed rows are sent, with the expected version', async () => {
  const fake = fakeSupabase();
  const store = createSupabaseStore(fake.client, USER, { target: null });
  const { state: s0 } = await store.load();
  let { state: s1, id } = actions.createPortfolio(s0, 'Main', NOW);
  s1 = actions.addTransaction(s1, id, deposit(500), { now: NOW });
  await store.save(s0, s1);
  fake.calls.length = 0;

  const s2 = actions.addTransaction(s1, id, deposit(250, '2025-02-03'), { now: NOW });
  await store.save(s1, s2);
  const rpc = fake.calls.filter((c) => c.rpc);
  assert.equal(rpc.length, 1);
  assert.equal(rpc[0].insert, 1, 'only the new transaction is sent');
  assert.equal(rpc[0].expected, 1);
});

test('a save based on stale data raises ConflictError instead of overwriting', async () => {
  const fake = fakeSupabase();
  const tabA = createSupabaseStore(fake.client, USER, { target: null });
  const tabB = createSupabaseStore(fake.client, USER, { target: null });
  const { state: s0 } = await tabA.load();
  const { state: s1, id } = actions.createPortfolio(s0, 'Main', NOW);
  await tabA.save(s0, s1);
  const { state: b1 } = await tabB.load();

  await tabA.save(s1, actions.renamePortfolio(s1, id, 'Renamed in A'));
  await assert.rejects(tabB.save(b1, actions.renamePortfolio(b1, id, 'Renamed in B')), ConflictError);
  assert.equal(fake.db.portfolios[0].name, 'Renamed in A');
});

test('loads every row, a page at a time, past the 1000-row limit', async () => {
  const fake = fakeSupabase();
  const pid = randomUUID();
  fake.db.portfolios.push({ id: pid, name: 'Big', is_demo: false, next_seq: 2501, targets: {}, price_marks: {}, version: 1, created_at: NOW.toISOString() });
  for (let seq = 1; seq <= 2500; seq++) {
    fake.db.transactions.push({ id: randomUUID(), portfolio_id: pid, seq, type: 'DEPOSIT', trade_date: '2025-01-02', ticker: null, shares: null, price: null, amount: 1, fee: 0, note: '', created_at: NOW.toISOString() });
  }
  const { state } = await createSupabaseStore(fake.client, USER, { target: null }).load();
  assert.equal(state.portfolios[0].transactions.length, 2500);
  assert.equal(fake.calls.filter((c) => c.table === 'transactions').length, 3);
  assert.equal(buildLedger(state.portfolios[0].transactions).cash, 2500);
});

test('large inserts are split across save_portfolio calls', async () => {
  const fake = fakeSupabase();
  const store = createSupabaseStore(fake.client, USER, { target: null });
  const { state: s0 } = await store.load();
  const big = actions.createPortfolio(s0, 'Imported', NOW);
  const p = big.state.portfolios[0];
  const transactions = Array.from({ length: 1200 }, (_, k) => ({ id: randomUUID(), seq: k + 1, type: 'DEPOSIT', date: '2025-01-02', amount: 1, fee: 0, note: '', createdAt: NOW.toISOString() }));
  const s1 = { ...big.state, portfolios: [{ ...p, transactions, nextSeq: 1201 }] };
  await store.save(s0, s1);
  const rpc = fake.calls.filter((c) => c.rpc);
  assert.deepEqual(rpc.map((c) => c.insert), [500, 500, 200]);
  assert.equal(fake.db.transactions.length, 1200);
});

test('watchlist, deletion and the active portfolio are saved', async () => {
  const fake = fakeSupabase();
  const store = createSupabaseStore(fake.client, USER, { target: null });
  const { state: s0 } = await store.load();
  const a = actions.createPortfolio(s0, 'A', NOW);
  const b = actions.createPortfolio(a.state, 'B', NOW);
  const s1 = actions.addToWatchlist(b.state, 'SPY', NOW);
  await store.save(s0, s1);
  assert.equal(fake.db.watchlists.length, 1);
  assert.deepEqual(fake.db.watchlist_items.map((i) => i.ticker), ['SPY']);
  assert.equal(fake.db.profiles[0].preferences.activePortfolioId, b.id);

  const s2 = actions.removeFromWatchlist(actions.deletePortfolio(s1, b.id), 'SPY');
  await store.save(s1, s2);
  assert.deepEqual(fake.db.portfolios.map((p) => p.name), ['A']);
  assert.equal(fake.db.watchlist_items.length, 0);
  assert.equal(fake.db.profiles[0].preferences.activePortfolioId, a.id);
});

test('row mapping keeps every transaction field', () => {
  const t = { id: 'x', seq: 4, type: 'SELL', date: '2025-03-03', ticker: 'MSFT', shares: 1.5, price: 410.1, fee: 0.5, note: 'trim', createdAt: 'c' };
  assert.deepEqual(rowToTransaction({ ...transactionToRow(t), shares: '1.5', price: '410.1', fee: '0.5' }), t);
  const d = { id: 'y', seq: 1, type: 'DEPOSIT', date: '2025-01-02', amount: 100, fee: 0, note: '', createdAt: 'c' };
  assert.deepEqual(rowToTransaction(transactionToRow(d)), d);
});

test('diffStates reports nothing for an unchanged state', () => {
  const { state } = actions.addDemoPortfolio(emptyState(), NOW);
  assert.deepEqual(diffStates(state, state), []);
});

test('importPortfolios copies with new ids and never replaces existing data', () => {
  const { state: demo } = actions.addDemoPortfolio(emptyState(), NOW);
  const { state: mine, id } = actions.createPortfolio(emptyState(), 'Mine', NOW);
  const { state, count } = actions.importPortfolios(mine, demo.portfolios, [{ ticker: 'SPY', addedAt: null }]);
  assert.equal(count, 1);
  assert.equal(state.portfolios.length, 2);
  assert.equal(state.activePortfolioId, id, 'the active portfolio is kept');
  const copy = state.portfolios[1];
  assert.notEqual(copy.id, demo.portfolios[0].id);
  assert.ok(copy.transactions.every((t, k) => t.id !== demo.portfolios[0].transactions[k].id));
  assert.equal(copy.isDemo, true);
  assert.deepEqual(state.watchlist.map((w) => w.ticker), ['SPY']);
});

test('profile fields are validated and mapped to columns', () => {
  assert.deepEqual(cleanProfilePatch({ displayName: '  Ada   L ', initialCapital: 25_000, riskTolerance: 'growth' }), { displayName: 'Ada L', initialCapital: 25_000, riskTolerance: 'growth' });
  assert.throws(() => cleanProfilePatch({ initialCapital: -1 }), /0 or more/);
  assert.throws(() => cleanProfilePatch({ riskTolerance: 'yolo' }), /risk preference/);
  assert.throws(() => cleanProfilePatch({ displayName: 'x'.repeat(61) }), /60 characters/);
  assert.equal(RISK_LEVELS.length, 4);
  const row = profileToRow({ displayName: '', initialCapital: null, riskTolerance: 'moderate' });
  assert.deepEqual(row, { display_name: null, initial_capital: null, risk_tolerance: 'moderate' });
  assert.deepEqual(profileFromRow({ display_name: null, initial_capital: '1000', risk_tolerance: null, onboarded_at: null }), { displayName: '', initialCapital: 1000, riskTolerance: null, onboardedAt: null });
});