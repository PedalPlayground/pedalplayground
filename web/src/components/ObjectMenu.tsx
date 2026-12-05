import { withTool } from "../lib/analytics";
import { AlignHorizontalSpaceBetween, ArrowDownToLine, ArrowUpToLine, CopyPlus, Group, Info, Lock, LockOpen, MessageSquareWarning, Pencil, Plug, Replace, RotateCw, Ruler, ShoppingBag, Trash2, Ungroup } from "lucide-react";
import type { ReactNode } from "react";
import { isOneGroup, usePlayground } from "../store/playground";
import { useUi } from "../store/ui";
import { tip } from "./Tooltip";
import { itemName } from "../lib/itemName";
import { openGearInfo, placedItemHref } from "../lib/gearLink";
import { openSuggestFix } from "./SuggestGearDialog";
import { buyLabel, openBuyLink, placedBuyLink } from "../lib/affiliate";
import { barDivider, barIconActive, barIconButton, barIconIdle, barPanel } from "./toolbarStyles";
import { formatSize } from "../lib/units";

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
        danger ? "text-danger hover:bg-danger/10" : pressed ? barIconActive : barIconIdle
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Top center of the canvas on tablets and up (phones use `SelectionMiniMenu`): what's selected and its size, then its
 * actions in groups: about it (Info, Suggest a Fix, the store link), arranging (lock, rotate, duplicate, group,
 * spacing), stacking (forward, back), and changing it (Replace or Edit, Remove).
 */
export function ObjectMenu() {
  const s = usePlayground();
  const setReplacing = useUi((u) => u.setReplacing);
  const setEditing = useUi((u) => u.setEditing);
  const spacing = useUi((u) => u.spacingOpen);
  const setSpacing = useUi((u) => u.setSpacingOpen);
  const units = useUi((u) => u.units);
  const viewing = useUi((u) => !!u.viewing);
  // Someone else's board is view-only.
  if (!s.selected.length || viewing) return null;
  const single = s.selected.length === 1 ? s.items.find((i) => i.id === s.selected[0]) : undefined;
  const buy = placedBuyLink(single);
  const picked = s.items.filter((i) => s.selected.includes(i.id));
  const locked = picked.every((i) => i.locked);
  const grouped = isOneGroup(picked);
  const several = s.selected.length >= 2;

  const about: ReactNode[] = [];
  if (placedItemHref(single)) {
    about.push(
      <Action key="info" label="Info" onClick={withTool("gear_info", "object_menu", () => openGearInfo(single))}>
        <Info size={17} />
      </Action>,
      <Action key="fix" label="Suggest a Fix…" onClick={withTool("suggest_fix", "object_menu", () => openSuggestFix(single))}>
        <MessageSquareWarning size={17} />
      </Action>,
    );
  }
  if (single && buy) {
    about.push(
      <Action key="buy" label={buyLabel(buy)} onClick={() => openBuyLink(single, buy, "object_menu")}>
        <ShoppingBag size={17} />
      </Action>,
    );
  }
  const groups: ReactNode[][] = [
    about,
    [
      <Action key="lock" label={locked ? "Unlock" : "Lock in Place"} shortcut="L" onClick={withTool(locked ? "unlock" : "lock", "object_menu", s.toggleLockSelected)} pressed={locked}>
        {locked ? <Lock size={17} /> : <LockOpen size={17} />}
      </Action>,
      <Action key="rotate" label="Rotate 90°" shortcut="R" onClick={withTool("rotate", "object_menu", s.rotateSelected)}>
        <RotateCw size={17} />
      </Action>,
      <Action key="duplicate" label="Duplicate" shortcut="⌘D" onClick={withTool("duplicate", "object_menu", s.duplicateSelected)}>
        <CopyPlus size={17} />
      </Action>,
      several && (
        <Action key="group" label={grouped ? "Ungroup" : "Group"} shortcut="G" onClick={withTool(grouped ? "ungroup" : "group", "object_menu", s.toggleGroupSelected)} pressed={grouped}>
          {grouped ? <Ungroup size={17} /> : <Group size={17} />}
        </Action>
      ),
      s.selected.length >= 3 && (
        <Action key="evenly" label="Space Evenly" onClick={withTool("space_evenly", "object_menu", s.distributeHorizontally)}>
          <AlignHorizontalSpaceBetween size={17} />
        </Action>
      ),
      several && (
        <Action key="between" label="Space Between…" onClick={withTool("space_between", "object_menu", () => setSpacing(!spacing))} pressed={spacing}>
          <Ruler size={17} />
        </Action>
      ),
    ],
    [
      <Action key="forward" label="Move Forward" shortcut="]" onClick={withTool("move_forward", "object_menu", s.bringForward)}>
        <ArrowUpToLine size={17} />
      </Action>,
      <Action key="back" label="Move Back" shortcut="[" onClick={withTool("move_back", "object_menu", s.sendBackward)}>
        <ArrowDownToLine size={17} />
      </Action>,
    ],
    [
      single?.custom && (
        <Action key="edit" label={single.kind === "pedalboard" ? "Edit Board" : "Edit Size, Color and Style"} onClick={withTool("edit", "object_menu", () => setEditing(true))}>
          <Pencil size={16} />
        </Action>
      ),
      // Custom items are edited instead; swapping one for catalog gear doesn't apply.
      single && !single.custom && (
        <Action key="replace" label="Replace" onClick={withTool("replace", "object_menu", () => setReplacing(true))}>
          <Replace size={17} />
        </Action>
      ),
      // Plugs are free for everyone; cables between them are the Supporter perk (Add Cables).
      single?.kind === "pedal" && (
        <Action key="plugs" label="Plugs" shortcut="P" onClick={withTool("plugs", "object_menu", () => useUi.getState().setPlugEditing(single.id))}>
          <Plug size={17} />
        </Action>
      ),
      <Action key="remove" label="Remove" shortcut="Delete" onClick={withTool("remove", "object_menu", s.deleteSelected)} danger>
        <Trash2 size={17} />
      </Action>,
    ],
  ]
    .map((g) => g.filter(Boolean))
    .filter((g) => g.length);

  return (
    <div
      data-tour="object-menu"
      // Under the board name and the likes bar until there's room beside them. Stays centered on the canvas even with
      // the gear panel open, like the toolbar.
      className={`animate-enter [--enter-y:-8px] absolute left-1/2 top-[74px] z-20 flex max-w-[calc(100%-24px)] -translate-x-1/2 flex-col items-center gap-1 xl:top-[22px] ${barPanel}`}
    >
      <p className="max-w-full truncate px-2 pt-0.5 text-[13px] text-ink-muted">
        {single ? (
          <>
            {itemName(single)}
            <span aria-hidden className="px-1.5">•</span>
            <span className="tabular-nums">{formatSize(single.width, single.height, units)}</span>
          </>
        ) : (
          `${s.selected.length} selected`
        )}
      </p>
      <div className="flex items-center gap-1">
        {groups.flatMap((g, i) => (i ? [<span key={`d${i}`} className={barDivider} />, ...g] : g))}
      </div>
    </div>
  );
}
