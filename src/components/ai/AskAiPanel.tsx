"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FiVolume2, FiVolumeX } from "react-icons/fi";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { AskAiInputBar } from "./AskAiInputBar";
import { AskAiMessageList, type AskMessage } from "./AskAiMessageList";

interface AskAiPanelProps {
  matchId?: string;
}

const SUGGESTIONS = [
  "What is the current score and run rate?",
  "Who is the top scorer so far?",
  "How many runs are needed to win?",
] as const;

export function AskAiPanel({ matchId = "demo" }: AskAiPanelProps) {
  // 1. Hooks
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<AskMessage[]>([]);
  const [loading, setLoading] = useState(false);

  const askRef = useRef<(q: string) => void>(() => {});

  const {
    speechSupported,
    isListening,
    voiceReply,
    voiceError,
    setVoiceError,
    toggleListening,
    toggleVoiceReply,
    speakText,
  } = useVoiceInput({
    onTranscriptChange: setQuestion,
    onFinalTranscript: (transcript) => askRef.current(transcript),
  });

  // 2. Handlers
  const askQuestion = useCallback(
    async (qText: string) => {
      const trimmed = qText.trim();
      if (!trimmed || loading) return;

      setVoiceError("");
      const userMsg: AskMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text: trimmed,
      };
      setMessages((prev) => [...prev, userMsg]);
      setQuestion("");
      setLoading(true);

      try {
        const res = await fetch(`/api/matches/${matchId}/ask`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: trimmed }),
        });
        const data = await res.json();

        const replyText = res.ok
          ? data.answer
          : data.error || "Unable to fetch answer right now.";

        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: "ai", text: replyText },
        ]);
        speakText(replyText);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "ai",
            text: "Network error. Please try again.",
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading, matchId, setVoiceError, speakText],
  );

  useEffect(() => {
    askRef.current = (q: string) => {
      void askQuestion(q);
    };
  }, [askQuestion]);

  // 3. Render
  return (
    <section
      aria-label="Ask the Match AI"
      className="flex h-[calc(100dvh-310px)] min-h-[420px] w-full flex-col rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#16161a]"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
        <div>
          <h2 className="text-sm font-bold">Ask the Match (Voice + AI)</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Strictly grounded in live Postgres match stats.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleVoiceReply}
          aria-pressed={voiceReply}
          title={voiceReply ? "Mute voice replies" : "Enable voice replies"}
          aria-label={
            voiceReply ? "Mute voice replies" : "Enable voice replies"
          }
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
            voiceReply
              ? "bg-emerald-500/15 text-[#007a5e] dark:text-emerald-400"
              : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          }`}
        >
          {voiceReply ? (
            <FiVolume2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <FiVolumeX className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {voiceReply ? "Voice On" : "Muted"}
          </span>
        </button>
      </div>

      <AskAiMessageList
        messages={messages}
        suggestions={SUGGESTIONS}
        loading={loading}
        onSelectSuggestion={(s) => void askQuestion(s)}
      />

      <AskAiInputBar
        question={question}
        loading={loading}
        speechSupported={speechSupported}
        isListening={isListening}
        voiceError={voiceError}
        onQuestionChange={setQuestion}
        onToggleListening={toggleListening}
        onSubmit={(e) => {
          e.preventDefault();
          void askQuestion(question);
        }}
      />
    </section>
  );
}
