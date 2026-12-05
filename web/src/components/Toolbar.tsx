import { withTool } from "../lib/analytics";
import { Fullscreen, Cable, Hand, MousePointer2, Plus, Redo2, SquareArrowOutUpRight, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import type { ReactNode } from "react";
import { PHONE_QUERY, useMediaQuery } from "../lib/viewport";
import { usePlayground } from "../store/playground";
import { openCables } from "../store/billing";
import { SHOW_CABLES, useUi } from "../store/ui";
import { SettingsMenu } from "./SettingsMenu";
import { tip } from "./Tooltip";
import { barDivider, barGhostButton, barIconActive, barIconButton, barIconIdle, barPanel } from "./toolbarStyles";

function IconButton({
  label,
  shortcut,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      {...tip(label, { shortcut })}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`${barIconButton} ${active ? barIconActive : barIconIdle}`}
    >
      {children}
    </button>
  );
}

/** The "pedal and board" glyph on the Add button, drawn from the Figma mockup. Also on the empty canvas's Add Gear. */
export function AddGlyph() {
  return (
    <span className="flex items-center gap-1" aria-hidden>
      <svg width="10" height="12" viewBox="0 0 10 12" className="drop-shadow-[0_0_1px_rgb(255_255_255/0.25)]">
        <rect width="10" height="12" rx="2" fill="#000" />
        <rect x="1" y="1" width="2" height="2" rx="1" fill="currentColor" className="text-brand" />
        <rect x="4" y="1" width="2" height="2" rx="1" fill="currentColor" className="text-brand" />
        <rect x="7" y="1" width="2" height="2" rx="1" fill="currentColor" className="text-brand" />
        <path d="M1.5 4.9 Q5 6.6 8.5 4.9" fill="none" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" className="text-brand" />
        <rect x="1" y="7" width="8" height="4" rx="1" fill="currentColor" opacity="0.7" className="text-brand" />
      </svg>
      {/* Same pedalboard shape as the logo icon. */}
      <svg width="18" height="12" viewBox="0 0 24 16" fill="#000" className="drop-shadow-[0_0_1px_rgb(255_255_255/0.25)]">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M24 16H0V0H24V16ZM2.08696 11V13H21.913V11H2.08696ZM2.08696 7V9H21.913V7H2.08696ZM2.08696 3V5H21.913V3H2.08696Z"
        />
      </svg>
    </span>
  );
}

/**
 * The hand/select tool buttons are hidden for now: select is the default, and space-drag or the middle mouse button
 * still pans. Set to true to bring them back.
 */
const SHOW_TOOL_SWITCH = false;

const divider = <span className={barDivider} />;

