"use client";

const LIMITS: Array<{ value: number | null; label: string }> = [
  { value: null, label: "Unlimited" },
  { value: 5, label: "5" },
  { value: 10, label: "10" },
];

export function IncomingRequestsFields({
  maxIncomingRequestsPerHour,
  requirePromptReply,
  onLimitChange,
  onPromptReplyChange,
}: {
  maxIncomingRequestsPerHour: number | null;
  requirePromptReply: boolean;
  onLimitChange: (value: number | null) => void;
  onPromptReplyChange: (value: boolean) => void;
}) {
  return (
    <div className="card space-y-3 p-4">
      <div>
        <p className="font-bold">Incoming requests</p>
        <p className="muted mt-1 text-sm leading-6">
          Cap how many new requests can reach you in an hour, and ask for a prompt reply before someone can write.
        </p>
      </div>
      <div>
        <p className="muted mb-2 text-xs uppercase tracking-wide">Max per hour</p>
        <div className="flex flex-wrap gap-2">
          {LIMITS.map((limit) => {
            const on = maxIncomingRequestsPerHour === limit.value;
            return (
              <button
                key={limit.label}
                type="button"
                className={`badge ${on ? "bg-[var(--green)] text-[#101110]" : "bg-white/6 text-[var(--muted)]"}`}
                onClick={() => onLimitChange(limit.value)}
              >
                {limit.label}
              </button>
            );
          })}
        </div>
      </div>
      <label className="flex items-start gap-3 text-sm leading-6">
        <input
          className="mt-1"
          type="checkbox"
          checked={requirePromptReply}
          onChange={(event) => onPromptReplyChange(event.target.checked)}
        />
        <span>Require a prompt reply</span>
      </label>
    </div>
  );
}
