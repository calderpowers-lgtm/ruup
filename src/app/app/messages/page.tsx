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
  const chatUnread = conversations.reduce((sum, item) => sum + item.unreadCount, 0);

  return (
    <main className="px-5 pt-3 pb-4">
      <div className="flex items-end justify-between gap-3">
        <h1 className="display text-[2rem] leading-none">Inbox</h1>
        <span className="pb-0.5 text-[11px] text-white/40">Resets at 7:00 a.m.</span>
      </div>
      {error ? <p className="mt-4 text-sm text-[var(--danger)]">{error}</p> : null}
      <div className="mt-4 grid grid-cols-2 rounded-full bg-white/[0.06] p-1">
        <button
          className={`rounded-full py-2 text-sm font-medium ${tab === "requests" ? "bg-white/[0.1] text-white" : "text-white/50"}`}
          type="button"
          onClick={() => setTab("requests")}
        >
          Requests{requests.length ? ` ${requests.length}` : ""}
        </button>
        <button
          className={`rounded-full py-2 text-sm font-medium ${tab === "chats" ? "bg-white/[0.1] text-white" : "text-white/50"}`}
          type="button"
          onClick={() => setTab("chats")}
        >
          Chats{chatUnread ? ` ${chatUnread}` : ""}
        </button>
      </div>
      <div className="mt-2">
        {items.length === 0 ? (
          <p className="mt-6 text-sm text-white/45">{tab === "requests" ? "No requests tonight." : "No chats yet."}</p>
        ) : null}
        {items.map((item) => (
          <Link key={item.id} href={`/app/thread/?id=${item.id}`} className="flex items-center gap-3 border-b border-white/[0.06] py-3">
            <div className="relative h-12 w-12 shrink-0">
              {item.otherUser.photos[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.otherUser.photos[0]} alt="" className="h-12 w-12 rounded-full object-cover object-top" />
              ) : (
                <div className="h-12 w-12 rounded-full bg-white/8" />
              )}
              {item.otherUser.onlineNow ? (
                <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-[#0B0C0B] bg-[var(--green)]" />
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-[15px] font-semibold tracking-[-0.02em]">
                  {item.otherUser.displayName}, {item.otherUser.age}
                </p>
                <span className="shrink-0 text-[11px] tabular-nums text-white/40">{stamp(item.lastMessageAt)}</span>
              </div>
              <p className="mt-0.5 line-clamp-1 text-sm text-white/50">
                {me.privatePreviews ? "New message" : item.lastMessage}
              </p>
              {item.keptPastMorning ? <p className="mt-0.5 text-xs text-[var(--green)]">Kept past 7 a.m.</p> : null}
            </div>
            {item.unreadCount > 0 ? <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--green)]" /> : null}
          </Link>
        ))}
      </div>
    </main>
  );
}
