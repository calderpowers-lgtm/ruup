export function VerifiedBadge({ verified }: { verified?: boolean }) {
  if (!verified) return null;
  return (
    <span className="badge bg-[rgba(57,232,121,0.16)] text-[var(--green)]" title="Selfie verification succeeded">
      Verified
    </span>
  );
}
