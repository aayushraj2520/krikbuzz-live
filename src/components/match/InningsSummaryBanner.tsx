"use client";

interface InningsSummaryBannerProps {
  innings: number;
  text: string;
}

export function InningsSummaryBanner({
  innings,
  text,
}: InningsSummaryBannerProps) {
  return (
    <section
      aria-label={`AI Innings ${innings} Highlights`}
      className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5"
    >
      <h2 className="mb-1 text-xs font-bold uppercase tracking-wider text-[#007a5e] dark:text-emerald-400">
        AI Innings {innings} Highlights
      </h2>
      <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
        {text}
      </p>
    </section>
  );
}
