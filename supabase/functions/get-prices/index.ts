// Returns the Supporter prices straight from Stripe, so the upgrade dialog always shows what checkout will charge.
// Public and read-only: the same prices create-checkout-session uses (see _shared/prices.ts), nothing private.
import { handler } from "../_shared/http.ts";
import { foundingLimit, foundingSpotsLeft, supporterPrices, type PriceInfo } from "../_shared/prices.ts";

// The app only needs the amount; the price ID stays server-side.
const strip = (p: PriceInfo | null) => (p ? { amount: p.amount, currency: p.currency, interval: p.interval } : null);

Deno.serve(
  handler(async () => {
    const { month, year, lifetime } = await supporterPrices();
    // The Founding Supporter offer disappears once its spots are gone (or before its price exists).
    const left = lifetime ? await foundingSpotsLeft().catch(() => 0) : 0;
    return {
      month: strip(month),
      year: strip(year),
      lifetime: lifetime && left > 0 ? { ...strip(lifetime), left, limit: foundingLimit() } : null,
    };
  }),
);
