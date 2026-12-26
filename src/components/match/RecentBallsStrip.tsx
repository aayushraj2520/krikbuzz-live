"use client";

import type { BallData } from "@/types/match";
import { BallOutcomeBadge } from "./BallOutcomeBadge";

interface RecentBallsStripProps {
  balls: BallData[];
}

export function RecentBallsStrip({ balls }: RecentBallsStripProps) {
  const lastSix = balls.slice(0, 6).reverse();

  if (lastSix.length === 0) return null;

  return (
    <div className="mt-3 flex items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
        Recent
      </span>
      <div className="flex flex-wrap items-center gap-1.5" aria-label="Last 6 deliveries">
        {lastSix.map((ball) => (
          <BallOutcomeBadge key={ball.id} ball={ball} />
        ))}
      </div>
    </div>
  );
}
