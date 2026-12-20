"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ActivityBadge } from "@/components/ActivityBadge";
import { ClosedScreen } from "@/components/ClosedScreen";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { withBasePath } from "@/lib/base-path";
import { api, ApiError } from "@/lib/client";
import type { PublicProfile } from "@/lib/types";
import { useMe } from "../layout";

export default function NearbyPage() {
  const { me } = useMe();
  const [people, setPeople] = useState<PublicProfile[]>([]);
  const [emptyReason, setEmptyReason] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [canUndo, setCanUndo] = useState(false);
  const [intro, setIntro] = useState("");
  const startX = useRef<number | null>(null);

  async function load() {
    if (!me || me.night.phase !== "open" || !me.onDanceFloor) return;
    try {
      const data = await api<{ people: PublicProfile[]; emptyReason: string | null; canUndo: boolean }>("/api/discover");
      setPeople(data.people);
      setEmptyReason(data.emptyReason);
      setCanUndo(data.canUndo);
      setError("");
    } catch (err) {
      setPeople([]);
      setError(err instanceof ApiError ? err.message : "Connection error. Try again.");
      setEmptyReason("connection");
    }
  }

  useEffect(() => {
    const start = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  async function pass(userId: string) {
    await api("/api/passes", { method: "POST", body: JSON.stringify({ userId }) });
    setIntro("");
    await load();
  }

  async function undo() {
    await api("/api/passes/undo", { method: "POST" });
    await load();
  }

  async function sendIntro(userId: string) {
    const conversation = await api<{ id: string }>("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ recipientId: userId, body: intro }),
    });
    window.location.href = withBasePath(`/app/thread/?id=${conversation.id}`);
  }

  if (!me) return <main className="px-6 py-10 muted">Loading…</main>;
  if (me.night.phase === "closed") return <ClosedScreen night={me.night} />;

  const current = people[0];

  return (
    <main className="px-5 py-4">
      <h1 className="display text-3xl">Dance floor</h1>
      <p className="muted mt-1 text-sm">Swipe left to pass. Send a message if you want to meet.</p>
      <p className="badge mt-3 bg-white/6 text-[var(--muted)]">Fictional preview profiles · not real nearby users</p>

      {!me.onDanceFloor ? (
        <div className="card mt-6 p-5">
          <p>Join the dance floor on Home to see who is nearby tonight.</p>
        </div>
      ) : null}

      {error ? (
        <div className="card mt-6 p-5">
          <p className="font-bold">Connection error</p>
          <p className="muted mt-2">{error}</p>
        </div>
      ) : null}

      {emptyReason === "location_denied" || (!me.hasLocation && me.onDanceFloor) ? (
        <div className="card mt-6 p-5">
          <p className="font-bold">Location permission needed</p>
          <p className="muted mt-2">This browser preview can use a coarse location. Distances shown for fictional profiles are demo labels.</p>
        </div>
      ) : null}

      {emptyReason === "nobody" ? (
        <div className="card mt-6 p-5">
          <p className="font-bold">Nobody nearby yet</p>
          <p className="muted mt-2">When someone compatible joins the dance floor, they will appear here.</p>
        </div>
      ) : null}

      {emptyReason === "filters" ? (
        <div className="card mt-6 p-5">
          <p className="font-bold">No one matches right now</p>
          <p className="muted mt-2">People only appear when both of you are a mutual fit. Filter reasons stay private.</p>
        </div>
      ) : null}

      {canUndo ? (
        <button className="btn btn-ghost mt-4 w-full" type="button" onClick={undo}>
          Undo last pass
        </button>
      ) : null}

      {current ? (
          <article
          className="card mt-5 overflow-hidden"
          style={{ touchAction: "pan-y" }}
          onPointerDown={(event) => {
            startX.current = event.clientX;
          }}
          onPointerUp={(event) => {
            if (startX.current == null) return;
            const delta = event.clientX - startX.current;
            startX.current = null;
            if (delta < -70) pass(current.id).catch(() => undefined);
          }}
          onPointerCancel={() => {
            startX.current = null;
          }}
        >
          <Link href={`/app/person/?id=${current.id}`} className="block">
            <div className="h-[34vh] bg-[#171917]">
              {current.photos[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={current.photos[0]} alt="" className="h-full w-full object-cover" />
              ) : null}
            </div>
            <div className="p-3">
              <div className="flex items-center gap-2">
                <p className="display text-2xl">
                  {current.displayName}, {current.age}
                </p>
                <VerifiedBadge verified={current.verified} />
              </div>
              <p className="badge mt-2 bg-white/6 text-[var(--muted)]">Fictional preview profile</p>
              <p className="muted mt-2 text-sm">{current.distanceLabel}</p>
              <div className="mt-2">
                <ActivityBadge label={current.activityLabel} onlineNow={current.onlineNow} />
              </div>
            </div>
          </Link>
          <div className="space-y-3 px-3 pb-3">
            <textarea
              className="field min-h-14"
              maxLength={280}
              placeholder="One text intro. They'll see it in Requests."
              value={intro}
              onChange={(event) => setIntro(event.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <button className="btn btn-ghost" type="button" onClick={() => pass(current.id)}>
                Pass
              </button>
              <button className="btn btn-green whitespace-nowrap px-3 text-sm" type="button" onClick={() => sendIntro(current.id)}>
                Send a message
              </button>
            </div>
          </div>
        </article>
      ) : null}
    </main>
  );
}
