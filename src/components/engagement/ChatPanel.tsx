"use client";

import { useState } from "react";
import type { ChatMessageData } from "@/types/match";
import { ChatInputBar } from "./ChatInputBar";
import { ChatMessageList } from "./ChatMessageList";

interface ChatPanelProps {
  matchId?: string;
  messages: ChatMessageData[];
  token: string | null;
}

export function ChatPanel({
  matchId = "demo",
  messages,
  token,
}: ChatPanelProps) {
  // 1. Hooks
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  // 2. Handlers
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setError("");

    if (!token) {
      setError("Please Log In first to chat.");
      return;
    }

    setSending(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || `Blocked (${res.status})`);
        return;
      }

      setText("");
    } catch {
      setError("Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  // 3. Render
  return (
    <section
      aria-label="Live fan chat"
      className="flex h-[calc(100dvh-310px)] min-h-[420px] w-full flex-col rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#16161a]"
    >
      <div className="shrink-0 border-b border-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        Live Fan Chat • AI Moderated (5 msgs / 10s limit)
      </div>

      <ChatMessageList messages={messages} />

      <ChatInputBar
        text={text}
        error={error}
        sending={sending}
        isAuthenticated={Boolean(token)}
        onTextChange={setText}
        onSubmit={handleSend}
      />
    </section>
  );
}
