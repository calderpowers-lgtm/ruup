"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClosedScreen } from "@/components/ClosedScreen";
import { api, ApiError } from "@/lib/client";
import type { InboxItem } from "@/lib/types";
import { useMe } from "../layout";

function stamp(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function InboxPage() {
  const { me } = useMe();
  const [tab, setTab] = useState<"requests" | "chats">("requests");
  const [requests, setRequests] = useState<InboxItem[]>([]);
  const [conversations, setConversations] = useState<InboxItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!me || me.night.phase !== "open") return;
    api<{ requests: InboxItem[]; conversations: InboxItem[] }>("/api/inbox")
      .then((data) => {
        setRequests(data.requests);
        setConversations(data.conversations);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load messages."));
  }, [me]);

  if (!me) return <main className="px-6 py-10 muted">Loading…</main>;
  if (me.night.phase === "closed") {
    return (
      <main className="min-h-0 flex-1 overflow-y-auto pb-8">
        <ClosedScreen night={me.night} />
      </main>
    );
  }

  const items = tab === "requests" ? requests : conversations;

  return (
    <main className="px-5 py-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="display text-4xl">Inbox</h1>
        <span className="rounded-full bg-white/6 px-2.5 py-1 text-[11px] font-bold text-[var(--muted)]">
          Resets at 7:00 a.m.
        </span>
      </div>
      {error ? <p className="mt-4 text-sm text-[var(--danger)]">{error}</p> : null}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          className={`btn ${tab === "requests" ? "btn-green" : "btn-ghost"}`}
          type="button"
          onClick={() => setTab("requests")}
        >
          Requests {requests.length ? requests.length : ""}
        </button>
        <button
          className={`btn ${tab === "chats" ? "btn-green" : "btn-ghost"}`}
          type="button"
          onClick={() => setTab("chats")}
        >
          Chats {conversations.reduce((sum, item) => sum + item.unreadCount, 0) || ""}
        </button>
      </div>
      <div className="mt-5 space-y-3">
        {items.length === 0 ? (
          <p className="muted text-sm">{tab === "requests" ? "No requests tonight." : "No chats yet."}</p>
        ) : null}
        {items.map((item) => (
          <Link key={item.id} href={`/app/thread/?id=${item.id}`} className="card flex items-center gap-3 p-3">
            <div className="relative h-14 w-14 shrink-0">
              {item.otherUser.photos[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.otherUser.photos[0]}
                  alt=""
                  className="h-14 w-14 rounded-full object-cover object-top"
                />
              ) : (
                <div className="h-14 w-14 rounded-full bg-white/8" />
              )}
              {item.otherUser.onlineNow ? (
                <span className="absolute right-0 bottom-0 h-3.5 w-3.5 rounded-full border-2 border-[#1e211e] bg-[var(--green)]" />
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate font-bold">
                  {item.otherUser.displayName}, {item.otherUser.age}
                </p>
                <span className="muted shrink-0 text-xs">{stamp(item.lastMessageAt)}</span>
              </div>
              <p className="muted mt-1 line-clamp-1 text-sm">
                {me.privatePreviews ? "New message" : item.lastMessage}
              </p>
              {item.keptPastMorning ? (
                <p className="mt-1 text-xs text-[var(--green)]">Kept past 7 a.m.</p>
              ) : null}
            </div>
            {item.unreadCount > 0 ? <span className="text-[var(--green)]">{item.unreadCount}</span> : null}
          </Link>
        ))}
      </div>
    </main>
  );
}
