import { Crown } from "lucide-react";
import { FOUNDING_NAME, PLAN_NAME } from "../lib/support";
import { useBilling } from "../store/billing";
import { useIsSupporter } from "./SupportNudge";
import { tip } from "./Tooltip";

/**
 * The Supporter icon: a filled crown (Trav picked it over a trophy, which reads as a cup at this size). Use it wherever
 * the word "Supporter" would be a squeeze.
 */
export function SupporterIcon({ size = 12 }: { size?: number }) {
  return <Crown size={size} strokeWidth={2.25} fill="currentColor" aria-hidden />;
}

/** The crown's color: gold for Founding Supporters, the brand purple for everyone else. */
export const crownColor = (founder: boolean) => (founder ? "text-gold" : "text-brand");

/**
 * A small brand-tinted pill with the Supporter icon, named for screen readers and in a tooltip. `perk` marks something
 * that needs the plan (the Create a Copy button); without it, the pill says the signed-in person is a Supporter.
 */
export function SupporterBadge({ perk = false, className = "" }: { perk?: boolean; className?: string }) {
  const founder = useBilling((b) => !!b.entitlements?.lifetime);
  const label = perk ? `${PLAN_NAME} Perk` : `You're a ${founder ? FOUNDING_NAME : PLAN_NAME}`;
  return (
    <span
      role="img"
      aria-label={label}
      {...tip(label, { side: "bottom" })}
      className={`grid h-[18px] shrink-0 place-items-center rounded-full px-1.5 ${founder && !perk ? "bg-gold/15" : "bg-brand/10"} ${crownColor(founder && !perk)} ${className}`}
    >
      <SupporterIcon />
    </span>
  );
}

/** The badge beside the logo in the site header, shown only to Supporters. */
export function SupporterMark({ className = "" }: { className?: string }) {
  return useIsSupporter() ? <SupporterBadge className={className} /> : null;
}
