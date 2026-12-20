"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ActivityBadge } from "@/components/ActivityBadge";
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
  if (me.night.phase === "closed") return <ClosedScreen night={me.night} />;

  const items = tab === "requests" ? requests : conversations;

  return (
    <main className="px-6 py-6">
      <h1 className="display text-4xl">Inbox</h1>
      <p className="muted mt-2">Requests and chats disappear from the app at 7 a.m. Screenshots can still exist outside RUUP?</p>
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
          <Link key={item.id} href={`/app/thread/?id=${item.id}`} className="card block p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold">
                {item.otherUser.displayName}, {item.otherUser.age}
              </p>
              <span className="muted text-xs">{stamp(item.lastMessageAt)}</span>
            </div>
            {item.otherUser.fictional ? (
              <p className="badge mt-2 bg-white/6 text-[var(--muted)]">Fictional preview profile</p>
            ) : null}
            <p className="muted mt-1 line-clamp-2 text-sm">
              {me.privatePreviews ? "New message" : item.lastMessage}
            </p>
            <div className="mt-2 flex items-center justify-between">
              <ActivityBadge label={item.otherUser.activityLabel} onlineNow={item.otherUser.onlineNow} />
              {item.unreadCount > 0 ? <span className="text-[var(--green)]">{item.unreadCount}</span> : null}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
