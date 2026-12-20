"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";

export function DevClock() {
  const [allowed, setAllowed] = useState(false);
  const [now, setNow] = useState("");
  const [timeZone, setTimeZone] = useState("America/New_York");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api<{ allowed: boolean; now: string | null; timeZone: string | null }>("/api/dev/clock")
      .then((data) => {
        setAllowed(data.allowed);
        if (data.now) setNow(data.now.slice(0, 16));
        if (data.timeZone) setTimeZone(data.timeZone);
      })
      .catch(() => setAllowed(false));
  }, []);

  if (!allowed) return null;

  async function apply(nextNow: string | null) {
    await api("/api/dev/clock", {
      method: "POST",
      body: JSON.stringify({ now: nextNow, timeZone }),
    });
    window.location.reload();
  }

  async function simulate(action: string, minutesAgo?: number) {
    await api("/api/dev/simulate", {
      method: "POST",
      body: JSON.stringify({ action, minutesAgo }),
    });
    window.location.reload();
  }

  return (
    <div className="fixed top-3 right-3 z-50">
      <button
        className="badge bg-[var(--green)] text-[#101110]"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        Dev tools
      </button>
      {open ? (
        <div className="card mt-2 w-64 p-3 text-sm shadow-none">
          <p className="muted mb-2">Development only. Disabled in production.</p>
          <input
            className="field mb-2"
            type="datetime-local"
            value={now}
            onChange={(event) => setNow(event.target.value)}
          />
          <select
            className="field mb-2"
            value={timeZone}
            onChange={(event) => setTimeZone(event.target.value)}
          >
            <option>America/New_York</option>
            <option>America/Los_Angeles</option>
            <option>Europe/London</option>
            <option>UTC</option>
          </select>
          <div className="flex flex-col gap-2">
            <button className="btn btn-green" type="button" onClick={() => apply(now ? new Date(now).toISOString() : null)}>
              Apply clock
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => apply("2026-12-21T04:30:00.000Z")}>
              Night sample
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => apply("2026-12-20T16:00:00.000Z")}>
              Day sample
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => apply("2026-12-21T12:05:00.000Z")}>
              7 a.m. reset sample
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => simulate("presence", 8)}>
              Age presence 8 min
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => simulate("leave")}>
              Leave dance floor
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => simulate("morning-reset")}>
              Run morning cleanup
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => apply(null)}>
              Use real time
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
