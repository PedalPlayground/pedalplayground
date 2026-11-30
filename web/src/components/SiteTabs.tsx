import { Guitar, LayoutGrid, Plus, Wrench, type LucideProps } from "lucide-react";
import { useHasBoards } from "../lib/useHasBoards";
import { useIsEditor } from "../lib/useIsEditor";
import { useId, type ReactNode } from "react";
import { Brand } from "./Logo";
import { SupporterMark } from "./SupporterBadge";

/**
 * My Playgrounds: a solid rounded board with two rails cut out (a mask, so the header shows through), drawn on Lucide's
 * 24px grid to sit with the other solid header icons.
 */
export function PedalboardIcon({ className, size = 24 }: LucideProps) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <mask id={id}>
        <rect x="1" y="4" width="22" height="16" rx="3" fill="white" />
        <path d="M6 9.5h12M6 14.5h12" stroke="black" strokeWidth="2" strokeLinecap="round" />
      </mask>
      <rect x="1" y="4" width="22" height="16" rx="3" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  );
}

/** One look for Gallery, Gear, My Boards, Admin and What's New: an icon and a label (icons only below laptop width). */
export function tabClass(here: boolean) {
  return `press relative flex h-9 shrink-0 items-center gap-2 rounded-inner p-2 text-sm/4 font-semibold tracking-[-0.01em] text-ink outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand ${
    here ? "bg-soft" : "hover:bg-soft data-[state=open]:bg-soft"
  }`;
}
/** Header icons are solid: Lucide outlines filled with the icon color (and the custom board icon), all at 18px. */
export const tabIcon = { size: 18, strokeWidth: 2 } as const;
export const tabLabel = "max-lg:sr-only";

export type SitePage = "build" | "gallery" | "gear" | "editor" | null;

/** The header's call to action for newcomers: a filled button to the builder (icon only on phones). */
export function StartBuilding() {
  return (
    <a
      href="/"
      aria-label="Start Building"
      className="btn-primary press flex h-8 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand max-sm:w-8 max-sm:justify-center max-sm:px-0"
    >
      <Plus size={16} strokeWidth={2.5} />
      <span className="max-sm:sr-only">Start Building</span>
    </a>
  );
}

/** Admin (the editor page), for editors and admins: its own boxed section between the nav and the account. */
function AdminSection({ current }: { current: SitePage }) {
  const allowed = useIsEditor();
  if (!allowed) return null;
  return (
    <div className={`${section} border-l border-chrome-line px-2 sm:px-4`}>
      <a href="/editor/" aria-current={current === "editor" ? "page" : undefined} className={tabClass(false)}>
        <Wrench {...tabIcon} fill="currentColor" className="text-ink-muted" />
        <span className={tabLabel}>Admin</span>
      </a>
    </div>
  );
}

/**
 * Gallery, Gear and My Boards. `builds` is the playground's board menu; elsewhere it's a
 * link to the playground. The current page's tab is marked.
 */
export function SiteTabs({ current, builds, after }: { current: SitePage; builds?: ReactNode; after?: ReactNode }) {
  // Someone without a board yet (away from the builder) gets Start Building in place of My Boards.
  const hasBoards = useHasBoards();
  const newcomer = current !== "build" && !hasBoards;
  return (
    <nav aria-label="Pedal Playground" className="flex shrink-0 items-center gap-1 sm:gap-2">
      <a href="/gallery/" data-tour="gallery" aria-current={current === "gallery" ? "page" : undefined} className={tabClass(false)}>
        <LayoutGrid {...tabIcon} fill="currentColor" className="text-ink-muted" />
        <span className={tabLabel}>Gallery</span>
      </a>
      <a href="/gear/" aria-current={current === "gear" ? "page" : undefined} className={tabClass(false)}>
        <Guitar {...tabIcon} fill="currentColor" className="text-ink-muted" />
        <span className={tabLabel}>Gear</span>
      </a>
      {newcomer ? null : builds ?? (
        <a href="/" className={tabClass(false)}>
          <PedalboardIcon {...tabIcon} className="text-ink-muted" />
          <span className={tabLabel}>My Boards</span>
        </a>
      )}
      {after}
      {newcomer && <StartBuilding />}
    </nav>
  );
}

const section = "flex shrink-0 items-center";


/**
 * The header on every page: the brand and `nav` (beta links) at the left; `navEnd` (save status) and the Gallery, Gear, My Boards
 * What's New at the right; then Admin (catalog editors) and the account, each in a section behind a thin divider.
 */
/**
 * For small marks beside the logo (the Supporter crown, the Beta pill): sits them on the wordmark's bottom line
 * ("PLAYGROUND") instead of centering them in the header. The wordmark ends 11px above the header's bottom edge.
 * Below lg the wordmark is hidden, so they center on the icon instead.
 */
export const brandBaseline = "lg:mb-[11px] lg:self-end";

export function SiteHeader({
  current,
  builds,
  updates,
  nav,
  navEnd,
  account,
  className = "",
}: {
  current: SitePage;
  builds?: ReactNode;
  updates?: ReactNode;
  nav?: ReactNode;
  navEnd?: ReactNode;
  account?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={`box-content flex h-12 shrink-0 items-stretch border-b border-chrome-line bg-chrome pt-[max(env(safe-area-inset-top),var(--pwa-strip,0px))] ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-2 sm:pl-[max(1rem,env(safe-area-inset-left))] sm:pr-4">
        <h1 className="flex items-center">
          <a href="/" aria-label="Pedal Playground" className="rounded-control outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <Brand />
          </a>
        </h1>
        <SupporterMark className={brandBaseline} />
        {nav}
        <div className="ml-auto flex shrink-0 items-center gap-3">
          {navEnd}
          {/* Gallery, Gear, My Boards and What's New: one row. */}
          <SiteTabs current={current} builds={builds} after={updates} />
        </div>
      </div>
      <AdminSection current={current} />
      {account && (
        <div
          data-tour="account"
          // The same 8px (phones) / 16px gap on both sides of the divider as the nav row has before it.
          className={`${section} gap-[7px] border-l border-chrome-line pl-2 pr-[max(0.5rem,env(safe-area-inset-right))] sm:pl-4 sm:pr-[max(1rem,env(safe-area-inset-right))]`}
        >
          {account}
        </div>
      )}
    </header>
  );
}

const guestButton =
  "press flex h-[26px] items-center whitespace-nowrap rounded-control px-3 text-[13px] font-semibold tracking-[-0.01em] outline-none focus-visible:ring-2 focus-visible:ring-brand";

/** Signed out: Register (phones skip it; the sign-in dialog has Create Account) and Sign in. */
export function GuestButtons({ onRegister, onSignIn }: { onRegister: () => void; onSignIn: () => void }) {
  // The account section supplies the padding around them.
  return (
    <span className="flex items-center gap-[7px]">
      <button
        type="button"
        onClick={onRegister}
        className={`${guestButton} bg-soft text-ink hover:bg-soft-hover active:bg-soft-active max-sm:hidden`}
      >
        Register
      </button>
      <button type="button" onClick={onSignIn} className={`${guestButton} btn-primary`}>
        Sign in
      </button>
    </span>
  );
}
