"use client";

import { FiWifiOff } from "react-icons/fi";

export function OfflineBanner() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300"
    >
      <FiWifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        You are offline - showing your last cached scorecard. Live updates will
        resume automatically when reconnected.
      </span>
    </div>
  );
}
