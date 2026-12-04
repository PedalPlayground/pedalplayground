# Billing and plans

Free accounts keep **4 saved boards**; Supporters keep **unlimited**. The paid plan is shown as **Supporter** everywhere
(`PLAN_NAME` in `web/src/lib/support.ts`); the code and database still call it `pro`. Payments run through
Stripe Checkout (hosted by Stripe, so card details never touch our code) and the Stripe customer portal
(update card, switch plan, cancel, invoices).

## How it fits together

```
App ──(signed-in user)──▶ create-checkout-session ──▶ Stripe Checkout ──▶ back to /?billing=success
App ──(signed-in user)──▶ create-portal-session   ──▶ Stripe customer portal
Stripe ──(webhook)──────▶ stripe-webhook ──▶ public.subscriptions ──▶ user_plan() ──▶ limit trigger
App ◀── my_entitlements() (plan, limit, usage) ───────────────────────────────────────┘
```

- `supabase/migrations/20261023000000_billing.sql`: `plan_limits`, `subscriptions`, `user_plan()`,
  the limit trigger on `playgrounds`, and `my_entitlements()`.
- `supabase/functions/`: `create-checkout-session`, `create-portal-session`, `stripe-webhook`, `get-prices`.
- **Prices live only in Stripe.** `get-prices` and `create-checkout-session` find them by lookup key
  (`supporter_monthly`, `supporter_yearly`; `supabase/functions/_shared/prices.ts`), cached for a minute. To change a
  price: add a new price to the Supporter product in Stripe, give it the same lookup key under Advanced options and tick
  "Transfer lookup key", then archive the old price. Nothing changes in Supabase. Existing subscribers stay on their
  old price until you move them. `STRIPE_PRICE_MONTHLY` / `STRIPE_PRICE_YEARLY` are only a fallback for a period with
  no lookup key.
- The **database enforces the limit**, not the UI: inserting a playground past the limit fails with
  HTTP 402 (`playground_limit_reached`). The UI only reads `my_entitlements()` to explain it nicely.
- The webhook is the only writer of `subscriptions`. Clients can read their own row and nothing else.

## Founding Supporters (one-time, for life)

- A one-time price on the Supporter product with lookup key `supporter_lifetime` (fallback secret
  `STRIPE_PRICE_LIFETIME`). Change the amount the same way as the other prices: a new one-time price with the same
  lookup key, "Transfer lookup key", archive the old one.
- `FOUNDING_LIMIT` (edge function secret, default 100) caps how many can be sold. `get-prices` returns the offer with
  the spots left, and stops returning it when none are left, so the option disappears from the site by itself.
- Checkout runs in `payment` mode with `metadata.kind = "lifetime"`. On `checkout.session.completed` the webhook sets
  `subscriptions.lifetime = true`, `status = 'active'`, no period end, and cancels any monthly or yearly subscription
  the person had. Subscription events never overwrite a lifetime row.
- Monthly and yearly Supporters can still become Founding Supporters (the dialog then offers only that option).
- Refunds: refund in Stripe, then run
  `update public.subscriptions set lifetime = false, status = 'canceled' where user_id = '<user uuid>';`
- Needs migration `20261130120000_founding_supporters.sql` (adds the `lifetime` column and returns it from
  `my_entitlements()`). Until it runs, checkout for it fails and the app treats everyone as not a founder.

## Support page and nudge

`/support/` (`web/src/support/SupportApp.tsx`) explains the running costs in Trav's voice, then offers the Supporter
plan (opens the upgrade dialog) and a one-time PayPal gift ($5, $10, $25 or any amount; `lib/support.ts`). While
`SHOW_PRO` is off it leads with the gift and says plans are coming soon. Links to it: the nudge card in the lower-left
corner (`SupportNudge`, tablets and up: on the canvas where the "Made with love" credit was, and floating over Gallery
and Gear; its X hides it for 30 days in that browser, `pp:support-nudge-dismissed`), "Help Keep It Free" in Settings on
phones, "Support Pedal Playground" in the account and guest menus, and "Give a One-Time Gift Instead" in the upgrade
dialog. Supporters see none of them. Each link adds `?from=` so analytics can tell them apart.

## Rules built in (change them in one place each)

