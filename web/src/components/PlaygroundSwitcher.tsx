import { trackTool, withTool } from "../lib/analytics";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { useRef, useState, type ReactNode } from "react";
import { tip } from "./Tooltip";
import { ArrowLeft, ChevronDown, Copy, LayoutList, LogIn, Pencil, Plus, Settings2 } from "lucide-react";
import { modes } from "./ModeRail";
import { PedalboardIcon, tabClass, tabIcon, tabLabel } from "./SiteTabs";
import type { PlaygroundSummary } from "../lib/cloud";
import { handoffHref, type Handoff } from "../lib/handoff";
import { requestNewPlayground } from "../lib/newPlayground";
import { useAuth } from "../store/auth";
import { useBilling, useBoardAllowance } from "../store/billing";
import { useCloud } from "../store/cloud";
import { usePlayground } from "../store/playground";
import { Meta } from "./Meta";
import { useUi } from "../store/ui";
import { SupporterBadge, SupporterIcon } from "./SupporterBadge";
import { barDivider, barIconButton, barIconIdle, barPanel } from "./toolbarStyles";
import { PLAN_NAME } from "../lib/support";

const item =
  "flex cursor-pointer select-none items-center gap-3 rounded-control px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-surface-hover";

type MenuProps = { onEdit: (target?: PlaygroundSummary) => void; onSignIn: () => void; onPlaygrounds: () => void };
type ContentProps = MenuProps & { onUpgrade: () => void; onCloseAutoFocus: (e: Event) => void; remote: boolean };
/** On other pages (the gallery), picks go to the playground instead; see lib/handoff. */
const go = (h: Handoff) => window.location.assign(handoffHref(h));

const cardAction =
  "grid size-7 shrink-0 place-items-center rounded-control text-ink-muted outline-none hover:bg-soft-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand";

/** "Edited Oct 27", or with the year once it's not this year. */
function edited(iso: string) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `Edited ${d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) })}`;
}

/**
 * The board hub: New Board, the user's boards as cards (open, settings) with the "2/4" count, All Boards and Playground
 * Settings. A free account with no room left also gets the Supporter upsell. Guests have New Board and Sign In to Save.
 */
