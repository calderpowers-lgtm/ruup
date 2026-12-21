"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ClosedScreen } from "@/components/ClosedScreen";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { withBasePath } from "@/lib/base-path";
import { api, ApiError } from "@/lib/client";
import { introStarters } from "@/lib/starters";
import { TONIGHT_VIBES, type PublicProfile } from "@/lib/types";
import { useMe } from "../layout";

const FILTERS = ["All", ...TONIGHT_VIBES] as const;
type VibeFilter = (typeof FILTERS)[number];

function compactActivity(person: PublicProfile) {
  if (person.onlineNow) return "Online now";
  return (person.activityLabel || "Active earlier tonight").replace("minutes ago", "min ago");
}

export default function NearbyPage() {
  const { me } = useMe();
  const [people, setPeople] = useState<PublicProfile[]>([]);
  const [emptyReason, setEmptyReason] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [intro, setIntro] = useState("");
  const [promptReply, setPromptReply] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [undoOpen, setUndoOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [vibeFilter, setVibeFilter] = useState<VibeFilter>("All");
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const [animating, setAnimating] = useState(false);
  const undoTimer = useRef<number | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const gesture = useRef({
    active: false,
    startX: 0,
    startY: 0,
    dx: 0,
    dy: 0,
    axis: "" as "" | "x" | "y",
  });
  const passing = useRef(false);

  const visiblePeople = useMemo(() => {
    if (vibeFilter === "All") return people;
    return people.filter((person) => person.tonightVibe === vibeFilter);
  }, [people, vibeFilter]);

  async function load() {
    if (!me || me.night.phase !== "open" || !me.onDanceFloor) return;
    try {
      const data = await api<{ people: PublicProfile[]; emptyReason: string | null; canUndo: boolean }>("/api/discover");
      setPeople(data.people);
      setEmptyReason(data.emptyReason);
      setPhotoIndex(0);
      setSheetOpen(false);
      setShift({ x: 0, y: 0 });
      setAnimating(false);
      passing.current = false;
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
    return () => {
      window.clearTimeout(start);
      if (undoTimer.current != null) window.clearTimeout(undoTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  function showUndoToast() {
    setUndoOpen(true);
    if (undoTimer.current != null) window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndoOpen(false), 4200);
  }

  async function pass(userId: string) {
    if (passing.current) return;
    passing.current = true;
    await api("/api/passes", { method: "POST", body: JSON.stringify({ userId }) });
    setIntro("");
    setPromptReply("");
    setComposerOpen(false);
    await load();
    showUndoToast();
  }

  function flyOffAndPass(userId: string) {
    setAnimating(true);
    setShift({ x: -460, y: shift.y });
    window.setTimeout(() => {
      void pass(userId);
    }, 220);
  }

  async function undo() {
    await api("/api/passes/undo", { method: "POST" });
    setUndoOpen(false);
    await load();
  }

  async function sendIntro(event: FormEvent, userId: string) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      const conversation = await api<{ id: string }>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ recipientId: userId, body: intro, promptReply }),
      });
      window.location.href = withBasePath(`/app/thread/?id=${conversation.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send that intro.");
      setSending(false);
    }
  }

  function cyclePhoto(direction: -1 | 1, photos: string[]) {
    if (!photos.length) return;
    setPhotoIndex((current) => (current + direction + photos.length) % photos.length);
  }

  if (!me) return <main className="px-6 py-10 muted">Loading…</main>;
  if (me.night.phase === "closed") {
    return (
      <main className="min-h-0 flex-1 overflow-y-auto pb-8">
        <ClosedScreen night={me.night} />
      </main>
    );
  }

  const current = visiblePeople[0];
  const needsPrompt = Boolean(current?.requirePromptReply && (current.prompts?.length ?? 0) > 0);
  const photos = current?.photos.filter(Boolean) ?? [];
  const activePhoto = photos[photoIndex] ?? photos[0];
  const starters = current ? introStarters(current.tonightVibe, current.neighborhood) : [];
  const passStrength = Math.min(1, Math.max(0, -shift.x / 90));
  const rotation = Math.max(-10, Math.min(0, shift.x / 18));

  return (
    <main className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      {!me.onDanceFloor ? (
        <div className="card mx-4 mt-4 p-5">
          <p>Join the dance floor on Home to see who is nearby tonight.</p>
        </div>
      ) : null}

      {me.onDanceFloor ? (
        <div className="shrink-0 px-3 pb-1.5">
          <p className="text-[11px] text-[var(--green)]">{me.nearbyOnline ?? 0} online nearby</p>
          <div className="no-scrollbar filter-scroll mt-1 flex gap-1 overflow-x-auto pr-6">
            {FILTERS.map((item) => {
              const on = vibeFilter === item;
              return (
                <button
                  key={item}
                  className={`badge shrink-0 px-2 py-1 text-[10px] ${on ? "bg-[var(--green)] text-[#101110]" : "bg-white/6 text-[var(--muted)]"}`}
                  type="button"
                  onClick={() => {
                    setVibeFilter(item);
                    setPhotoIndex(0);
                    setShift({ x: 0, y: 0 });
                  }}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {error && !composerOpen ? (
        <div className="card mx-4 mt-4 p-5">
          <p className="font-bold">Connection error</p>
          <p className="muted mt-2">{error}</p>
        </div>
      ) : null}

      {emptyReason === "location_denied" || (!me.hasLocation && me.onDanceFloor) ? (
        <div className="card mx-4 mt-4 p-5">
          <p className="font-bold">Location permission needed</p>
          <p className="muted mt-2">This browser preview can use a coarse location. Distances shown are demo labels.</p>
        </div>
      ) : null}

      {emptyReason === "nobody" ? (
        <div className="card mx-4 mt-4 p-5">
          <p className="font-bold">Nobody nearby yet</p>
          <p className="muted mt-2">When someone compatible joins the dance floor, they will appear here.</p>
        </div>
      ) : null}

      {emptyReason === "filters" ? (
        <div className="card mx-4 mt-4 p-5">
          <p className="font-bold">No one matches right now</p>
          <p className="muted mt-2">People only appear when both of you are a mutual fit. Filter reasons stay private.</p>
        </div>
      ) : null}

      {me.onDanceFloor && people.length > 0 && !current ? (
        <div className="card mx-4 mt-4 p-5">
          <p className="font-bold">No one with that vibe right now</p>
          <button className="btn btn-green mt-4 w-full" type="button" onClick={() => setVibeFilter("All")}>
            Show all vibes
          </button>
        </div>
      ) : null}

      {current ? (
        <article
          ref={cardRef}
          className="relative min-h-0 flex-1 overflow-hidden bg-[#171917]"
          style={{
            touchAction: "none",
            transform: `translate3d(${shift.x}px, ${shift.y}px, 0) rotate(${rotation}deg)`,
            transition: animating ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)" : "none",
          }}
          onPointerDown={(event) => {
            if ((event.target as HTMLElement).closest("button")) return;
            gesture.current = {
              active: true,
              startX: event.clientX,
              startY: event.clientY,
              dx: 0,
              dy: 0,
              axis: "",
            };
            setAnimating(false);
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!gesture.current.active) return;
            const dx = event.clientX - gesture.current.startX;
            const dy = event.clientY - gesture.current.startY;
            gesture.current.dx = dx;
            gesture.current.dy = dy;
            if (!gesture.current.axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
              gesture.current.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
            }
            if (gesture.current.axis === "x") setShift({ x: Math.min(24, dx), y: 0 });
            if (gesture.current.axis === "y" && dy < 0) setShift({ x: 0, y: Math.max(-72, dy) });
          }}
          onPointerUp={(event) => {
            if (!gesture.current.active) return;
            const { dx, dy, axis } = gesture.current;
            gesture.current.active = false;
            if ((event.target as HTMLElement).closest("button")) {
              setAnimating(true);
              setShift({ x: 0, y: 0 });
              return;
            }
            if (axis === "x" && dx <= -90) {
              flyOffAndPass(current.id);
              return;
            }
            if (axis === "y" && dy <= -60) {
              setAnimating(true);
              setShift({ x: 0, y: 0 });
              setSheetOpen(true);
              return;
            }
            if (axis) {
              setAnimating(true);
              setShift({ x: 0, y: 0 });
              return;
            }
            const bounds = cardRef.current?.getBoundingClientRect();
            if (!bounds) return;
            const ratio = (event.clientX - bounds.left) / bounds.width;
            if (ratio <= 0.35) cyclePhoto(-1, photos);
            else if (ratio >= 0.65) cyclePhoto(1, photos);
          }}
          onPointerCancel={() => {
            gesture.current.active = false;
            setAnimating(true);
            setShift({ x: 0, y: 0 });
          }}
        >
          {activePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={activePhoto} alt="" className="absolute inset-0 h-full w-full object-cover object-top" draggable={false} />
          ) : null}
          <div
            className="pointer-events-none absolute top-16 left-4 z-20 rounded-xl border-2 border-white px-3 py-1 text-lg font-black tracking-wide text-white"
            style={{ opacity: passStrength }}
          >
            PASS
          </div>
          <div className="absolute inset-x-3 top-2 z-10 flex gap-1">
            {photos.map((photo, index) => (
              <span
                key={`${photo}-${index}`}
                className={`h-1 flex-1 rounded-full ${index === photoIndex ? "bg-white" : "bg-white/35"}`}
              />
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/78 to-transparent px-4 pt-20 pb-3">
            <div className="pointer-events-auto">
              <div className="flex items-center gap-2">
                <p className="display text-[1.7rem] leading-none">
                  {current.displayName}, {current.age}
                </p>
                <VerifiedBadge verified={current.verified} compact />
              </div>
              {current.tonightVibe ? (
                <p className="mt-1.5 inline-flex rounded-full bg-white/12 px-2.5 py-1 text-xs font-bold text-white">
                  {current.tonightVibe}
                </p>
              ) : null}
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm text-white/86">
                {current.neighborhood ? <span>{current.neighborhood}</span> : null}
                {current.neighborhood ? <span>·</span> : null}
                <span>{current.distanceLabel}</span>
                <span>·</span>
                <span className={`inline-flex items-center gap-1.5 ${current.onlineNow ? "text-[var(--green)]" : "text-white/70"}`}>
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${current.onlineNow ? "bg-[var(--green)]" : "bg-white/50"}`}
                    aria-hidden="true"
                  />
                  {compactActivity(current)}
                </span>
              </p>
              <button className="mt-1.5 block w-full text-left" type="button" onClick={() => setSheetOpen(true)}>
                <span className="line-clamp-1 text-sm text-white/82">{current.bio || "On the dance floor tonight."}</span>
              </button>
              <button
                className="mt-1.5 rounded-full bg-white/12 px-2.5 py-1 text-xs font-bold"
                type="button"
                onClick={() => setSheetOpen(true)}
              >
                Prompts
              </button>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                <button className="btn btn-ghost min-h-11 bg-black/35" type="button" onClick={() => pass(current.id)}>
                  Pass
                </button>
                <button
                  className="btn btn-green min-h-11"
                  type="button"
                  onClick={() => {
                    setComposerOpen(true);
                    setError("");
                  }}
                >
                  Message
                </button>
              </div>
            </div>
          </div>
        </article>
      ) : null}

      {undoOpen ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center px-4">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-[#1e211e] px-4 py-2 shadow-lg">
            <p className="text-sm">Passed</p>
            <button className="text-sm font-bold text-[var(--green)]" type="button" onClick={() => undo()}>
              Undo
            </button>
          </div>
        </div>
      ) : null}

      {sheetOpen && current ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55" onClick={() => setSheetOpen(false)}>
          <div
            className="max-h-[82dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-[#171917] px-5 pt-4 pb-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
            <div className="flex items-center gap-2">
              <p className="display text-3xl">
                {current.displayName}, {current.age}
              </p>
              <VerifiedBadge verified={current.verified} compact />
            </div>
            {current.tonightVibe ? (
              <p className="mt-3 inline-flex rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold">{current.tonightVibe}</p>
            ) : null}
            {current.tonightNote ? <p className="muted mt-2 text-sm">{current.tonightNote}</p> : null}
            <p className="mt-3 text-sm">
              {[current.neighborhood, current.distanceLabel, compactActivity(current)].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-4 leading-7">{current.bio || "On the dance floor tonight."}</p>
            {current.prompts?.length ? (
              <div className="mt-4 space-y-3">
                {current.prompts.map((item) => (
                  <div key={item.prompt} className="card p-4">
                    <p className="muted text-xs uppercase tracking-wide">{item.prompt}</p>
                    <p className="mt-2">{item.answer}</p>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="mt-4 flex gap-2 overflow-x-auto">
              {photos.map((photo, index) => (
                <button
                  key={`${photo}-${index}`}
                  className={`h-20 w-16 shrink-0 overflow-hidden rounded-xl border ${index === photoIndex ? "border-[var(--green)]" : "border-[var(--line)]"}`}
                  type="button"
                  onClick={() => setPhotoIndex(index)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo} alt="" className="h-full w-full object-cover object-top" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {composerOpen && current ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55" onClick={() => setComposerOpen(false)}>
          <form
            className="w-full max-w-[430px] rounded-t-[28px] bg-[#171917] px-5 pt-4 pb-6"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => sendIntro(event, current.id)}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
            <p className="display text-2xl">Message {current.displayName}</p>
            <p className="muted mt-1 text-sm">One text intro. They will see it in Requests.</p>
            {needsPrompt ? (
              <div className="mt-4 space-y-2">
                <p className="text-sm font-bold">Reply to a prompt</p>
                {current.prompts.map((item) => (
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
            <div className="mt-3 flex flex-wrap gap-2">
              {starters.map((starter) => (
                <button
                  key={starter}
                  className="rounded-full bg-white/8 px-3 py-1.5 text-left text-xs text-white/86"
                  type="button"
                  onClick={() => setIntro(starter)}
                >
                  {starter}
                </button>
              ))}
            </div>
            <textarea
              className="field mt-3 min-h-24"
              maxLength={280}
              placeholder={needsPrompt ? "Write your reply." : "One text intro. They'll see it in Requests."}
              value={intro}
              onChange={(event) => setIntro(event.target.value)}
            />
            {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
            <button
              className="btn btn-green mt-3 w-full"
              disabled={sending || !intro.trim() || (needsPrompt && !promptReply)}
              type="submit"
            >
              {sending ? "Sending…" : "Send"}
            </button>
          </form>
        </div>
      ) : null}
    </main>
  );
}
