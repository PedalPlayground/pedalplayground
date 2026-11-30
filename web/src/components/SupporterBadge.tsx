import { HandHeart } from "lucide-react";
import { PLAN_NAME } from "../lib/support";
import { useIsSupporter } from "./SupportNudge";
import { tip } from "./Tooltip";

/**
 * The Supporter icon: a hand holding a heart. A plain heart already means "Like" on boards, so this one is distinct.
 * Use it wherever the word "Supporter" would be a squeeze.
 */
export function SupporterIcon({ size = 12 }: { size?: number }) {
  return <HandHeart size={size} strokeWidth={2.25} aria-hidden />;
}

/**
 * A small brand-tinted pill with the Supporter icon, named for screen readers and in a tooltip. `perk` marks something
 * that needs the plan (the Create a Copy button); without it, the pill says the signed-in person is a Supporter.
 */
export function SupporterBadge({ perk = false, className = "" }: { perk?: boolean; className?: string }) {
  const label = perk ? `${PLAN_NAME} Perk` : `You're a ${PLAN_NAME}`;
  return (
    <span role="img" aria-label={label} {...tip(label, { side: "bottom" })} className={`grid h-[18px] shrink-0 place-items-center rounded-full bg-brand/10 px-1.5 text-brand ${className}`}>
      <SupporterIcon />
    </span>
  );
}

/** The badge beside the logo in the site header, shown only to Supporters. */
export function SupporterMark() {
  return useIsSupporter() ? <SupporterBadge /> : null;
}
