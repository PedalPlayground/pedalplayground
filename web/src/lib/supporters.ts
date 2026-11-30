import { create } from "zustand";
import { supabase } from "./supabase";

/** "founder" for Founding Supporters, "supporter" for monthly and yearly ones, null for everyone else. */
export type SupporterKind = "supporter" | "founder" | null;

interface SupportersState {
  /** By lowercase username. Missing means not looked up yet. */
  known: Record<string, SupporterKind>;
}

const useSupporters = create<SupportersState>(() => ({ known: {} }));

// Names asked for during one render pass go to the database in a single call (a Gallery page has dozens).
let queued = new Set<string>();
let scheduled = false;
let unsupported = false;

async function flush() {
  scheduled = false;
  const names = [...queued];
  queued = new Set();
  if (!supabase || unsupported || names.length === 0) return;
  const { data, error } = await supabase.rpc("supporters_among", { names });
  if (error) {
    // The migration isn't applied yet: show no crowns rather than asking again on every render.
    if (error.code === "PGRST202" || error.code === "42883") unsupported = true;
    return;
  }
  const found = new Map((data as { username: string; founder: boolean }[]).map((r) => [r.username.toLowerCase(), r.founder ? "founder" : "supporter"] as const));
  useSupporters.setState((s) => ({ known: { ...s.known, ...Object.fromEntries(names.map((n) => [n, found.get(n) ?? null])) } }));
}

function request(name: string) {
  if (name in useSupporters.getState().known || queued.has(name)) return;
  queued.add(name);
  if (!scheduled) {
    scheduled = true;
    queueMicrotask(() => void flush());
  }
}

/** Whether a username belongs to a Supporter, for the public crown. Looked up once per page load, in batches. */
export function useSupporterKind(username: string | null | undefined): SupporterKind {
  const name = username?.toLowerCase() ?? "";
  const kind = useSupporters((s) => (name ? s.known[name] : undefined));
  if (name && kind === undefined) request(name);
  return kind ?? null;
}
