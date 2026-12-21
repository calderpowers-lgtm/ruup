"use client";

import { useState } from "react";
import { SPOT_TIMES, spotsForNeighborhood, type SpotTime } from "@/lib/spots";

export function SpotSheet({
  neighborhood,
  onClose,
  onSend,
}: {
  neighborhood?: string;
  onClose: () => void;
  onSend: (spot: { name: string; neighborhood: string; when: SpotTime }) => void;
}) {
  const place = neighborhood?.trim() || "nearby";
  const spots = spotsForNeighborhood(neighborhood);
  const [custom, setCustom] = useState("");
  const [when, setWhen] = useState<SpotTime>("In 30 min");
  const [selected, setSelected] = useState(spots[0]?.name ?? "");

  function send(name: string) {
    const spotName = name.trim();
    if (!spotName) return;
    onSend({ name: spotName, neighborhood: place, when });
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55" onClick={onClose}>
      <div
        className="w-full max-w-[430px] rounded-t-[28px] bg-[#171917] px-5 pt-4 pb-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
        <p className="display text-2xl">Pick a spot</p>
        <p className="muted mt-1 text-sm">Late places around {place}.</p>
        <div className="mt-4 space-y-2">
          {spots.map((spot) => {
            const on = selected === spot.name;
            return (
              <button
                key={spot.name}
                className={`flex w-full items-center justify-between rounded-2xl border px-3 py-3 text-left ${
                  on ? "border-[var(--green)] bg-[rgba(57,232,121,0.12)]" : "border-[var(--line)]"
                }`}
                type="button"
                onClick={() => setSelected(spot.name)}
              >
                <span className="font-bold">{spot.name}</span>
                <span className="muted text-xs">{spot.kind}</span>
              </button>
            );
          })}
        </div>
        <input
          className="field mt-3"
          maxLength={48}
          placeholder="Or type a spot"
          value={custom}
          onChange={(event) => {
            setCustom(event.target.value);
            if (event.target.value.trim()) setSelected("");
          }}
        />
        <div className="mt-3 flex gap-2">
          {SPOT_TIMES.map((item) => (
            <button
              key={item}
              className={`badge ${when === item ? "bg-[var(--green)] text-[#101110]" : "bg-white/6 text-[var(--muted)]"}`}
              type="button"
              onClick={() => setWhen(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <button
          className="btn btn-green mt-4 w-full"
          type="button"
          disabled={!custom.trim() && !selected}
          onClick={() => send(custom.trim() || selected)}
        >
          Send spot
        </button>
      </div>
    </div>
  );
}
