import { withTool } from "../lib/analytics";
import {
  Cable,
  Info,
  ShoppingBag,
  MessageSquareWarning,
  AlignHorizontalSpaceBetween,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronsLeft,
  CopyPlus,
  ChevronsRight,
  Fullscreen,
  Group,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  Redo2,
  Replace,
  RotateCw,
  SquareArrowOutUpRight,
  Ruler,
  Trash2,
  Undo2,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { itemName } from "../lib/itemName";
import { openGearInfo, placedItemHref } from "../lib/gearLink";
import { openSuggestFix } from "./SuggestGearDialog";
import { buyLabel, openBuyLink, placedBuyLink } from "../lib/affiliate";
import { isOneGroup, usePlayground } from "../store/playground";
import { SHOW_CABLES, useUi } from "../store/ui";
import { tip } from "./Tooltip";
import { barPanel } from "./toolbarStyles";

/** Larger screens: the selection menu and the canvas controls float down the sides as stacks, instead of bars. */
export const WIDE_QUERY = "(min-width: 1024px)";

const useCollapsed = (key: string) => {
  const storageKey = `pp:stack-${key}`;
  const [collapsed, set] = useState(() => {
    try {
      // Collapsed until the person opens it; after that their choice sticks.
      return localStorage.getItem(storageKey) !== "open";
    } catch {
      return true;
    }
  });
  const toggle = () =>
    set((c) => {
      try {
        localStorage.setItem(storageKey, c ? "open" : "collapsed");
      } catch {
        /* storage unavailable */
      }
      return !c;
    });
  return [collapsed, toggle] as const;
};

interface RowProps {
  icon: ReactNode;
  label: string;
  shortcut?: string;
  onClick: () => void;
  collapsed: boolean;
  /** Which way a tooltip points when collapsed (away from the screen edge the stack hangs on). */
  side: "left" | "right";
  danger?: boolean;
  pressed?: boolean;
  disabled?: boolean;
  dataTour?: string;
}

/** One stack row: icon + text, or just the icon when the stack is collapsed (its name moves to a tooltip). */
function Row({ icon, label, shortcut, onClick, collapsed, side, danger, pressed, disabled, dataTour }: RowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      data-tour={dataTour}
      {...(collapsed ? tip(label, { shortcut, side }) : {})}
      className={`group press flex h-8 shrink-0 items-center rounded-control text-[13px] font-medium tracking-[-0.01em] outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40 ${
        collapsed ? "w-8 justify-center" : "w-full gap-2.5 px-2"
      } ${
        danger
          ? "text-danger hover:bg-danger/10 active:bg-danger/20"
          : pressed
            ? "bg-brand/10 text-brand active:bg-brand/20"
            : "text-ink hover:bg-surface-hover active:bg-chrome-line"
      }`}
    >
      <span className={`grid size-[18px] shrink-0 place-items-center ${danger || pressed ? "" : collapsed ? "text-icon-solo group-hover:text-ink" : "text-icon group-hover:text-ink"}`}>{icon}</span>
      {!collapsed && (
        <>
          <span className="flex-1 truncate text-left">{label}</span>
          {shortcut && <span className="text-[11px] font-normal text-ink-muted">{shortcut}</span>}
        </>
      )}
    </button>
  );
}

const Divider = () => <span className="my-1 h-px shrink-0 bg-line" />;

