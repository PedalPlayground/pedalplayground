import { FOUNDING_NAME, PLAN_NAME } from "../lib/support";
import { useEffect, useState } from "react";
import { openBillingPortal } from "../lib/billing";
import { EMAIL_UPDATES_HINT, EMAIL_UPDATES_LABEL, fetchEmailUpdates, saveEmailUpdates } from "../lib/emailPrefs";
import { usernameAvailable, usernameFromEmail, usernameProblem } from "../lib/profiles";
import { track } from "../lib/analytics";
import { useAuth } from "../store/auth";
import { useBilling } from "../store/billing";
import { useUi } from "../store/ui";
import { fieldError, fieldHelp, fieldInput as field, fieldLabel, fieldLabelText } from "./formText";
import { Modal } from "./Modal";
import { MIN_PASSWORD, SetPasswordForm } from "./SetPasswordForm";
import { Switch } from "./Switch";

/** Shaded, borderless fields, like the board panel's Details. */
const primary = "h-9 w-full disabled:opacity-50 btn-primary";
const secondary =
  "mt-2 h-9 w-full rounded-control bg-surface-hover text-sm font-medium outline-none hover:bg-soft-hover focus-visible:ring-2 focus-visible:ring-brand";
const linkButton = "text-sm text-brand hover:underline disabled:opacity-50";

type Tab = "signin" | "create";
/**
 * "form" is the Sign In or Create Account form; "code" waits for the emailed password reset code; "confirm" waits for
 * a sign-up confirmation email.
 */
type Step = "form" | "code" | "confirm";

