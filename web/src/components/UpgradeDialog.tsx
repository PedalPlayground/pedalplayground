import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchPrices, formatPrice, startCheckout, type Interval, type Prices } from "../lib/billing";
import { useAuth } from "../store/auth";
import { useCloud } from "../store/cloud";
import { useBilling } from "../store/billing";
import { SHOW_CABLES, useUi, type UpgradeReason } from "../store/ui";
import { FOUNDING_NAME, PLAN_NAME, supportHref, trackBeginCheckout } from "../lib/support";
import { SupporterIcon } from "./SupporterBadge";
import { track } from "../lib/analytics";
import { Modal } from "./Modal";

// Fallback labels, for example "$5 / month", used only if prices can't be loaded from Stripe.
const FALLBACK: Record<"month" | "year", string | undefined> = {
  month: import.meta.env.VITE_PRO_PRICE_MONTHLY as string | undefined,
  year: import.meta.env.VITE_PRO_PRICE_YEARLY as string | undefined,
};

const HEADLINE: Record<UpgradeReason, string> = {
  menu: `Become a ${PLAN_NAME}`,
  limit: "You've Used Your Free Boards",
  save: "This Board Isn't Saved to Your Account",
  avatar: "Use Any Pedal as Your Avatar",
  copy: "Make Your Own Copy",
  cables: "Wire Up Your Board",
  founding: `Become a ${FOUNDING_NAME}`,
};

/** Why it costs money, in Trav's voice: the cost comes first, the perks are the thank-you. */
const WHY = "Pedal Playground is built and paid for by one person. Saving and sharing boards runs on paid servers, storage and a database, and those costs grow with every board.";

/** The reason-specific line. `free` is the free plan's board limit. */
function blurb(reason: UpgradeReason, free: number) {
  const boards = `${free} board${free === 1 ? "" : "s"}`;
  switch (reason) {
    case "menu":
      return `${WHY} ${PLAN_NAME}s cover those costs and keep the core tool free for everyone.`;
    case "limit":
      return `Free accounts get ${boards}, since every saved board costs storage. ${PLAN_NAME}s get unlimited boards and help keep Pedal Playground running.`;
    case "save":
      return `Free accounts keep ${boards}, since every saved board costs storage, so changes to this one are only stored on this device. ${PLAN_NAME}s save them all.`;
    case "avatar":
      return `Free accounts pick an avatar from our featured pedals. ${PLAN_NAME}s can search the whole catalog for theirs.`;
    case "copy":
      return `${PLAN_NAME}s can copy any shared board into their account and make it their own.`;
    case "cables":
      return `${PLAN_NAME}s can run cables between their pedals' jacks and see how the signal flows. Adding plugs to your pedals stays free for everyone.`;
    case "founding":
      return `One payment makes you a ${PLAN_NAME} for life, with every perk and no renewals. It's only open to the first founders, and it helps cover the costs of saving and sharing boards for everyone.`;
  }
}

/** The free plan's board limit when entitlements haven't loaded (matches `plan_limits`). */
export const FREE_BOARDS = 4;

export const freeFeatures = (free: number) => [`${free} saved boards`, "Share your boards", "Every pedal and pedalboard", "Custom pedals and boards", ...(SHOW_CABLES ? ["Plugs on your pedals"] : []), "Featured pedal avatars"];
export const SUPPORTER_PERKS = ["Unlimited saved boards", ...(SHOW_CABLES ? ["Cables between your pedals"] : []), "Copy anyone's shared board", "Any catalog pedal as your avatar", "Keeps Pedal Playground free for everyone"];

interface PriceLabels {
  /** The price for each billing period, e.g. "$4 / month". */
  period: Record<"month" | "year", string | undefined>;
  /** The annual plan's monthly equivalent and saving, e.g. "$3.33 / month, save 17%". */
  yearNote?: string;
  /** One line for the Supporter card, e.g. "$4 / month or $40 / year". */
  summary?: string;
  /** The Founding Supporter price, e.g. "$99 once", while spots are left. */
  lifetime?: string;
  /** e.g. "63 of 100 spots left". */
  spotsLeft?: string;
}

export function priceLabels(prices: Prices | null): PriceLabels {
  const m = prices?.month;
  const y = prices?.year;
  const period = {
    month: m ? `${formatPrice(m.amount, m.currency)} / month` : FALLBACK.month,
    year: y ? `${formatPrice(y.amount, y.currency)} / year` : FALLBACK.year,
  };
  let yearNote: string | undefined;
  if (y) {
    yearNote = `${formatPrice(Math.round(y.amount / 12), y.currency)} / month`;
    const saving = m && m.currency === y.currency ? Math.round((1 - y.amount / (m.amount * 12)) * 100) : 0;
    if (saving > 0) yearNote += `, save ${saving}%`;
  }
  const summary = period.month && period.year ? `${period.month} or ${period.year}` : (period.month ?? period.year);
  const l = prices?.lifetime;
  return {
    period,
    yearNote,
    summary,
    ...(l ? { lifetime: `${formatPrice(l.amount, l.currency)} once`, spotsLeft: `${l.left} of ${l.limit} spots left` } : {}),
  };
}

export function Feature({ children }: { children: string }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      <Check size={14} className="mt-0.5 shrink-0 text-brand" />
      {children}
    </li>
  );
}

