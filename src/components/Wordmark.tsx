export function Wordmark({
  size = "lg",
  showTagline = false,
}: {
  size?: "sm" | "lg";
  showTagline?: boolean;
}) {
  const text = size === "lg" ? "text-[3.15rem]" : "text-[1.7rem]";
  const dot = size === "lg" ? "h-3.5 w-3.5" : "h-2.5 w-2.5";
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className={`${dot} shrink-0 rounded-full bg-[var(--green)]`} aria-hidden="true" />
        <span
          className={`display ${text} font-extrabold leading-none tracking-[-0.08em] text-[var(--text)]`}
        >
          RUUP?
        </span>
      </div>
      {showTagline ? (
        <p className="mt-3 text-base text-[var(--text)]/80">Your night isn’t over.</p>
      ) : null}
    </div>
  );
}
