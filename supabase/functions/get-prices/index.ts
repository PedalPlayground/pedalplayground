// Returns the Supporter prices straight from Stripe, so the upgrade dialog always shows what checkout will charge.
// Public and read-only: the same prices create-checkout-session uses (see _shared/prices.ts), nothing private.
import { handler } from "../_shared/http.ts";
import { supporterPrices, type PriceInfo } from "../_shared/prices.ts";

// The app only needs the amount; the price ID stays server-side.
const strip = (p: PriceInfo | null) => (p ? { amount: p.amount, currency: p.currency, interval: p.interval } : null);

Deno.serve(
  handler(async () => {
    const { month, year } = await supporterPrices();
    return { month: strip(month), year: strip(year) };
  }),
);
