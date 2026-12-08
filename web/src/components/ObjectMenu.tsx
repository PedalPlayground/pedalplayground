import { withTool } from "../lib/analytics";
import { AlignHorizontalSpaceBetween, ArrowDownToLine, ArrowUpToLine, Cable, CopyPlus, Group, Info, Lock, MessageSquareWarning, LockOpen, Pencil, Replace, RotateCw, ShoppingBag, Trash2, Ungroup } from "lucide-react";
import type { ReactNode } from "react";
import { isOneGroup, usePlayground } from "../store/playground";
import { useUi } from "../store/ui";
import { tip } from "./Tooltip";
import { itemName } from "../lib/itemName";
import { openGearInfo, placedItemHref } from "../lib/gearLink";
import { openSuggestFix } from "./SuggestGearDialog";
import { buyLabel, openBuyLink, placedBuyLink } from "../lib/affiliate";
import { barDivider, barIconActive, barIconButton, barIconIdle, barPanel, barSoftButton, barSoftDangerButton } from "./toolbarStyles";

function Action({
  label,
  shortcut,
  onClick,
  children,
  danger,
  pressed,
}: {
  label: string;
  shortcut?: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
  pressed?: boolean;
}) {
  return (
    <button
      {...tip(label, { shortcut })}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`${barIconButton} ${
        danger ? "text-danger hover:bg-surface-hover" : pressed ? barIconActive : barIconIdle
      }`}
    >
      {children}
    </button>
  );
}

