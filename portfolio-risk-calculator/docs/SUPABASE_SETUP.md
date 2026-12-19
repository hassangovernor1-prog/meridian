# Supabase Setup

Meridian uses Supabase for sign-in (Supabase Auth) and for storing each user's data (Postgres with row level security). Without it, Meridian runs in development mode and saves to the browser.

## 1. Create the project

1. At supabase.com, create a project on the Free plan. Keep the database password in a password manager; Meridian never needs it.
2. From the **Connect** dialog, copy the **Project URL** and the **publishable key** (`sb_publishable_…`).
3. Never copy the **secret key** (`sb_secret_…`) anywhere. It bypasses every security rule, and Meridian doesn't use one. If it is ever exposed, delete it under **Project Settings → API Keys**.

## 2. Create the tables and security rules

1. Open **SQL Editor → New query**.
2. Paste all of `supabase/migrations/20261218000000_meridian_accounts.sql` and click **Run**. It should say "Success. No rows returned". Run it once only.

The script creates `profiles`, `portfolios`, `transactions`, `watchlists`, `watchlist_items`, `saved_strategies`, `backtest_results` and `research_history`, turns on row level security for each, and grants access only to signed-in users. A trigger creates each user's profile at sign-up. The `save_portfolio` function saves a portfolio and its transaction changes in one transaction and rejects saves based on an out-of-date version.

### If the app says the database isn't reachable

`PGRST205 Could not find the table … in the schema cache` almost always means the script hasn't run in **this** project. Check that the SQL Editor's address contains your project reference, and run the script there. If it has run and the error persists:

1. In the SQL Editor run `notify pgrst, 'reload schema';` and wait a few seconds.
2. If that doesn't help, run `select pg_notification_queue_usage();` and the `notify` line again.
3. If it still fails, restart the project: **Project Settings → General → Restart project**. Data is kept.

## 3. Auth settings

Under **Authentication**:

- **Sign In / Providers → User Signups → Confirm email.** Off during development, so test sign-ups don't send email. Turn it **on** before launch, and click **Save changes**.
- **URL Configuration.** Set **Site URL** to the site's address (`http://localhost:5173` locally) and add `<site>/**` to **Redirect URLs**, so confirmation and password-reset links return to Meridian.
- **Emails (SMTP).** Supabase's built-in sender allows only a few emails per hour. Set up a custom SMTP provider before launch, or password resets will fail under load.

## 4. Connect Meridian

Locally, create `frontend/.env.local` (git-ignored):

```
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

On Vercel, add the same two variables under **Environment Variables**. Both are designed to be public: every request is still limited to the signed-in user's own rows. Meridian refuses to start if the key is a secret key.

## 5. Check the security rules

`tests/supabase_rls.test.mjs` creates two real accounts and checks that neither can read, change or delete the other's data, that signed-out visitors get nothing, and that stale saves are rejected:

```
set MERIDIAN_SUPABASE_URL=https://<project>.supabase.co
set MERIDIAN_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
set MERIDIAN_TEST_EMAIL=you@example.com
npm run test:rls
```

It uses plus-addresses of `MERIDIAN_TEST_EMAIL` (`you+meridian-test-a-…@example.com`) and needs Confirm email off. Delete the test accounts afterwards under **Authentication → Users**.

## Limits

- Deleting an account needs a server function with admin rights, which isn't built. Users can delete all their portfolio data from Settings.
- `saved_strategies`, `backtest_results` and `research_history` exist for later phases and aren't used yet.