export function UpgradeDialog({ onSignIn }: { onSignIn: () => void }) {
  const reason = useUi((u) => u.upgrade);
  const closeUpgrade = useUi((u) => u.closeUpgrade);
  const user = useAuth((s) => s.user);
  const [interval, setInterval] = useState<Interval>("year");
  // A monthly or yearly Supporter can still become a Founding Supporter, so they only see that option.
  const supporter = useBilling((b) => b.entitlements?.plan === "pro");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prices, setPrices] = useState<Prices | null>(null);
  const free = useBilling((b) => b.entitlements?.maxPlaygrounds) ?? FREE_BOARDS;

  useEffect(() => {
    if (reason) setInterval(reason === "founding" || supporter ? "lifetime" : "year");
  }, [reason, supporter]);

  useEffect(() => {
    if (!reason) return;
    let live = true;
    fetchPrices()
      .then((p) => live && setPrices(p))
      .catch(() => {}); // fall back to the build-time labels, if any
    return () => {
      live = false;
    };
  }, [reason]);

  if (!reason) return null;
  const labels = priceLabels(prices);
  const choices: Interval[] = reason === "founding" || supporter ? ["lifetime"] : labels.lifetime ? ["year", "month", "lifetime"] : ["year", "month"];
  const onlyLifetime = reason === "founding" || supporter;
  // The founding spots ran out (or the price isn't in Stripe yet) while the dialog was opened for it.
  const soldOut = interval === "lifetime" && prices !== null && !labels.lifetime;

  const checkout = async () => {
    setBusy(true);
    setError(null);
    trackBeginCheckout(interval, reason, prices?.[interval]);
    try {
      await startCheckout(interval); // navigates away on success
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start checkout.");
      setBusy(false);
    }
  };

  const unsavedInstead = () => {
    useCloud.getState().newPlayground();
    closeUpgrade();
  };

  return (
    <Modal title={HEADLINE[reason]} onClose={closeUpgrade} wide>
      <p className="mb-4 text-sm text-ink-muted">{blurb(reason, free)}</p>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-control border border-line p-3">
          <div className="mb-2 text-sm font-semibold">Free</div>
          <ul className="space-y-1.5">{freeFeatures(free).map((f) => <Feature key={f}>{f}</Feature>)}</ul>
        </div>
        <div className="rounded-control border-2 border-brand p-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            {/* Opened for the Founding Supporter offer, the plan card names it and its one price. */}
            <span className="text-sm font-semibold">{onlyLifetime ? FOUNDING_NAME : PLAN_NAME}</span>
            {(onlyLifetime ? labels.lifetime : labels.summary) && (
              <span className="animate-fade text-xs text-ink-muted">{onlyLifetime ? labels.lifetime : labels.summary}</span>
            )}
          </div>
          <ul className="space-y-1.5">{SUPPORTER_PERKS.map((f) => <Feature key={f}>{f}</Feature>)}</ul>
        </div>
      </div>

      {!user ? (
        <>
          <p className="mb-3 text-sm text-ink-muted">Sign in first so your support is attached to your account.</p>
          <button onClick={() => { closeUpgrade(); onSignIn(); }} className="h-9 w-full btn-primary">
            Sign In
          </button>
        </>
      ) : (
        <>
          {/* Annual and Monthly side by side; the Founding Supporter option, when open, spans the row below. */}
          <div className="mb-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Billing period">
            {choices.map((i) => (
              <button
                key={i}
                role="radio"
                aria-checked={interval === i}
                onClick={() => setInterval(i)}
                className={`rounded-control border px-3 py-2 text-left text-sm ${i === "lifetime" ? "col-span-2" : ""} ${interval === i ? "border-brand bg-brand/10" : "border-line hover:bg-surface-hover"}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    {i === "lifetime" && (
                      <span className="text-gold">
                        <SupporterIcon size={13} />
                      </span>
                    )}
                    {i === "year" ? "Annual" : i === "month" ? "Monthly" : FOUNDING_NAME}
                  </span>
                  {i === "lifetime" ? labels.lifetime && <span className="animate-fade font-medium">{labels.lifetime}</span> : labels.period[i] && <span className="animate-fade font-medium">{labels.period[i]}</span>}
                </div>
                {i === "year" && labels.yearNote && <div className="animate-fade text-xs text-ink-muted">{labels.yearNote}</div>}
                {i === "month" && labels.period.month && <div className="animate-fade text-xs text-ink-muted">Billed monthly</div>}
                {i === "lifetime" && <div className="animate-fade text-xs text-ink-muted">{PLAN_NAME} for life, no renewals{labels.spotsLeft ? `. ${labels.spotsLeft}` : ""}</div>}
              </button>
            ))}
          </div>
          {soldOut && <p className="mb-2 text-sm text-ink-muted">All the {FOUNDING_NAME} spots are taken. Thank you to everyone who claimed one.</p>}
          {error && <p className="mb-2 text-sm text-danger">{error}</p>}
          <button
            onClick={() => void checkout()}
            disabled={busy || soldOut}
            className="h-9 w-full disabled:opacity-50 btn-primary"
          >
            {busy ? "Opening checkout…" : "Continue to Checkout"}
          </button>
          <p className="mt-2 text-center text-xs text-ink-muted">
            {interval === "lifetime" ? "Payment is handled securely by Stripe. One payment, nothing to cancel." : "Payment is handled securely by Stripe. Cancel anytime from your account."}
          </p>
        </>
      )}

      <div className="mt-4 flex items-center justify-between text-sm">
        {reason === "limit" ? (
          <button onClick={unsavedInstead} className="text-ink-muted hover:text-ink hover:underline">
            Start an Unsaved Canvas Instead
          </button>
        ) : (
          // Many people prefer a one-time gift to a subscription.
          <a href={supportHref("upgrade_dialog", "#gift")} onClick={() => track("support_nudge_click", { from: "upgrade_dialog" })} className="text-ink-muted hover:text-ink hover:underline">
            Give a One-Time Gift Instead
          </a>
        )}
        <button onClick={closeUpgrade} className="text-ink-muted hover:text-ink">
          Not Now
        </button>
      </div>
    </Modal>
  );
}
