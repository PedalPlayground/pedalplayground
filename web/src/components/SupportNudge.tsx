import { ArrowRight, AtSign, X } from "lucide-react";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { SOCIAL, supportHref, trackNudgeView } from "../lib/support";
import { useEffect, useState } from "react";
import { consentPending, track } from "../lib/analytics";
import { useAuth } from "../store/auth";
import { useBilling } from "../store/billing";
import { menuItem } from "./SettingsMenu";
import { tip } from "./Tooltip";

const socialIcon =
  "grid size-7 cursor-pointer place-items-center rounded-control text-ink-muted outline-none hover:text-ink data-[highlighted]:bg-surface-hover data-[highlighted]:text-ink";

/** The X logo. */
export function XLogo({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden>
      <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
    </svg>
  );
}

/** True for paying supporters, who never see the nudge. */
export function useIsSupporter() {
  const user = useAuth((s) => s.user);
  const plan = useBilling((b) => (b.billingEnabled ? b.entitlements?.plan : undefined));
  return !!user && plan === "pro";
}

/** "Say hi" (X and Threads) and "Support Pedal Playground", as items for a Radix dropdown: Settings on phones. */
export function CreditMenuItems() {
  const supporter = useIsSupporter();
  return (
    <>
      {/* "Say hi" with the two social links as icons, then the Support page. */}
      <div className="flex items-center justify-between gap-6 px-3 py-1.5 text-sm">
        Say hi
        <span className="flex items-center gap-0.5">
          <Dropdown.Item asChild className={socialIcon}>
            <a href={SOCIAL.x} target="_blank" rel="noreferrer" aria-label="X" {...tip("X")}>
              <XLogo />
            </a>
          </Dropdown.Item>
          <Dropdown.Item asChild className={socialIcon}>
            <a href={SOCIAL.threads} target="_blank" rel="noreferrer" aria-label="Threads" {...tip("Threads")}>
              <AtSign size={15} strokeWidth={2.25} />
            </a>
          </Dropdown.Item>
        </span>
      </div>
      {!supporter && (
        <Dropdown.Item asChild className={menuItem}>
          <a href={supportHref("settings")} onClick={() => track("support_nudge_click", { from: "settings" })}>
            🚧 Help Keep It Free
          </a>
        </Dropdown.Item>
      )}
    </>
  );
}

const DISMISS_KEY = "pp:support-nudge-dismissed";
/** A dismissal lasts a month (about one billing cycle of server costs); then the nudge comes back once. */
const DISMISS_DAYS = 30;

function dismissedRecently(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return !!at && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * A quiet ask to help cover server costs, linking to the Support page, in a small card in the lower-left corner
 * (tablets and up; phones have it in Settings and the account menu). It took the place of the "Made with love by
 * @tehtrav" credit. On the playground it sits inside the canvas (`from="canvas"`); on Gallery and Gear it floats over
 * the page (`fixed`). The X hides it for 30 days on this browser. Supporters never see it.
 */
export function SupportNudge({ from, className = "" }: { from: "canvas" | "gallery" | "gear"; className?: string }) {
  const supporter = useIsSupporter();
  const [dismissed, setDismissed] = useState(dismissedRecently);
  const hidden = supporter || dismissed || consentPending();
  useEffect(() => {
    if (!hidden) trackNudgeView(from);
  }, [hidden, from]);
  if (hidden) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* storage unavailable: it just hides until the next page load */
    }
    track("support_nudge_dismiss", { from });
    setDismissed(true);
  };

  return (
    <div className={`animate-enter w-[296px] rounded-panel bg-surface shadow-float max-md:hidden [--enter-y:8px] ${className}`}>
      <a
        href={supportHref(from)}
        onClick={() => track("support_nudge_click", { from })}
        className="group block rounded-panel p-3 pr-9 text-xs leading-snug text-ink-muted outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <span className="block font-semibold text-ink">🚧 Help me keep Pedal Playground free</span>
        <span className="mt-1 block">This site is built and paid for by one person. Consider supporting the site if you find it helpful.</span>
        {/* The call to action: the arrow slides on hover to invite the click. */}
        <span className="mt-2 inline-flex items-center gap-1 font-semibold text-brand">
          Become a Supporter
          <ArrowRight size={13} strokeWidth={2.5} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </a>
      <button
        onClick={dismiss}
        aria-label="Hide for now"
        {...tip("Hide for now")}
        className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-control text-icon outline-none hover:bg-surface-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand"
      >
        <X size={14} />
      </button>
    </div>
  );
}
