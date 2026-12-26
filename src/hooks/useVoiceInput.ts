"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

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

function subscribeNoop() {
  return () => {};
}

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function getSpeechSupported() {
  return Boolean(getSpeechCtor());
}

function getServerSpeechSupported() {
  return false;
}

interface UseVoiceInputOptions {
  onTranscriptChange: (text: string) => void;
  onFinalTranscript: (text: string) => void;
}

/**
 * Encapsulates Web Speech API voice recognition (STT) and speech synthesis (TTS)
 * for hands-free "Ask the match" interactions.
 */
export function useVoiceInput({
  onTranscriptChange,
  onFinalTranscript,
}: UseVoiceInputOptions) {
  const speechSupported = useSyncExternalStore(
    subscribeNoop,
    getSpeechSupported,
    getServerSpeechSupported,
  );
  const [isListening, setIsListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState(true);
  const [voiceError, setVoiceError] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const callbacksRef = useRef({ onTranscriptChange, onFinalTranscript });

  useEffect(() => {
    callbacksRef.current = { onTranscriptChange, onFinalTranscript };
  }, [onTranscriptChange, onFinalTranscript]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (
        !voiceReply ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-IN";
      utterance.rate = 1.05;
      window.speechSynthesis.speak(utterance);
    },
    [voiceReply],
  );

  const toggleListening = useCallback(() => {
    setVoiceError("");

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = getSpeechCtor();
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
      callbacksRef.current.onTranscriptChange(
        (finalTranscript || interim).trim(),
      );
    };
    recognition.onend = () => {
      setIsListening(false);
      if (finalTranscript.trim()) {
        callbacksRef.current.onFinalTranscript(finalTranscript.trim());
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [isListening]);

  const toggleVoiceReply = useCallback(() => {
    setVoiceReply((prev) => {
      const next = !prev;
      if (!next && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      return next;
    });
  }, []);

  return {
    speechSupported,
    isListening,
    voiceReply,
    voiceError,
    setVoiceError,
    toggleListening,
    toggleVoiceReply,
    speakText,
  };
}
