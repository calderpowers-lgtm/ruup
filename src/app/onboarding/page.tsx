"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { PreviewControls } from "@/components/PreviewControls";
import { Wordmark } from "@/components/Wordmark";
import { api, ApiError } from "@/lib/client";
import { GENDER_LABELS, GENDERS, PROFILE_PROMPTS, type MeResponse, type TransIdentity } from "@/lib/types";

function placeholderSvg(name: string, slot: number) {
  const initial = (name || "R").slice(0, 1).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
    <rect width="800" height="1000" fill="#171917"/>
    <circle cx="400" cy="390" r="150" fill="#39E879" opacity="0.28"/>
    <text x="400" y="430" text-anchor="middle" font-size="160" fill="#F5F3EC" font-family="sans-serif">${initial}</text>
    <text x="400" y="860" text-anchor="middle" font-size="42" fill="#F5F3EC" font-family="sans-serif">Photo ${slot}</text>
  </svg>`;
  return new File([svg], `placeholder-${slot}.svg`, { type: "image/svg+xml" });
}

export default function OnboardingPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [transIdentity, setTransIdentity] = useState<TransIdentity>("undisclosed");
  const [consent, setConsent] = useState(false);
  const [prompt, setPrompt] = useState(PROFILE_PROMPTS[0]);
  const [answer, setAnswer] = useState("");

  async function refresh() {
    const next = await api<MeResponse>("/api/me");
    setMe(next);
    setTransIdentity(next.transgenderIdentity);
    setConsent(next.transFilterConsent);
  }

  useEffect(() => {
    const start = window.setTimeout(() => {
      refresh().catch(() => router.push("/login"));
    }, 0);
    return () => window.clearTimeout(start);
  }, [router]);

  async function uploadSlot(file: File, slot?: number) {
    const upload = new FormData();
    upload.set("photo", file);
    if (slot != null) upload.set("slot", String(slot));
    await api("/api/photos", { method: "POST", body: upload });
    await refresh();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get("displayName") ?? "");
    try {
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName,
          bio: form.get("bio"),
          neighborhood: form.get("neighborhood"),
          gender: form.get("gender"),
          transgenderIdentity: transIdentity,
          transFilterConsent: consent,
          prompts: answer.trim() ? [{ prompt, answer: answer.trim() }] : [],
        }),
      });
      if (!me?.photos.length) {
        await uploadSlot(placeholderSvg(displayName, 1));
      }
      const next = await api<MeResponse>("/api/me");
      if (!next.profileComplete) {
        throw new ApiError(400, "PROFILE_INCOMPLETE", "Add a display name and at least one clear face photo.");
      }
      router.push("/onboarding/verify");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  if (!me) return <main className="phone-shell px-6 py-10 muted">Loading…</main>;

  return (
    <main className="phone-shell px-6 py-10">
      <Wordmark size="sm" />
      <p className="badge mt-6 bg-white/6 text-[var(--muted)]">Set your profile</p>
      <h1 className="display mt-5 text-4xl">How you show up tonight</h1>
      <p className="muted mt-3 leading-7">Five photo slots. At least one clear face photo is required.</p>
      <p className="muted mt-2 text-sm leading-6">
        You must be 18 or older. Chats disappear from RUUP at 7 a.m. Screenshots can still exist outside the app.
      </p>
      <button
        className="btn btn-ghost mt-4 w-full"
        type="button"
        onClick={async () => {
          try {
            await api("/api/photos/starters", { method: "POST" });
            await refresh();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Could not add starter portraits.");
          }
        }}
      >
        Use starter portraits
      </button>
      <div className="mt-6 grid grid-cols-3 gap-2">
        {Array.from({ length: 5 }).map((_, index) => {
          const photo = me.photos[index];
          return (
            <label key={index} className="card relative aspect-[3/4] overflow-hidden">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="muted flex h-full items-center justify-center text-xs">
                  {index === 0 ? "Face photo" : `Photo ${index + 1}`}
                </span>
              )}
              <input
                className="absolute inset-0 cursor-pointer opacity-0"
                type="file"
                accept="image/*"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  try {
                    await uploadSlot(file, index);
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : "Could not upload that photo.");
                  }
                }}
              />
            </label>
          );
        })}
      </div>
      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <input className="field" name="displayName" placeholder="Display name" defaultValue={me.displayName} required />
        <input className="field" name="neighborhood" placeholder="Approximate neighborhood" defaultValue={me.neighborhood ?? ""} maxLength={40} />
        <textarea className="field min-h-24" name="bio" placeholder="Short bio" defaultValue={me.bio} maxLength={180} />
        <select className="field" name="gender" defaultValue={me.gender}>
          {GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {GENDER_LABELS[gender]}
            </option>
          ))}
        </select>
        <div className="card p-4">
          <p className="font-bold">Optional private identity</p>
          <p className="muted mt-2 text-sm leading-6">
            Transgender identity is optional and private. It is used for discovery only if you consent. Prefer not to say is never treated as a confirmed identity.
          </p>
          <select
            className="field mt-3"
            value={transIdentity}
            onChange={(event) => setTransIdentity(event.target.value as TransIdentity)}
          >
            <option value="undisclosed">Prefer not to say</option>
            <option value="yes">Transgender</option>
            <option value="no">Not transgender</option>
          </select>
          <label className="mt-3 flex items-start gap-3 text-sm leading-6">
            <input className="mt-1" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            <span>I consent to using this private identity for discovery filtering.</span>
          </label>
        </div>
        <div className="card p-4">
          <p className="font-bold">Optional prompt</p>
          <p className="muted mt-2 text-sm">Skip this if you want. You can add more later.</p>
          <select className="field mt-3" value={prompt} onChange={(event) => setPrompt(event.target.value)}>
            {PROFILE_PROMPTS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <input
            className="field mt-3"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Your answer"
            maxLength={80}
          />
        </div>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <button className="btn btn-green w-full" disabled={busy} type="submit">
          {busy ? "Saving…" : "Continue to verification"}
        </button>
      </form>
      <PreviewControls />
    </main>
  );
}
