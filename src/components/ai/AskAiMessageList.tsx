"use client";

import { useEffect, useRef } from "react";

export interface AskMessage {
  id: string;
  role: "user" | "ai";
  text: string;
}

interface AskAiMessageListProps {
  messages: AskMessage[];
  suggestions: readonly string[];
  loading: boolean;
  onSelectSuggestion: (suggestion: string) => void;
}

export function AskAiMessageList({
  messages,
  suggestions,
  loading,
  onSelectSuggestion,
}: AskAiMessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  return (
    <div
      className="flex-1 space-y-3 overflow-y-auto p-4"
      aria-live="polite"
      aria-label="Ask the Match conversation"
    >
      {messages.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Tap the mic to ask by voice, or pick a quick prompt:
          </p>
          <div className="flex flex-wrap justify-center gap-1.5">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSelectSuggestion(suggestion)}
                disabled={loading}
                className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs text-zinc-700 transition hover:border-[#009270] hover:text-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-emerald-400"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      ) : (
        messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[82%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "rounded-br-sm bg-[#009270] text-white"
                  : "rounded-bl-sm bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))
      )}

      {loading && (
        <div className="flex justify-start" aria-label="AI is responding">
          <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-zinc-100 px-4 py-3 dark:bg-zinc-800">
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#009270] [animation-delay:-0.3s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#009270] [animation-delay:-0.15s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#009270]" />
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
