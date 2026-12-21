"use client";

import { TONIGHT_VIBES, type TonightVibe } from "@/lib/types";

export function TonightVibePicker({
  vibe,
  note,
  onVibeChange,
  onNoteChange,
}: {
  vibe: TonightVibe | null;
  note: string;
  onVibeChange: (vibe: TonightVibe) => void;
  onNoteChange: (note: string) => void;
}) {
  return (
    <div className="space-y-3">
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
        className="field"
        maxLength={60}
        placeholder="Tonight note, optional"
        value={note}
        onChange={(event) => onNoteChange(event.target.value)}
      />
    </div>
  );
}
