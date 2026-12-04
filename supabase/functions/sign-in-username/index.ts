// Signs in with a username and password. Supabase only signs in by email, so this looks up the account's email
// server-side and signs in with it here, returning just the session. The email never reaches the browser.
//
// Public (deploy with --no-verify-jwt). Unknown usernames and wrong passwords get the same answer, and attempts are
// capped per username and per IP address in username_sign_in_lookup (see 20261201140000_username_sign_in.sql).
import { handler } from "../_shared/http.ts";
import { admin, env, HttpError } from "../_shared/supabase.ts";

const NO_MATCH = "That username and password don't match.";
const USERNAME = /^[A-Za-z0-9_-]{3,24}$/;

Deno.serve(
  handler(async (req) => {
    if (req.method !== "POST") throw new HttpError(405, "Use POST.");
    const body = await req.json().catch(() => ({}));
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!username || !password) throw new HttpError(400, "Enter your username and password.");
    if (!USERNAME.test(username)) throw new HttpError(400, NO_MATCH);

    // Supabase puts the caller's address first.
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    const { data, error } = await admin.rpc("username_sign_in_lookup", { name: username, ip });
    if (error) throw error;
    const { allowed, email } = data as { allowed: boolean; email: string | null };
    if (!allowed) throw new HttpError(429, "Too many sign-in attempts. Wait 15 minutes and try again.");
    if (!email) throw new HttpError(400, NO_MATCH);

    const res = await fetch(`${env("SUPABASE_URL")}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: env("SUPABASE_ANON_KEY"), "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const auth = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = String(auth.msg ?? auth.error_description ?? auth.message ?? "");
      if (/invalid login credentials|invalid_grant/i.test(message) || auth.error_code === "invalid_credentials") throw new HttpError(400, NO_MATCH);
      // Banned or unconfirmed accounts: pass the reason on (the app words it), without the email.
      throw new HttpError(res.status === 429 ? 429 : 400, message.replace(email, "your email") || NO_MATCH);
    }
    return { access_token: auth.access_token, refresh_token: auth.refresh_token };
  }),
);
