"use client";

import { useEffect, useRef } from "react";
import type { ChatMessageData } from "@/types/match";

interface ChatMessageListProps {
  messages: ChatMessageData[];
}

export function ChatMessageList({ messages }: ChatMessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  return (
    <div
      className="flex-1 space-y-2.5 overflow-y-auto p-4"
      aria-live="polite"
      aria-label="Fan chat messages"
    >
      {messages.length === 0 ? (
        <div className="flex h-full items-center justify-center text-center">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            No messages yet. Cheer for your team!
          </p>
        </div>
      ) : (
        messages.map((m) => (
          <div key={m.id} className="w-full break-words text-sm leading-relaxed">
            <span className="font-bold text-[#007a5e] dark:text-emerald-400">
              {m.userName}:{" "}
            </span>
            <span className="text-zinc-800 dark:text-zinc-200">{m.text}</span>
          </div>
        ))
      )}
      <div ref={bottomRef} />
    </div>
  );
}
