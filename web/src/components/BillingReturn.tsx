import { useEffect, useState } from "react";
import { useAuth } from "../store/auth";
import { useBilling } from "../store/billing";
import { FOUNDING_NAME, PLAN_NAME, pendingLifetime, trackCheckoutResult } from "../lib/support";
import { Modal } from "./Modal";

/** Shown after Stripe sends the user back (`?billing=success`). Waits for the webhook to confirm the Supporter plan. */
export function BillingReturn({ onDone }: { onDone: () => void }) {
  const ready = useAuth((s) => s.ready);
  const user = useAuth((s) => s.user);
  const waitForPro = useBilling((s) => s.waitForPro);
  const [state, setState] = useState<"waiting" | "pro" | "slow">("waiting");
  const [lifetime] = useState(pendingLifetime);

  useEffect(() => {
    if (!ready) return;
    if (!user) return setState("slow");
    let cancelled = false;
    void waitForPro(lifetime).then((isPro) => {
      if (cancelled) return;
      // Counted only once the plan is confirmed, so a failed payment never shows up as a conversion.
      if (isPro) trackCheckoutResult("purchase");
      setState(isPro ? "pro" : "slow");
    });
    return () => {
      cancelled = true;
    };
  }, [ready, user, waitForPro, lifetime]);

  return (
    <Modal title={state === "pro" ? `You're a ${lifetime ? FOUNDING_NAME : PLAN_NAME}` : "Finishing Your Upgrade"} onClose={onDone}>
      {state === "waiting" && <p className="text-sm text-ink-muted">Confirming your payment…</p>}
      {state === "pro" && <p className="text-sm text-ink-muted">Thank you for supporting Pedal Playground. You're helping keep it running for everyone, and you can now save as many boards as you like.</p>}
      {state === "slow" && (
        <p className="text-sm text-ink-muted">
          Your payment is still being confirmed. Your Supporter perks will switch on within a few minutes; there's nothing else you need to do. If it doesn't, sign in and check the Account menu.
        </p>
      )}
      <button onClick={onDone} className="mt-4 h-9 w-full btn-primary">
        {state === "pro" ? "Start Building" : "Close"}
      </button>
    </Modal>
  );
}
