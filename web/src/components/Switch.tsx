/**
 * A labeled on/off switch with a line of help under the label: Show in Public Gallery and Allow Comments (Edit
 * Playground), and Email Me Updates (Create Account and the Account dialog).
 */
export function Switch({ on, onClick, title, hint, disabled }: { on: boolean; onClick: () => void; title: string; hint: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className="mb-3 flex w-full items-start justify-between gap-4 rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
    >
      <span>
        <span className="block text-sm">{title}</span>
        <span className="block text-xs text-ink-muted">{hint}</span>
      </span>
      <span className={`relative mt-0.5 inline-flex h-[18px] w-8 shrink-0 rounded-full transition-colors duration-200 ${on ? "bg-brand" : "bg-soft-active"}`}>
        <span className={`absolute left-0.5 top-0.5 size-3.5 rounded-full bg-white transition-transform duration-200 ease-out ${on ? "translate-x-3.5" : ""}`} />
      </span>
    </button>
  );
}
