"use client";

import Link from "next/link";
import { useState } from "react";
import { ClosedScreen } from "@/components/ClosedScreen";
import { LeaveDanceFloor } from "@/components/LeaveDanceFloor";
import { TonightVibePicker } from "@/components/TonightVibePicker";
import { api, ApiError, browserTimeZone } from "@/lib/client";
import type { TonightVibe } from "@/lib/types";
import { useMe } from "./layout";

export default function NightHomePage() {
  const { me, refresh } = useMe();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [vibeOpen, setVibeOpen] = useState(false);
  const [vibe, setVibe] = useState<TonightVibe | null>(null);
  const [note, setNote] = useState("");

  if (!me) return <main className="px-6 py-10 muted">Loading tonight…</main>;
  const current = me;
  if (current.night.phase === "closed") {
    return (
      <main className="min-h-0 flex-1 overflow-y-auto pb-4">
        <ClosedScreen night={current.night} />
        <div className="space-y-2 px-6 pb-3">
          <Link href="/onboarding" className="btn btn-ghost btn-compact w-full">
            Edit profile
          </Link>
          <Link href="/onboarding/verify" className="btn btn-ghost btn-compact w-full">
            Verification
          </Link>
          <Link href="/onboarding/standards" className="btn btn-ghost btn-compact w-full">
            Set your standards
          </Link>
          <Link href="/app/settings" className="btn btn-ghost btn-compact w-full">
            Account and safety
          </Link>
        </div>
      </main>
    );
  }

  async function shareLocation() {
    setError("");
    if (!navigator.geolocation) {
      setError("Location is unavailable on this device.");
      return false;
    }
    return new Promise<boolean>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          await api("/api/location", {
            method: "POST",
            body: JSON.stringify({
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              timeZone: browserTimeZone(),
            }),
          });
          await refresh();
          resolve(true);
        },
        () => {
          setError("Location permission denied. Nearby discovery needs a coarse location.");
          resolve(false);
        },
        { enableHighAccuracy: false, timeout: 10000 },
      );
    });
  }

  async function join() {
    setBusy(true);
    setError("");
    try {
      if (!current.hasLocation) {
        await shareLocation();
      }
      await api("/api/dance/join", {
        method: "POST",
        body: JSON.stringify({ tonightVibe: vibe ?? current.tonightVibe, tonightNote: note || current.tonightNote }),
      });
      setVibeOpen(false);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not join the dance floor.");
    } finally {
      setBusy(false);
    }
  }

  async function saveVibe() {
    try {
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ tonightVibe: vibe, tonightNote: note }),
      });
      setVibeOpen(false);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save tonight's vibe.");
    }
  }

  return (
    <main className="fade-up px-6 py-8">
      <p className="badge bg-[rgba(57,232,121,0.12)] text-[var(--green)]">Tonight · {current.night.sessionId}</p>
      <h1 className="display mt-5 text-5xl leading-none">Meet tonight.</h1>
      <p className="muted mt-4 leading-7">
        Opening the app does not make you visible. Join the dance floor when you are ready.
      </p>
      <p className="mt-3 text-sm text-[var(--green)]">{current.nearbyOnline ?? 0} online nearby</p>
      <button
        className="mt-3 text-left text-sm"
        type="button"
        onClick={() => {
          setVibe(current.tonightVibe ?? null);
          setNote(current.tonightNote ?? "");
          setVibeOpen(true);
        }}
      >
        Tonight&apos;s vibe · {current.tonightVibe || "Pick one"}
      </button>
      <div className="card mt-8 p-5">
        <p className="text-sm muted">Dance floor</p>
        <p className="display mt-2 text-3xl">{current.onDanceFloor ? "You're on the floor" : "You're hidden"}</p>
        <p className="muted mt-2 text-sm leading-6">
          {current.onDanceFloor
            ? "You stay discoverable for tonight even if you close the app. Closing the app is not the same as leaving."
            : "Join after your profile, verification, and standards are ready."}
        </p>
        {!current.verified ? (
          <Link href="/onboarding/verify" className="btn btn-green mt-5 w-full">
            Finish verification
          </Link>
        ) : !current.preferencesComplete ? (
          <Link href="/onboarding/standards" className="btn btn-green mt-5 w-full">
            Set your standards
          </Link>
        ) : current.onDanceFloor ? (
          <div className="mt-5">
            <LeaveDanceFloor onLeft={refresh} />
          </div>
        ) : (
          <button
            className="btn btn-green mt-5 w-full"
            disabled={busy || !current.canJoinDanceFloor}
            onClick={() => {
              setVibe(current.tonightVibe ?? "Still out");
              setNote(current.tonightNote ?? "");
              setVibeOpen(true);
            }}
            type="button"
          >
            {busy ? "Joining…" : "Join the dance floor"}
          </button>
        )}
        {!current.hasLocation ? (
          <button className="btn btn-ghost mt-3 w-full" onClick={() => shareLocation()} type="button">
            Share coarse location
          </button>
        ) : null}
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
      </div>
      {current.onDanceFloor ? (
        <Link href="/app/nearby" className="btn btn-green mt-4 w-full">
          Browse nearby
        </Link>
      ) : null}
      <p className="muted mt-6 text-sm">Closes at 7:00 a.m. local time. New night. Fresh start.</p>
      {vibeOpen ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55" onClick={() => setVibeOpen(false)}>
          <div
            className="w-full max-w-[430px] rounded-t-[28px] bg-[#171917] px-5 pt-4 pb-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
            <TonightVibePicker vibe={vibe} note={note} onVibeChange={setVibe} onNoteChange={setNote} />
            <button
              className="btn btn-green mt-4 w-full"
              type="button"
              disabled={busy}
              onClick={() => (current.onDanceFloor ? saveVibe() : join())}
            >
              {current.onDanceFloor ? "Save vibe" : busy ? "Joining…" : "Join with this vibe"}
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
