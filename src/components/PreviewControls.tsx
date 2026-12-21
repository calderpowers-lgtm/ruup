"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import { api } from "@/lib/client";

export function PreviewControls({
  trigger = true,
  open: openProp,
  onOpenChange,
}: {
  trigger?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;

  function setOpen(next: boolean) {
    onOpenChange?.(next);
    if (openProp == null) setUncontrolledOpen(next);
  }

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function run(mode: "night" | "day" | "reset" | "real") {
    await api("/api/preview/clock", { method: "POST", body: JSON.stringify({ mode }) });
    window.location.reload();
  }

  async function resetData() {
    await api("/api/preview/reset", { method: "POST" });
    window.location.href = withBasePath("/");
  }

  return (
    <>
      {trigger ? (
        <div className="fixed top-3 right-3 z-50">
          <button
            className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/55"
            type="button"
            onClick={() => setOpen(!open)}
          >
            Demo
          </button>
        </div>
      ) : null}
      {open ? (
        <div className="sheet-scrim fixed inset-0 z-[70]" onClick={() => setOpen(false)}>
          <div
            className="absolute top-14 right-3 w-[min(18.5rem,calc(100vw-1.5rem))] rounded-[24px] bg-[#141614]/95 p-4 text-sm ring-1 ring-white/10 backdrop-blur-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold">Preview Controls</p>
              <button className="muted text-xs font-bold" type="button" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <p className="muted mt-2 leading-5">
              Demo Mode uses fictional profiles. Nobody here is a real nearby user, and nothing syncs to a server.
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
        </div>
      ) : null}
    </>
  );
}
