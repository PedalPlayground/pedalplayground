// The Supporter plan's prices, found in Stripe by lookup key, so changing a price only takes a change in Stripe.
//
// To change a price: in Stripe, add a new price to the Supporter product and give it the lookup key below
// (Advanced options → Lookup key), ticking "Transfer lookup key" so the old price lets go of it. Then archive the old
// price. Existing subscribers stay on their old price until you move them.
//
// The Founding Supporter price is a one-time price (not recurring) on the same product, with lookup key
// supporter_lifetime. FOUNDING_LIMIT (default 100) caps how many can be sold.
//
// STRIPE_PRICE_MONTHLY / STRIPE_PRICE_YEARLY / STRIPE_PRICE_LIFETIME still work as a fallback when no price has the
// lookup key.
import { admin, stripe } from "./clients.ts";

export type Interval = "month" | "year" | "lifetime";
export const LOOKUP_KEYS: Record<Interval, string> = { month: "supporter_monthly", year: "supporter_yearly", lifetime: "supporter_lifetime" };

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
    lifetime: byKey(LOOKUP_KEYS.lifetime) ?? (await fromEnv("STRIPE_PRICE_LIFETIME")),
  };
  cached = { at: Date.now(), prices };
  return prices;
}

/** How many Founding Supporter spots there are in all. */
export const foundingLimit = () => Number(Deno.env.get("FOUNDING_LIMIT") ?? 100);

/** How many Founding Supporter spots are left. Not cached, so the count is always current. */
export async function foundingSpotsLeft(): Promise<number> {
  const { count, error } = await admin.from("subscriptions").select("user_id", { count: "exact", head: true }).eq("lifetime", true);
  if (error) throw error;
  return Math.max(0, foundingLimit() - (count ?? 0));
}
