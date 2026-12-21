"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useRef, useState } from "react";
import { ActivityBadge } from "@/components/ActivityBadge";
import { ShareNightSheet } from "@/components/ShareNightSheet";
import { VibeCheckModal } from "@/components/VibeCheckModal";
import { api, ApiError } from "@/lib/client";
import type { ConversationView } from "@/lib/types";

function remaining(expiresAt: string, serverNow: string, keptPastMorning: boolean) {
  if (keptPastMorning) return "Kept past 7 a.m.";
  const ms = Math.max(0, new Date(expiresAt).getTime() - new Date(serverNow).getTime());
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  return `${hours}h ${minutes}m left · ends 7 a.m.`;
}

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
  const replyTimer = useRef<number | null>(null);
  const queuedReply = useRef<string | null>(null);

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

  function queueSimulatedReply(conversationId: string) {
    if (queuedReply.current === conversationId) return;
    queuedReply.current = conversationId;
    setTyping(true);
    const delay = 1600 + Math.round(Math.random() * 800);
    replyTimer.current = window.setTimeout(() => {
      void simulateReply();
    }, delay);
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

  useEffect(() => {
    if (!conversation || typing) return;
    const last = conversation.messages.at(-1);
    const outgoingRequest =
      conversation.status === "request" && conversation.initiatorId !== conversation.otherUser.id;
    if (last?.mine && outgoingRequest) queueSimulatedReply(conversation.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation, typing]);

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

  return (
    <main className="flex min-h-[80dvh] flex-col px-5 py-5">
      <div>
        <h1 className="display text-3xl">
          {conversation.otherUser.displayName}, {conversation.otherUser.age}
        </h1>
        <div className="mt-2">
          <ActivityBadge label={conversation.otherUser.activityLabel} onlineNow={conversation.otherUser.onlineNow} />
        </div>
        <p className="mt-2 text-sm text-[var(--green)]">
          {remaining(conversation.expiresAt, conversation.serverNow, Boolean(conversation.keptPastMorning))}
        </p>
        <p className="muted mt-1 text-xs">Messages disappear from RUUP at 7 a.m. They can still be screenshotted.</p>
        {conversation.keptPastMorning ? (
          <p className="badge mt-3 bg-[rgba(57,232,121,0.16)] text-[var(--green)]">Kept past 7 a.m.</p>
        ) : conversation.canKeep ? (
          <button className="badge mt-3 bg-white/6 text-[var(--text)]" type="button" onClick={() => keepPastMorning()}>
            Keep past 7 a.m.
          </button>
        ) : null}
        {conversation.status === "active" ? (
          <div className="mt-3 flex gap-2">
            <button className="badge bg-white/6 text-[var(--text)]" type="button" onClick={() => setVibeCheckOpen(true)}>
              Vibe check
            </button>
            <button className="badge bg-white/6 text-[var(--text)]" type="button" onClick={() => setShareOpen(true)}>
              Share my night
            </button>
          </div>
        ) : null}
      </div>
      <div className="mt-5 flex-1 space-y-3">
        {conversation.messages.map((message) => (
          <div key={message.id} className={`max-w-[80%] rounded-3xl px-4 py-3 ${message.mine ? "ml-auto bg-[var(--green)] text-[#101110]" : "bg-white/8"}`}>
            <p>{message.body}</p>
            <p className="mt-1 text-[10px] uppercase opacity-70">
              {new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              {message.mine ? ` · ${message.delivery}` : ""}
            </p>
          </div>
        ))}
        {typing ? (
          <div className="max-w-[80%] rounded-3xl bg-white/8 px-4 py-3">
            <p className="muted text-sm">{conversation.otherUser.displayName} is typing…</p>
          </div>
        ) : null}
      </div>
      {conversation.restriction && conversation.restriction !== "Kept past 7 a.m." ? (
        <p className="muted mt-4 text-sm">{conversation.restriction}</p>
      ) : null}
      {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
      {conversation.messages.at(-1)?.mine ? (
        <button className="btn btn-ghost mt-4 w-full" type="button" onClick={simulateReply}>
          Simulate reply
        </button>
      ) : null}
      {incomingRequest ? (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            className="btn btn-ghost"
            type="button"
            onClick={async () => {
              await api(`/api/conversations/${conversation.id}/dismiss`, { method: "POST" });
              router.push("/app/messages/");
            }}
          >
            Dismiss
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => router.push(`/app/safety/?userId=${conversation.otherUser.id}`)}
          >
            Report
          </button>
          <button
            className="btn btn-danger"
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
      {conversation.canSend ? (
        <form className="mt-4 flex gap-2" onSubmit={send}>
          <input className="field" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Message" />
          <button className="btn btn-green" type="submit">
            {conversation.status === "request" ? "Reply" : "Send"}
          </button>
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
