"use client";

import type { BallData } from "@/types/match";
import { CommentaryItem } from "./CommentaryItem";
import { InningsSummaryBanner } from "./InningsSummaryBanner";

interface CommentaryFeedProps {
  balls: BallData[];
  summary: { innings: number; text: string } | null;
  loading?: boolean;
}

export function CommentaryFeed({
  balls,
  summary,
  loading = false,
}: CommentaryFeedProps) {
  if (loading && balls.length === 0) {
    return (
      <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#16161a]">
        <div className="h-12 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-12 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-12 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {summary && (
        <InningsSummaryBanner innings={summary.innings} text={summary.text} />
      )}

      {balls.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-[#16161a] dark:text-zinc-400">
          Waiting for the next delivery...
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800/80 dark:border-zinc-800 dark:bg-[#16161a]">
          {balls.map((ball) => (
            <CommentaryItem key={ball.id} ball={ball} />
          ))}
        </div>
      )}
    </div>
  );
}