/** `viewOnly` (a shared playground being viewed) keeps just the zoom controls. */
export function Toolbar({ onPlace: place, onShare: share, viewOnly = false }: { onPlace: () => void; onShare: () => void; viewOnly?: boolean }) {
  const { tool, setTool, cablesOpen, setCablesOpen } = useUi();
  const zoomBy = usePlayground((s) => s.zoomBy);
  const onPlace = withTool("add_gear", "toolbar", place);
  const onShare = withTool("share", "toolbar", share);
  const fit = withTool("fit", "toolbar", usePlayground((s) => s.fitToContent));
  const undo = withTool("undo", "toolbar", usePlayground((s) => s.undo));
  const redo = withTool("redo", "toolbar", usePlayground((s) => s.redo));
  const canUndo = usePlayground((s) => s.past.length > 0);
  const canRedo = usePlayground((s) => s.future.length > 0);
  const phone = useMediaQuery(PHONE_QUERY);

  // Phones: one full-width row of larger icon buttons (no labels or separators), with Settings at the end. Pinch zooms.
  if (phone) {
    const btn = "press grid h-11 min-w-0 flex-1 place-items-center rounded-control outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40";
    return (
      <div className={`flex w-full items-center ${barPanel}`}>
        {!viewOnly && (
          <button onClick={onPlace} data-tour="add" aria-label="Add Gear" className={`${btn} btn-primary max-w-14`}>
            <Plus size={22} strokeWidth={2.75} />
          </button>
        )}
        <button onClick={fit} aria-label="Center & Fit" className={`${btn} ${barIconIdle}`}>
          <Fullscreen size={22} />
        </button>
        {!viewOnly && (
          <>
            <button onClick={undo} disabled={!canUndo} aria-label="Undo" className={`${btn} ${barIconIdle}`}>
              <Undo2 size={22} />
            </button>
            <button onClick={redo} disabled={!canRedo} aria-label="Redo" className={`${btn} ${barIconIdle}`}>
              <Redo2 size={22} />
            </button>
            <button onClick={onShare} data-tour="share" aria-label="Share" className={`${btn} ${barIconIdle}`}>
              <SquareArrowOutUpRight size={21} />
            </button>
          </>
        )}
        <SettingsMenu className="flex min-w-0 flex-1 [&>button]:h-11 [&>button]:w-full [&>button]:rounded-control [&_svg]:size-[22px]" />
      </div>
    );
  }

  return (
    <div className={`flex max-w-full items-center gap-1.5 overflow-x-auto ${barPanel}`}>
      {!viewOnly && (
      <>
      <button
        onClick={onPlace}
        data-tour="add"
        {...tip("Add Gear", { shortcut: "+" })}
        className="btn-primary flex h-[26px] shrink-0 items-center gap-2 whitespace-nowrap rounded-control pl-1.5 pr-3 text-[13px] tracking-[-0.01em] outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 pointer-coarse:h-10"
      >
        <span className="grid size-[18px] place-items-center rounded-inner bg-white/20">
          <Plus size={13} strokeWidth={3} />
        </span>
        Add Gear
      </button>
      {divider}
      </>
      )}
      {SHOW_CABLES && !viewOnly && (
        <>
          <IconButton label="Signal Flow" active={cablesOpen} onClick={withTool("cables", "toolbar", () => (cablesOpen ? setCablesOpen(false) : openCables()))}>
            <Cable size={18} />
          </IconButton>
          {divider}
        </>
      )}
      {/* Touch screens pan and select automatically, so the tool switch is only for mouse and trackpad. */}
      {SHOW_TOOL_SWITCH && (
        <span className="contents pointer-coarse:hidden">
          <IconButton label="Pan Around" shortcut="Space" active={tool === "hand"} onClick={withTool("hand_tool", "toolbar", () => setTool("hand"))}>
            <Hand size={18} />
          </IconButton>
          <IconButton label="Select and Move" active={tool === "select"} onClick={withTool("select_tool", "toolbar", () => setTool("select"))}>
            <MousePointer2 size={18} />
          </IconButton>
          {divider}
        </span>
      )}
      {/* Phones zoom with a pinch, so only "zoom to fit" stays. */}
      <span className="contents max-sm:hidden">
        <IconButton label="Zoom In" shortcut="⌘+" onClick={withTool("zoom_in", "toolbar", () => zoomBy(1.25))}>
          <ZoomIn size={20} />
        </IconButton>
      </span>
      <IconButton label="Center & Fit" shortcut="1" onClick={fit}>
        <Fullscreen size={17} />
      </IconButton>
      <span className="contents max-sm:hidden">
        <IconButton label="Zoom Out" shortcut="⌘−" onClick={withTool("zoom_out", "toolbar", () => zoomBy(0.8))}>
          <ZoomOut size={20} />
        </IconButton>
      </span>
      {!viewOnly && (
      <>
      {divider}
      <IconButton label="Undo" shortcut="⌘Z" disabled={!canUndo} onClick={undo}>
        <Undo2 size={17} />
      </IconButton>
      <IconButton label="Redo" shortcut="⇧⌘Z" disabled={!canRedo} onClick={redo}>
        <Redo2 size={17} />
      </IconButton>
      {divider}
      <button onClick={onShare} data-tour="share" className={barGhostButton}>
        <SquareArrowOutUpRight size={14} strokeWidth={2.25} />
        Share
      </button>
      </>
      )}
    </div>
  );
}
