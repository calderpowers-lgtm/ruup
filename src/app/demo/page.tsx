"use client";

import { useEffect, useState } from "react";
import { Wordmark } from "@/components/Wordmark";
import { api, ApiError } from "@/lib/client";
import { withBasePath } from "@/lib/base-path";

export default function DemoPage() {
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api("/api/preview/demo", { method: "POST" })
      .then(() => {
        if (!cancelled) window.location.replace(withBasePath("/app/nearby/"));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not open Demo Mode.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="phone-shell flex min-h-dvh flex-col justify-center px-6 py-10">
      <Wordmark size="sm" />
      <p className="badge mt-6 w-fit bg-[var(--green)] text-[#101110]">DEMO</p>
      <h1 className="display mt-5 text-4xl">Opening tonight.</h1>
      <p className="muted mt-3 leading-7">Fictional profiles only. Nobody here is a real nearby user.</p>
      {error ? <p className="mt-4 text-sm text-[var(--danger)]">{error}</p> : <p className="muted mt-6">Loading the dance floor…</p>}
    </main>
  );
}