function MenuContent({ onEdit, onSignIn, onPlaygrounds, onUpgrade, onCloseAutoFocus, remote }: ContentProps) {
  const user = useAuth((s) => s.user);
  const cloudEnabled = useAuth((s) => s.cloudEnabled);
  const { list, cloudId, openPlayground } = useCloud();
  const cards = user ? list.slice(0, 6) : [];
  const allowance = useBoardAllowance(list.length);
  // The gallery doesn't load your board, so New Board is always offered there.
  const empty = usePlayground((s) => s.items.length === 0) && !remote;
  const newPlayground = withTool("new_playground", "switcher", remote ? () => go({ kind: "new" }) : requestNewPlayground);

  // Guests have one board on this device: they can start it over, or sign in to save it.
  if (!user) {
    return (
      <Dropdown.Portal>
        <Dropdown.Content
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onCloseAutoFocus={onCloseAutoFocus}
          className="animate-menu z-50 w-60 max-w-[calc(100vw-24px)] rounded-panel bg-surface p-1.5 shadow-float max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto overscroll-contain"
        >
          <Dropdown.Item disabled={empty} className={`${item} data-[disabled]:cursor-default data-[disabled]:opacity-40`} onSelect={newPlayground}>
            <Plus size={14} />
            New Board
          </Dropdown.Item>
          {cloudEnabled && (
            <>
              <Dropdown.Separator className="my-1 h-px bg-line" />
              <Dropdown.Item className={`${item} text-brand`} onSelect={onSignIn}>
                <LogIn size={14} />
                Sign In to Save
              </Dropdown.Item>
            </>
          )}
        </Dropdown.Content>
      </Dropdown.Portal>
    );
  }

  return (
    <Dropdown.Portal>
      <Dropdown.Content
        side="bottom"
        align="start"
        sideOffset={6}
        collisionPadding={12}
        onCloseAutoFocus={onCloseAutoFocus}
        className="animate-menu z-50 w-80 max-w-[calc(100vw-24px)] rounded-panel bg-surface p-1.5 shadow-float max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto overscroll-contain"
      >
        <Dropdown.Item className={item} onSelect={newPlayground}>
          <Plus size={14} />
          New Board
        </Dropdown.Item>
        {allowance?.full && (
          <Dropdown.Item
            onSelect={withTool("supporter_upsell", "switcher", onUpgrade)}
            className="mt-1 flex cursor-pointer select-none items-start gap-2.5 rounded-control bg-brand/10 px-2.5 py-2 outline-none data-[highlighted]:bg-brand/15"
          >
            <span className="mt-0.5 text-brand">
              <SupporterIcon size={14} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Become a {PLAN_NAME}</span>
              <span className="block text-xs text-ink-muted">You've used all {allowance.max} free boards. {PLAN_NAME}s get unlimited boards.</span>
            </span>
          </Dropdown.Item>
        )}
        <Dropdown.Separator className="my-1 h-px bg-line" />
        {cards.length > 0 && (
          <>
            <Dropdown.Label className="flex justify-between px-2 pb-1.5 pt-1 text-xs text-ink-muted">
              Your Boards
              {allowance && <span className="tabular-nums">{allowance.label}</span>}
            </Dropdown.Label>
            <div className="flex flex-col gap-1">
              {cards.map((p) => {
                const current = p.id === cloudId;
                return (
                  <Dropdown.Item
                    key={p.id}
                    aria-current={current || undefined}
                    onSelect={withTool("open_playground", "switcher", () => (remote ? go({ kind: "open", id: p.id }) : void openPlayground(p.id)))}
                    className={`flex cursor-pointer select-none items-center gap-2.5 rounded-control p-1.5 outline-none ${
                      current ? "bg-surface-hover data-[highlighted]:bg-soft-hover" : "data-[highlighted]:bg-surface-hover"
                    }`}
                  >
                    {p.thumbnail ? (
                      <img src={p.thumbnail} alt="" className="aspect-[8/5] w-14 shrink-0 rounded-inner bg-canvas object-contain" />
                    ) : (
                      <span className="aspect-[8/5] w-14 shrink-0 rounded-inner bg-canvas" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        <Meta parts={[current ? "Open now" : edited(p.updated_at), p.is_public && "Shared"]} />
                      </span>
                    </span>
                    {/* Its own click: don't also open the playground. */}
                    <button
                      aria-label={`Settings for ${p.name}`}
                      {...tip("Playground Settings")}
                      onClick={(e) => {
                        e.stopPropagation();
                        trackTool("playground_settings", "switcher");
                        if (remote) go({ kind: "edit", id: p.id });
                        else onEdit(p);
                      }}
                      className={cardAction}
                    >
                      <Pencil size={14} />
                    </button>
                  </Dropdown.Item>
                );
              })}
            </div>
          </>
        )}
        <Dropdown.Item className={item} onSelect={withTool("all_playgrounds", "switcher", remote ? () => go({ kind: "playgrounds" }) : onPlaygrounds)}>
          <LayoutList size={14} />
          All Boards…
        </Dropdown.Item>
        {/* "The open board" only means something on the playground. */}
        {!remote && (
          <>
            <Dropdown.Separator className="my-1 h-px bg-line" />
            <Dropdown.Item className={item} onSelect={withTool("playground_settings", "switcher", () => onEdit())}>
              <Settings2 size={14} />
              Playground Settings…
            </Dropdown.Item>
          </>
        )}
      </Dropdown.Content>
    </Dropdown.Portal>
  );
}

/**
 * The My Boards tab: your boards' menu (New Board, your boards, All Boards, Playground Settings), styled like
 * the Explore and Updates tabs beside it. Pass `trigger` to open the same menu from another button (the board label's arrow).
 */
export function BuildsMenu({ onEdit, onSignIn, onPlaygrounds, remote = false, trigger }: MenuProps & { remote?: boolean; trigger?: ReactNode }) {
  const [open, setOpen] = useState(false);
  /**
   * The dialog to open once the menu has closed (Playground Settings, All Boards, Sign In or the Supporter upgrade). It opens only then: opened sooner, the menu's focus trap and
   * focus return pull focus out of the dialog's name field. `null` means nothing to open.
   */
  const pending = useRef<{ open: () => void } | null>(null);
  return (
    <Dropdown.Root open={open} onOpenChange={setOpen}>
      {trigger ? (
        <Dropdown.Trigger asChild>{trigger}</Dropdown.Trigger>
      ) : (
        <Dropdown.Trigger data-tour="playgrounds" aria-label="My Boards" className={tabClass(false)}>
          <PedalboardIcon {...tabIcon} className="text-ink-muted" />
          <span className={tabLabel}>My Boards</span>
        </Dropdown.Trigger>
      )}
      <MenuContent
        remote={remote}
        onEdit={(target) => {
          pending.current = { open: () => onEdit(target) };
          setOpen(false);
        }}
        onSignIn={() => {
          pending.current = { open: onSignIn };
          setOpen(false);
        }}
        onPlaygrounds={() => {
          pending.current = { open: onPlaygrounds };
          setOpen(false);
        }}
        onUpgrade={() => {
          pending.current = { open: () => useUi.getState().openUpgrade("limit") };
          setOpen(false);
        }}
        onCloseAutoFocus={(e) => {
          if (!pending.current) return;
          e.preventDefault();
          const { open } = pending.current;
          pending.current = null;
          open();
        }}
      />
    </Dropdown.Root>
  );
}

/**
 * Over the canvas's top-left corner. Your board: a floating bar with its name and a pencil (both open Playground
 * Settings), comments once it's shared, and an arrow that opens My Boards. Someone else's board: Create a Copy (and on
 * phones, where the side panel is a sheet, its name and comments).
 */
export function BoardLabel({
  comments,
  actions,
  onEdit,
  onSignIn,
  onPlaygrounds,
}: {
  comments?: ReactNode;
  /** The top-right bar (likes, comments, Share), on tablets and up. */
  actions?: ReactNode;
  onEdit: (target?: PlaygroundSummary) => void;
  onSignIn: () => void;
  onPlaygrounds: () => void;
}) {
  const viewing = useUi((u) => u.viewing);
  // A link is still loading: show nothing rather than your own board's name.
  const opening = useUi((u) => u.openingShared);
  const name = usePlayground((s) => s.name);
  const user = useAuth((s) => s.user);
  // In Signal Path or Equipment List (when they're on), the mode's name and a way back. Signal Flow has its Done
  // button and the mode bar instead.
  const mode = useUi((u) => u.mode);
  const modeName = mode !== "playground" ? modes.find((m) => m.id === mode)?.label : undefined;
  if (opening) return null;
  if (modeName)
    return (
      <div className="pointer-events-none absolute left-[max(0.75rem,env(safe-area-inset-left))] top-4 z-20 flex max-sm:top-2">
        <button
          type="button"
          onClick={withTool("mode_back", "canvas", () => useUi.getState().setMode("playground"))}
          aria-label={`Leave ${modeName}`}
          {...tip("Back", { side: "bottom" })}
          className="press pointer-events-auto flex h-8 items-center gap-1.5 rounded-control pl-1.5 pr-2.5 text-sm/4 font-semibold tracking-[-0.01em] text-ink outline-none hover:bg-soft focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ArrowLeft size={16} strokeWidth={2.25} />
          {modeName}
        </button>
      </div>
    );
  return (
    <div className="pointer-events-none absolute left-[max(1.1875rem,env(safe-area-inset-left))] right-[max(1rem,env(safe-area-inset-right))] top-[22px] z-20 flex max-sm:left-[max(0.75rem,env(safe-area-inset-left))] max-sm:top-3">
      {viewing ? (
        <div className="pointer-events-auto flex min-w-0 items-center gap-1 text-sm/4 font-semibold tracking-[-0.01em] text-ink">
          <span className="min-w-0 truncate sm:hidden">
            {viewing.name}
            {viewing.ownerName && <span className="font-normal text-ink-muted"> by {viewing.ownerName}</span>}
          </span>
          <CopyButton onSignIn={onSignIn} />
          {comments}
        </div>
      ) : (
        <div className={`pointer-events-auto flex min-w-0 items-center gap-0.5 ${barPanel}`}>
          {user ? (
            <button
              type="button"
              onClick={withTool("playground_settings", "canvas", () => onEdit())}
              aria-label={`${name}, Playground Settings`}
              {...tip("Playground Settings", { side: "bottom" })}
              className="press group flex h-7 min-w-0 items-center gap-3 rounded-control pl-2.5 pr-2 text-sm/4 font-semibold tracking-[-0.01em] text-ink outline-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-brand pointer-coarse:h-10"
            >
              <span className="min-w-0 truncate">{name}</span>
              <Pencil size={14} strokeWidth={2} className="shrink-0 text-icon-solo group-hover:text-ink" />
            </button>
          ) : (
            <span className="min-w-0 truncate px-2.5 text-sm/4 font-semibold tracking-[-0.01em] text-ink">{name}</span>
          )}
          {/* Tablets and up have comments in the top-right bar instead. */}
          <span className="contents sm:hidden">{comments}</span>
          <span className={barDivider} />
          <BuildsMenu
            onEdit={onEdit}
            onSignIn={onSignIn}
            onPlaygrounds={onPlaygrounds}
            trigger={
              <button type="button" aria-label="My Boards" {...tip("My Boards", { side: "bottom" })} className={`${barIconButton} ${barIconIdle} shrink-0`}>
                <ChevronDown size={16} />
              </button>
            }
          />
        </div>
      )}
      {actions && <div className="pointer-events-auto ml-auto shrink-0 pl-3 max-sm:hidden">{actions}</div>}
    </div>
  );
}

function CopyButton({ onSignIn }: { onSignIn: () => void }) {
  const openUpgrade = useUi((u) => u.openUpgrade);
  const user = useAuth((s) => s.user);
  const { billingEnabled, entitlements } = useBilling();
  const copyShared = useCloud((c) => c.copyShared);
  // Copies are a Supporter perk; without billing set up, nothing is gated.
  const canCopy = !!user && (!billingEnabled || entitlements?.plan === "pro");
  const createCopy = () => {
    if (!user) onSignIn();
    else if (!canCopy) openUpgrade("copy");
    else copyShared();
  };
  return (
    <button
      type="button"
      onClick={createCopy}
      aria-label="Create a Copy"
      className="press flex h-7 shrink-0 items-center gap-1.5 rounded-control px-1.5 outline-none hover:bg-soft focus-visible:ring-2 focus-visible:ring-brand sm:-ml-1.5"
    >
      <Copy size={14} strokeWidth={2.25} />
      <span className="max-sm:hidden">Create a Copy</span>
      {!canCopy && user && <SupporterBadge perk />}
    </button>
  );
}
