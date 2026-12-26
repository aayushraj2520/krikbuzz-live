"use client";

import type { BallData } from "@/types/match";
import { BallOutcomeBadge } from "./BallOutcomeBadge";

interface CommentaryItemProps {
  ball: BallData;
}

export function CommentaryItem({ ball }: CommentaryItemProps) {
  return (
    <article className="flex items-start gap-3 p-3.5">
      <div className="flex flex-col items-center gap-1 pt-0.5">
        <span className="font-mono text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
          {ball.over - 1}.{ball.ballInOver}
        </span>
        <BallOutcomeBadge ball={ball} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {ball.bowler} to {ball.batsman}
        </div>
        <p className="mt-0.5 text-sm leading-snug text-zinc-900 dark:text-zinc-100">
          {ball.commentary ?? (
            <span className="italic text-zinc-500 dark:text-zinc-400">
              Generating AI commentary...
            </span>
          )}
        </p>
      </div>
    </article>
  );
}
