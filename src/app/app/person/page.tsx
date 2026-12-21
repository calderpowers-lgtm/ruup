"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { ActivityBadge } from "@/components/ActivityBadge";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { api, ApiError } from "@/lib/client";
import type { ConversationView, PublicProfile } from "@/lib/types";

function PersonView() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const router = useRouter();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [error, setError] = useState("");
  const [intro, setIntro] = useState("");
  const [promptReply, setPromptReply] = useState("");
  const [photoIndex, setPhotoIndex] = useState(0);

  useEffect(() => {
    if (!id) return;
    api<PublicProfile>(`/api/profiles/${id}`)
      .then(setProfile)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Profile unavailable."));
  }, [id]);

  async function sendIntro(event: FormEvent) {
    event.preventDefault();
    try {
      const conversation = await api<ConversationView>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ recipientId: id, body: intro, promptReply }),
      });
      router.push(`/app/thread/?id=${conversation.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send that intro.");
    }
  }

  if (!profile) {
    return (
      <main className="px-6 py-10">
        <p className="muted">{error || "Loading profile…"}</p>
      </main>
    );
  }

  const photos = profile.photos.length ? profile.photos : [""];

  return (
    <main className="pb-8">
      <div className="h-[42vh] bg-[#171917]">
        {photos[photoIndex] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photos[photoIndex]} alt="" className="h-full w-full object-cover object-top" />
        ) : null}
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto px-6">
        {Array.from({ length: 5 }).map((_, index) => (
          <button
            key={index}
            className={`h-16 w-12 overflow-hidden rounded-xl border ${photoIndex === index ? "border-[var(--green)]" : "border-[var(--line)]"}`}
            type="button"
            onClick={() => setPhotoIndex(index)}
          >
            {profile.photos[index] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.photos[index]} alt="" className="h-full w-full object-cover object-top" />
            ) : (
              <span className="muted flex h-full items-center justify-center text-[10px]">{index + 1}</span>
            )}
          </button>
        ))}
      </div>
      <div className="px-6 py-5">
        <div className="flex items-center gap-2">
          <h1 className="display text-4xl">
            {profile.displayName}, {profile.age}
          </h1>
          <VerifiedBadge verified={profile.verified} />
        </div>
        {profile.tonightVibe ? (
          <p className="badge mt-3 bg-white/6 text-[var(--text)]">{profile.tonightVibe}</p>
        ) : null}
        <p className="muted mt-2">
          {[profile.neighborhood, profile.distanceLabel].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-2">
          <ActivityBadge label={profile.activityLabel} onlineNow={profile.onlineNow} />
        </div>
        <p className="mt-4 leading-7">{profile.bio || "On the dance floor tonight."}</p>
        {profile.prompts?.length ? (
          <div className="mt-5 space-y-3">
            {profile.prompts.map((item) => (
              <div key={item.prompt} className="card p-4">
                <p className="muted text-xs uppercase tracking-wide">{item.prompt}</p>
                <p className="mt-2">{item.answer}</p>
              </div>
            ))}
          </div>
        ) : null}
        <form className="mt-6 space-y-3" onSubmit={sendIntro}>
          {profile.requirePromptReply && profile.prompts.length ? (
            <div className="space-y-2">
              <p className="text-sm font-bold">Reply to a prompt</p>
              {profile.prompts.map((item) => (
                <button
                  key={item.prompt}
                  className={`block w-full rounded-2xl border px-3 py-2 text-left text-sm ${
                    promptReply === item.prompt ? "border-[var(--green)] bg-[rgba(57,232,121,0.12)]" : "border-[var(--line)]"
                  }`}
                  type="button"
                  onClick={() => setPromptReply(item.prompt)}
                >
                  {item.prompt}
                </button>
              ))}
            </div>
          ) : null}
          <textarea
            className="field min-h-24"
            maxLength={280}
            placeholder="One text intro. They'll see it in Requests."
            value={intro}
            onChange={(event) => setIntro(event.target.value)}
          />
          <button
            className="btn btn-green w-full"
            disabled={!intro.trim() || Boolean(profile.requirePromptReply && profile.prompts.length && !promptReply)}
            type="submit"
          >
            Send a message
          </button>
        </form>
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
        <div className="mt-4 grid grid-cols-3 gap-3">
          <button
            className="btn btn-ghost"
            type="button"
            onClick={async () => {
              await api("/api/passes", { method: "POST", body: JSON.stringify({ userId: profile.id }) });
              router.push("/app/nearby/");
            }}
          >
            Pass
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => router.push(`/app/safety/?userId=${profile.id}`)}
          >
            Report
          </button>
          <button
            className="btn btn-danger"
            type="button"
            onClick={async () => {
              await api("/api/block", { method: "POST", body: JSON.stringify({ userId: profile.id }) });
              router.push("/app/nearby/");
            }}
          >
            Block
          </button>
        </div>
      </div>
    </main>
  );
}

export default function PersonPage() {
  return (
    <Suspense fallback={<main className="px-6 py-10 muted">Loading profile…</main>}>
      <PersonView />
    </Suspense>
  );
}
