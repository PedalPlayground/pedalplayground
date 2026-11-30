import { track } from "./analytics";
import type { Interval, Price } from "./billing";

/** Where people can chip in: the Support page, and the one-time gift link (PayPal). */
export const SUPPORT_URL = "/support/";
export const PAYPAL_URL = "https://www.paypal.me/travlehman";
/** The amounts people already give most (from past PayPal gifts), offered as one-tap buttons. */
export const GIFT_AMOUNTS = [5, 10, 25] as const;
/** A PayPal link with the amount filled in. */
export const giftUrl = (dollars: number) => `${PAYPAL_URL}/${dollars}USD`;

export const SOCIAL = {
  x: "https://x.com/tehtrav",
  threads: "https://www.threads.net/@tehtrav",
};

/** The paid plan's name, everywhere it's shown. The code and database still call it "pro". */
export const PLAN_NAME = "Supporter";
/** The one-time, for-life version of the plan (a limited number of spots). */
export const FOUNDING_NAME = "Founding Supporter";

/*
 * The supporter funnel in Google Analytics (see docs/deploy-beta.md → Analytics):
 * support_nudge_view → support_nudge_click (or support_nudge_dismiss) → support_page_view → support_subscribe_click or support_gift_click →
 * upgrade_opened → begin_checkout → purchase (or checkout_canceled).
 */

/** Where someone came to the Support page from, carried in its address as ?from=. */
export type SupportFrom = "canvas" | "gallery" | "gear" | "settings" | "account_menu" | "upgrade_dialog";

/** The Support page, marked with where the link was. */
export const supportHref = (from: SupportFrom, hash = "") => `${SUPPORT_URL}?from=${from}${hash}`;

/** The `from` a Support page visit came with ("direct" for a typed or shared link). */
export function readSupportFrom(): string {
  const from = new URLSearchParams(window.location.search).get("from");
  return from && /^[a-z_]{1,20}$/.test(from) ? from : "direct";
}

let nudgeSeen = false;
/** The nudge was shown: counted once per page load. */
export function trackNudgeView(from: SupportFrom) {
  if (nudgeSeen) return;
  nudgeSeen = true;
  track("support_nudge_view", { from });
}

const CHECKOUT_KEY = "pp:checkout";
interface PendingCheckout {
  id: string;
  interval: Interval;
  /** In dollars (or the price's currency), when the price was known. */
  value?: number;
  currency?: string;
}

/** Checkout is starting: counted, and remembered so the return from Stripe can be counted as a purchase. */
export function trackBeginCheckout(interval: Interval, reason: string, price: Price | null | undefined) {
  const pending: PendingCheckout = {
    id: crypto.randomUUID?.() ?? String(Date.now()),
    interval,
    ...(price ? { value: price.amount / 100, currency: price.currency.toUpperCase() } : {}),
  };
  try {
    localStorage.setItem(CHECKOUT_KEY, JSON.stringify(pending));
  } catch {
    /* storage unavailable: the purchase just won't carry a value */
  }
  track("begin_checkout", { interval, reason, ...(pending.value !== undefined ? { value: pending.value, currency: pending.currency! } : {}) });
}

/** True when the checkout just finished was the one-time Founding Supporter payment (read without clearing it). */
export function pendingLifetime(): boolean {
  try {
    return (JSON.parse(localStorage.getItem(CHECKOUT_KEY) ?? "null") as PendingCheckout | null)?.interval === "lifetime";
  } catch {
    return false;
  }
}

function takePending(): PendingCheckout | null {
  try {
    const raw = localStorage.getItem(CHECKOUT_KEY);
    localStorage.removeItem(CHECKOUT_KEY);
    return raw ? (JSON.parse(raw) as PendingCheckout) : null;
  } catch {
    return null;
  }
}

/** Back from Stripe: a confirmed subscription is a `purchase` (GA4's own conversion event), or the checkout was canceled. */
export function trackCheckoutResult(result: "purchase" | "canceled") {
  const p = takePending();
  if (result === "canceled") return track("checkout_canceled", p ? { interval: p.interval } : undefined);
  track("purchase", {
    transaction_id: p?.id ?? `sub-${Date.now()}`,
    item_name: p?.interval === "lifetime" ? FOUNDING_NAME : PLAN_NAME,
    ...(p ? { interval: p.interval } : {}),
    ...(p?.value !== undefined ? { value: p.value, currency: p.currency! } : {}),
  });
}
