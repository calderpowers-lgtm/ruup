"use client";

import { IconPin } from "@/components/Icons";
import type { SpotInvite } from "@/lib/types";

export function SpotInviteCard({
  spot,
  mine,
  onRespond,
}: {
  spot: SpotInvite;
  mine: boolean;
  onRespond?: (response: "in" | "another") => void;
}) {
  const statusLabel =
    spot.status === "in" ? "They're in" : spot.status === "another" ? "Pick another" : mine ? "Waiting on a reply" : "Spot invite";

  return (
    <div className="max-w-[86%] rounded-[20px] border border-[rgba(57,232,121,0.28)] bg-[rgba(57,232,121,0.08)] px-4 py-3 backdrop-blur-md">
      <p className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--green)]">
        <IconPin size={14} />
        Spot invite
      </p>
      <p className="mt-1 text-sm font-semibold leading-5">
        {spot.name} · {spot.neighborhood} · {spot.when}
      </p>
      <p className="muted mt-1 text-xs">{statusLabel}</p>
      {!mine && spot.status === "pending" && onRespond ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn btn-green min-h-10 px-3 text-sm" type="button" onClick={() => onRespond("in")}>
            I&apos;m in
          </button>
          <button className="btn btn-ghost min-h-10 px-3 text-sm" type="button" onClick={() => onRespond("another")}>
            Pick another
          </button>
        </div>
      ) : null}
    </div>
  );
}
