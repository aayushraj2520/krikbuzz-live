"use client";

export const RUN_BUCKETS = ["0-5", "6-10", "11+"] as const;
export type RunBucket = (typeof RUN_BUCKETS)[number];

export interface OverOption {
  over: number;
  state: "open" | "locked" | "predicted";
}

interface PredictionFormProps {
  targetInnings: number;
  currentInnings: number;
  currentOver: number;
  overOptions: OverOption[];
  selectedOver: number | null;
  bucket: RunBucket;
  allLocked: boolean;
  submitting: boolean;
  feedback: { type: "ok" | "err"; text: string } | null;
  onOverChange: (over: number) => void;
  onBucketChange: (bucket: RunBucket) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PredictionForm({
  targetInnings,
  currentInnings,
  currentOver,
  overOptions,
  selectedOver,
  bucket,
  allLocked,
  submitting,
  feedback,
  onOverChange,
  onBucketChange,
  onSubmit,
}: PredictionFormProps) {
  const canSubmit = !submitting && !allLocked && selectedOver !== null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold">
          Predict Runs for Over{targetInnings > currentInnings ? " (Innings 2)" : ""}
        </h2>
        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          Innings {currentInnings} • Completed {currentOver}/5 ov
        </span>
      </div>

      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
        Exact bucket ={" "}
        <span className="font-semibold text-[#007a5e] dark:text-emerald-400">
          +10 pts
        </span>{" "}
        • Adjacent bucket ={" "}
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          +3 pts
        </span>{" "}
        (one prediction per over, locked once the over starts)
      </p>

      {allLocked ? (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          All overs in this match are underway or completed. New predictions
          open as soon as the next match starts.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-3 space-y-3">
          <div>
            <span
              id="predict-over-label"
              className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Select Upcoming Over (Innings {targetInnings})
            </span>
            <div
              role="group"
              aria-labelledby="predict-over-label"
              className="grid grid-cols-5 gap-1.5"
            >
              {overOptions.map(({ over, state }) => {
                const isSelected = selectedOver === over;
                const isDisabled = state !== "open";
                return (
                  <button
                    key={over}
                    type="button"
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    onClick={() => onOverChange(over)}
                    className={`flex flex-col items-center rounded-lg border px-2 py-1.5 font-mono text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                      isSelected
                        ? "border-[#009270] bg-[#009270] text-white"
                        : state === "predicted"
                          ? "border-emerald-500/40 bg-emerald-500/10 text-[#007a5e] opacity-80 dark:text-emerald-400"
                          : state === "locked"
                            ? "border-zinc-200 bg-zinc-100 text-zinc-400 opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-600"
                            : "border-zinc-300 text-zinc-700 hover:border-[#009270] dark:border-zinc-700 dark:text-zinc-200"
                    }`}
                  >
                    <span className="font-bold tabular-nums">Ov {over}</span>
                    <span className="text-[10px] font-medium">
                      {state === "predicted"
                        ? "Saved"
                        : state === "locked"
                          ? "Locked"
                          : "Open"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <span
                id="predict-bucket-label"
                className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Runs Bucket
              </span>
              <div
                role="group"
                aria-labelledby="predict-bucket-label"
                className="grid grid-cols-3 gap-2"
              >
                {RUN_BUCKETS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={bucket === b}
                    onClick={() => onBucketChange(b)}
                    className={`rounded-lg border py-2 font-mono text-sm font-bold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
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
              disabled={!canSubmit}
              className="rounded-lg bg-[#009270] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : selectedOver === null
                  ? "All Predicted"
                  : `Predict Ov ${selectedOver}`}
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <p
          role={feedback.type === "err" ? "alert" : "status"}
          aria-live="polite"
          className={`mt-2.5 text-xs font-medium ${
            feedback.type === "ok"
              ? "text-[#007a5e] dark:text-emerald-400"
              : "text-red-600 dark:text-red-400"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