| Rule | Where |
| --- | --- |
| Free = 4 boards, Supporter = unlimited | `plan_limits` table (edit the numbers, no deploy) |
| Sharing and forking are free | nothing gates them; forks count toward the limit like any playground |
| Downgrade or lapse | Existing playgrounds are never removed or locked; only *creating new* ones is blocked |
| `past_due` keeps Pro while Stripe retries payment | `user_plan()` and `ACTIVE_STATUSES` in `_shared/clients.ts` (keep the two in sync) |
| 3 day grace after the paid period ends | `user_plan()` (covers a late renewal webhook) |
| When a free user hits the limit | "New Board" opens the upgrade dialog, and the My Boards menu shows "4/4 Get More" with a link to it; a save that would create one shows "Not saved to your account · Upgrade" and the board stays on this device |

## One-time setup

### 1. Stripe dashboard (use **test mode** first)

1. **Product:** create "Pedal Playground Supporter" with two recurring prices (monthly and annual). Copy both price IDs.
2. **Customer portal** (Settings → Billing → Customer portal): enable cancel, update payment method, invoice history
   and plan switching between the two prices.
3. **Tax:** decide whether to use Stripe Tax. If yes, set it up and then set `STRIPE_AUTOMATIC_TAX=true` below.
4. **Webhook endpoint:** `https://<project-ref>.supabase.co/functions/v1/stripe-webhook`, listening for
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`. Copy the signing secret.

### 2. Supabase

1. Apply the migrations with `supabase db push --linked` (billing is `20261023000000_billing.sql`, plus `20261023000100_billing_grants.sql`).
2. Set function secrets (never commit these; the secret key and webhook secret are credentials):
   ```bash
   supabase secrets set \
     STRIPE_SECRET_KEY=sk_test_… \
     STRIPE_WEBHOOK_SECRET=whsec_… \
     STRIPE_PRICE_MONTHLY=price_… \
     STRIPE_PRICE_YEARLY=price_… \
     SITE_URL=https://pedalplayground.com \
     ALLOWED_ORIGINS=https://pedalplayground.com,http://localhost:5173
   ```
   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to functions automatically.
3. Deploy:
   ```bash
   supabase functions deploy create-checkout-session
   supabase functions deploy create-portal-session
   supabase functions deploy stripe-webhook --no-verify-jwt
   supabase functions deploy get-prices --no-verify-jwt
   ```
   The webhook must be deployed with `--no-verify-jwt` because Stripe doesn't send a Supabase token;
   its authenticity comes from the Stripe signature check inside the function. `get-prices` is public too: signed-out
   visitors see prices, and it only returns the two Pro prices.

### 3. App (optional fallback labels)

Prices come from Stripe through `get-prices`. If that call fails, the dialog falls back to
`VITE_PRO_PRICE_MONTHLY="$X / month"` and `VITE_PRO_PRICE_YEARLY="$Y / year"` from `web/.env.local`, or shows no price
when those are unset.

## Testing (test mode)

1. Run the webhook locally with the Stripe CLI: `stripe listen --forward-to <function URL>`, and use its signing secret
   for `STRIPE_WEBHOOK_SECRET` while testing.
2. Sign in, hit the free limit (create a fourth playground), and confirm the upgrade dialog appears.
3. Check out with Stripe's published test card `4242 4242 4242 4242` (any future expiry, any CVC). You should land
   on `/?billing=success`, see "You're on Pro" within a few seconds, and be able to create more playgrounds.
4. Open **Manage subscription**, cancel, and confirm Account shows "Ends <date>" and Pro continues until then.
5. Check these edge cases: a declined card (`4000 0000 0000 0341` fails on renewal), re-subscribing after cancel,
   two browser tabs creating a playground at the same time at the limit (the database serializes these), and
   a webhook that arrives twice or out of order (the handler re-reads the subscription from Stripe each time).

## Comping a user (free Pro, no Stripe)

```sql
insert into public.subscriptions (user_id, status)
values ('<user uuid>', 'active')
on conflict (user_id) do update set status = 'active';
```
Leaving `current_period_end` null means it never expires. Set `status = 'canceled'` to revoke.

## Before going live

- Switch Stripe to live mode: new keys, new webhook endpoint and secret, live price IDs, then re-set the secrets and
  redeploy. Test mode and live mode are completely separate in Stripe.
- Publish terms of service, a privacy policy and a refund/cancellation policy, and link them from the upgrade
  dialog and checkout. Sales tax or VAT handling needs a decision (Stripe Tax is one option).
- Legal, tax and compliance sign-off belongs to your responsible team or counsel, not to this document.
- Add a way for users to delete their account and data.
- Watch the webhook's delivery log in Stripe for the first week; failed deliveries are retried automatically.

## Not verified yet

The migration was parsed with a real Postgres parser but not run against a database. The Edge Functions were
type-checked against Stripe's and supabase-js's types but not run. Nothing has been exercised end to end against
Stripe, so do the test-mode walkthrough above before trusting any of it.
