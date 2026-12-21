import { IconCheck } from "@/components/Icons";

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
      <span className="inline-flex text-[var(--green)]" title="Selfie verification succeeded" aria-label="Verified">
        <IconCheck size={16} />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium text-[var(--green)]" title="Selfie verification succeeded">
      <IconCheck size={16} />
      Verified
    </span>
  );
}
