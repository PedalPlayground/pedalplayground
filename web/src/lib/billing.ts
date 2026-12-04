import { supabase } from "./supabase";

export type Plan = "free" | "pro";
/** "lifetime" is the one-time Founding Supporter payment. */
export type Interval = "month" | "year" | "lifetime";

export interface Entitlements {
  plan: Plan;
  /** null = unlimited */
  maxPlaygrounds: number | null;
  playgroundCount: number;
  status: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** A Founding Supporter: paid once, a Supporter for life. */
  lifetime: boolean;
}

interface EntitlementsRow {
  plan: Plan;
  max_playgrounds: number | null;
  playground_count: number;
  status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  /** Missing until the founding_supporters migration is applied. */
  lifetime?: boolean;
}

/** Thrown when billing hasn't been set up on the backend yet (the migration isn't applied). */
export class BillingUnavailableError extends Error {}

export async function fetchEntitlements(): Promise<Entitlements> {
  if (!supabase) throw new BillingUnavailableError("Cloud is not configured.");
  const { data, error } = await supabase.rpc("my_entitlements");
  if (error) {
    // PGRST202: function not found in the schema cache (migration not applied).
    if (error.code === "PGRST202" || error.code === "42883") throw new BillingUnavailableError(error.message);
    throw error;
  }
  const r = data as EntitlementsRow;
  return {
    plan: r.plan,
    maxPlaygrounds: r.max_playgrounds,
    playgroundCount: Number(r.playground_count),
    status: r.status,
    currentPeriodEnd: r.current_period_end,
    cancelAtPeriodEnd: r.cancel_at_period_end,
    lifetime: !!r.lifetime,
  };
}

/** Free accounts can't create more playgrounds once they reach their limit. */
export const atLimit = (e: Entitlements | null) =>
  !!e && e.maxPlaygrounds !== null && e.playgroundCount >= e.maxPlaygrounds;

async function redirectFromFunction(name: string, body?: Record<string, unknown>): Promise<void> {
  if (!supabase) throw new Error("Cloud is not configured.");
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    // A non-2xx reply carries the server's message in the response body. Network failures and
    // undeployed functions don't have a response, so fall back to a plain explanation.
    const res = (error as { context?: unknown }).context;
    const reply = res instanceof Response ? ((await res.json().catch(() => null)) as { error?: string } | null) : null;
    throw new Error(reply?.error ?? "Couldn't reach billing. Check your connection and try again.");
  }
  const url = (data as { url?: string } | null)?.url;
  if (!url) throw new Error("Billing didn't return a link. Try again.");
  window.location.assign(url);
}

export const startCheckout = (interval: Interval) => redirectFromFunction("create-checkout-session", { interval });
export const openBillingPortal = () => redirectFromFunction("create-portal-session");

export interface Price {
  /** Smallest currency unit, e.g. cents. */
  amount: number;
  currency: string;
}
export interface Prices {
  month: Price | null;
  year: Price | null;
  /** The Founding Supporter offer, or null once its spots are gone (or before its price exists in Stripe). */
  lifetime?: (Price & { left: number; limit: number }) | null;
}

let pricesRequest: Promise<Prices> | null = null;

/** Supporter prices as Stripe has them, fetched once per page load. */
export function fetchPrices(): Promise<Prices> {
  if (!supabase) return Promise.reject(new Error("Cloud is not configured."));
  const client = supabase;
  pricesRequest ??= client.functions.invoke("get-prices").then(({ data, error }) => {
    if (error || !data) throw error ?? new Error("No prices returned.");
    return data as Prices;
  });
  // Let a later open retry if this one failed.
  pricesRequest.catch(() => (pricesRequest = null));
  return pricesRequest;
}

/** "$4" for whole amounts, "$3.33" otherwise. */
export function formatPrice(amount: number, currency: string) {
  const value = amount / 100;
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}
