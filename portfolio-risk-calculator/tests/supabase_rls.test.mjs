// Checks the database security rules against a real Supabase project.
//
// Opt-in, because it creates two real accounts. Set:
//   MERIDIAN_SUPABASE_URL              https://<ref>.supabase.co
//   MERIDIAN_SUPABASE_PUBLISHABLE_KEY  sb_publishable_...
//   MERIDIAN_TEST_EMAIL                an address you own; tests use you+meridian-test-<n>@domain
// and run: node --test tests/supabase_rls.test.mjs
//
// "Confirm email" must be off in the project, so sign-up returns a session.
// Each run leaves two accounts with no data; delete them under
// Authentication > Users in the dashboard.

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';

import { createClient } from '../frontend/node_modules/@supabase/supabase-js/dist/index.mjs';

const URL_ = process.env.MERIDIAN_SUPABASE_URL;
const KEY = process.env.MERIDIAN_SUPABASE_PUBLISHABLE_KEY;
const EMAIL = process.env.MERIDIAN_TEST_EMAIL;
const skip = !URL_ || !KEY || !EMAIL ? 'set MERIDIAN_SUPABASE_URL, MERIDIAN_SUPABASE_PUBLISHABLE_KEY and MERIDIAN_TEST_EMAIL' : false;

const client = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const plus = (tag) => {
  const [local, domain] = EMAIL.split('@');
  return `${local}+meridian-test-${tag}-${Date.now()}@${domain}`;
};

async function signUp(tag) {
  const c = client();
  const { data, error } = await c.auth.signUp({ email: plus(tag), password: `${randomUUID()}Aa1!` });
  if (error) throw new Error(`sign-up failed: ${error.message}`);
  if (!data.session) throw new Error('sign-up returned no session: turn off "Confirm email" in the project');
  return { c, id: data.user.id };
}

const portfolioRecord = (id, name) => ({ id, name, is_demo: false, next_seq: 3, targets: {}, price_marks: {} });
const txRows = () => [
  { id: randomUUID(), seq: 1, type: 'DEPOSIT', trade_date: '2025-01-02', amount: 1000, fee: 0, note: '' },
  { id: randomUUID(), seq: 2, type: 'BUY', trade_date: '2025-01-03', ticker: 'AAPL', shares: 2, price: 100, fee: 1, note: '' },
];

let A;
let B;
const aPortfolio = randomUUID();

before(async () => {
  if (skip) return;
  A = await signUp('a');
  B = await signUp('b');
});

after(async () => {
  if (skip) return;
  await A?.c.from('portfolios').delete().eq('user_id', A.id);
  await B?.c.from('portfolios').delete().eq('user_id', B.id);
  await A?.c.auth.signOut();
  await B?.c.auth.signOut();
});

test('sign-up creates exactly one profile, visible only to its owner', { skip }, async () => {
  const a = await A.c.from('profiles').select('id');
  assert.equal(a.error, null);
  assert.deepEqual(a.data.map((r) => r.id), [A.id]);
  const b = await B.c.from('profiles').select('id');
  assert.deepEqual(b.data.map((r) => r.id), [B.id]);
  const upd = await A.c.from('profiles').update({ display_name: 'Tester A' }).eq('id', A.id).select('display_name');
  assert.equal(upd.data[0].display_name, 'Tester A');
  const cross = await B.c.from('profiles').update({ display_name: 'hijack' }).eq('id', A.id).select('id');
  assert.equal(cross.data.length, 0);
});

test('save_portfolio stores a portfolio and its transactions for the owner', { skip }, async () => {
  const { data: version, error } = await A.c.rpc('save_portfolio', {
    p_portfolio: portfolioRecord(aPortfolio, 'A main'),
    p_expected_version: null,
    p_insert: txRows(),
    p_delete: [],
  });
  assert.equal(error, null);
  assert.equal(version, 1);
  const p = await A.c.from('portfolios').select('id, name, version');
  assert.deepEqual(p.data, [{ id: aPortfolio, name: 'A main', version: 1 }]);
  const t = await A.c.from('transactions').select('seq').order('seq');
  assert.deepEqual(t.data.map((r) => r.seq), [1, 2]);
});

