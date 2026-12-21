"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { IncomingRequestsFields } from "@/components/IncomingRequestsFields";
import { TonightVibePicker } from "@/components/TonightVibePicker";
import { api, ApiError } from "@/lib/client";
import { enableNotifications } from "@/lib/notifications";
import { GENDER_LABELS, GENDERS, NEIGHBORHOODS, type Gender, type TonightVibe, type TransIdentity } from "@/lib/types";
import { useMe } from "../layout";

export default function SettingsPage() {
  const { me, refresh } = useMe();
  const router = useRouter();
  const [preferred, setPreferred] = useState<Gender[]>([]);
  const [includeTrans, setIncludeTrans] = useState(true);
  const [transIdentity, setTransIdentity] = useState<TransIdentity>("undisclosed");
  const [consent, setConsent] = useState(false);
  const [incomingLimit, setIncomingLimit] = useState<number | null>(null);
  const [requirePromptReply, setRequirePromptReply] = useState(false);
  const [vibe, setVibe] = useState<TonightVibe | null>(null);
  const [note, setNote] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [notifyOn, setNotifyOn] = useState(false);
  const [notifyTip, setNotifyTip] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!me) return;
    const start = window.setTimeout(() => {
      setPreferred(me.preferredGenders);
      setIncludeTrans(me.includeTransProfiles);
      setTransIdentity(me.transgenderIdentity);
      setConsent(me.transFilterConsent);
      setIncomingLimit(me.maxIncomingRequestsPerHour ?? null);
      setRequirePromptReply(Boolean(me.requirePromptReply));
      setVibe(me.tonightVibe ?? null);
      setNote(me.tonightNote ?? "");
      setNeighborhood(me.neighborhood ?? "");
      setNotifyOn(Boolean(me.notifyEnabled));
    }, 0);
    return () => window.clearTimeout(start);
  }, [me]);

  if (!me) return <main className="px-6 py-10 muted">Loading…</main>;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: form.get("displayName"),
          bio: form.get("bio"),
          gender: form.get("gender"),
          transgenderIdentity: transIdentity,
          transFilterConsent: consent,
          notifyEnabled: notifyOn,
          privatePreviews: form.get("privatePreviews") === "on",
          neighborhood,
          tonightVibe: vibe,
          tonightNote: note,
        }),
      });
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
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save settings.");
    }
  }

  return (
    <main className="px-6 py-6">
      <h1 className="display text-4xl">You</h1>
      <p className="muted mt-2">
        Age {me.age} · {me.verified ? "Verified" : `Verification ${me.verificationStatus}`} · profile stays after 7 a.m.
      </p>
      <p className="muted mt-2 text-sm leading-6">
        Requests and chats disappear from RUUP at 7 a.m. Screenshots can still exist outside the app.
      </p>
      <form className="mt-6 space-y-4" onSubmit={save}>
        <input className="field" name="displayName" defaultValue={me.displayName} />
        <textarea className="field min-h-24" name="bio" defaultValue={me.bio} maxLength={180} />
        <label className="block">
          <span className="muted mb-2 block text-sm">Approximate neighborhood</span>
          <select className="field" value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)}>
            <option value="">Choose a neighborhood</option>
            {NEIGHBORHOODS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <TonightVibePicker vibe={vibe} note={note} onVibeChange={setVibe} onNoteChange={setNote} />
        <select className="field" name="gender" defaultValue={me.gender}>
          {GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {GENDER_LABELS[gender]}
            </option>
          ))}
        </select>
        <select
          className="field"
          value={transIdentity}
          onChange={(event) => setTransIdentity(event.target.value as TransIdentity)}
        >
          <option value="undisclosed">Prefer not to say</option>
          <option value="yes">Transgender</option>
          <option value="no">Not transgender</option>
        </select>
        <label className="flex items-start gap-3 text-sm leading-6">
          <input className="mt-1" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          <span>Use my private identity for discovery filtering.</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((gender) => (
            <button
              key={gender}
              type="button"
              className={`badge ${preferred.includes(gender) ? "bg-[var(--green)] text-[#101110]" : "bg-white/6"}`}
              onClick={() =>
                setPreferred((current) =>
                  current.includes(gender) ? current.filter((item) => item !== gender) : [...current, gender],
                )
              }
            >
              {GENDER_LABELS[gender]}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <input className="field" name="minAge" type="number" defaultValue={me.minAge} />
          <input className="field" name="maxAge" type="number" defaultValue={me.maxAge} />
          <input className="field" name="maxDistanceMi" type="number" defaultValue={me.maxDistanceMi} />
        </div>
        <label className="flex items-start gap-3 text-sm leading-6">
          <input
            className="mt-1"
            type="checkbox"
            checked={includeTrans}
            onChange={(event) => setIncludeTrans(event.target.checked)}
          />
          <span>Include transgender profiles in discovery.</span>
        </label>
        <IncomingRequestsFields
          maxIncomingRequestsPerHour={incomingLimit}
          requirePromptReply={requirePromptReply}
          onLimitChange={setIncomingLimit}
          onPromptReplyChange={setRequirePromptReply}
        />
        <label className="flex items-center gap-3 text-sm">
          <input
            name="notifyEnabled"
            type="checkbox"
            checked={notifyOn}
            onChange={async (event) => {
              if (!event.target.checked) {
                setNotifyOn(false);
                setNotifyTip("");
                return;
              }
              const result = await enableNotifications();
              setNotifyOn(result.enabled);
              setNotifyTip(result.enabled ? "" : result.message);
            }}
          />
          Notifications
        </label>
        {notifyTip ? <p className="muted text-xs leading-5">{notifyTip}</p> : null}
        <label className="flex items-center gap-3 text-sm">
          <input name="privatePreviews" type="checkbox" defaultChecked={me.privatePreviews} />
          Private previews (hide message text)
        </label>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <button className="btn btn-green w-full" type="submit">
          Save changes
        </button>
      </form>
      <div className="mt-6 space-y-3">
        <Link href="/onboarding" className="btn btn-ghost w-full">
          Edit photos and prompts
        </Link>
        <Link href="/onboarding/verify" className="btn btn-ghost w-full">
          Verification
        </Link>
        <Link href="/onboarding/standards" className="btn btn-ghost w-full">
          Set your standards
        </Link>
        <Link href="/app/safety" className="btn btn-ghost w-full">
          Safety, blocks, and reports
        </Link>
        <button
          className="btn btn-ghost w-full"
          type="button"
          onClick={async () => {
            await api("/api/auth/logout", { method: "POST" });
            router.push("/");
          }}
        >
          Sign out
        </button>
        <button
          className="btn btn-danger w-full"
          type="button"
          onClick={async () => {
            await api("/api/account", { method: "DELETE" });
            router.push("/");
          }}
        >
          Delete account
        </button>
      </div>
    </main>
  );
}
