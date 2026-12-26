"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { FiArrowLeft } from "react-icons/fi";

interface AuthCardLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthCardLayout({
  title,
  subtitle,
  children,
}: AuthCardLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-[#0F0F0F] dark:text-zinc-100">
      <header className="bg-[#009270] px-4 py-3 text-white shadow-sm">
        <div className="mx-auto flex max-w-md items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-xs font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <FiArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Live Match</span>
          </Link>
          <span className="text-base font-extrabold tracking-tight">
            krik
            <span className="ml-0.5 rounded-full bg-white px-1.5 py-0.5 text-[#009270]">
              buzz
            </span>
          </span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#16161a]">
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {subtitle}
          </p>
          {children}
        </div>
      </main>
    </div>
  );
}
