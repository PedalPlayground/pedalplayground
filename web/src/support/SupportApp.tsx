import { AtSign, Database, Heart, HardDrive, Server } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { PageHeader, type PageDialog } from "../components/PageHeader";
import { XLogo } from "../components/SupportNudge";
import { Feature, FREE_BOARDS, priceLabels, SUPPORTER_PERKS } from "../components/UpgradeDialog";
import { SupporterIcon } from "../components/SupporterBadge";
import { track, trackPage } from "../lib/analytics";
import { fetchPrices, openBillingPortal, type Prices } from "../lib/billing";
import { FOUNDING_NAME, GIFT_AMOUNTS, giftUrl, PAYPAL_URL, PLAN_NAME, readSupportFrom, SOCIAL } from "../lib/support";
import { useAuth } from "../store/auth";
import { useBilling } from "../store/billing";
import { useUi } from "../store/ui";

/** Where the money goes: the three things that cost more as more boards are saved and shared. */
const COSTS: { icon: ReactNode; title: string; body: string }[] = [
  { icon: <Database size={18} />, title: "Database", body: "Your account, saved boards, likes and comments." },
  { icon: <HardDrive size={18} />, title: "Storage", body: "Board thumbnails, link previews and thousands of gear photos." },
  { icon: <Server size={18} />, title: "Servers", body: "The site itself, sign-in emails, and sharing links that always work." },
];

const card = "rounded-panel bg-card p-5 sm:p-6";
const cardTitle = "text-base font-semibold";
const giftButton =
  "press grid h-11 place-items-center rounded-control bg-soft text-[15px] font-semibold outline-none hover:bg-soft-hover active:bg-soft-active focus-visible:ring-2 focus-visible:ring-brand";

/** The monthly or yearly plan: the perks and its price, or a thank-you for people who already have it. */
function SupporterCard() {
  const user = useAuth((s) => s.user);
  const billingEnabled = useBilling((b) => b.billingEnabled);
  // Restores the sign-in session (and follows sign-ins and sign-outs), like the Gallery and Gear pages.
  const init = useAuth((s) => s.init);
  useEffect(init, [init]);
  const plan = useBilling((b) => b.entitlements?.plan);
  const founder = useBilling((b) => !!b.entitlements?.lifetime);
  const free = useBilling((b) => b.entitlements?.maxPlaygrounds) ?? FREE_BOARDS;
  const [prices, setPrices] = useState<Prices | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!billingEnabled) return;
    let live = true;
    fetchPrices()
      .then((p) => live && setPrices(p))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [billingEnabled]);

  const supporter = !!user && billingEnabled && plan === "pro";
  const summary = priceLabels(prices).summary;

  return (
    <section className={`${card} flex flex-col`} aria-labelledby="supporter-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="supporter-title" className={cardTitle}>
          {supporter ? `You're a ${founder ? FOUNDING_NAME : PLAN_NAME}` : `Become a ${PLAN_NAME}`}
        </h2>
        {!supporter && billingEnabled && summary && <span className="animate-fade text-sm text-ink-muted">{summary}</span>}
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        {supporter
          ? "Thank you. You're helping keep Pedal Playground running for everyone."
          : "A monthly or yearly plan that covers the running costs. As a thank-you, you get:"}
      </p>
      <ul className="mt-4 space-y-2">
        {SUPPORTER_PERKS.map((f) => (
          <Feature key={f}>{f}</Feature>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-muted">Free accounts keep {free} saved boards, and the board builder, sharing and the Gallery stay free.</p>
      <div className="mt-auto pt-5">
        {supporter ? (
          <button onClick={() => void openBillingPortal().catch((e: Error) => setError(e.message))} className="press h-9 w-full rounded-control bg-soft text-sm font-semibold hover:bg-soft-hover active:bg-soft-active">
            {founder ? "Billing History" : "Manage Subscription"}
          </button>
        ) : billingEnabled ? (
          // The upgrade dialog picks monthly or yearly, and asks signed-out visitors to sign in first.
          <button
            onClick={() => {
              track("support_subscribe_click");
              useUi.getState().openUpgrade("menu");
            }}
            className="h-9 w-full btn-primary"
          >
            Become a {PLAN_NAME}
          </button>
        ) : (
          <p className="rounded-control border border-chrome-line px-3 py-2.5 text-sm text-ink-muted">
            Monthly and yearly plans are coming soon. Until then, a one-time gift helps just as much.
          </p>
        )}
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      </div>
    </section>
  );
}

/**
 * The one-time Founding Supporter offer: a Supporter for life, for a limited number of people. Shown only while spots
 * are left, and not to people who already have it. Monthly and yearly Supporters can still take it.
 */
function FoundingCard() {
  const billingEnabled = useBilling((b) => b.billingEnabled);
  const founder = useBilling((b) => !!b.entitlements?.lifetime);
  const [prices, setPrices] = useState<Prices | null>(null);

  useEffect(() => {
    if (!billingEnabled) return;
    let live = true;
    fetchPrices()
      .then((p) => live && setPrices(p))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [billingEnabled]);

  const { lifetime, spotsLeft } = priceLabels(prices);
  if (!billingEnabled || founder || !lifetime) return null;

  return (
    <section className={`${card} animate-fade mt-4 flex flex-col gap-4 sm:flex-row sm:items-center`} aria-labelledby="founding-title">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-brand">
        <SupporterIcon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="founding-title" className={cardTitle}>
            Become a {FOUNDING_NAME}
          </h2>
          <span className="text-sm text-ink-muted">
            {lifetime}
            {spotsLeft ? `, ${spotsLeft}` : ""}
          </span>
        </div>
        <p className="mt-1 text-sm text-ink-muted">One payment makes you a {PLAN_NAME} for life, with every perk and nothing to renew. Only open to the first founders.</p>
      </div>
      <button
        onClick={() => {
          track("support_subscribe_click", { interval: "lifetime" });
          useUi.getState().openUpgrade("founding");
        }}
        className="h-9 shrink-0 px-4 btn-primary"
      >
        Become a Founder
      </button>
    </section>
  );
}

/** A one-time gift through PayPal, with the amounts people give most. */
function GiftCard() {
  return (
    <section id="gift" className={`${card} flex scroll-mt-20 flex-col`} aria-labelledby="gift-title">
      <h2 id="gift-title" className={cardTitle}>
        Give a One-Time Gift
      </h2>
      <p className="mt-1 text-sm text-ink-muted">Rather not subscribe? Any amount helps cover this month's costs. It goes through PayPal.</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {GIFT_AMOUNTS.map((n) => (
          <a key={n} href={giftUrl(n)} target="_blank" rel="noreferrer" onClick={() => track("support_gift_click", { amount: n })} className={giftButton}>
            ${n}
          </a>
        ))}
      </div>
      <a
        href={PAYPAL_URL}
        target="_blank"
        rel="noreferrer"
        onClick={() => track("support_gift_click", { amount: "other" })}
        className="mt-2 grid h-9 place-items-center rounded-control text-sm font-medium text-ink-muted outline-none hover:bg-soft hover:text-ink focus-visible:ring-2 focus-visible:ring-brand"
      >
        Choose Your Own Amount
      </a>
    </section>
  );
}

