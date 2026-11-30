// The Supporter plan's prices, found in Stripe by lookup key, so changing a price only takes a change in Stripe.
//
// To change a price: in Stripe, add a new price to the Supporter product and give it the lookup key below
// (Advanced options → Lookup key), ticking "Transfer lookup key" so the old price lets go of it. Then archive the old
// price. Existing subscribers stay on their old price until you move them.
//
// STRIPE_PRICE_MONTHLY / STRIPE_PRICE_YEARLY still work as a fallback when no price has the lookup key.
import { stripe } from "./clients.ts";

export type Interval = "month" | "year";
export const LOOKUP_KEYS: Record<Interval, string> = { month: "supporter_monthly", year: "supporter_yearly" };

export interface PriceInfo {
  id: string;
  /** Smallest currency unit, e.g. cents. */
  amount: number;
  currency: string;
  interval: string;
}

// Short, so a price change in Stripe shows up on the site within a minute.
const CACHE_MS = 60 * 1000;
let cached: { at: number; prices: Record<Interval, PriceInfo | null> } | null = null;

const info = (p: { id: string; unit_amount: number | null; currency: string; recurring: { interval: string } | null; active: boolean }) =>
  p.unit_amount == null || !p.active ? null : { id: p.id, amount: p.unit_amount, currency: p.currency, interval: p.recurring?.interval ?? "" };

async function fromEnv(name: string): Promise<PriceInfo | null> {
  const id = Deno.env.get(name);
  return id ? info(await stripe.prices.retrieve(id)) : null;
}

export async function supporterPrices(): Promise<Record<Interval, PriceInfo | null>> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.prices;
  const { data } = await stripe.prices.list({ lookup_keys: Object.values(LOOKUP_KEYS), active: true, limit: 10 });
  const byKey = (key: string) => {
    const p = data.find((d) => d.lookup_key === key);
    return p ? info(p) : null;
  };
  const prices = {
    month: byKey(LOOKUP_KEYS.month) ?? (await fromEnv("STRIPE_PRICE_MONTHLY")),
    year: byKey(LOOKUP_KEYS.year) ?? (await fromEnv("STRIPE_PRICE_YEARLY")),
  };
  cached = { at: Date.now(), prices };
  return prices;
}
