import { track } from "./analytics";
import { supabase } from "./supabase";

/**
 * "Email me updates": the opt-in for Pedal Playground's update emails (new pedals, Gallery picks, new features, about
 * once a month). Off unless someone turns it on, at Create Account or in the Account dialog. Kept in the private
 * email_prefs table (migration 20261208120000_email_prefs.sql); every update email carries a one-click unsubscribe.
 */
export const EMAIL_UPDATES_LABEL = "Email Me Updates";
export const EMAIL_UPDATES_HINT = "New pedals, standout boards and new features, about once a month. Unsubscribe anytime.";

/** The signed-in user's choice: false when they never chose, null when it can't be read (e.g. no table yet). */
export async function fetchEmailUpdates(userId: string): Promise<boolean | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from("email_prefs").select("updates").eq("user_id", userId).maybeSingle();
  if (error) return null;
  return (data as { updates: boolean } | null)?.updates ?? false;
}

/** Saves the choice. Returns an error message, or null on success. */
export async function saveEmailUpdates(userId: string, updates: boolean): Promise<string | null> {
  if (!supabase) return "Accounts aren't set up on this build.";
  const { error } = await supabase.from("email_prefs").upsert({ user_id: userId, updates }, { onConflict: "user_id" });
  return error ? "Couldn't save that. Try again." : null;
}

const FIRST_TOUCH = "pp:first-touch";
const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;

/**
 * Remembers, once per browser, where this visitor first came from: the utm tags on the link and the other site that
 * linked here. Sent along when they create an account (signup_source), so sign-ups can be counted by channel. Only
 * this, never what they typed or which boards they opened.
 */
export function rememberFirstTouch() {
  try {
    if (localStorage.getItem(FIRST_TOUCH)) return;
    const params = new URLSearchParams(location.search);
    const touch: Record<string, string> = { landing: location.pathname.slice(0, 100), at: new Date().toISOString().slice(0, 10) };
    for (const key of UTM) {
      const v = params.get(key);
      if (v) touch[key.slice(4)] = v.slice(0, 100);
    }
    const ref = document.referrer ? new URL(document.referrer) : null;
    if (ref && ref.origin !== location.origin) touch.referrer = ref.hostname.slice(0, 100);
    localStorage.setItem(FIRST_TOUCH, JSON.stringify(touch));
  } catch {
    // No storage (private mode): nothing to remember.
  }
}

/** The remembered first visit, for the sign-up metadata. */
export function firstTouch(): Record<string, string> | undefined {
  try {
    const raw = localStorage.getItem(FIRST_TOUCH);
    return raw ? (JSON.parse(raw) as Record<string, string>) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Opts in with an update email's token (the "Yes, Keep Me Posted" button), no sign-in needed. True on success.
 * Goes through the email-prefs edge function, since the token isn't readable from the browser.
 */
export async function subscribeWithToken(token: string): Promise<boolean> {
  if (!supabase || !token) return false;
  const { data, error } = await supabase.functions.invoke<{ ok?: boolean }>("email-prefs", { body: { t: token, updates: true } });
  if (error || !data?.ok) return false;
  track("email_updates", { on: "yes", from: "email" });
  return true;
}
