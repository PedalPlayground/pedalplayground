import { create } from "zustand";
import { BillingUnavailableError, fetchEntitlements, type Entitlements } from "../lib/billing";
import { supabase } from "../lib/supabase";
import { useAuth } from "./auth";
import { SHOW_PRO, useUi } from "./ui";

interface BillingState {
  entitlements: Entitlements | null;
  /** False when the backend has no billing set up; the app then never gates anything. */
  billingEnabled: boolean;
  refresh: () => Promise<Entitlements | null>;
  /** Polls after returning from checkout, since the webhook lands a moment after the redirect. */
  waitForPro: (lifetime?: boolean) => Promise<boolean>;
  clear: () => void;
}

export const useBilling = create<BillingState>((set, get) => ({
  entitlements: null,
  // With Pro hidden, billing counts as off: the app shows no plans and gates nothing.
  billingEnabled: SHOW_PRO,

  refresh: async () => {
    if (!SHOW_PRO) return null;
    if (!supabase || !useAuth.getState().user) {
      set({ entitlements: null });
      return null;
    }
    try {
      const entitlements = await fetchEntitlements();
      set({ entitlements, billingEnabled: true });
      return entitlements;
    } catch (e) {
      if (e instanceof BillingUnavailableError) set({ billingEnabled: false, entitlements: null });
      return null;
    }
  },

  // `lifetime` waits for the Founding Supporter flag, since a monthly or yearly Supporter is already "pro".
  waitForPro: async (lifetime = false) => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const e = await get().refresh();
      if (e?.plan === "pro" && (!lifetime || e.lifetime)) return true;
      await new Promise((r) => setTimeout(r, 2000));
    }
    return false;
  },

  clear: () => set({ entitlements: null }),
}));

/**
 * Saved boards against the plan, for the My Boards menu and the All Boards dialog: "2/4" on the free plan, just "7" for
 * Supporters (no limit). `full` is a free account with no room for another board. Null while the plan hasn't loaded, or
 * when billing is off.
 */
export function useBoardAllowance(count: number): { label: string; full: boolean; max: number | null } | null {
  const enabled = useBilling((b) => b.billingEnabled);
  const plan = useBilling((b) => b.entitlements?.plan);
  const max = useBilling((b) => b.entitlements?.maxPlaygrounds);
  if (!enabled || !plan || max === undefined) return null;
  if (plan === "pro" || max === null) return { label: `${count}`, full: false, max: null };
  return { label: `${count}/${max}`, full: count >= max, max };
}

/**
 * Cables (Signal Flow) are a Supporter perk; plugs stay free. Everyone gets them while billing is off. Signed-out people
 * and free accounts are asked to become a Supporter instead.
 */
const cablesAllowed = (b: Pick<BillingState, "billingEnabled" | "entitlements">, signedIn: boolean) => !b.billingEnabled || (signedIn && b.entitlements?.plan === "pro");

export function useCanAddCables(): boolean {
  const signedIn = useAuth((s) => !!s.user);
  return useBilling((b) => cablesAllowed(b, signedIn));
}

/** Opens Signal Flow, or the Supporter dialog for anyone who doesn't have cables. Returns whether it opened. */
export function openCables(): boolean {
  if (!cablesAllowed(useBilling.getState(), !!useAuth.getState().user)) {
    useUi.getState().openUpgrade("cables");
    return false;
  }
  useUi.getState().setCablesOpen(true);
  return true;
}
