export function Wordmark({
  size = "lg",
  showTagline = false,
}: {
  size?: "sm" | "lg";
  showTagline?: boolean;
}) {
  const text = size === "lg" ? "text-5xl" : "text-2xl";
  const dot = size === "lg" ? "h-4 w-4" : "h-2.5 w-2.5";
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className={`${dot} rounded-full bg-[var(--green)]`} aria-hidden="true" />
        <span className={`display ${text} font-extrabold leading-none tracking-tight text-[var(--text)]`}>
          RUUP?
        </span>
      </div>
      {showTagline ? (
        <p className="mt-3 text-base text-[var(--text)]/80">Your night isn’t over.</p>
      ) : null}
    </div>
  );
}