export function SupportApp() {
  const [dialog, setDialog] = useState<PageDialog>(null);
  const billingEnabled = useBilling((b) => b.billingEnabled);
  useEffect(() => {
    trackPage("Support");
    track("support_page_view", { from: readSupportFrom() });
  }, []);

  return (
    // The playground locks page scrolling (body overflow: hidden), so this page scrolls inside its own container.
    <div className="h-dvh overflow-y-auto overscroll-contain bg-page font-sans text-ink">
      <PageHeader current={null} dialog={dialog} setDialog={setDialog} />
      <main id="content" className="page-main isolate mx-auto max-w-[1600px] px-4 pb-16 pt-8">
        <div className="mx-auto max-w-4xl">
          {/* The why comes first, in Trav's own voice; the perks are the thank-you. */}
          <header className="rounded-container bg-[color-mix(in_srgb,var(--color-brand)_9%,var(--color-card))] px-5 py-6 sm:px-8 sm:py-8">
            <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] sm:text-3xl">🚧 Help Keep Pedal Playground Free</h1>
            <div className="mt-3 max-w-2xl space-y-3 text-[15px] leading-relaxed text-ink-muted">
              <p>
                Pedal Playground started as a free side project on GitHub Pages. Now that you can save boards, share them and browse
                the Gallery, it runs on paid servers, storage and a database, and those costs grow with every board.
              </p>
              <p>
                I build and pay for it on my own. Supporters cover those costs and keep the core tool free for everyone. If Pedal
                Playground is useful to you, I'd be really grateful for your help.
              </p>
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span className="font-semibold text-ink">Thanks, Trav</span>
              <span className="flex items-center gap-0.5 text-ink-muted">
                <a href={SOCIAL.x} target="_blank" rel="noreferrer" aria-label="Trav on X" className="grid size-7 place-items-center rounded-control outline-none hover:bg-surface hover:text-ink focus-visible:ring-2 focus-visible:ring-brand">
                  <XLogo />
                </a>
                <a href={SOCIAL.threads} target="_blank" rel="noreferrer" aria-label="Trav on Threads" className="grid size-7 place-items-center rounded-control outline-none hover:bg-surface hover:text-ink focus-visible:ring-2 focus-visible:ring-brand">
                  <AtSign size={15} strokeWidth={2.25} />
                </a>
              </span>
            </p>
          </header>

          {/* Until the plans go live, the gift is the one thing people can do, so it comes first. */}
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {billingEnabled ? (
              <>
                <SupporterCard />
                <GiftCard />
              </>
            ) : (
              <>
                <GiftCard />
                <SupporterCard />
              </>
            )}
          </div>
          <FoundingCard />

          <section className="mt-10" aria-labelledby="costs-title">
            <h2 id="costs-title" className="text-lg font-bold tracking-[-0.01em]">
              Where the Money Goes
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {COSTS.map((c) => (
                <div key={c.title} className="rounded-panel bg-card p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <span className="text-brand">{c.icon}</span>
                    {c.title}
                  </div>
                  <p className="mt-1.5 text-sm text-ink-muted">{c.body}</p>
                </div>
              ))}
            </div>
          </section>

          <p className="mt-10 flex items-start gap-2 text-sm text-ink-muted">
            <Heart size={16} className="mt-0.5 shrink-0 text-brand" />
            <span>
              Can't chip in right now? That's okay. Sharing your boards and telling a friend about Pedal Playground helps too.{" "}
              <a href="/" className="font-medium text-ink hover:underline">
                Back to Building
              </a>
            </span>
          </p>
        </div>
      </main>
    </div>
  );
}
