// Starts a Stripe Checkout session for the signed-in user and returns its URL.
// Card details are entered on Stripe's hosted page; this code never sees them.
import { ACTIVE_STATUSES, admin, HttpError, requireUser, siteUrl, stripe } from "../_shared/clients.ts";
import { handler } from "../_shared/http.ts";
import { foundingSpotsLeft, supporterPrices } from "../_shared/prices.ts";

Deno.serve(
  handler(async (req) => {
    const user = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    // Found by lookup key in Stripe (see _shared/prices.ts), so it always matches what get-prices shows.
    const prices = await supporterPrices();
    // "lifetime" is the one-time Founding Supporter payment; anything else is the monthly or yearly subscription.
    const lifetime = body.interval === "lifetime";
    const price = (lifetime ? prices.lifetime : body.interval === "year" ? prices.year : prices.month)?.id;
    if (!price) throw new HttpError(500, "Pricing isn't configured yet.");

    const { data: row, error } = await admin
      .from("subscriptions")
      .select("stripe_customer_id,status,lifetime")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (row?.lifetime) throw new HttpError(409, "You're already a Founding Supporter.");
    // A monthly or yearly Supporter may still become a Founding Supporter; the webhook then ends the subscription.
    if (!lifetime && row && ACTIVE_STATUSES.includes(row.status)) throw new HttpError(409, "You already have an active subscription.");
    if (lifetime && (await foundingSpotsLeft()) <= 0) throw new HttpError(409, "All the Founding Supporter spots are taken.");

    let customer = row?.stripe_customer_id ?? null;
    if (!customer) {
      const created = await stripe.customers.create({ email: user.email ?? undefined, metadata: { user_id: user.id } });
      customer = created.id;
      const { error: upsertError } = await admin
        .from("subscriptions")
        .upsert({ user_id: user.id, stripe_customer_id: customer, status: "none" }, { onConflict: "user_id" });
      if (upsertError) throw upsertError;
    }

    const site = siteUrl();
    const tax = Deno.env.get("STRIPE_AUTOMATIC_TAX") === "true";
    const session = await stripe.checkout.sessions.create({
      customer,
      client_reference_id: user.id,
      line_items: [{ price, quantity: 1 }],
      allow_promotion_codes: true,
      ...(lifetime
        ? {
          mode: "payment" as const,
          metadata: { user_id: user.id, kind: "lifetime" },
          payment_intent_data: { metadata: { user_id: user.id, kind: "lifetime" } },
          // A receipt the buyer can find again in the billing portal.
          invoice_creation: { enabled: true },
        }
        : { mode: "subscription" as const, subscription_data: { metadata: { user_id: user.id } } }),
      success_url: `${site}/?billing=success`,
      cancel_url: `${site}/?billing=canceled`,
      ...(tax ? { automatic_tax: { enabled: true }, customer_update: { address: "auto" as const } } : {}),
    });
    if (!session.url) throw new HttpError(502, "Could not start checkout.");
    return { url: session.url };
  }),
);
