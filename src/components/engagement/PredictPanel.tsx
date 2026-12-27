"use client";

import { useEffect, useState } from "react";
import type { BallData, MatchData } from "@/types/match";
import { LeaderboardCard, type LeaderboardEntry } from "./LeaderboardCard";
import {
  PendingPredictionsList,
  type FanPredictionItem,
} from "./PendingPredictionsList";
import {
  PredictionForm,
  type OverOption,
  type RunBucket,
} from "./PredictionForm";

interface PredictPanelProps {
  matchId?: string;
  match: MatchData | null;
  balls: BallData[];
  token: string | null;
  predictionTick?: number;
}

const TOTAL_OVERS = [1, 2, 3, 4, 5] as const;

export function PredictPanel({
  matchId = "demo",
  match,
  balls,
  token,
  predictionTick = 0,
}: PredictPanelProps) {
  // 1. Hooks
  const [selectedOverOverride, setSelectedOverOverride] = useState<
    number | null
  >(null);
  const [bucket, setBucket] = useState<RunBucket>("6-10");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [myPredictions, setMyPredictions] = useState<FanPredictionItem[]>([]);
  const [localRefreshTick, setLocalRefreshTick] = useState(0);

  // 2. Derived state
  const currentOver = match?.currentOver ?? 0;
  const legalBallsInOver = match?.legalBallsInOver ?? 0;
  const currentInnings = match?.currentInnings ?? 1;
  const matchStartSeq = match?.matchStartSeq ?? 0;
  const isCompleted = match?.status === "completed";

  // An over is locked if legal balls were bowled OR an opening wide/no-ball occurred
  const currentActiveOverStarted =
    legalBallsInOver > 0 ||
    balls.some(
      (b) =>
        b.innings === currentInnings &&
        b.over === currentOver + 1 &&
        b.seq > matchStartSeq,
    );

  const firstOpenInCurrent = currentActiveOverStarted
    ? currentOver + 2
    : currentOver + 1;

  // When Innings 1 Over 5 is underway, seamlessly open Innings 2 predictions
  const targetInnings =
    !isCompleted && currentInnings === 1 && firstOpenInCurrent > 5
      ? 2
      : currentInnings;

  const minOpenOver =
    targetInnings > currentInnings ? 1 : firstOpenInCurrent;

  const activePredictions = myPredictions.filter(
    (p) => p.matchStartSeq === matchStartSeq,
  );

  const overOptions: OverOption[] = TOTAL_OVERS.map((over) => {
    const alreadyPredicted = activePredictions.some(
      (p) => p.innings === targetInnings && p.over === over,
    );
    if (alreadyPredicted) {
      return { over, state: "predicted" };
    }
    if (isCompleted || over < minOpenOver) {
      return { over, state: "locked" };
    }
    return { over, state: "open" };
  });

  const openOvers = overOptions.filter((o) => o.state === "open");
  const allLocked = isCompleted || (targetInnings === 2 && minOpenOver > 5);

  const selectedOver =
    selectedOverOverride !== null &&
    openOvers.some((o) => o.over === selectedOverOverride)
      ? selectedOverOverride
      : (openOvers[0]?.over ?? null);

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
  }, [matchId, predictionTick, localRefreshTick]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    const loadMyPredictions = async () => {
      try {
        const res = await fetch(`/api/matches/${matchId}/predictions/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data.predictions)) {
          setMyPredictions(data.predictions);
        }
      } catch {
        // Ignore transient errors while offline
      }
    };

    void loadMyPredictions();
    return () => {
      cancelled = true;
    };
  }, [matchId, token, matchStartSeq, predictionTick, localRefreshTick]);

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

    if (allLocked || selectedOver === null) {
      setFeedback({
        type: "err",
        text: "No open overs available right now.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/predictions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          innings: targetInnings,
          over: selectedOver,
          bucket,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Prediction failed" });
        setLocalRefreshTick((t) => t + 1);
        return;
      }

      const created: FanPredictionItem = {
        id: data.prediction?.id ?? `${targetInnings}-${selectedOver}`,
        matchStartSeq,
        innings: targetInnings,
        over: selectedOver,
        bucket,
        pointsAwarded: null,
      };

      setMyPredictions((prev) => [
        ...prev.filter(
          (p) =>
            !(
              p.matchStartSeq === matchStartSeq &&
              p.innings === targetInnings &&
              p.over === selectedOver
            ),
        ),
        created,
      ]);

      setFeedback({
        type: "ok",
        text: `Locked! Predicted ${bucket} runs for Innings ${targetInnings}, Over ${selectedOver}.`,
      });

      setBucket("6-10");
      setSelectedOverOverride(null);
      setLocalRefreshTick((t) => t + 1);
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
          targetInnings={targetInnings}
          currentInnings={currentInnings}
          currentOver={currentOver}
          overOptions={overOptions}
          selectedOver={selectedOver}
          bucket={bucket}
          allLocked={allLocked}
          submitting={submitting}
          feedback={feedback}
          onOverChange={setSelectedOverOverride}
          onBucketChange={setBucket}
          onSubmit={handleSubmit}
        />

        {token && (
          <PendingPredictionsList
            currentInnings={currentInnings}
            currentOver={currentOver}
            predictions={activePredictions}
          />
        )}
      </div>

      <LeaderboardCard
        entries={leaderboard}
        loading={leaderboardLoading}
        error={leaderboardError}
      />
    </div>
  );
}
