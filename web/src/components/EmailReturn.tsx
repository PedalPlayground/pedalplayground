import { useState } from "react";
import { EMAIL_UPDATES_HINT, EMAIL_UPDATES_LABEL, subscribeWithToken } from "../lib/emailPrefs";
import { Modal } from "./Modal";

export type EmailReturnKind = "subscribe" | "unsubscribed" | "unsubscribe-failed";

/**
 * Where an update email's links land. "subscribe" (`/?email=subscribe&t=<token>`, the "Yes, Keep Me Posted" button)
 * asks for one more click before opting in, so a mail scanner opening the link can't sign anyone up. The others come
 * back from the email-prefs function after an Unsubscribe link.
 */
export function EmailReturn({ kind, token, onDone }: { kind: EmailReturnKind; token: string | null; onDone: () => void }) {
  const [state, setState] = useState<"ask" | "busy" | "done" | "failed">("ask");

  if (kind === "subscribe") {
    const confirm = async () => {
      setState("busy");
      setState((await subscribeWithToken(token ?? "")) ? "done" : "failed");
    };
    return (
      <Modal title={state === "done" ? "You're on the List" : "Get Pedal Playground Updates?"} onClose={onDone}>
        <p className="text-sm text-ink-muted">
          {state === "done"
            ? `Thanks! Look for an email about once a month. You can turn off ${EMAIL_UPDATES_LABEL} in your Account, or unsubscribe from any email.`
            : state === "failed"
              ? `That link has expired. Sign in and turn on ${EMAIL_UPDATES_LABEL} in your Account instead.`
              : EMAIL_UPDATES_HINT}
        </p>
        {state === "ask" || state === "busy" ? (
          <button onClick={() => void confirm()} disabled={state === "busy"} className="mt-4 h-9 w-full btn-primary disabled:opacity-60">
            {state === "busy" ? "Saving…" : "Yes, Keep Me Posted"}
          </button>
        ) : (
          <button onClick={onDone} className="mt-4 h-9 w-full btn-primary">
            {state === "done" ? "Back to Building" : "Close"}
          </button>
        )}
      </Modal>
    );
  }

  const ok = kind === "unsubscribed";
  return (
    <Modal title={ok ? "You're Unsubscribed" : "Unsubscribe Didn't Work"} onClose={onDone}>
      <p className="text-sm text-ink-muted">
        {ok
          ? `You won't get update emails from Pedal Playground anymore. Sign-in emails still arrive. Changed your mind? Turn on ${EMAIL_UPDATES_LABEL} in your Account.`
          : `That link has expired or was already used. Sign in and turn off ${EMAIL_UPDATES_LABEL} in your Account instead.`}
      </p>
      <button onClick={onDone} className="mt-4 h-9 w-full btn-primary">
        {ok ? "Back to Building" : "Close"}
      </button>
    </Modal>
  );
}
