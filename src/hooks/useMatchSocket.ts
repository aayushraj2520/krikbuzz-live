"use client";

import { useEffect, useRef, useState } from "react";
import type { BallData, ChatMessageData, MatchData } from "@/types/match";

interface UseMatchSocketProps {
  matchId: string;
  initialLastSeq: number | null;
  onBall: (ball: BallData, match: MatchData) => void;
  onCommentary: (ballId: string, seq: number, commentary: string) => void;
  onChat: (message: ChatMessageData) => void;
  onSummary: (innings: number, summary: string) => void;
}

export function useMatchSocket({
  matchId,
  initialLastSeq,
  onBall,
  onCommentary,
  onChat,
  onSummary,
}: UseMatchSocketProps) {
  const [status, setStatus] = useState<"connecting" | "live" | "reconnecting">(
    "connecting",
  );

  const lastSeqRef = useRef<number>(0);
  const wsRef = useRef<WebSocket | null>(null);
  const retryDelayRef = useRef<number>(1000);
  const callbacksRef = useRef({ onBall, onCommentary, onChat, onSummary });

  useEffect(() => {
    callbacksRef.current = { onBall, onCommentary, onChat, onSummary };
  }, [onBall, onCommentary, onChat, onSummary]);

  useEffect(() => {
    if (initialLastSeq === null) return;
    lastSeqRef.current = initialLastSeq;

    let isUnmounted = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (isUnmounted) return;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${protocol}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isUnmounted) return;
        setStatus("live");
        retryDelayRef.current = 1000;
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === "ball" && data.ball && data.match) {
            if (typeof data.seq === "number" && data.seq > lastSeqRef.current) {
              lastSeqRef.current = data.seq;
            }
            callbacksRef.current.onBall(data.ball, data.match);
          } else if (data.type === "commentary") {
            callbacksRef.current.onCommentary(
              data.ballId,
              data.seq,
              data.commentary,
            );
          } else if (data.type === "chat" && data.message) {
            callbacksRef.current.onChat(data.message);
          } else if (data.type === "summary" && data.summary) {
            callbacksRef.current.onSummary(data.innings, data.summary);
          }
        } catch (err) {
          console.error("WS parse error:", err);
        }
      };

      ws.onclose = () => {
        if (isUnmounted) return;
        setStatus("reconnecting");
        const delay = retryDelayRef.current;
        retryDelayRef.current = Math.min(delay * 2, 10000);
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      isUnmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [matchId, initialLastSeq]);

  return { status };
}