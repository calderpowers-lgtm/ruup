export function VerifiedBadge({
  verified,
  compact = false,
}: {
  verified?: boolean;
  compact?: boolean;
}) {
  if (!verified) return null;
  if (compact) {
    return (
      <span
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--green)] text-[11px] font-black text-[#101110]"
        title="Selfie verification succeeded"
        aria-label="Verified"
      >
        ✓
      </span>
    );
  }
  return (
    <span className="badge bg-[rgba(57,232,121,0.16)] text-[var(--green)]" title="Selfie verification succeeded">
      Verified
    </span>
  );
}
