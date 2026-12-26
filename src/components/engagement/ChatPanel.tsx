"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessageData } from "@/types/match";

interface ChatPanelProps {
  messages: ChatMessageData[];
  token: string | null;
}

export function ChatPanel({ messages, token }: ChatPanelProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setError("");

    if (!token) {
      setError("Please Sign In first to chat.");
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/matches/demo/chat", {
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

  return (
    <div className="flex h-[calc(100dvh-310px)] min-h-[440px] w-full flex-col rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#131316]">
      {/* Header */}
      <div className="shrink-0 border-b border-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-500 dark:border-zinc-800">
        Live Fan Chat • AI Moderated (5 msgs / 10s limit)
      </div>

      {/* Scrollable Messages */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-xs text-zinc-400">
              No messages yet. Cheer for your team!
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className="w-full break-words text-sm leading-relaxed"
            >
              <span className="font-bold text-[#009270]">{m.userName}: </span>
              <span className="text-zinc-800 dark:text-zinc-200">{m.text}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Bottom Pinned Input */}
      <form
        onSubmit={handleSend}
        className="shrink-0 border-t border-zinc-100 p-3 dark:border-zinc-800"
      >
        {error && (
          <p className="mb-2 text-xs font-medium text-red-500">{error}</p>
        )}
        <div className="flex w-full gap-2">
          <input
            type="text"
            maxLength={200}
            placeholder={
              token ? "Type a message..." : "Sign in to join fan chat..."
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#009270] dark:border-zinc-700"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="shrink-0 rounded-lg bg-[#009270] px-4 py-2 text-sm font-bold text-white hover:bg-[#007a5e] disabled:opacity-60"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
