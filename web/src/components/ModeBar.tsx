import { Cable, Plus } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { withTool } from "../lib/analytics";
import { openCables, useCanAddCables } from "../store/billing";
import { useUi } from "../store/ui";
import { SupporterBadge } from "./SupporterBadge";
import { PedalboardIcon } from "./SiteTabs";
import { tip } from "./Tooltip";
import { barDivider, barPanel } from "./toolbarStyles";

const item =
	"press flex h-7 shrink-0 items-center gap-2 whitespace-nowrap rounded-control px-2 text-sm font-semibold tracking-[-0.01em] text-ink outline-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-brand";

function ModeButton({
	label,
	icon,
	on,
	onClick,
	after,
	...rest
}: {
	label: string;
	icon: ReactNode;
	on?: boolean;
	/** Shown after the label, e.g. the Supporter perk badge. */
	after?: ReactNode;
	onClick: () => void;
} & ComponentProps<"button">) {
	return (
		<button type="button" aria-pressed={on} onClick={onClick} className={item} {...rest}>
			<span className={`flex ${on ? "text-brand" : "text-icon-solo"}`}>{icon}</span>
			{label}
			{after}
		</button>
	);
}

/**
 * The board's modes along the bottom center: Add Gear (large screens, `onAddGear`; on while the gear panel is open),
 * Arrange Board (placing gear) and Add Cables (Signal Flow, a Supporter perk). The mode that's on has its icon in the brand color; closing
 * the gear panel goes back to Arrange Board. Board Settings is on the board name's pencil.
 */
export function ModeBar({ onAddGear }: { onAddGear?: () => void }) {
	const cablesOpen = useUi((u) => u.cablesOpen);
	const setCablesOpen = useUi((u) => u.setCablesOpen);
	const searchOpen = useUi((u) => u.searchOpen);
	const setSearchOpen = useUi((u) => u.setSearchOpen);
	const adding = !!onAddGear && searchOpen && !cablesOpen;
	// Cables are a Supporter perk: free accounts see the crown, and a click opens the Supporter dialog.
	const canCable = useCanAddCables();
	return (
		<div
			role="toolbar"
			aria-label="Modes"
			className={`flex max-w-full items-center gap-2 overflow-x-auto ${barPanel}`}
		>
			{onAddGear && (
				<>
					<ModeButton
						data-tour="add"
						{...tip("Add Gear", { shortcut: "+", side: "top" })}
						label="Add Gear"
						icon={<Plus size={16} strokeWidth={2.5} />}
						on={adding}
						onClick={() => {
							if (cablesOpen) setCablesOpen(false);
							useUi.getState().setPlugEditing(null);
							onAddGear();
						}}
					/>
					<span className={barDivider} />
				</>
			)}
			<ModeButton
				label="Arrange Board"
				icon={<PedalboardIcon size={16} />}
				on={!cablesOpen && !adding}
				onClick={withTool("mode_arrange", "mode_bar", () => {
					setCablesOpen(false);
					useUi.getState().setPlugEditing(null);
					if (onAddGear) setSearchOpen(false);
				})}
			/>
			<span className={barDivider} />
			<ModeButton
				label="Add Cables"
				icon={<Cable size={16} />}
				on={cablesOpen}
				after={!canCable && <SupporterBadge perk />}
				onClick={withTool("cables", "mode_bar", () => {
					if (onAddGear && canCable) setSearchOpen(false);
					openCables();
				})}
			/>
		</div>
	);
}
