"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { IconType } from "react-icons";
import { FiLogIn, FiLogOut, FiUser, FiUserPlus, FiX } from "react-icons/fi";
import type { AuthUser } from "@/types/match";

interface NavItem {
  href: string;
  label: string;
  icon: IconType;
}

interface MobileNavDrawerProps {
  open: boolean;
  pathname: string;
  navLinks: NavItem[];
  user: AuthUser | null;
  onClose: () => void;
  onLogout: () => void;
}

export function MobileNavDrawer({
  open,
  pathname,
  navLinks,
  user,
  onClose,
  onLogout,
}: MobileNavDrawerProps) {
  // 1. Effects
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  // 2. Render
  return (
    <div
      className="fixed inset-0 z-50 flex sm:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-white text-zinc-900 shadow-2xl dark:bg-[#131316] dark:text-zinc-100">
        <div className="flex items-center justify-between bg-[#009270] px-4 py-3.5 text-white">
          <span className="text-base font-bold">Menu</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-md p-1 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <FiX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 divide-y divide-zinc-100 dark:divide-zinc-800">
          {user && (
            <div className="flex items-center gap-3 px-4 py-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#009270]/15 text-[#009270]">
                <FiUser className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{user.name}</div>
                <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {user.email}
                </div>
              </div>
            </div>
          )}

          <nav className="py-1" aria-label="Primary">
            {navLinks.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 px-4 py-3 text-sm font-medium transition ${
                    active
                      ? "bg-emerald-500/10 text-[#009270] dark:text-emerald-400"
                      : "hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="py-1">
            {user ? (
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-red-600 transition hover:bg-zinc-100 dark:text-red-400 dark:hover:bg-zinc-800/70"
              >
                <FiLogOut className="h-4 w-4" aria-hidden="true" />
                <span>Logout</span>
              </button>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={onClose}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium transition hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                >
                  <FiLogIn className="h-4 w-4 text-[#009270]" aria-hidden="true" />
                  <span>Log In</span>
                </Link>
                <Link
                  href="/signup"
                  onClick={onClose}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium transition hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                >
                  <FiUserPlus className="h-4 w-4 text-[#009270]" aria-hidden="true" />
                  <span>Create Account</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
