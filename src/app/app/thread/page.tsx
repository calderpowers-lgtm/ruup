"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useRef, useState } from "react";
import { IconArrowUp, IconBookmark, IconChevronLeft, IconPin, IconShield, IconVideo } from "@/components/Icons";
import { ShareNightSheet } from "@/components/ShareNightSheet";
import { SpotInviteCard } from "@/components/SpotInviteCard";
import { SpotSheet } from "@/components/SpotSheet";
import { VibeCheckModal } from "@/components/VibeCheckModal";
import { api, ApiError } from "@/lib/client";
import type { ConversationView } from "@/lib/types";
import type { SpotTime } from "@/lib/spots";

function ThreadView() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const router = useRouter();
  const [conversation, setConversation] = useState<ConversationView | null>(null);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [typing, setTyping] = useState(false);
  const [vibeCheckOpen, setVibeCheckOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [spotOpen, setSpotOpen] = useState(false);
  const replyTimer = useRef<number | null>(null);
  const queuedReply = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  async function load() {
    if (!id) return;
    try {
      const data = await api<ConversationView>(`/api/conversations/${id}`);
      setConversation(data);
      await api(`/api/conversations/${id}/read`, { method: "POST" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Conversation unavailable.");
    }
  }

  useEffect(() => {
    const start = window.setTimeout(() => {
      void load();
    }, 0);
    const timer = setInterval(load, 4000);
    return () => {
      window.clearTimeout(start);
      clearInterval(timer);
      if (replyTimer.current != null) window.clearTimeout(replyTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [conversation?.messages.length, typing]);

  async function simulateReply() {
    if (replyTimer.current != null) {
      window.clearTimeout(replyTimer.current);
      replyTimer.current = null;
    }
    try {
      const data = await api<ConversationView>(`/api/conversations/${id}/simulate-reply`, { method: "POST" });
      setConversation(data);
      setTyping(false);
      queuedReply.current = null;
    } catch (err) {
      setTyping(false);
      queuedReply.current = null;
      setError(err instanceof ApiError ? err.message : "Could not simulate a reply.");
    }
  }

  function queueSimulatedReply(conversationId: string) {
    if (queuedReply.current === conversationId) return;
    queuedReply.current = conversationId;
    setTyping(true);
    replyTimer.current = window.setTimeout(() => {
      void simulateReply();
    }, 1800);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    try {
      const data = await api<ConversationView>(`/api/conversations/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      setConversation(data);
      setBody("");
      queueSimulatedReply(data.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send.");
    }
  }

  async function sendSpot(spot: { name: string; neighborhood: string; when: SpotTime }) {
    try {
      const data = await api<ConversationView>(`/api/conversations/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ spot }),
      });
      setConversation(data);
      setSpotOpen(false);
      queueSimulatedReply(data.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send that spot.");
    }
  }

  async function respondToSpot(messageId: string, response: "in" | "another") {
    try {
      const data = await api<ConversationView>(`/api/conversations/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ spotReply: { messageId, response } }),
      });
      setConversation(data);
      queueSimulatedReply(data.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reply to that spot.");
    }
  }

  useEffect(() => {
    if (!conversation || typing) return;
    const last = conversation.messages.at(-1);
    const outgoingRequest =
      conversation.status === "request" && conversation.initiatorId !== conversation.otherUser.id;
    if (last?.mine && outgoingRequest) queueSimulatedReply(conversation.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation, typing]);

  async function keepPastMorning() {
    try {
      const data = await api<ConversationView>(`/api/conversations/${id}/keep`, { method: "POST" });
      setConversation(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not keep this chat.");
    }
  }

  if (!conversation) {
    return (
      <main className="px-6 py-10">
        <p className="muted">{error || "Loading conversation…"}</p>
      </main>
    );
  }

  const incomingRequest =
    conversation.status === "request" && conversation.messages.some((message) => !message.mine);
  const photo = conversation.otherUser.photos[0];
  const kept = Boolean(conversation.keptPastMorning);

  return (
    <main className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-white/[0.07] px-2 py-2">
        <button
          className="flex h-9 w-8 shrink-0 items-center justify-center text-white/80"
          type="button"
          aria-label="Back to inbox"
          onClick={() => router.push("/app/messages/")}
        >
          <IconChevronLeft size={22} />
        </button>
        <div className="relative h-9 w-9 shrink-0">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-9 w-9 rounded-full object-cover object-top" />
          ) : (
            <div className="h-9 w-9 rounded-full bg-white/8" />
          )}
          {conversation.otherUser.onlineNow ? (
            <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-[#0B0C0B] bg-[var(--green)]" />
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold tracking-[-0.02em]">
            {conversation.otherUser.displayName}, {conversation.otherUser.age}
          </p>
          <p className="truncate text-[11px] text-white/45">{kept ? "Kept" : "ends 7 a.m."}</p>
        </div>
        {conversation.status === "active" ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <button className="icon-btn" type="button" aria-label="Vibe check" title="Vibe check" onClick={() => setVibeCheckOpen(true)}>
              <IconVideo size={18} />
            </button>
            <button className="icon-btn" type="button" aria-label="Share my night" title="Share my night" onClick={() => setShareOpen(true)}>
              <IconShield size={18} />
            </button>
            <button
              className={`icon-btn ${kept ? "bg-[rgba(57,232,121,0.16)] text-[var(--green)]" : ""}`}
              type="button"
              aria-label="Keep past 7 a.m."
              title="Keep past 7 a.m."
              disabled={!kept && !conversation.canKeep}
              onClick={() => {
                if (!kept && conversation.canKeep) void keepPastMorning();
              }}
            >
              <IconBookmark size={18} />
            </button>
          </div>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
        {conversation.messages.map((message) =>
          message.kind === "spot" && message.spot ? (
            <div key={message.id} className={message.mine ? "flex justify-end" : ""}>
              <SpotInviteCard
                spot={message.spot}
                mine={message.mine}
                onRespond={(response) => {
                  void respondToSpot(message.id, response);
                }}
              />
            </div>
          ) : (
            <div
              key={message.id}
              className={`max-w-[78%] rounded-[20px] px-3.5 py-2.5 ${message.mine ? "ml-auto bg-[var(--green)] text-[#0B0C0B]" : "bg-[#1C1F1C]"}`}
            >
              <p className="text-[15px] leading-5">{message.body}</p>
              <p className="mt-1 text-[10px] tabular-nums opacity-60">
                {new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                {message.mine ? ` · ${message.delivery}` : ""}
              </p>
            </div>
          ),
        )}
        {typing ? (
          <div className="max-w-[78%] rounded-[20px] bg-[#1C1F1C] px-3.5 py-2.5">
            <p className="text-sm text-white/55">{conversation.otherUser.displayName} is typing…</p>
          </div>
        ) : null}
        <div ref={endRef} />
      </div>
      {conversation.restriction && conversation.restriction !== "Kept past 7 a.m." ? (
        <p className="muted shrink-0 px-4 text-sm">{conversation.restriction}</p>
      ) : null}
      {error ? <p className="shrink-0 px-4 text-sm text-[var(--danger)]">{error}</p> : null}
      {conversation.messages.at(-1)?.mine ? (
        <button className="mx-4 mt-1 shrink-0 text-left text-xs text-white/40" type="button" onClick={simulateReply}>
          Simulate reply
        </button>
      ) : null}
      {incomingRequest ? (
        <div className="mt-2 grid shrink-0 grid-cols-3 gap-2 px-4">
          <button
            className="btn btn-ghost min-h-10"
            type="button"
            onClick={async () => {
              await api(`/api/conversations/${conversation.id}/dismiss`, { method: "POST" });
              router.push("/app/messages/");
            }}
          >
            Dismiss
          </button>
          <button
            className="btn btn-ghost min-h-10"
            type="button"
            onClick={() => router.push(`/app/safety/?userId=${conversation.otherUser.id}`)}
          >
            Report
          </button>
          <button
            className="btn btn-danger min-h-10"
            type="button"
            onClick={async () => {
              await api("/api/block", { method: "POST", body: JSON.stringify({ userId: conversation.otherUser.id }) });
              router.push("/app/messages/");
            }}
          >
            Block
          </button>
        </div>
      ) : null}
      {vibeCheckOpen ? (
        <VibeCheckModal
          name={conversation.otherUser.displayName}
          verified={conversation.otherUser.verified}
          onClose={() => setVibeCheckOpen(false)}
        />
      ) : null}
      {shareOpen ? (
        <ShareNightSheet
          firstName={conversation.otherUser.displayName}
          neighborhood={conversation.otherUser.neighborhood}
          onClose={() => setShareOpen(false)}
        />
      ) : null}
      {spotOpen ? (
        <SpotSheet
          neighborhood={conversation.otherUser.neighborhood}
          onClose={() => setSpotOpen(false)}
          onSend={(spot) => {
            void sendSpot(spot);
          }}
        />
      ) : null}
      {conversation.canSend ? (
        <form className="shrink-0 px-3 pt-1 pb-2" onSubmit={send}>
          <div className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.07] px-2 py-1.5">
            {conversation.status === "active" ? (
              <button
                className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-white/70"
                type="button"
                aria-label="Pick a spot"
                title="Pick a spot"
                onClick={() => setSpotOpen(true)}
              >
                <IconPin size={18} />
              </button>
            ) : null}
            <input
              className="min-w-0 flex-1 bg-transparent px-1 text-[15px] outline-none placeholder:text-white/35"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Message"
            />
            <button
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[var(--green)] text-[#0B0C0B]"
              type="submit"
              aria-label={conversation.status === "request" ? "Reply" : "Send"}
            >
              <IconArrowUp size={18} />
            </button>
          </div>
        </form>
      ) : null}
    </main>
  );
}

export default function ThreadPage() {
  return (
    <Suspense fallback={<main className="px-6 py-10 muted">Loading conversation…</main>}>
      <ThreadView />
    </Suspense>
  );
}
