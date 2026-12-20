"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ActivityBadge } from "@/components/ActivityBadge";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { DEMO_PEOPLE, demoPortrait } from "@/lib/demo-data";

type DemoScreen = "closed" | "home" | "nearby" | "profile" | "inbox" | "leave";

export default function DemoPage() {
  const [screen, setScreen] = useState<DemoScreen>("home");
  const [joined, setJoined] = useState(false);
  const person = DEMO_PEOPLE[0];
  const countdown = useMemo(() => "08:14:22", []);

  return (
    <main className="phone-shell pb-10">
      <div className="sticky top-0 z-20 border-b border-[var(--line)] bg-[#101110]/95 px-4 py-3">
        <p className="badge bg-[var(--green)] text-[#101110]">Demo Mode · fictional profiles</p>
        <p className="muted mt-2 text-xs">These people are not real nearby users. Demo data never mixes with live accounts.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["closed", "home", "nearby", "profile", "inbox", "leave"] as DemoScreen[]).map((item) => (
            <button
              key={item}
              className={`badge ${screen === item ? "bg-[var(--green)] text-[#101110]" : "bg-white/6"}`}
              onClick={() => setScreen(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {screen === "closed" ? (
        <section className="px-6 py-10">
          <h1 className="display text-5xl">Doors open at 10.</h1>
          <div className="card mt-8 p-5">
            <p className="muted text-sm">Opens in</p>
            <p className="display mt-2 text-4xl text-[var(--green)]">{countdown}</p>
          </div>
        </section>
      ) : null}

      {screen === "home" ? (
        <section className="px-6 py-8">
          <h1 className="display text-5xl">Meet tonight.</h1>
          <p className="muted mt-4">Your night isn&apos;t over.</p>
          <div className="card mt-8 p-5">
            <p className="display text-3xl">{joined ? "You're on the floor" : "You're hidden"}</p>
            <button className="btn btn-green mt-5 w-full" onClick={() => setJoined((value) => !value)} type="button">
              {joined ? "Leave the dance floor" : "Join the dance floor"}
            </button>
          </div>
        </section>
      ) : null}

      {screen === "nearby" ? (
        <section className="px-5 py-6">
          <h1 className="display text-4xl">Dance floor</h1>
          <p className="muted mt-2">Fictional demo cards. Not live discovery.</p>
          <article className="card mt-5 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={demoPortrait(person.displayName, person.accent)} alt="" className="aspect-[3/4] w-full object-cover" />
            <div className="p-4">
              <div className="flex items-center gap-2">
                <p className="display text-3xl">
                  {person.displayName}, {person.age}
                </p>
                <VerifiedBadge verified />
              </div>
              <p className="muted mt-2 text-sm">{person.distanceLabel}</p>
              <div className="mt-2">
                <ActivityBadge label={person.activityLabel} onlineNow={person.onlineNow} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button className="btn btn-ghost" type="button">
                  Pass
                </button>
                <button className="btn btn-green" type="button" onClick={() => setScreen("inbox")}>
                  Send a message
                </button>
              </div>
            </div>
          </article>
        </section>
      ) : null}

      {screen === "profile" ? (
        <section className="pb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={demoPortrait(person.displayName, person.accent)} alt="" className="aspect-[3/4] w-full object-cover" />
          <div className="mt-3 flex gap-2 px-6">
            {[1, 2, 3, 4, 5].map((slot) => (
              <div key={slot} className="h-16 w-12 overflow-hidden rounded-xl border border-[var(--line)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={demoPortrait(`${person.displayName}${slot}`, person.accent)} alt="" className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
          <div className="px-6 py-5">
            <h1 className="display text-4xl">
              {person.displayName}, {person.age}
            </h1>
            <p className="mt-4">{person.bio}</p>
          </div>
        </section>
      ) : null}

      {screen === "inbox" ? (
        <section className="px-6 py-6">
          <h1 className="display text-4xl">Inbox</h1>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button className="btn btn-green" type="button">
              Requests 1
            </button>
            <button className="btn btn-ghost" type="button">
              Chats
            </button>
          </div>
          <div className="card mt-5 p-4">
            <p className="font-bold">
              {person.displayName}, {person.age}
            </p>
            <p className="muted mt-1 text-sm">Still out?</p>
          </div>
        </section>
      ) : null}

      {screen === "leave" ? (
        <section className="px-6 py-10">
          <div className="card p-5">
            <p className="leading-7">
              Leave the dance floor? Your profile and tonight’s chats will disappear from other people’s view. Your profile will be saved for next time.
            </p>
          </div>
        </section>
      ) : null}

      <div className="px-6 pt-6">
        <Link href="/" className="btn btn-ghost w-full">
          Back to RUUP?
        </Link>
      </div>
    </main>
  );
}
