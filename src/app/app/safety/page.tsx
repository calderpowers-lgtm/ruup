"use client";

import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { api, ApiError } from "@/lib/client";

function SafetyForm() {
  const params = useSearchParams();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const userId = params.get("userId") ?? "";

  async function onReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ notice: string; retentionDays: number }>("/api/report", {
        method: "POST",
        body: JSON.stringify({
          reportedId: form.get("reportedId"),
          reason: form.get("reason"),
          details: form.get("details"),
        }),
      });
      setMessage(`${result.notice} Retention: ${result.retentionDays} days.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit the report.");
    }
  }

  async function onBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/block", {
        method: "POST",
        body: JSON.stringify({ userId: form.get("userId") }),
      });
      setMessage("Blocked. You will no longer see each other in discovery or messages.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not block.");
    }
  }

  return (
    <main className="px-6 py-6">
      <h1 className="display text-4xl">Safety</h1>
      <p className="muted mt-3 leading-7">
        Blocking hides both people immediately. Reports keep a separate evidence snapshot for 90 days so a review can continue after nightly chats disappear from the app. Messages leaving RUUP at 7 a.m. does not mean screenshots or backups outside the app vanish.
      </p>
      <form className="card mt-6 space-y-3 p-4" onSubmit={onBlock}>
        <p className="font-bold">Block</p>
        <input className="field" name="userId" defaultValue={userId} placeholder="Profile id" required />
        <button className="btn btn-danger w-full" type="submit">
          Block this person
        </button>
      </form>
      <form className="card mt-4 space-y-3 p-4" onSubmit={onReport}>
        <p className="font-bold">Report</p>
        <input className="field" name="reportedId" defaultValue={userId} placeholder="Profile id" required />
        <select className="field" name="reason" defaultValue="harassment">
          <option value="harassment">Harassment</option>
          <option value="spam">Spam</option>
          <option value="underage">Underage concern</option>
          <option value="other">Other</option>
        </select>
        <textarea className="field min-h-24" name="details" placeholder="What happened?" />
        <button className="btn btn-green w-full" type="submit">
          Submit report
        </button>
      </form>
      {message ? <p className="mt-4 text-sm text-[var(--green)]">{message}</p> : null}
      {error ? <p className="mt-4 text-sm text-[var(--danger)]">{error}</p> : null}
    </main>
  );
}

export default function SafetyPage() {
  return (
    <Suspense fallback={<main className="px-6 py-10 muted">Loading…</main>}>
      <SafetyForm />
    </Suspense>
  );
}
