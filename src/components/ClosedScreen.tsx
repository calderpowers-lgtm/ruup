"use client";

import { useEffect, useState } from "react";
import { TonightVibePicker } from "@/components/TonightVibePicker";
import { api, ApiError, browserTimeZoneAbbrev } from "@/lib/client";
import { enableNotifications, scheduleTenPmPing } from "@/lib/notifications";
import type { MeResponse, NightSession, TonightVibe } from "@/lib/types";

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = String(Math.floor(total / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

export function ClosedScreen({ night }: { night: NightSession }) {
  const [remaining, setRemaining] = useState(night.msUntilOpen);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [vibe, setVibe] = useState<TonightVibe | null>(null);
  const [note, setNote] = useState("");
  const [tip, setTip] = useState("");
  const [error, setError] = useState("");
  const [zoneLabel, setZoneLabel] = useState("");

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      setRemaining(Math.max(0, night.msUntilOpen - (Date.now() - started)));
    }, 250);
    return () => clearInterval(timer);
  }, [night.msUntilOpen]);

  useEffect(() => {
    const start = window.setTimeout(() => setZoneLabel(browserTimeZoneAbbrev()), 0);
    return () => window.clearTimeout(start);
  }, []);

  useEffect(() => {
    api<MeResponse>("/api/me")
      .then((next) => {
        setMe(next);
        setVibe(next.tonightVibe ?? null);
        setNote(next.tonightNote ?? "");
      })
      .catch(() => undefined);
  }, []);

  async function toggleRsvp() {
    if (!me) return;
    try {
      const next = await api<MeResponse>("/api/rsvp", {
        method: "POST",
        body: JSON.stringify({
          goingOutTonight: !me.goingOutTonight,
          tonightVibe: vibe,
          tonightNote: note,
        }),
      });
      setMe(next);
      setError("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save tonight's RSVP.");
    }
  }

  async function saveVibe(nextVibe: TonightVibe, nextNote = note) {
    setVibe(nextVibe);
    try {
      const next = await api<MeResponse>("/api/rsvp", {
        method: "POST",
        body: JSON.stringify({ tonightVibe: nextVibe, tonightNote: nextNote }),
      });
      setMe(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save tonight's vibe.");
    }
  }

  async function togglePing() {
    if (!me) return;
    const turningOn = !me.pingAtTen;
    if (turningOn) {
      const result = await enableNotifications();
      setTip(result.message);
      if (!result.enabled) {
        const next = await api<MeResponse>("/api/rsvp", {
          method: "POST",
          body: JSON.stringify({ pingAtTen: false }),
        });
        setMe(next);
        return;
      }
      scheduleTenPmPing();
    }
    const next = await api<MeResponse>("/api/rsvp", {
      method: "POST",
      body: JSON.stringify({ pingAtTen: turningOn }),
    });
    setMe({ ...next, notifyEnabled: turningOn ? true : next.notifyEnabled });
    if (turningOn) {
      await api("/api/profile", { method: "PATCH", body: JSON.stringify({ notifyEnabled: true, pingAtTen: true }) });
    }
  }

  const goingOut = Boolean(me?.goingOutTonight);
  const count = me?.goingOutCount ?? 41;

  return (
    <section className="fade-up px-6 pt-4 pb-3">
      <p className="text-sm text-white/50">Your night isn’t over.</p>
      <p className="mt-3 text-[12px] font-medium text-white/40">Closed until night</p>
      <h1 className="display mt-2 text-[2.35rem] leading-none">Doors open at 10.</h1>
      <p className="mt-3 text-[15px] leading-6 text-[var(--green)]">
        {count} verified people nearby are in for tonight
      </p>
      <div className="mt-5">
        <p className="text-sm text-white/45">Opens in</p>
        <p className="mt-1 text-[48px] leading-none font-medium tracking-[-0.04em] tabular-nums text-[var(--green)]">
          {formatCountdown(remaining)}
        </p>
        <p className="mt-2 text-sm text-white/45">{zoneLabel ? `Local time · ${zoneLabel}` : "Local time"}</p>
      </div>
      <div className="mt-5 rounded-[24px] bg-white/[0.04] p-4 ring-1 ring-white/[0.07]">
      <button className={`btn w-full ${goingOut ? "btn-ghost" : "btn-green"}`} type="button" onClick={() => toggleRsvp()}>
        {goingOut ? "You're out tonight" : "I'm out tonight"}
      </button>
      <div className="mt-3">
        <TonightVibePicker
          compact
          vibe={vibe}
          note={note}
          onVibeChange={(next) => {
            void saveVibe(next);
          }}
          onNoteChange={(next) => {
            setNote(next);
            if (vibe) void saveVibe(vibe, next);
          }}
        />
      </div>
      <label className="mt-3 flex items-center justify-between gap-3 text-sm text-white/80">
        <span>Ping me at 10 p.m.</span>
        <input type="checkbox" checked={Boolean(me?.pingAtTen)} onChange={() => togglePing()} />
      </label>
      </div>
      {tip ? <p className="mt-2 text-xs leading-5 text-white/45">{tip}</p> : null}
      {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
    </section>
  );
}
