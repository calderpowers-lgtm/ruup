"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { PreviewControls } from "@/components/PreviewControls";
import { Wordmark } from "@/components/Wordmark";
import { api, ApiError, browserTimeZone } from "@/lib/client";

export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          dateOfBirth: form.get("dateOfBirth"),
          ageConfirmed: form.get("ageConfirmed") === "on",
          timeZone: browserTimeZone(),
        }),
      });
      router.push("/onboarding");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the account.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="phone-shell px-6 py-10">
      <Wordmark size="sm" showTagline />
      <p className="badge mt-6 bg-white/6 text-[var(--muted)]">Adult eligibility</p>
      <h1 className="display mt-5 text-4xl">Join RUUP?</h1>
      <p className="muted mt-3 leading-7">
        Confirm you are 18 or older. Adulthood is checked separately from selfie verification.
      </p>
      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <input className="field" name="email" type="email" placeholder="Email" required />
        <input className="field" name="password" type="password" placeholder="Password, 8+ characters" required minLength={8} />
        <label className="block">
          <span className="muted mb-2 block text-sm">Date of birth</span>
          <input className="field" name="dateOfBirth" type="date" required />
        </label>
        <label className="flex items-start gap-3 text-sm leading-6">
          <input className="mt-1" name="ageConfirmed" type="checkbox" required />
          <span>I confirm I am 18 or older and allowed to use this adults-only app.</span>
        </label>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <button className="btn btn-green w-full" disabled={pending} type="submit">
          {pending ? "Creating…" : "Continue"}
        </button>
      </form>
      <p className="muted mt-6 text-sm">
        Already here? <Link href="/login" className="text-[var(--green)]">Sign in</Link>
      </p>
      <p className="badge mt-4 bg-white/6 text-[var(--muted)]">Browser-only preview · fictional profiles</p>
      <PreviewControls />
    </main>
  );
}
