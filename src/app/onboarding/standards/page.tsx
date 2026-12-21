"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { IncomingRequestsFields } from "@/components/IncomingRequestsFields";
import { PreviewControls } from "@/components/PreviewControls";
import { Wordmark } from "@/components/Wordmark";
import { api, ApiError } from "@/lib/client";
import { GENDER_LABELS, GENDERS, type Gender, type MeResponse } from "@/lib/types";

function straightPreset(gender: Gender): Gender[] | null {
  if (gender === "woman") return ["man"];
  if (gender === "man") return ["woman"];
  return null;
}

export default function StandardsPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [preferred, setPreferred] = useState<Gender[]>(["woman", "man", "nonbinary", "other"]);
  const [includeTrans, setIncludeTrans] = useState(true);
  const [incomingLimit, setIncomingLimit] = useState<number | null>(null);
  const [requirePromptReply, setRequirePromptReply] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<MeResponse>("/api/me")
      .then((next) => {
        setMe(next);
        setPreferred(next.preferredGenders);
        setIncludeTrans(next.includeTransProfiles);
        setIncomingLimit(next.maxIncomingRequestsPerHour ?? null);
        setRequirePromptReply(Boolean(next.requirePromptReply));
      })
      .catch(() => router.push("/login"));
  }, [router]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify({
          preferredGenders: preferred,
          minAge: Number(form.get("minAge")),
          maxAge: Number(form.get("maxAge")),
          maxDistanceMi: Number(form.get("maxDistanceMi")),
          includeTransProfiles: includeTrans,
          maxIncomingRequestsPerHour: incomingLimit,
          requirePromptReply,
        }),
      });
      router.push("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your standards.");
    }
  }

  if (!me) return <main className="phone-shell px-6 py-10 muted">Loading…</main>;
  const preset = straightPreset(me.gender);

  return (
    <main className="phone-shell px-6 py-10">
      <Wordmark size="sm" />
      <p className="badge mt-6 bg-white/6 text-[var(--muted)]">Set your standards</p>
      <h1 className="display mt-5 text-4xl">Who you want to meet</h1>
      <p className="muted mt-3 leading-7">
        These preferences stay private. People only appear when both of you are a mutual fit. Nobody is told why they were filtered.
      </p>
      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        {preset ? (
          <button
            className="btn btn-ghost w-full"
            type="button"
            onClick={() => setPreferred(preset)}
          >
            Use opposite-gender preset, then review
          </button>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((gender) => {
            const on = preferred.includes(gender);
            return (
              <button
                key={gender}
                type="button"
                className={`badge ${on ? "bg-[var(--green)] text-[#101110]" : "bg-white/6 text-[var(--muted)]"}`}
                onClick={() =>
                  setPreferred((current) =>
                    current.includes(gender) ? current.filter((item) => item !== gender) : [...current, gender],
                  )
                }
              >
                {GENDER_LABELS[gender]}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <input className="field" name="minAge" type="number" min={18} max={99} defaultValue={me.minAge} />
          <input className="field" name="maxAge" type="number" min={18} max={99} defaultValue={me.maxAge} />
          <input className="field" name="maxDistanceMi" type="number" min={1} max={50} defaultValue={me.maxDistanceMi} />
        </div>
        <p className="muted text-xs">Min age · max age · distance in miles. Adults only.</p>
        <label className="flex items-start gap-3 text-sm leading-6">
          <input
            className="mt-1"
            type="checkbox"
            checked={includeTrans}
            onChange={(event) => setIncludeTrans(event.target.checked)}
          />
          <span>Include transgender profiles in my discovery preferences.</span>
        </label>
        <IncomingRequestsFields
          maxIncomingRequestsPerHour={incomingLimit}
          requirePromptReply={requirePromptReply}
          onLimitChange={setIncomingLimit}
          onPromptReplyChange={setRequirePromptReply}
        />
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <button className="btn btn-green w-full" type="submit">
          Save standards
        </button>
      </form>
      <PreviewControls />
    </main>
  );
}