/** The stack's frame: a header with the collapse toggle (and an optional title), then its rows. */
function Shell({
  edge,
  title,
  collapsed,
  onToggle,
  children,
  className = "",
  style,
  dataTour,
}: {
  edge: "left" | "right";
  title?: string;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  dataTour?: string;
}) {
  // The chevrons point toward the screen edge to collapse, and away from it to expand.
  const Chevron = (edge === "left") === !collapsed ? ChevronsLeft : ChevronsRight;
  return (
    <div
      data-tour={dataTour}
      style={style}
      className={`animate-enter absolute top-1/2 z-10 flex -translate-y-1/2 flex-col gap-0.5 ${barPanel} ${collapsed ? "w-[calc(2rem+0.75rem+2px)]" : "w-48"} [--enter-y:0px] ${edge === "left" ? "[--enter-x:-10px]" : "[--enter-x:10px]"} ${className}`}
    >
      <div className={`flex h-8 items-center ${collapsed ? "justify-center" : "justify-between pl-2"}`}>
        {!collapsed && <span className="truncate text-[12px] font-semibold tracking-[-0.01em] text-ink-muted">{title}</span>}
        <button
          type="button"
          onClick={withTool(collapsed ? "side_menu_expand" : "side_menu_collapse", "side_menu", onToggle)}
          aria-label={collapsed ? "Expand menu" : "Collapse menu"}
          aria-expanded={!collapsed}
          {...tip(collapsed ? "Expand" : "Collapse", { side: edge === "left" ? "right" : "left" })}
          className="press grid size-8 place-items-center rounded-control text-ink-muted outline-none hover:bg-surface-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Chevron size={16} />
        </button>
      </div>
      {children}
    </div>
  );
}

/** Left side: what you can do with the selected gear. Slides clear of the gear panel when that's open. */
export function ObjectStack() {
  const s = usePlayground();
  const setReplacing = useUi((u) => u.setReplacing);
  const setEditing = useUi((u) => u.setEditing);
  const [collapsed, toggle] = useCollapsed("left");
  const spacing = useUi((u) => u.spacingOpen);
  const setSpacing = useUi((u) => u.setSpacingOpen);
  const viewing = useUi((u) => !!u.viewing);
  // Someone else's board is view-only: no editing tools even if something ends up selected.
  if (!s.selected.length || viewing) return null;
  const single = s.selected.length === 1 ? s.items.find((i) => i.id === s.selected[0]) : undefined;
  const buy = placedBuyLink(single);
  const picked = s.items.filter((i) => s.selected.includes(i.id));
  const locked = picked.every((i) => i.locked);
  const grouped = isOneGroup(picked);
  const row = { collapsed, side: "right" as const };
  return (
    <Shell
      edge="left"
      dataTour="object-menu"
      title={single ? itemName(single) : `${s.selected.length} selected`}
      collapsed={collapsed}
      onToggle={toggle}
      className="left-4"
      style={s.coverLeft ? { left: s.coverLeft + 16 } : undefined}
    >
      <Row {...row} icon={locked ? <Lock size={16} /> : <LockOpen size={16} />} label={locked ? "Unlock" : "Lock in Place"} shortcut="L" onClick={withTool(locked ? "unlock" : "lock", "side_menu", s.toggleLockSelected)} pressed={locked} />
      <Row {...row} icon={<RotateCw size={16} />} label="Rotate 90°" shortcut="R" onClick={withTool("rotate", "side_menu", s.rotateSelected)} />
      <Row {...row} icon={<CopyPlus size={16} />} label="Duplicate" shortcut="⌘D" onClick={withTool("duplicate", "side_menu", s.duplicateSelected)} />
      {s.selected.length >= 2 && (
        <Row
          {...row}
          icon={grouped ? <Ungroup size={16} /> : <Group size={16} />}
          label={grouped ? "Ungroup" : "Group"}
          shortcut="G"
          onClick={withTool(grouped ? "ungroup" : "group", "side_menu", s.toggleGroupSelected)}
          pressed={grouped}
        />
      )}
      {s.selected.length >= 3 && <Row {...row} icon={<AlignHorizontalSpaceBetween size={16} />} label="Space Evenly" onClick={withTool("space_evenly", "side_menu", s.distributeHorizontally)} />}
      {s.selected.length >= 2 && (
        <>
          <Row {...row} icon={<Ruler size={16} />} label="Space Between…" onClick={withTool("space_between", "side_menu", () => setSpacing(!spacing))} pressed={spacing} />
        </>
      )}
      <Divider />
      <Row {...row} icon={<ArrowUpToLine size={16} />} label="Move Forward" shortcut="]" onClick={withTool("move_forward", "side_menu", s.bringForward)} />
      <Row {...row} icon={<ArrowDownToLine size={16} />} label="Move Back" shortcut="[" onClick={withTool("move_back", "side_menu", s.sendBackward)} />
      <Divider />
      {single?.custom && (
        <Row {...row} icon={<Pencil size={15} />} label={single.kind === "pedalboard" ? "Edit Board" : "Edit"} onClick={withTool("edit", "side_menu", () => setEditing(true))} />
      )}
      {single && !single.custom && <Row {...row} icon={<Replace size={15} />} label="Replace" onClick={withTool("replace", "side_menu", () => setReplacing(true))} />}
      {placedItemHref(single) && <Row {...row} icon={<Info size={16} />} label="Info" onClick={withTool("gear_info", "side_menu", () => openGearInfo(single))} />}
      {placedItemHref(single) && <Row {...row} icon={<MessageSquareWarning size={16} />} label="Suggest a Fix…" onClick={withTool("suggest_fix", "side_menu", () => openSuggestFix(single))} />}
      {single && buy && <Row {...row} icon={<ShoppingBag size={16} />} label={buyLabel(buy)} onClick={() => openBuyLink(single, buy, "side_menu")} />}
      <Row {...row} icon={<Trash2 size={16} />} label="Remove" shortcut="Del" onClick={withTool("remove", "side_menu", s.deleteSelected)} danger />
    </Shell>
  );
}

