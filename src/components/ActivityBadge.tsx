export function ActivityBadge({
  label,
  onlineNow,
}: {
  label?: string;
  onlineNow?: boolean;
}) {
  const text = label || (onlineNow ? "Online now" : "Active earlier tonight");
  return (
    <p className={`flex items-center gap-1.5 text-xs ${onlineNow ? "text-[var(--green)]" : "muted"}`}>
      <span
        className={`inline-block h-1.5 w-1.5 rounded-full ${onlineNow ? "bg-[var(--green)]" : "bg-[var(--muted)]"}`}
        aria-hidden="true"
      />
      <span>{text}</span>
    </p>
  );
}
