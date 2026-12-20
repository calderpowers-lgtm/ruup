"use client";

import { useEffect, useState } from "react";
import type { NightSession } from "@/lib/types";

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = String(Math.floor(total / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

export function ClosedScreen({ night }: { night: NightSession }) {
  const [remaining, setRemaining] = useState(night.msUntilOpen);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      setRemaining(Math.max(0, night.msUntilOpen - (Date.now() - started)));
    }, 250);
    return () => clearInterval(timer);
  }, [night.msUntilOpen]);

  return (
    <section className="fade-up flex min-h-[70dvh] flex-col justify-center px-6">
      <p className="muted mb-5">Your night isn’t over.</p>
      <p className="badge mb-5 w-fit bg-white/6 text-[var(--muted)]">Closed until night</p>
      <h1 className="display text-5xl leading-none tracking-tight">Doors open at 10.</h1>
      <p className="muted mt-4 max-w-xs text-base leading-7">
        Discovery and messages rest during the day. You can still edit your profile, finish verification, set your standards, and use safety tools.
      </p>
      <div className="card mt-8 p-5">
        <p className="muted text-sm">Opens in</p>
        <p className="display mt-2 text-4xl tracking-wide text-[var(--green)]">{formatCountdown(remaining)}</p>
        <p className="muted mt-3 text-sm">Local time · {night.timeZone}</p>
      </div>
    </section>
  );
}