/** Right side: zoom, undo and share. A shared playground being viewed keeps just the zoom controls. */
export function CanvasStack({ viewOnly, onShare }: { viewOnly: boolean; onShare: () => void }) {
  const zoomBy = usePlayground((s) => s.zoomBy);
  const fit = usePlayground((s) => s.fitToContent);
  const undo = usePlayground((s) => s.undo);
  const redo = usePlayground((s) => s.redo);
  const canUndo = usePlayground((s) => s.past.length > 0);
  const canRedo = usePlayground((s) => s.future.length > 0);
  const cablesOpen = useUi((u) => u.cablesOpen);
  const setCablesOpen = useUi((u) => u.setCablesOpen);
  const [collapsed, toggle] = useCollapsed("right");
  const row = { collapsed, side: "left" as const };
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";
  return (
    <Shell edge="right" title="Canvas" collapsed={collapsed} onToggle={toggle} className="right-4">
      <Row {...row} icon={<ZoomIn size={17} />} label="Zoom In" shortcut={`${mod}+`} onClick={withTool("zoom_in", "side_menu", () => zoomBy(1.25))} />
      <Row {...row} icon={<ZoomOut size={17} />} label="Zoom Out" shortcut={`${mod}−`} onClick={withTool("zoom_out", "side_menu", () => zoomBy(0.8))} />
      <Row {...row} icon={<Fullscreen size={16} />} label="Center & Fit" shortcut="1" onClick={withTool("fit", "side_menu", fit)} />
      {!viewOnly && (
        <>
          {SHOW_CABLES && (
            <>
              <Divider />
              <Row {...row} icon={<Cable size={16} />} label="Signal Flow" pressed={cablesOpen} onClick={withTool("cables", "side_menu", () => setCablesOpen(!cablesOpen))} />
            </>
          )}
          <Divider />
          <Row {...row} icon={<Undo2 size={16} />} label="Undo" shortcut={`${mod}Z`} onClick={withTool("undo", "side_menu", undo)} disabled={!canUndo} />
          <Row {...row} icon={<Redo2 size={16} />} label="Redo" shortcut={`⇧${mod}Z`} onClick={withTool("redo", "side_menu", redo)} disabled={!canRedo} />
          <Divider />
          <Row {...row} icon={<SquareArrowOutUpRight size={15} />} label="Share" onClick={withTool("share", "side_menu", onShare)} dataTour="share" />
        </>
      )}
    </Shell>
  );
}

/** Bottom center, on its own: the main way to add gear. A little bigger than the buttons it replaces. */
export function AddGearButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      data-tour="add"
      {...tip("Add Gear", { shortcut: "+", side: "top" })}
      className="btn-primary flex h-11 items-center gap-2.5 whitespace-nowrap rounded-control pl-2.5 pr-5 text-[15px] font-semibold tracking-[-0.01em] shadow-pop outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
    >
      <span className="grid size-6 place-items-center rounded-control bg-white/20">
        <Plus size={16} strokeWidth={2.75} />
      </span>
      Add Gear
    </button>
  );
}
