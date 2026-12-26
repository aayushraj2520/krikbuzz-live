"use client";

import { FiAlertTriangle, FiRefreshCw } from "react-icons/fi";

interface ScoreboardErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ScoreboardErrorState({
  message,
  onRetry,
}: ScoreboardErrorStateProps) {
  return (
    <section
      role="alert"
      className="flex flex-col items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-5 text-center sm:flex-row sm:text-left"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-600 dark:text-red-400">
          <FiAlertTriangle className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Could not load live match
          </h2>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            {message}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onRetry}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#009270] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
      >
        <FiRefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Retry</span>
      </button>
    </section>
  );
}
