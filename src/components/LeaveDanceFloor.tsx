"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { IconLeave } from "@/components/Icons";
import { api, ApiError } from "@/lib/client";

export const LEAVE_CONFIRMATION =
  "Leave the dance floor? Your profile and tonight’s chats will disappear from other people’s view. Your profile will be saved for next time.";

export function LeaveDanceFloor({
  onLeft,
  compact = false,
  pill = false,
}: {
  onLeft: () => Promise<void> | void;
  compact?: boolean;
  pill?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function confirmLeave() {
    setBusy(true);
    setError("");
    try {
      await api("/api/dance/leave", { method: "POST" });
      setOpen(false);
      await onLeft();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not leave the dance floor.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        className={
          pill
            ? "inline-flex items-center gap-1 text-[13px] font-medium text-white/60 hover:text-white"
            : compact
              ? "btn btn-ghost min-h-10 w-full text-sm"
              : "btn btn-ghost w-full"
        }
        type="button"
        onClick={() => setOpen(true)}
      >
        {pill ? (
          <>
            <IconLeave size={16} />
            Leave
          </>
        ) : (
          "Leave the dance floor"
        )}
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="sheet-scrim fixed inset-0 z-[80] flex items-end justify-center px-4 pb-8">
              <div className="w-full max-w-[400px] rounded-[28px] bg-[#141614] p-5 ring-1 ring-white/10">
                <p className="leading-7">{LEAVE_CONFIRMATION}</p>
                <p className="muted mt-3 text-xs leading-5">
                  Screenshots cannot be recalled. Reports and security records are kept separately under limited retention.
                </p>
                {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>
                    Stay
                  </button>
                  <button className="btn btn-danger" disabled={busy} type="button" onClick={confirmLeave}>
                    {busy ? "Leaving…" : "Leave"}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
