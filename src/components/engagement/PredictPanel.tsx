"use client";

import { useEffect, useState } from "react";
import type { MatchData } from "@/types/match";
import { LeaderboardCard, type LeaderboardEntry } from "./LeaderboardCard";
import {
  PendingPredictionsList,
  type PendingPrediction,
} from "./PendingPredictionsList";
import { PredictionForm, type RunBucket } from "./PredictionForm";

interface PredictPanelProps {
  matchId?: string;
  match: MatchData | null;
  token: string | null;
}

export function PredictPanel({
  matchId = "demo",
  match,
  token,
}: PredictPanelProps) {
  // 1. Hooks
  const [selectedOverOverride, setSelectedOverOverride] = useState<number | null>(
    null,
  );
  const [bucket, setBucket] = useState<RunBucket>("6-10");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [pendingPredictions, setPendingPredictions] = useState<
    PendingPrediction[]
  >([]);
  const [refreshTick, setRefreshTick] = useState(0);

  // 2. Derived state
  const currentOver = match?.currentOver ?? 0;
  const legalBallsInOver = match?.legalBallsInOver ?? 0;
  const currentInnings = match?.currentInnings ?? 1;
  const matchStartSeq = match?.matchStartSeq ?? 0;

  // Next over that has not started yet (if balls have been bowled in currentOver+1, skip to +2)
  const nextOpenOver =
    legalBallsInOver > 0 ? currentOver + 2 : currentOver + 1;
  const isInningsLocked =
    match?.status === "completed" || nextOpenOver > 5;

  const selectedOver =
    selectedOverOverride !== null &&
    selectedOverOverride >= nextOpenOver &&
    selectedOverOverride <= 5
      ? selectedOverOverride
      : Math.min(nextOpenOver, 5);

  const activePending = pendingPredictions
    .filter(
      (p) =>
        p.matchStartSeq === matchStartSeq &&
        p.innings === currentInnings &&
        p.over > currentOver,
    )
    .sort((a, b) => a.over - b.over);

  const isSelectedOverLocked = activePending.some(
    (p) => p.over === selectedOver,
  );

  // 3. Effects
  useEffect(() => {
    let cancelled = false;

    const loadLeaderboard = async () => {
      try {
        const res = await fetch(`/api/matches/${matchId}/leaderboard`);
        const data = await res.json();
        if (cancelled) return;
        if (Array.isArray(data.leaderboard)) {
          setLeaderboard(data.leaderboard);
          setLeaderboardError(null);
        }
      } catch {
        if (!cancelled) {
          setLeaderboardError("Unable to load leaderboard.");
        }
      } finally {
        if (!cancelled) setLeaderboardLoading(false);
      }
    };

    void loadLeaderboard();
    const timer = setInterval(loadLeaderboard, 6000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [matchId, refreshTick]);

  // 4. Handlers
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!token) {
      setFeedback({
        type: "err",
        text: "Please Log In first to submit a prediction.",
      });
      return;
    }

    if (isInningsLocked) {
      setFeedback({
        type: "err",
        text: "Final over is already underway - wait for the next innings.",
      });
      return;
    }

    if (isSelectedOverLocked) {
      setFeedback({
        type: "err",
        text: `You already locked a prediction for Over ${selectedOver}.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const targetOver = Number(selectedOver);
      const res = await fetch(`/api/matches/${matchId}/predictions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          innings: currentInnings,
          over: targetOver,
          bucket,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Prediction failed" });
        return;
      }

      setPendingPredictions((prev) => [
        ...prev.filter(
          (p) =>
            !(
              p.matchStartSeq === matchStartSeq &&
              p.innings === currentInnings &&
              p.over === targetOver
            ),
        ),
        {
          matchStartSeq,
          innings: currentInnings,
          over: targetOver,
          bucket,
        },
      ]);

      setFeedback({
        type: "ok",
        text: `Locked! Predicted ${bucket} runs for Innings ${currentInnings}, Over ${targetOver}.`,
      });

      setBucket("6-10");
      setSelectedOverOverride(Math.min(targetOver + 1, 5));
      setRefreshTick((t) => t + 1);
    } catch {
      setFeedback({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Render
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#16161a]">
        <PredictionForm
          currentInnings={currentInnings}
          currentOver={currentOver}
          nextOpenOver={Math.min(nextOpenOver, 5)}
          selectedOver={selectedOver}
          bucket={bucket}
          isInningsLocked={isInningsLocked}
          isSelectedOverLocked={isSelectedOverLocked}
          submitting={submitting}
          feedback={feedback}
          onOverChange={setSelectedOverOverride}
          onBucketChange={setBucket}
          onSubmit={handleSubmit}
        />

        <PendingPredictionsList
          currentInnings={currentInnings}
          currentOver={currentOver}
          predictions={activePending}
        />
      </div>

      <LeaderboardCard
        entries={leaderboard}
        loading={leaderboardLoading}
        error={leaderboardError}
      />
    </div>
  );
}
