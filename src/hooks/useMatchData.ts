"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BallData, ChatMessageData, MatchData } from "@/types/match";

const OFFLINE_CACHE_KEY = "krikbuzz_offline_scorecard_v1";

/**
 * Insert or ignore a delivery while keeping the feed strictly ordered by
 * `seq` descending (newest delivery at index 0), even if an async gap-heal
 * response resolves after a newer live WebSocket ball.
 */
export function mergeBallOrdered(
  prev: BallData[],
  newBall: BallData,
  limit = 40,
): BallData[] {
  if (prev.some((b) => b.seq === newBall.seq)) {
    return prev;
  }
  return [newBall, ...prev]
    .sort((a, b) => b.seq - a.seq)
    .slice(0, limit);
}

interface UseMatchDataOptions {
  matchId: string;
  onWicket: (ball: BallData, match: MatchData) => void;
}

/**
 * Loads initial match state, current-loop balls, and recent chat messages
 * with offline localStorage fallback, loading/error state, and live WS handlers.
 */
export function useMatchData({ matchId, onWicket }: UseMatchDataOptions) {
  const [match, setMatch] = useState<MatchData | null>(null);
  const [balls, setBalls] = useState<BallData[]>([]);
  const [initialLastSeq, setInitialLastSeq] = useState<number | null>(null);
  const [summary, setSummary] = useState<{
    innings: number;
    text: string;
  } | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessageData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [predictionTick, setPredictionTick] = useState(0);

  const matchStartSeqRef = useRef<number | null>(null);
  const latestMatchSeqRef = useRef<number>(0);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const mRes = await fetch(`/api/matches/${matchId}`);
        if (!mRes.ok) {
          throw new Error(`Unable to load match (${mRes.status})`);
        }
        const mData = await mRes.json();

        if (!mData.match) {
          throw new Error("Match data is unavailable");
        }

        const loadedMatch = mData.match as MatchData;
        const [bRes, cRes] = await Promise.all([
          fetch(
            `/api/matches/${matchId}/balls?since=${loadedMatch.matchStartSeq}`,
          ),
          fetch(`/api/matches/${matchId}/chat`),
        ]);

        const [bData, cData] = await Promise.all([bRes.json(), cRes.json()]);
        if (cancelled) return;

        setMatch(loadedMatch);
        setInitialLastSeq(loadedMatch.lastSeq);
        matchStartSeqRef.current = loadedMatch.matchStartSeq;
        latestMatchSeqRef.current = loadedMatch.lastSeq;

        if (Array.isArray(bData.balls)) {
          setBalls(
            [...(bData.balls as BallData[])]
              .sort((a, b) => b.seq - a.seq)
              .slice(0, 40),
          );
        }
        if (Array.isArray(cData.messages)) {
          setChatMessages(cData.messages);
        }
        setError(null);
      } catch (err) {
        if (cancelled) return;

        const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed.match) {
              setMatch(parsed.match);
              setInitialLastSeq(parsed.match.lastSeq ?? 0);
              matchStartSeqRef.current = parsed.match.matchStartSeq ?? 0;
              latestMatchSeqRef.current = parsed.match.lastSeq ?? 0;
            }
            if (Array.isArray(parsed.balls)) {
              setBalls(parsed.balls);
            }
            return;
          } catch {
            // Fall through to error state when cached snapshot is corrupted
          }
        }

        setError(
          err instanceof Error
            ? err.message
            : "Unable to connect to Krikbuzz Live server.",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadInitial();

    return () => {
      cancelled = true;
    };
  }, [matchId, reloadTick]);

  // Persist latest scorecard snapshot for offline PWA viewing
  useEffect(() => {
    if (!match) return;
    try {
      localStorage.setItem(
        OFFLINE_CACHE_KEY,
        JSON.stringify({
          match,
          balls: balls.slice(0, 20),
          savedAt: Date.now(),
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [match, balls]);

  const handleBall = useCallback(
    (newBall: BallData, updatedMatch: MatchData | null) => {
      if (updatedMatch && updatedMatch.lastSeq >= latestMatchSeqRef.current) {
        const isNewMatch =
          matchStartSeqRef.current !== null &&
          updatedMatch.matchStartSeq !== matchStartSeqRef.current;

        matchStartSeqRef.current = updatedMatch.matchStartSeq;
        latestMatchSeqRef.current = updatedMatch.lastSeq;
        setMatch(updatedMatch);

        if (newBall.isWicket) {
          onWicket(newBall, updatedMatch);
        }

        if (isNewMatch) {
          setSummary(null);
          setBalls([newBall]);
          return;
        }
      }

      const activeStartSeq = matchStartSeqRef.current ?? 0;
      if (newBall.seq <= activeStartSeq) {
        return;
      }

      setBalls((prev) => mergeBallOrdered(prev, newBall, 40));
    },
    [onWicket],
  );

  const handleCommentary = useCallback(
    (_ballId: string, seq: number, commentary: string) => {
      setBalls((prev) =>
        prev.map((b) => (b.seq === seq ? { ...b, commentary } : b)),
      );
    },
    [],
  );

  const handleChat = useCallback((msg: ChatMessageData) => {
    setChatMessages((prev) =>
      prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
    );
  }, []);

  const handleSummary = useCallback(
    (innings: number, text: string, summaryMatchStartSeq?: number) => {
      if (
        summaryMatchStartSeq !== undefined &&
        matchStartSeqRef.current !== null &&
        summaryMatchStartSeq !== matchStartSeqRef.current
      ) {
        return;
      }
      setSummary({ innings, text });
    },
    [],
  );

  const handleLeaderboardUpdate = useCallback(() => {
    setPredictionTick((t) => t + 1);
  }, []);

  // Never show an Innings 2 summary while a new match is live in Innings 1
  const visibleSummary =
    summary &&
    match &&
    match.currentInnings === 1 &&
    match.status === "live" &&
    summary.innings === 2
      ? null
      : summary;

  return {
    match,
    balls,
    initialLastSeq,
    summary: visibleSummary,
    chatMessages,
    loading,
    error,
    predictionTick,
    retry,
    handleBall,
    handleCommentary,
    handleChat,
    handleSummary,
    handleLeaderboardUpdate,
  };
}
