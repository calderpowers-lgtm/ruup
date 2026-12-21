"use client";

import { TONIGHT_VIBES, type TonightVibe } from "@/lib/types";

export function TonightVibePicker({
  vibe,
  note,
  onVibeChange,
  onNoteChange,
  compact = false,
}: {
  vibe: TonightVibe | null;
  note: string;
  onVibeChange: (vibe: TonightVibe) => void;
  onNoteChange: (note: string) => void;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      <p className="text-sm font-bold">Tonight&apos;s vibe</p>
      <div className="flex flex-wrap gap-2">
        {TONIGHT_VIBES.map((item) => {
          const on = vibe === item;
          return (
            <button
              key={item}
              type="button"
              className={`badge ${on ? "bg-[var(--green)] text-[#101110]" : "bg-white/6 text-[var(--muted)]"}`}
              onClick={() => onVibeChange(item)}
            >
              {item}
            </button>
          );
        })}
      </div>
      <input
        className={`field ${compact ? "min-h-10 py-2" : ""}`}
        maxLength={60}
        placeholder="Tonight note, optional"
        value={note}
        onChange={(event) => onNoteChange(event.target.value)}
      />
    </div>
  );
}
