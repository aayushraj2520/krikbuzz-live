"use client";

import type { KeyboardEvent } from "react";

export type MatchTabKey = "commentary" | "predict" | "chat" | "ask";

interface MatchTabNavProps {
  activeTab: MatchTabKey;
  onChange: (tab: MatchTabKey) => void;
}

const TABS: ReadonlyArray<{ key: MatchTabKey; label: string }> = [
  { key: "commentary", label: "Live" },
  { key: "predict", label: "Predict" },
  { key: "chat", label: "Chat" },
  { key: "ask", label: "Ask AI" },
];

export function MatchTabNav({ activeTab, onChange }: MatchTabNavProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onChange(TABS[(idx + 1) % TABS.length].key);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onChange(TABS[(idx - 1 + TABS.length) % TABS.length].key);
    }
  };

  return (
    <nav
      role="tablist"
      aria-label="Match centre sections"
      className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#16161a]"
    >
      {TABS.map(({ key, label }, idx) => {
        const selected = activeTab === key;
        return (
          <button
            key={key}
            id={`tab-${key}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`panel-${key}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(key)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`rounded-lg py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
              selected
                ? "bg-[#009270] text-white shadow-sm"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            }`}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );
}
