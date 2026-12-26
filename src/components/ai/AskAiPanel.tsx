"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FiMic, FiMicOff, FiSend, FiVolume2, FiVolumeX } from "react-icons/fi";

interface ChatMessage {
  id: string;
  role: "user" | "ai";
  text: string;
}

// Minimal browser SpeechRecognition types for TypeScript strict mode
interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const SUGGESTIONS = [
  "What is the current score and run rate?",
  "Who is the top scorer so far?",
  "How many runs are needed to win?",
];

export function AskAiPanel() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);

  // Voice states
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState(true);
  const [voiceError, setVoiceError] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  // Detect browser Web Speech API support on mount
  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    if (win.SpeechRecognition || win.webkitSpeechRecognition) {
      setSpeechSupported(true);
    }

    return () => {
      recognitionRef.current?.stop();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (!voiceReply || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-IN";
      utterance.rate = 1.05;
      window.speechSynthesis.speak(utterance);
    },
    [voiceReply],
  );

  const askQuestion = useCallback(
    async (qText: string) => {
      const trimmed = qText.trim();
      if (!trimmed || loading) return;

      setVoiceError("");
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text: trimmed,
      };
      setMessages((prev) => [...prev, userMsg]);
      setQuestion("");
      setLoading(true);

      try {
        const res = await fetch("/api/matches/demo/ask", {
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
    [loading, speakText],
  );

  const toggleListening = () => {
    setVoiceError("");

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRecognition =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError("Voice input is not supported in this browser.");
      return;
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";

    recognition.onstart = () => setIsListening(true);
    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === "not-allowed") {
        setVoiceError("Microphone permission denied.");
      } else if (event.error !== "aborted") {
        setVoiceError(`Voice error: ${event.error}`);
      }
    };
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript;
        } else {
          interim += res[0].transcript;
        }
      }
      setQuestion((finalTranscript || interim).trim());
    };
    recognition.onend = () => {
      setIsListening(false);
      if (finalTranscript.trim()) {
        void askQuestion(finalTranscript.trim());
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const toggleVoiceReply = () => {
    setVoiceReply((prev) => {
      const next = !prev;
      if (!next && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      return next;
    });
  };

  return (
    <div className="flex h-[calc(100dvh-310px)] min-h-[440px] w-full flex-col rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#131316]">
      {/* Header with Voice Reply Toggle */}
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
        <div>
          <h3 className="text-sm font-bold">Ask the Match (Voice + AI)</h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Strictly grounded in live Postgres match stats.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleVoiceReply}
          title={voiceReply ? "Mute voice replies" : "Enable voice replies"}
          aria-label={
            voiceReply ? "Mute voice replies" : "Enable voice replies"
          }
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
            voiceReply
              ? "bg-emerald-500/15 text-[#009270] dark:text-emerald-400"
              : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
          }`}
        >
          {voiceReply ? (
            <FiVolume2 className="h-3.5 w-3.5" />
          ) : (
            <FiVolumeX className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">
            {voiceReply ? "Voice On" : "Muted"}
          </span>
        </button>
      </div>

      {/* Scrollable Message Stack */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="text-xs text-zinc-400">
              Tap the mic to ask by voice, or pick a quick prompt:
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => askQuestion(s)}
                  disabled={loading}
                  className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs text-zinc-600 hover:border-[#009270] hover:text-[#009270] dark:border-zinc-700 dark:text-zinc-300"
                >
                  {s}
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

        {/* Responding / Typing Bubble */}
        {loading && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-zinc-100 px-4 py-3 dark:bg-zinc-800">
              <span className="h-2 w-2 animate-bounce rounded-full bg-[#009270] [animation-delay:-0.3s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-[#009270] [animation-delay:-0.15s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-[#009270]" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom Pinned Input with Mic Button */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(question);
        }}
        className="shrink-0 border-t border-zinc-100 p-3 dark:border-zinc-800"
      >
        {voiceError && (
          <p className="mb-2 text-xs font-medium text-red-500">{voiceError}</p>
        )}
        <div className="flex gap-2">
          {speechSupported && (
            <button
              type="button"
              onClick={toggleListening}
              disabled={loading}
              aria-label={isListening ? "Stop voice input" : "Ask by voice"}
              title={isListening ? "Stop listening" : "Ask by voice"}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition ${
                isListening
                  ? "animate-pulse border-red-500 bg-red-600 text-white"
                  : "border-zinc-300 text-zinc-600 hover:border-[#009270] hover:text-[#009270] dark:border-zinc-700 dark:text-zinc-300"
              }`}
            >
              {isListening ? (
                <FiMicOff className="h-4 w-4" />
              ) : (
                <FiMic className="h-4 w-4" />
              )}
            </button>
          )}

          <input
            type="text"
            placeholder={
              isListening
                ? "Listening... speak your question"
                : "Ask about scores, batters, bowlers..."
            }
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#009270] dark:border-zinc-700"
          />

          <button
            type="submit"
            disabled={loading || !question.trim()}
            aria-label="Send question"
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#009270] px-4 py-2 text-sm font-bold text-white hover:bg-[#007a5e] disabled:opacity-60"
          >
            <FiSend className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
}
