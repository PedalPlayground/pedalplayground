# Update emails

Opt-in news emails to account holders (new pedals, standout Gallery boards, new features), about once a month.

## How consent works

- **Email Me Updates** is a switch on Create Account and in the Account dialog (`components/AccountDialog.tsx`). It is
  off unless the person turns it on.
- The choice lives in the private `public.email_prefs` table (migration `20261208120000_email_prefs.sql`): one row
  per account, created at sign-up from the user metadata (`email_updates`). The migration also gives every older account a row with
  updates off ("never asked"), so the one-time opt-in email has a token for each. `updates_changed_at` records when the choice last changed.
- Each row has an `unsubscribe_token`. Every update email must include:
  - a visible link: `https://<project>.supabase.co/functions/v1/email-prefs?t=<token>`
  - headers `List-Unsubscribe: <that URL>` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (Gmail and Yahoo
    require one-click unsubscribe for bulk senders)
- The `email-prefs` edge function (deploy with `--no-verify-jwt`) turns `updates` off for the token. A click lands on
  `/?email=unsubscribed`, which shows a small confirmation dialog (`components/EmailReturn.tsx`).
- Opt-in from an email: the button links to `/?email=subscribe&t=<token>`. The site asks for one more click (Yes, Keep
  Me Posted) and then posts the token to `email-prefs`, so mail scanners that open links can't sign anyone up.
  Sign-in and password emails are not affected.

## Sign-up source

On the first visit in a browser the site remembers the link's utm tags and the referring site (`pp:first-touch` in
localStorage, `rememberFirstTouch` in `lib/emailPrefs.ts`). Create Account sends it as `signup_source`, stored in
`email_prefs.signup_source`. Tag every marketing link, for example
`?utm_source=instagram&utm_medium=social&utm_campaign=board_of_week`.

Sign-ups by source:

```sql
select coalesce(signup_source->>'source', signup_source->>'referrer', 'direct') as source, count(*)
from public.email_prefs where created_at > now() - interval '30 days' group by 1 order by 2 desc;
```

## Sending

Sending goes through Resend (domain `mail.pedalplayground.com`, already used for sign-in email). Resend's free plan
caps at 100 emails a day and 3,000 a month, so a send to every opted-in account needs the Pro plan ($20 a month,
50,000 emails). Who to send to:

```sql
select u.email, p.unsubscribe_token from public.email_prefs p join auth.users u on u.id = p.user_id
where p.updates and u.banned_until is null;
```

## One-time opt-in email

`docs/news-optin-email.html` (same layout as the auth emails): the site's social.jpg as a hero, what's new, three
Gallery boards (picked at send time: most liked lately, not Trav's own, PNG/JPEG thumbnails), then a "Yes, keep me
posted" button.
Sent once to every account; after that only to accounts with `updates` on. Send it from a separate subdomain
(`news.pedalplayground.com`, verified in Resend) so spam complaints can't hurt sign-in email from `mail.`. Every send
needs the postal address in the footer (CAN-SPAM).