/** The floating menu for the selected object(s): what it is, replace it, rotate, flip, reorder, delete. */
export function ObjectMenu() {
  const s = usePlayground();
  const setReplacing = useUi((u) => u.setReplacing);
  const setEditing = useUi((u) => u.setEditing);
  const searchOpen = useUi((u) => u.searchOpen);
  const viewing = useUi((u) => !!u.viewing);
  // Someone else's board is view-only.
  if (!s.selected.length || viewing) return null;
  const single = s.selected.length === 1 ? s.items.find((i) => i.id === s.selected[0]) : undefined;
  const buy = placedBuyLink(single);
  const locked = s.items.filter((i) => s.selected.includes(i.id)).every((i) => i.locked);
  return (
    // On phones it sits at the bottom, in thumb reach just above the toolbar (hidden while the search panel is open).
    <div
      data-tour="object-menu"
      // Stays centered on the canvas even with the gear panel open, like the toolbar.
      className={`animate-enter sm:[--enter-y:-8px] absolute left-1/2 z-10 flex max-w-[calc(100%-24px)] -translate-x-1/2 flex-col items-center gap-1 ${barPanel} max-sm:bottom-[calc(74px+env(safe-area-inset-bottom))] sm:top-4 sm:flex-row sm:gap-1.5 ${searchOpen ? "max-sm:hidden" : ""}`}
    >
      <div className="flex items-center gap-1 max-sm:w-full max-sm:justify-center">
        <span className="max-w-64 truncate px-2 pt-0.5 text-[13px] font-semibold tracking-[-0.01em] sm:max-w-48 sm:pl-1.5 sm:pr-0.5 sm:pt-0" {...(single ? tip(itemName(single)) : {})}>
          {single ? itemName(single) : `${s.selected.length} selected`}
        </span>
      </div>
      <div className="flex items-center gap-1 sm:gap-1.5">
      <span className={`${barDivider} max-sm:hidden`} />
      <Action label={locked ? "Unlock" : "Lock in Place"} shortcut="L" onClick={withTool(locked ? "unlock" : "lock", "object_menu", s.toggleLockSelected)} pressed={locked}>
        {locked ? <Lock size={18} /> : <LockOpen size={18} />}
      </Action>
      <Action label="Rotate 90°" shortcut="R" onClick={withTool("rotate", "object_menu", s.rotateSelected)}>
        <RotateCw size={18} />
      </Action>
      <Action label="Duplicate" shortcut="⌘D" onClick={withTool("duplicate", "object_menu", s.duplicateSelected)}>
        <CopyPlus size={18} />
      </Action>
      {s.selected.length >= 2 && (
        <Action
          label={isOneGroup(s.items.filter((i) => s.selected.includes(i.id))) ? "Ungroup" : "Group"}
          shortcut="G"
          onClick={withTool(isOneGroup(s.items.filter((i) => s.selected.includes(i.id))) ? "ungroup" : "group", "object_menu", s.toggleGroupSelected)}
        >
          {isOneGroup(s.items.filter((i) => s.selected.includes(i.id))) ? <Ungroup size={18} /> : <Group size={18} />}
        </Action>
      )}
      {s.selected.length >= 3 && (
        <Action label="Space Evenly" onClick={withTool("space_evenly", "object_menu", s.distributeHorizontally)}>
          <AlignHorizontalSpaceBetween size={18} />
        </Action>
      )}
      <span className={barDivider} />
      <Action label="Move Forward" shortcut="]" onClick={withTool("move_forward", "object_menu", s.bringForward)}>
        <ArrowUpToLine size={18} />
      </Action>
      <Action label="Move Back" shortcut="[" onClick={withTool("move_back", "object_menu", s.sendBackward)}>
        <ArrowDownToLine size={18} />
      </Action>
      <span className={barDivider} />
      {single?.custom && (
        <button
          onClick={withTool("edit", "object_menu", () => setEditing(true))}
          aria-label={single.kind === "pedalboard" ? "Edit Board" : "Edit Size, Color and Style"}
          {...tip(single.kind === "pedalboard" ? "Edit Board" : "Edit Size, Color and Style")}
          className={`max-sm:grid max-sm:size-10 max-sm:place-items-center max-sm:bg-transparent max-sm:px-0 ${barSoftButton}`}
        >
          <Pencil size={14} strokeWidth={2.25} className="max-sm:size-[18px] max-sm:stroke-2" />
          <span className="hidden sm:inline">Edit</span>
        </button>
      )}
      {/* Custom items are edited instead; swapping one for catalog gear doesn't apply. */}
      {single && !single.custom && (
        <button
          onClick={withTool("replace", "object_menu", () => setReplacing(true))}
          className={`max-sm:grid max-sm:size-10 max-sm:place-items-center max-sm:bg-transparent max-sm:px-0 ${barSoftButton}`}
        >
          <Replace size={14} strokeWidth={2.25} className="max-sm:size-[18px] max-sm:stroke-2" />
          <span className="hidden sm:inline">Replace</span>
        </button>
      )}
      {single?.kind === "pedal" && (
        <Action label="Plugs" shortcut="P" onClick={withTool("plugs", "object_menu", () => useUi.getState().setPlugEditing(single.id))}>
          <Cable size={18} />
        </Action>
      )}
      {/* Catalog gear: its page on the Gear site, in a new tab. */}
      {placedItemHref(single) && (
        <Action label="Info" onClick={withTool("gear_info", "object_menu", () => openGearInfo(single))}>
          <Info size={18} />
        </Action>
      )}
      {placedItemHref(single) && (
        <Action label="Suggest a Fix…" onClick={withTool("suggest_fix", "object_menu", () => openSuggestFix(single))}>
          <MessageSquareWarning size={18} />
        </Action>
      )}
      {/* Catalog gear, when Buy links are on: a store search in a new tab. */}
      {single && buy && (
        <Action label={buyLabel(buy)} onClick={() => openBuyLink(single, buy, "object_menu")}>
          <ShoppingBag size={18} />
        </Action>
      )}
      {/* Phones: icon button. Tablet and desktop: icon and text, in a soft red version of the Replace style. */}
      <span className="contents sm:hidden">
        <Action label="Remove" shortcut="Delete" onClick={withTool("remove", "object_menu", s.deleteSelected)} danger>
          <Trash2 size={18} />
        </Action>
      </span>
      <button
        onClick={withTool("remove", "object_menu", s.deleteSelected)}
        className={`${barSoftDangerButton} max-sm:hidden`}
      >
        <Trash2 size={14} strokeWidth={2.25} />
        Remove
      </button>
      </div>
    </div>
  );
}