/** Checks the username as it's typed: format first, then (after a pause) whether it's free. */
function useUsernameCheck(name: string) {
  const [taken, setTaken] = useState<{ name: string; taken: boolean } | null>(null);
  const problem = name ? usernameProblem(name) : null;
  useEffect(() => {
    if (!name || problem) return;
    let cancelled = false;
    const t = setTimeout(() => {
      void usernameAvailable(name).then((free) => {
        if (!cancelled) setTaken({ name, taken: !free });
      });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [name, problem]);
  const checked = taken?.name === name;
  return {
    hint: problem ?? (checked && taken.taken ? "That username is taken." : null),
    ok: !!name && !problem && checked && !taken.taken,
  };
}

export function AccountDialog({ onClose, initialTab = "signin" }: { onClose: () => void; initialTab?: Tab }) {
  const { user, username: currentUsername, cloudEnabled, sendPasswordReset, verifyCode, signInWithPassword, signUp } = useAuth();
  const { entitlements, billingEnabled } = useBilling();
  const openUpgrade = useUi((u) => u.openUpgrade);

  const [tab, setTab] = useState<Tab>(initialTab);
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Signed in: the Change Password form is open. */
  const [changing, setChanging] = useState(false);
  /** Once they type in Username, the email stops filling it in. */
  const [usernameEdited, setUsernameEdited] = useState(false);
  const check = useUsernameCheck(username.trim());
  /** Create Account's "Email Me Updates": off unless they turn it on. */
  const [newUpdates, setNewUpdates] = useState(false);
  /** Signed in: their saved choice, null until loaded (or when it can't be read). */
  const [updates, setUpdates] = useState<boolean | null>(null);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void fetchEmailUpdates(userId).then((v) => !cancelled && setUpdates(v));
    return () => {
      cancelled = true;
    };
  }, [userId]);
  const toggleUpdates = async () => {
    if (!userId || updates === null) return;
    const next = !updates;
    setUpdates(next);
    setError(null);
    const err = await saveEmailUpdates(userId, next);
    if (err) {
      setUpdates(!next);
      setError(err);
    } else track("email_updates", { on: next ? "yes" : "no", from: "account" });
  };

  /** Create Account: the username starts as the email's name part, until they change it. */
  const changeNewEmail = (value: string) => {
    setEmail(value);
    if (!usernameEdited) setUsername(usernameFromEmail(value));
  };

  const switchTab = (t: Tab) => {
    setTab(t);
    // An email typed on Sign In carries over, so fill the username from it too. A username carries over as itself.
    if (t === "create" && !usernameEdited) {
      if (email.includes("@")) setUsername(usernameFromEmail(email));
      else {
        setUsername(email.trim());
        setEmail("");
      }
    }
    setStep("form");
    setError(null);
    setMessage(null);
  };

  /** Emails a password reset code and link (Forgot Password). Also how an account made with an email link gets a password. */
  const send = async () => {
    setBusy(true);
    setError(null);
    const err = await sendPasswordReset(email.trim());
    setBusy(false);
    if (err) return setError(err);
    setStep("code");
    setCode("");
    setMessage(
      `If there's an account for ${email.trim()}, we sent it a link and a 6-digit code to reset your password. Click the link, or enter the code here.`,
    );
  };

  /** Signs in with the reset code; the page then asks for the new password (SetPasswordDialog). */
  const verify = async () => {
    setBusy(true);
    setError(null);
    const err = await verifyCode(email.trim(), code, "recovery");
    setBusy(false);
    if (err) return setError(err);
    onClose();
  };

  const signIn = async () => {
    setBusy(true);
    setError(null);
    const err = await signInWithPassword(email.trim(), password);
    setBusy(false);
    if (err) return setError(err);
    onClose();
  };

  const create = async () => {
    const name = username.trim();
    setBusy(true);
    setError(null);
    const res = await signUp(email.trim(), password, name, newUpdates);
    setBusy(false);
    if (res.error) return setError(res.error);
    if (res.confirm) {
      setStep("confirm");
      setMessage(`Almost done. We sent a confirmation link to ${email.trim()}. Click it to finish creating your account.`);
    } else onClose();
  };

  const title = user ? (changing ? "Change Password" : "Account") : tab === "create" ? "Create Account" : "Sign In";
  const emailOk = /.+@.+\..+/.test(email.trim());
  /** Sign In takes an email or a username (no "@"). */
  const loginOk = emailOk || (!!email.trim() && !email.includes("@"));

  return (
    <Modal
      title={title}
      onClose={onClose}
      closeX
      footer={
        cloudEnabled &&
        !user &&
        tab === "create" &&
        step === "form" && (
          <>
            By creating an account you agree to the{" "}
            <button
              type="button"
              onClick={() => {
                onClose();
                useUi.getState().openLegal();
              }}
              className="underline hover:text-ink"
            >
              Terms &amp; Privacy
            </button>
            .
          </>
        )
      }
    >
      {!cloudEnabled && <p className="text-sm text-ink-muted">Cloud sign-in is not configured on this build.</p>}

      {cloudEnabled && user && changing && (
        <SetPasswordForm
          onDone={() => {
            setChanging(false);
            setMessage("Your password is saved.");
          }}
          onCancel={() => setChanging(false)}
        />
      )}

      {cloudEnabled && user && !changing && (
        <>
          {currentUsername && (
            <>
              <p className={fieldLabel}>Username</p>
              <p className="mb-2 text-sm font-medium">{currentUsername}</p>
            </>
          )}
          <p className={fieldLabel}>Email</p>
          <p className="text-sm font-medium">{user.email}</p>
          <button
            onClick={() => {
              setMessage(null);
              setError(null);
              setChanging(true);
            }}
            className={`mt-2 ${linkButton}`}
          >
            Change Password
          </button>
          {message && <p className="mt-2 text-sm text-ink-muted">{message}</p>}
          {updates !== null && (
            <div className="mt-4">
              <Switch on={updates} onClick={() => void toggleUpdates()} title={EMAIL_UPDATES_LABEL} hint={EMAIL_UPDATES_HINT} />
            </div>
          )}
          {billingEnabled && entitlements && (
            <div className="mt-4 rounded-control bg-surface-hover p-3">
              <div className="text-sm font-medium">{entitlements.plan === "pro" ? (entitlements.lifetime ? FOUNDING_NAME : PLAN_NAME) : "Free Plan"}</div>
              <div className="mt-0.5 text-xs text-ink-muted">
                {entitlements.plan === "pro"
                  ? entitlements.lifetime
                    ? `${PLAN_NAME} for life. Thank you!`
                    : entitlements.currentPeriodEnd
                    ? `${entitlements.cancelAtPeriodEnd ? "Ends" : "Renews"} ${new Date(entitlements.currentPeriodEnd).toLocaleDateString()}`
                    : "Unlimited boards"
                  : `${entitlements.playgroundCount} of ${entitlements.maxPlaygrounds ?? "unlimited"} board${entitlements.maxPlaygrounds === 1 ? "" : "s"} used`}
              </div>
              {entitlements.plan === "pro" ? (
                entitlements.status && (
                  <button onClick={() => void openBillingPortal().catch((e: Error) => setError(e.message))} className={`mt-2 ${linkButton}`}>
                    {entitlements.lifetime ? "Billing History" : "Manage Subscription"}
                  </button>
                )
              ) : (
                <button
                  onClick={() => {
                    onClose();
                    openUpgrade("menu");
                  }}
                  className={`mt-2 ${linkButton}`}
                >
                  Become a {PLAN_NAME}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {cloudEnabled && !user && step === "form" && (
        <>
          {tab === "signin" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void signIn();
              }}
            >
              <label className={fieldLabel} htmlFor="acct-email">
                Email or Username
              </label>
              <input
                id="acct-email"
                type="text"
                autoFocus
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`${field} mb-3`}
              />
              <div className="mb-1 flex items-baseline justify-between">
                <label className={fieldLabelText} htmlFor="acct-password">
                  Password
                </label>
                {/* Emails a reset code and link: for a forgotten password, or an account made with an email link. */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    emailOk
                      ? void send()
                      : setError("Enter your account's email first, and we'll send you a link to reset your password.")
                  }
                  className="text-xs text-brand hover:underline disabled:opacity-50"
                >
                  Forgot Password
                </button>
              </div>
              <input
                id="acct-password"
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${field} mb-4`}
              />
              <button type="submit" disabled={!loginOk || !password || busy} className={primary}>
                {busy ? "Signing In…" : "Sign In"}
              </button>
              <button type="button" onClick={() => switchTab("create")} className={secondary}>
                Create an Account
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void create();
              }}
            >
              <label className={fieldLabel} htmlFor="acct-new-email">
                Email
              </label>
              <input
                id="acct-new-email"
                type="email"
                autoFocus
                name="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => changeNewEmail(e.target.value)}
                className={`${field} mb-3`}
              />
              <div className="mb-3">
                <label className={fieldLabel} htmlFor="acct-username">
                  Username
                </label>
                <span id="acct-username-help" className={fieldHelp}>
                  Dashes and underscores allowed
                </span>
                <input
                  id="acct-username"
                  aria-describedby={check.hint ? "acct-username-help acct-username-error" : "acct-username-help"}
                  aria-invalid={!!check.hint}
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={24}
                  value={username}
                  onChange={(e) => {
                    setUsernameEdited(true);
                    setUsername(e.target.value);
                  }}
                  className={field}
                />
                {check.hint && (
                  <span id="acct-username-error" className={fieldError}>
                    {check.hint}
                  </span>
                )}
              </div>
              <label className={fieldLabel} htmlFor="acct-new-password">
                Password
              </label>
              <span id="acct-new-password-help" className={fieldHelp}>
                At least {MIN_PASSWORD} characters
              </span>
              <input
                id="acct-new-password"
                aria-describedby="acct-new-password-help"
                type="password"
                name="new-password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${field} mb-4`}
              />
              <Switch on={newUpdates} onClick={() => setNewUpdates(!newUpdates)} title={EMAIL_UPDATES_LABEL} hint={EMAIL_UPDATES_HINT} />
              <button
                type="submit"
                disabled={!check.ok || !emailOk || password.length < MIN_PASSWORD || busy}
                className={primary}
              >
                {busy ? "Creating…" : "Create Account"}
              </button>
              <p className="mt-3 text-center text-sm text-ink-muted">
                Already have an account?{" "}
                <button type="button" onClick={() => switchTab("signin")} className={linkButton}>
                  Sign In
                </button>
              </p>
            </form>
          )}
        </>
      )}

      {cloudEnabled && !user && step === "code" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          {message && <p className="mb-3 text-sm text-ink-muted">{message}</p>}
          <input
            autoFocus
            inputMode="numeric"
            name="code"
            autoComplete="one-time-code"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            pattern="[0-9 ]*"
            maxLength={9}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-label="6-digit code"
            className={`${field} mb-3 text-center text-lg tracking-[0.4em]`}
          />
          <button type="submit" disabled={code.replace(/\s/g, "").length < 6 || busy} className={primary}>
            {busy ? "Checking…" : "Continue"}
          </button>
          <div className="mt-3 flex justify-between text-sm">
            <button type="button" onClick={() => void send()} disabled={busy} className={linkButton}>
              Send a New Code
            </button>
            <button type="button" onClick={() => switchTab(tab)} className="text-ink-muted hover:text-ink">
              Back
            </button>
          </div>
        </form>
      )}

      {cloudEnabled && !user && step === "confirm" && (
        <>
          {message && <p className="mb-3 text-sm text-ink-muted">{message}</p>}
          <button type="button" onClick={() => switchTab("signin")} className={linkButton}>
            Back to Sign In
          </button>
        </>
      )}

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

    </Modal>
  );
}
