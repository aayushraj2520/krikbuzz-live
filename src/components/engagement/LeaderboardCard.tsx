"use client";

export interface LeaderboardEntry {
  userId: string;
  userName?: string;
  name?: string;
  totalPoints: number;
}

interface LeaderboardCardProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  error: string | null;
}

export function LeaderboardCard({
  entries,
  loading,
  error,
}: LeaderboardCardProps) {
  return (
    <section
      aria-label="Prediction leaderboard"
      className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#16161a]"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold">Live Leaderboard</h2>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Auto-updates
        </span>
      </div>

      {loading && entries.length === 0 ? (
        <div className="space-y-2">
          <div className="h-8 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-8 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        </div>
      ) : error ? (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : entries.length === 0 ? (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          No scored predictions yet. Be the first to predict an over!
        </p>
      ) : (
        <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {entries.map((row, idx) => (
            <li
              key={row.userId}
              className="flex items-center justify-between py-2 text-sm"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-100 font-mono text-xs font-bold tabular-nums dark:bg-zinc-800">
                  {idx + 1}
                </span>
                <span className="font-medium">
                  {row.userName || row.name || "Fan"}
                </span>
              </div>
              <span className="font-mono font-bold tabular-nums text-[#007a5e] dark:text-emerald-400">
                {row.totalPoints} pts
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
