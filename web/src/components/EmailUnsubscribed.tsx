import { EMAIL_UPDATES_LABEL } from "../lib/emailPrefs";
import { Modal } from "./Modal";

/** Where an update email's Unsubscribe link lands (`/?email=unsubscribed`, from the email-unsubscribe function). */
export function EmailUnsubscribed({ ok, onDone }: { ok: boolean; onDone: () => void }) {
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
