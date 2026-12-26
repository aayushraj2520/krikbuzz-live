"use client";

import { FiMic, FiMicOff, FiSend } from "react-icons/fi";

interface AskAiInputBarProps {
  question: string;
  loading: boolean;
  speechSupported: boolean;
  isListening: boolean;
  voiceError: string;
  onQuestionChange: (value: string) => void;
  onToggleListening: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AskAiInputBar({
  question,
  loading,
  speechSupported,
  isListening,
  voiceError,
  onQuestionChange,
  onToggleListening,
  onSubmit,
}: AskAiInputBarProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="shrink-0 border-t border-zinc-100 p-3 dark:border-zinc-800"
    >
      {voiceError && (
        <p
          role="alert"
          className="mb-2 text-xs font-medium text-red-600 dark:text-red-400"
        >
          {voiceError}
        </p>
      )}
      <div className="flex gap-2">
        {speechSupported && (
          <button
            type="button"
            onClick={onToggleListening}
            disabled={loading}
            aria-pressed={isListening}
            aria-label={isListening ? "Stop voice input" : "Ask by voice"}
            title={isListening ? "Stop listening" : "Ask by voice"}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
              isListening
                ? "animate-pulse border-red-500 bg-red-600 text-white"
                : "border-zinc-300 text-zinc-600 hover:border-[#009270] hover:text-[#009270] dark:border-zinc-700 dark:text-zinc-300"
            }`}
          >
            {isListening ? (
              <FiMicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <FiMic className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}

        <label htmlFor="ask-ai-input" className="sr-only">
          Ask a question about the match
        </label>
        <input
          id="ask-ai-input"
          type="text"
          placeholder={
            isListening
              ? "Listening... speak your question"
              : "Ask about scores, batters, bowlers..."
          }
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#009270] focus-visible:ring-2 focus-visible:ring-[#009270]/30 dark:border-zinc-700"
        />

        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Send question"
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#009270] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] disabled:opacity-60"
        >
          <FiSend className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </div>
    </form>
  );
}
