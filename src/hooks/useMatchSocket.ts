"use client";

import { useEffect, useRef, useState } from "react";
import type { BallData, ChatMessageData, MatchData } from "@/types/match";

export type WsStatus = "connecting" | "live" | "reconnecting";

interface UseMatchSocketOptions {
  matchId: string;
  initialLastSeq: number | null;
  onBall: (ball: BallData, match: MatchData | null) => void;
  onCommentary: (ballId: string, seq: number, commentary: string) => void;
  onChat: (message: ChatMessageData) => void;
  onSummary: (innings: number, summary: string, matchStartSeq?: number) => void;
  onLeaderboard?: () => void;
}

/**
 * Stateful WebSocket client with ordered `since=<seq>` replay on reconnect,
 * automatic sequence-gap healing, and exponential backoff.
 */
export function useMatchSocket({
  matchId,
  initialLastSeq,
  onBall,
  onCommentary,
  onChat,
  onSummary,
  onLeaderboard,
}: UseMatchSocketOptions) {
  const [status, setStatus] = useState<WsStatus>("connecting");

  const lastSeqRef = useRef<number>(initialLastSeq ?? 0);
  const fetchingGapRef = useRef<boolean>(false);
  const callbacksRef = useRef({
    onBall,
    onCommentary,
    onChat,
    onSummary,
    onLeaderboard,
  });

  const isReady = initialLastSeq !== null;

  useEffect(() => {
    callbacksRef.current = {
      onBall,
      onCommentary,
      onChat,
      onSummary,
      onLeaderboard,
    };
  }, [onBall, onCommentary, onChat, onSummary, onLeaderboard]);

  useEffect(() => {
    if (initialLastSeq !== null && initialLastSeq > lastSeqRef.current) {
      lastSeqRef.current = initialLastSeq;
    }
  }, [initialLastSeq]);

  useEffect(() => {
    if (!isReady) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryMs = 1000;
    let unmounted = false;

    const healSequenceGap = async (fromSeq: number) => {
      if (fetchingGapRef.current) return;
      fetchingGapRef.current = true;
      try {
        const res = await fetch(
          `/api/matches/${matchId}/balls?since=${fromSeq}`,
        );
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.balls)) {
          for (const missedBall of data.balls as BallData[]) {
            if (missedBall.seq > lastSeqRef.current) {
              lastSeqRef.current = missedBall.seq;
            }
            callbacksRef.current.onBall(missedBall, null);
          }
        }
      } catch {
        // Ignore transient fetch errors; next reconnect will replay from lastSeqRef
      } finally {
        fetchingGapRef.current = false;
      }
    };

    const connect = () => {
      if (unmounted) return;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${protocol}//${window.location.host}/ws?matchId=${matchId}&since=${lastSeqRef.current}`;

      setStatus(lastSeqRef.current > 0 ? "reconnecting" : "connecting");
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (unmounted) return;
        retryMs = 1000;
        setStatus("live");
      };

      ws.onmessage = (event) => {
        if (unmounted) return;
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === "ball" && msg.ball) {
            const incomingSeq = Number(msg.seq ?? msg.ball.seq);
            const prevSeq = lastSeqRef.current;

            if (prevSeq > 0 && incomingSeq > prevSeq + 1) {
              void healSequenceGap(prevSeq);
            }

            if (incomingSeq > lastSeqRef.current) {
              lastSeqRef.current = incomingSeq;
            }
            callbacksRef.current.onBall(msg.ball, msg.match ?? null);
          } else if (msg.type === "commentary") {
            callbacksRef.current.onCommentary(
              msg.ballId,
              msg.seq,
              msg.commentary,
            );
          } else if (msg.type === "chat" && msg.message) {
            callbacksRef.current.onChat(msg.message);
          } else if (msg.type === "summary") {
            callbacksRef.current.onSummary(
              msg.innings,
              msg.summary,
              typeof msg.matchStartSeq === "number"
                ? msg.matchStartSeq
                : undefined,
            );
          } else if (msg.type === "leaderboard") {
            callbacksRef.current.onLeaderboard?.();
          }
        } catch (err) {
          console.error("WS message parse error:", err);
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setStatus("reconnecting");
        reconnectTimer = setTimeout(() => {
          retryMs = Math.min(retryMs * 2, 10000);
          connect();
        }, retryMs);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [matchId, isReady]);

  return { status };
}
