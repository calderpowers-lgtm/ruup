"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import { api } from "@/lib/client";

export function PreviewControls() {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("Preview");

  useEffect(() => {
    api<{ now: string | null }>("/api/dev/clock")
      .then((data) => setLabel(data.now ? "Preview clock" : "Preview"))
      .catch(() => undefined);
  }, []);

  async function run(mode: "night" | "day" | "reset" | "real") {
    await api("/api/preview/clock", { method: "POST", body: JSON.stringify({ mode }) });
    window.location.reload();
  }

  async function resetData() {
    await api("/api/preview/reset", { method: "POST" });
    window.location.href = withBasePath("/");
  }

  return (
    <div className="fixed top-3 right-3 z-50">
      <button className="badge bg-[var(--green)] text-[#101110]" type="button" onClick={() => setOpen((value) => !value)}>
        {label}
      </button>
      {open ? (
        <div className="card mt-2 w-64 p-3 text-sm shadow-none">
          <p className="font-bold">Preview Controls</p>
          <p className="muted mt-2 leading-5">
            Browser-only preview with fictional profiles. No real nearby users or server sync.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <button className="btn btn-green" type="button" onClick={() => run("night")}>
              Night (11:30 PM)
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => run("day")}>
              Day (2:00 PM closed screen)
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => run("reset")}>
              Trigger 7 AM Reset
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => run("real")}>
              Use real time
            </button>
            <button className="btn btn-danger" type="button" onClick={resetData}>
              Reset Demo Data
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
