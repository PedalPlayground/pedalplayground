// One-click unsubscribe for update emails. Every update email links here with its account's token:
//   GET  ?t=<token>  (the "Unsubscribe" link): turns updates off, then sends the person to the site, which says so.
//   POST ?t=<token>  (the List-Unsubscribe-Post header, RFC 8058): Gmail and Yahoo's one-click button. Answers 200.
//
// Public (deploy with --no-verify-jwt): the token is the only key, and it can only turn email off.
import { admin, env } from "../_shared/supabase.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  let ok = false;
  if (UUID.test(token)) {
    const { data, error } = await admin.rpc("email_unsubscribe", { token });
    if (error) console.error(error);
    ok = data === true;
  }
  if (req.method === "POST") return new Response(ok ? "Unsubscribed" : "Not found", { status: ok ? 200 : 404 });
  const site = env("SITE_URL").replace(/\/$/, "");
  return Response.redirect(`${site}/?email=${ok ? "unsubscribed" : "unsubscribe-failed"}`, 303);
});
