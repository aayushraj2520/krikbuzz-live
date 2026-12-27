"use client";

import type { RunBucket } from "./PredictionForm";

export interface FanPredictionItem {
  id: string;
  matchStartSeq: number;
  innings: number;
  over: number;
  bucket: RunBucket;
  pointsAwarded: number | null;
}

interface PendingPredictionsListProps {
  currentInnings: number;
  currentOver: number;
  predictions: FanPredictionItem[];
}

export function PendingPredictionsList({
  currentInnings,
  currentOver,
  predictions,
}: PendingPredictionsListProps) {
  return (
    <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
          Your Match Predictions
        </span>
        <span className="text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
          {predictions.length} total
        </span>
      </div>

      {predictions.length === 0 ? (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          No predictions yet in this match. Pick an open over above.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {predictions.map((p) => {
            const isScored = p.pointsAwarded !== null;
            const isLiveOver =
              p.innings === currentInnings && p.over === currentOver + 1;

            return (
              <div
                key={`${p.innings}-${p.over}`}
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                  isScored
                    ? p.pointsAwarded! > 0
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "border-zinc-200 bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-900/60"
                    : "border-emerald-500/30 bg-emerald-500/5"
                }`}
              >
                <span className="font-mono font-bold tabular-nums text-zinc-800 dark:text-zinc-100">
                  Inn {p.innings} • Ov {p.over}
                </span>
                <span className="rounded bg-[#009270] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-white">
                  {p.bucket}
                </span>
                {isScored ? (
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      p.pointsAwarded! > 0
                        ? "text-[#007a5e] dark:text-emerald-400"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    +{p.pointsAwarded} pts
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-400">
                    {isLiveOver ? "In Progress" : "Pending"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