test('another user cannot read, change or delete those rows', { skip }, async () => {
  assert.equal((await B.c.from('portfolios').select('id')).data.length, 0);
  assert.equal((await B.c.from('transactions').select('id')).data.length, 0);

  const rename = await B.c.from('portfolios').update({ name: 'hijacked' }).eq('id', aPortfolio).select('id');
  assert.equal(rename.data.length, 0);
  const del = await B.c.from('portfolios').delete().eq('id', aPortfolio).select('id');
  assert.equal(del.data.length, 0);

  const intoA = await B.c.from('transactions').insert({ ...txRows()[0], portfolio_id: aPortfolio });
  assert.ok(intoA.error, 'inserting into another user’s portfolio must fail');
  const asA = await B.c.from('transactions').insert({ ...txRows()[0], portfolio_id: aPortfolio, user_id: A.id });
  assert.ok(asA.error, 'claiming another user’s id must fail');

  const viaRpc = await B.c.rpc('save_portfolio', { p_portfolio: portfolioRecord(aPortfolio, 'hijacked'), p_expected_version: 1 });
  assert.ok(viaRpc.error, 'save_portfolio must not update another user’s portfolio');
  const takeId = await B.c.rpc('save_portfolio', { p_portfolio: portfolioRecord(aPortfolio, 'hijacked'), p_expected_version: null });
  assert.ok(takeId.error, 'save_portfolio must not reuse another user’s portfolio id');

  const still = await A.c.from('portfolios').select('name');
  assert.equal(still.data[0].name, 'A main');
  assert.equal((await A.c.from('transactions').select('id')).data.length, 2);
});

test('signed-out visitors get nothing', { skip }, async () => {
  const anon = client();
  for (const table of ['profiles', 'portfolios', 'transactions', 'watchlists', 'watchlist_items']) {
    const r = await anon.from(table).select('*').limit(1);
    assert.ok(r.error || r.data.length === 0, `${table} must not be readable`);
  }
  const rpc = await anon.rpc('save_portfolio', { p_portfolio: portfolioRecord(randomUUID(), 'x'), p_expected_version: null });
  assert.ok(rpc.error);
});

test('a stale version is rejected instead of overwriting newer data', { skip }, async () => {
  const first = await A.c.rpc('save_portfolio', { p_portfolio: portfolioRecord(aPortfolio, 'A renamed'), p_expected_version: 1 });
  assert.equal(first.data, 2);
  const stale = await A.c.rpc('save_portfolio', { p_portfolio: portfolioRecord(aPortfolio, 'stale'), p_expected_version: 1 });
  assert.ok(stale.error);
  assert.equal(stale.error.hint, 'version_conflict');
  assert.equal((await A.c.from('portfolios').select('name')).data[0].name, 'A renamed');
});

test('the database rejects transactions with fields that do not fit their type', { skip }, async () => {
  const bad = await A.c.rpc('save_portfolio', {
    p_portfolio: portfolioRecord(aPortfolio, 'A renamed'),
    p_expected_version: 2,
    p_insert: [{ id: randomUUID(), seq: 3, type: 'BUY', trade_date: '2025-01-04', ticker: 'AAPL', shares: 1, fee: 0, note: '' }],
  });
  assert.ok(bad.error, 'a buy without a price must be rejected');
  assert.equal((await A.c.from('portfolios').select('version')).data[0].version, 2, 'the failed save changed nothing');
});

test('watchlists are private too', { skip }, async () => {
  const list = await A.c.from('watchlists').insert({ name: 'Watchlist' }).select('id').single();
  assert.equal(list.error, null);
  assert.equal((await A.c.from('watchlist_items').insert({ watchlist_id: list.data.id, ticker: 'SPY' })).error, null);
  assert.equal((await B.c.from('watchlist_items').select('ticker')).data.length, 0);
  assert.ok((await B.c.from('watchlist_items').insert({ watchlist_id: list.data.id, ticker: 'QQQ' })).error);
  await A.c.from('watchlists').delete().eq('id', list.data.id);
});