import { Cable, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { withTool } from "../lib/analytics";
import { useUi } from "../store/ui";
import { PedalboardIcon } from "./SiteTabs";
import { tip } from "./Tooltip";
import { barDivider, barPanel } from "./toolbarStyles";

const item =
  "press flex h-7 shrink-0 items-center gap-2 whitespace-nowrap rounded-control px-2 text-sm font-semibold tracking-[-0.01em] text-ink outline-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-brand";

function ModeButton({ label, icon, on, onClick }: { label: string; icon: ReactNode; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={item}>
      <span className={`flex ${on ? "text-brand" : "text-icon-solo"}`}>{icon}</span>
      {label}
    </button>
  );
}

/**
 * The board's modes along the bottom center: Arrange Board (placing gear) and Add Cables (Signal Flow). On large screens
 * it leads with Add Gear (`onAddGear`), which hides in Signal Flow. The mode that's on has its icon in the brand color.
 * Board Settings is on the board name's pencil.
 */
export function ModeBar({ onAddGear }: { onAddGear?: () => void }) {
  const cablesOpen = useUi((u) => u.cablesOpen);
  const setCablesOpen = useUi((u) => u.setCablesOpen);
  return (
    <div role="toolbar" aria-label="Modes" className={`flex max-w-full items-center gap-2 overflow-x-auto ${barPanel}`}>
      {onAddGear && !cablesOpen && (
        <>
          <button
            type="button"
            onClick={onAddGear}
            data-tour="add"
            {...tip("Add Gear", { shortcut: "+", side: "top" })}
            className="btn-primary press flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control pl-1.5 pr-2.5 text-sm font-semibold tracking-[-0.01em] outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <Plus size={16} strokeWidth={2.75} />
            Add Gear
          </button>
          <span className={barDivider} />
        </>
      )}
      <ModeButton label="Arrange Board" icon={<PedalboardIcon size={16} />} on={!cablesOpen} onClick={withTool("mode_arrange", "mode_bar", () => setCablesOpen(false))} />
      <span className={barDivider} />
      <ModeButton label="Add Cables" icon={<Cable size={16} />} on={cablesOpen} onClick={withTool("cables", "mode_bar", () => setCablesOpen(true))} />
    </div>
  );
}
