"use client";

import { useCallback, useEffect, useState } from "react";
import type { MatchData } from "@/types/match";

interface LeaderboardEntry {
  userId: string;
  userName?: string;
  name?: string;
  totalPoints: number;
}

interface PendingPrediction {
  innings: number;
  over: number;
  bucket: RunBucket;
}

interface PredictPanelProps {
  match: MatchData | null;
  token: string | null;
}

const BUCKETS = ["0-5", "6-10", "11+"] as const;
type RunBucket = (typeof BUCKETS)[number];

export function PredictPanel({ match, token }: PredictPanelProps) {
  const currentOver = match?.currentOver ?? 1;
  const currentInnings = match?.currentInnings ?? 1;
  const matchStartSeq = match?.matchStartSeq ?? 0;
  const isInningsLocked = currentOver >= 5;
  const minUpcomingOver = Math.min(currentOver + 1, 5);

  const [over, setOver] = useState<number>(minUpcomingOver);
  const [bucket, setBucket] = useState<RunBucket>("6-10");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [pendingPredictions, setPendingPredictions] = useState<
    PendingPrediction[]
  >([]);

  // Clear pending list when a new match loop starts
  useEffect(() => {
    setPendingPredictions([]);
    setFeedback(null);
  }, [matchStartSeq]);

  // Keep target over synced to the next upcoming over when match progresses
  useEffect(() => {
    setOver(Math.min(currentOver + 1, 5));
  }, [currentOver, currentInnings]);

  const fetchLeaderboard = useCallback(async () => {
    try {
      const res = await fetch("/api/matches/demo/leaderboard");
      const data = await res.json();
      if (Array.isArray(data.leaderboard)) {
        setLeaderboard(data.leaderboard);
      }
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    fetchLeaderboard();
    const timer = setInterval(fetchLeaderboard, 6000);
    return () => clearInterval(timer);
  }, [fetchLeaderboard]);

  // Only show predictions whose results are not declared yet (current or upcoming overs)
  const activePending = pendingPredictions
    .filter((p) => p.innings === currentInnings && p.over >= currentOver)
    .sort((a, b) => a.over - b.over);

  const isSelectedOverAlreadyLocked = activePending.some(
    (p) => p.over === Number(over),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!token) {
      setFeedback({
        type: "err",
        text: "Please Sign In first to submit a prediction.",
      });
      return;
    }

    if (isInningsLocked) {
      setFeedback({
        type: "err",
        text: "Final over is already underway — wait for the next innings.",
      });
      return;
    }

    if (isSelectedOverAlreadyLocked) {
      setFeedback({
        type: "err",
        text: `You already locked a prediction for Over ${over}.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const targetOver = Number(over);
      const res = await fetch("/api/matches/demo/predictions", {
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

      // Add to pending predictions list
      setPendingPredictions((prev) => [
        ...prev.filter(
          (p) => !(p.innings === currentInnings && p.over === targetOver),
        ),
        { innings: currentInnings, over: targetOver, bucket },
      ]);

      setFeedback({
        type: "ok",
        text: `Locked! Predicted ${bucket} runs for Innings ${currentInnings}, Over ${targetOver}.`,
      });

      // Reset form and advance to next over
      setBucket("6-10");
      setOver((prev) => Math.min(prev + 1, 5));
      fetchLeaderboard();
    } catch {
      setFeedback({ type: "err", text: "Network error. Try again." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#131316]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Predict Runs for Next Over</h3>
          <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            Innings {currentInnings} • Now Over {currentOver}
          </span>
        </div>

        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Exact bucket ={" "}
          <span className="font-semibold text-[#009270]">+10 pts</span> •
          Adjacent bucket ={" "}
          <span className="font-semibold text-emerald-500">+3 pts</span> (one
          prediction per over, locked once the over starts)
        </p>

        {isInningsLocked ? (
          <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
            Over 5 is in progress — predictions for Innings {currentInnings} are
            locked. Next over predictions open when the next innings starts.
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-3 flex flex-wrap items-end gap-3"
          >
            <div className="w-28">
              <label className="mb-1 block text-xs font-medium text-zinc-500">
                Target Over
              </label>
              <input
                type="number"
                min={minUpcomingOver}
                max={5}
                value={over}
                onChange={(e) => setOver(Number(e.target.value))}
                className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm outline-none focus:border-[#009270] dark:border-zinc-700"
              />
            </div>

            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-xs font-medium text-zinc-500">
                Runs Bucket
              </label>
              <div className="grid grid-cols-3 gap-2">
                {BUCKETS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBucket(b)}
                    className={`rounded-lg border py-2 font-mono text-sm font-bold transition ${
                      bucket === b
                        ? "border-[#009270] bg-[#009270] text-white"
                        : "border-zinc-300 text-zinc-700 hover:border-[#009270] dark:border-zinc-700 dark:text-zinc-200"
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || isSelectedOverAlreadyLocked}
              className="rounded-lg bg-[#009270] px-5 py-2 text-sm font-bold text-white hover:bg-[#007a5e] disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : isSelectedOverAlreadyLocked
                  ? "Locked"
                  : "Predict"}
            </button>
          </form>
        )}

        {feedback && (
          <p
            className={`mt-2.5 text-xs font-medium ${
              feedback.type === "ok" ? "text-[#009270]" : "text-red-500"
            }`}
          >
            {feedback.text}
          </p>
        )}

        {/* Pending Predictions List (Result not declared yet) */}
        <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Your Pending Predictions (Innings {currentInnings})
            </span>
            <span className="text-[11px] text-zinc-400">
              {activePending.length} active
            </span>
          </div>

          {activePending.length === 0 ? (
            <p className="text-xs text-zinc-400">
              No pending predictions yet. Pick an upcoming over above!
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {activePending.map((p) => {
                const isLiveOver = p.over === currentOver;
                return (
                  <div
                    key={`${p.innings}-${p.over}`}
                    className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs"
                  >
                    <span className="font-mono font-bold text-zinc-800 dark:text-zinc-100">
                      Over {p.over}
                    </span>
                    <span className="rounded bg-[#009270] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                      {p.bucket} runs
                    </span>
                    <span className="text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">
                      {isLiveOver ? "In Progress" : "Locked"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#131316]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold">Live Leaderboard</h3>
          <span className="text-[11px] text-zinc-400">Auto-updates</span>
        </div>

        {leaderboard.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No scored predictions yet. Be the first to predict!
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {leaderboard.map((row, idx) => (
              <div
                key={row.userId}
                className="flex items-center justify-between py-2 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-100 font-mono text-xs font-bold dark:bg-zinc-800">
                    {idx + 1}
                  </span>
                  <span className="font-medium">
                    {row.userName || row.name || "Fan"}
                  </span>
                </div>
                <span className="font-mono font-bold text-[#009270]">
                  {row.totalPoints} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
