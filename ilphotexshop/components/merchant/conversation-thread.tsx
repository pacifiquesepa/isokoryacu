"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useToastStatus } from "@/components/shared/toast-provider";

type ConversationMessage = {
  id: string;
  senderId: string;
  senderName?: string | null;
  body: string;
  attachmentName: string | null;
  attachmentType: string | null;
  readAt: Date | null;
  createdAt: Date;
};

function mergeConversationMessages(
  ...groups: ConversationMessage[][]
) {
  const messages = new Map<string, ConversationMessage>();
  for (const group of groups) {
    for (const message of group) messages.set(message.id, message);
  }
  return [...messages.values()].sort((left, right) =>
    new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime() ||
    left.id.localeCompare(right.id),
  );
}

export default function MerchantConversationThread({
  merchantId,
  messageUrl,
  typingUrl,
  attachmentUrlPrefix,
  initialMessages,
  initialHasOlder = false,
  initialOtherParticipantOnline = false,
  isOpen,
  canReply = true,
}: {
  merchantId: string;
  messageUrl: string;
  typingUrl: string;
  attachmentUrlPrefix: string;
  initialMessages: ConversationMessage[];
  initialHasOlder?: boolean;
  initialOtherParticipantOnline?: boolean;
  isOpen: boolean;
  canReply?: boolean;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [hasOlder, setHasOlder] = useState(initialHasOlder);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [conversationOpen, setConversationOpen] = useState(isOpen);
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const [isOtherOnline, setIsOtherOnline] = useState(initialOtherParticipantOnline);
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "reconnecting">("connecting");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useToastStatus(error, notice);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasLoadedEarlier = useRef(false);
  const stopTypingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingRequestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateTyping = useCallback(async (typing: boolean) => {
    if (!canReply) return;
    try {
      await fetch(typingUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ typing }),
      });
    } catch (caught) {
      console.error("Could not update conversation typing status", caught);
    }
  }, [canReply, typingUrl]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    let inFlight = false;
    let retryDelay = 4000;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    function schedulePoll() {
      if (!active) return;
      const delay = document.visibilityState === "hidden"
        ? Math.max(retryDelay, 20_000)
        : retryDelay;
      timer = setTimeout(() => void poll(), delay);
    }

    async function poll() {
      if (!active || inFlight) return;
      inFlight = true;
      controller = new AbortController();
      try {
        const response = await fetch(
          messageUrl,
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok) throw new Error("Conversation updates could not be loaded.");
        const result = (await response.json()) as {
          messages: ConversationMessage[];
          hasOlder: boolean;
          isOtherParticipantTyping: boolean;
          isOtherParticipantOnline: boolean;
          isOpen: boolean;
        };
        if (active) {
          setMessages((current) =>
            mergeConversationMessages(current, result.messages),
          );
          if (!hasLoadedEarlier.current) {
            setHasOlder(Boolean(result.hasOlder));
          }
          setIsOtherTyping(result.isOtherParticipantTyping);
          setIsOtherOnline(result.isOtherParticipantOnline);
          setConversationOpen(result.isOpen);
          setConnectionStatus("connected");
          retryDelay = 4000;
        }
      } catch (caught) {
        if (active && !(caught instanceof DOMException && caught.name === "AbortError")) {
          setConnectionStatus("reconnecting");
          retryDelay = Math.min(retryDelay * 2, 30_000);
        }
      } finally {
        inFlight = false;
        if (active) schedulePoll();
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState !== "visible" || inFlight) return;
      if (timer) clearTimeout(timer);
      void poll();
    }

    void poll();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [messageUrl, isOpen, conversationOpen]);

  async function loadEarlierMessages() {
    const firstMessage = messages[0];
    if (!hasOlder || !firstMessage || loadingOlder) return;
    setLoadingOlder(true);
    setError("");
    try {
      const response = await fetch(
        `${messageUrl}?before=${encodeURIComponent(firstMessage.id)}`,
        { cache: "no-store" },
      );
      const result = await response.json().catch(() => null) as
        | { messages: ConversationMessage[]; hasOlder: boolean; error?: string }
        | null;
      if (!response.ok || !result) {
        throw new Error(result?.error ?? "Earlier messages could not be loaded.");
      }
      setMessages((current) =>
        mergeConversationMessages(result.messages, current),
      );
      hasLoadedEarlier.current = true;
      setHasOlder(result.hasOlder);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Earlier messages could not be loaded.");
    } finally {
      setLoadingOlder(false);
    }
  }

  useEffect(() => () => {
    if (stopTypingTimer.current) clearTimeout(stopTypingTimer.current);
    if (typingRequestTimer.current) clearTimeout(typingRequestTimer.current);
    void updateTyping(false);
  }, [updateTyping]);

  function handleTyping(value: string) {
    if (!canReply) return;
    setBody(value);
    if (!conversationOpen) return;
    if (typingRequestTimer.current) clearTimeout(typingRequestTimer.current);
    typingRequestTimer.current = setTimeout(() => void updateTyping(true), 500);
    if (stopTypingTimer.current) clearTimeout(stopTypingTimer.current);
    stopTypingTimer.current = setTimeout(() => void updateTyping(false), 1800);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    if (!String(formData.get("body") ?? "").trim() && !(fileRef.current?.files?.length)) {
      setError("Write a message or attach a file.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        messageUrl,
        { method: "POST", body: formData },
      );
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) throw new Error(result?.error || "Reply could not be sent.");
      form.reset();
      setBody("");
      setNotice("Message sent.");
      await updateTyping(false);
      const updates = await fetch(
        messageUrl,
        { cache: "no-store" },
      );
      if (updates.ok) {
        const latest = (await updates.json()) as {
          messages: ConversationMessage[];
          hasOlder: boolean;
          isOtherParticipantTyping: boolean;
          isOtherParticipantOnline: boolean;
          isOpen: boolean;
        };
        setMessages((current) =>
          mergeConversationMessages(current, latest.messages),
        );
        if (!hasLoadedEarlier.current) {
          setHasOlder(Boolean(latest.hasOlder));
        }
        setIsOtherTyping(latest.isOtherParticipantTyping);
        setIsOtherOnline(latest.isOtherParticipantOnline);
        setConversationOpen(latest.isOpen);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reply could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="merchant-conversation-thread">
      <p className="merchant-conversation-presence" aria-live="polite">
        <span className={isOtherOnline ? "is-online" : ""} />
        {isOtherOnline ? "Other participant online" : "Other participant offline"}
      </p>
      {hasOlder && (
        <button
          className="merchant-secondary-action"
          disabled={loadingOlder}
          onClick={() => void loadEarlierMessages()}
          type="button"
        >
          {loadingOlder ? "Loading…" : "Load earlier messages"}
        </button>
      )}
      {isOpen && (
        <p aria-live="polite">
          {connectionStatus === "connected"
            ? "Live updates connected."
            : connectionStatus === "connecting"
              ? "Connecting to live updates…"
              : "Reconnecting to live updates…"}
        </p>
      )}
      {messages.map((message) => {
        const mine = message.senderId === merchantId;
        const attachmentUrl = message.attachmentName
          ? `${attachmentUrlPrefix}/${encodeURIComponent(message.id)}`
          : null;
        return (
          <article
            className={`merchant-conversation-message${mine ? " is-own-message" : ""}`}
            key={message.id}
          >
            <header>
              <strong>{mine ? "You" : message.senderName ?? "Other participant"}</strong>
              <time>{new Intl.DateTimeFormat("en-RW", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "UTC",
              }).format(new Date(message.createdAt))}</time>
            </header>
            {message.body && <p>{message.body}</p>}
            {attachmentUrl && message.attachmentType?.startsWith("image/") && (
              <a href={attachmentUrl} rel="noreferrer" target="_blank">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt={message.attachmentName ?? "Message attachment"} src={attachmentUrl} />
              </a>
            )}
            {attachmentUrl && (
              <a className="merchant-conversation-attachment" href={attachmentUrl} rel="noreferrer" target="_blank">
                {message.attachmentName}
                {!message.attachmentType?.startsWith("image/") && " · Open attachment"}
              </a>
            )}
            {mine && (
              <small className="merchant-message-receipt">
                {message.readAt ? "Read" : "Sent"}
              </small>
            )}
          </article>
        );
      })}
      {isOtherTyping && <p aria-live="polite" className="merchant-typing-indicator">The other participant is typing…</p>}
      {conversationOpen && canReply ? (
        <form className="merchant-conversation-composer" onSubmit={submit}>
          <label>
            <span>Reply</span>
            <textarea
              maxLength={4000}
              onChange={(event) => handleTyping(event.target.value)}
              name="body"
              placeholder="Write a message…"
              rows={4}
              value={body}
            />
          </label>
          <label className="merchant-conversation-file">
            <span>Attach image or PDF (max 5 MB)</span>
            <input
              accept="image/jpeg,image/png,image/webp,application/pdf"
              name="attachment"
              ref={fileRef}
              type="file"
            />
          </label>
          <button className="merchant-primary-action" disabled={busy} type="submit">
            {busy ? "Sending…" : "Send reply"}
          </button>
        </form>
      ) : (
        <div className="merchant-info-banner" role="note">
          {conversationOpen ? "You can view this conversation but cannot reply." : "This conversation is closed."}
        </div>
      )}
    </div>
  );
}
