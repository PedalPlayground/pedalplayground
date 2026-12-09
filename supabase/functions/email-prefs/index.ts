// Update-email links. Every update email carries its account's token (email_prefs.unsubscribe_token):
//   GET  ?t=<token>  The "Unsubscribe" link: turns updates off, then sends the person to the site, which says so.
//   POST ?t=<token>  The List-Unsubscribe-Post header (RFC 8058): Gmail and Yahoo's one-click button. Answers 200.
//   POST {"t": "<token>", "updates": true}  From the site, after "Yes, Keep Me Posted" is clicked there. The email's
//        button only opens the site, which asks for that click, so link scanners can't sign anyone up.
//
// Public (deploy with --no-verify-jwt): the token is the only key, and it only changes that account's email choice.
import { corsHeaders, json } from "../_shared/http.ts";
import { admin, env } from "../_shared/supabase.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function setUpdates(token: string, updates: boolean): Promise<boolean> {
  if (!UUID.test(token)) return false;
  const { data, error } = await admin.rpc("email_set_updates", { token, on_: updates });
  if (error) console.error(error);
  return data === true;
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const queryToken = new URL(req.url).searchParams.get("t") ?? "";

  if (req.method === "GET") {
    const ok = await setUpdates(queryToken, false);
    const site = env("SITE_URL").replace(/\/$/, "");
    return Response.redirect(`${site}/?email=${ok ? "unsubscribed" : "unsubscribe-failed"}`, 303);
  }
  if (req.method !== "POST") return new Response("Use GET or POST.", { status: 405 });

  if ((req.headers.get("Content-Type") ?? "").includes("application/json")) {
    const body = await req.json().catch(() => ({}));
    const ok = await setUpdates(typeof body.t === "string" ? body.t : "", body.updates === true);
    return json(ok ? { ok: true } : { error: "That link has expired." }, ok ? 200 : 404, cors);
  }
  // One-click unsubscribe from the mail app.
  const ok = await setUpdates(queryToken, false);
  return new Response(ok ? "Unsubscribed" : "Not found", { status: ok ? 200 : 404 });
});
