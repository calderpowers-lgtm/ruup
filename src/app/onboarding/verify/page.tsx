"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PreviewControls } from "@/components/PreviewControls";
import { Wordmark } from "@/components/Wordmark";
import { api, ApiError } from "@/lib/client";
import type { MeResponse } from "@/lib/types";

export default function VerifyPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [canSimulate, setCanSimulate] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const next = await api<MeResponse>("/api/me");
    setMe(next);
    const state = await api<{ canSimulate: boolean; message: string }>("/api/verification");
    setCanSimulate(state.canSimulate);
    setMessage(state.message);
  }

  useEffect(() => {
    const start = window.setTimeout(() => {
      refresh().catch(() => router.push("/login"));
    }, 0);
    return () => window.clearTimeout(start);
  }, [router]);

  async function start() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ message: string; canSimulate: boolean }>("/api/verification", { method: "POST" });
      setMessage(result.message);
      setCanSimulate(result.canSimulate);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start verification.");
    } finally {
      setBusy(false);
    }
  }

  async function simulate(outcome: "approved" | "failed" | "retry" | "pending") {
    setBusy(true);
    setError("");
    try {
      await api("/api/verification/simulate", {
        method: "POST",
        body: JSON.stringify({ outcome }),
      });
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Simulation is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  if (!me) return <main className="phone-shell px-6 py-10 muted">Loading verification…</main>;

  return (
    <main className="phone-shell px-6 py-10 pb-16">
      <Wordmark size="sm" />
      <p className="badge mt-6 bg-white/6 text-[var(--muted)]">Selfie verification</p>
      <h1 className="display mt-5 text-4xl">Confirm it&apos;s you</h1>
      <p className="muted mt-3 leading-7">
        A live selfie is compared with your profile photo. This check does not guarantee there are no fake profiles.
        18+ eligibility was handled separately when you created your account.
      </p>
      <div className="card mt-6 p-5">
        <p className="muted text-sm">Status</p>
        <p className="display mt-2 text-3xl capitalize">{me.verificationStatus}</p>
        <p className="muted mt-3 text-sm leading-6">{message}</p>
      </div>
      {me.verificationStatus === "pending" ? (
        <p className="muted mt-4 text-sm">Verification is pending. You can leave this screen and come back.</p>
      ) : null}
      {me.verificationStatus === "failed" || me.verificationStatus === "retry" ? (
        <p className="mt-4 text-sm text-[var(--danger)]">Verification did not succeed. You can retry with a clearer selfie.</p>
      ) : null}
      {error ? <p className="mt-4 text-sm text-[var(--danger)]">{error}</p> : null}
      {me.verificationStatus !== "approved" ? (
        <button className="btn btn-green mt-6 w-full" disabled={busy} onClick={start} type="button">
          {busy ? "Starting…" : me.verificationStatus === "unverified" ? "Start selfie check" : "Retry selfie check"}
        </button>
      ) : (
        <button className="btn btn-green mt-6 w-full" type="button" onClick={() => router.push("/onboarding/standards")}>
          Set your standards
        </button>
      )}
      {canSimulate ? (
        <div className="card mt-6 p-4">
          <p className="badge bg-[var(--green)] text-[#101110]">Browser preview simulation</p>
          <p className="muted mt-3 text-sm leading-6">
            This GitHub Pages preview simulates pending, approved, failed, and retry. It is not a live identity check.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="btn btn-ghost" type="button" onClick={() => simulate("pending")}>
              Mark pending
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => simulate("approved")}>
              Simulate approved
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => simulate("failed")}>
              Simulate failed
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => simulate("retry")}>
              Simulate retry
            </button>
          </div>
        </div>
      ) : null}
      <PreviewControls />
    </main>
  );
}
