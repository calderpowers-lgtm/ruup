"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { PreviewControls } from "@/components/PreviewControls";
import { Wordmark } from "@/components/Wordmark";
import { api, ApiError } from "@/lib/client";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      router.push("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in.");
    }
  }

  return (
    <main className="phone-shell px-6 py-10">
      <Wordmark size="sm" showTagline />
      <h1 className="display mt-6 text-4xl">Welcome back</h1>
      <p className="muted mt-3">Meet tonight.</p>
      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <input className="field" name="email" type="email" placeholder="Email" required />
        <input className="field" name="password" type="password" placeholder="Password" required />
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <button className="btn btn-green w-full" type="submit">
          Sign in
        </button>
      </form>
      <p className="muted mt-6 text-sm">
        New here? <Link href="/signup" className="text-[var(--green)]">Create account</Link>
      </p>
      <p className="badge mt-4 bg-white/6 text-[var(--muted)]">Browser-only preview · fictional profiles</p>
      <PreviewControls />
    </main>
  );
}
