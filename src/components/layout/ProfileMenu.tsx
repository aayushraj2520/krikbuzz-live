"use client";

import { useEffect, useRef, useState } from "react";
import { FiChevronDown, FiLogOut, FiUser } from "react-icons/fi";
import type { AuthUser } from "@/types/match";

interface ProfileMenuProps {
  user: AuthUser;
  onLogout: () => void;
}

export function ProfileMenu({ user, onLogout }: ProfileMenuProps) {
  // 1. Hooks
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // 2. Derived state
  const isAdmin = user.role === "admin";

  // 3. Effects
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // 4. Handlers
  const handleLogoutClick = () => {
    setOpen(false);
    onLogout();
  };

  // 5. Render
  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5 text-xs font-semibold transition hover:bg-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        <FiUser className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="max-w-[90px] truncate">{user.name}</span>
        {isAdmin && (
          <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black">
            ADMIN
          </span>
        )}
        <FiChevronDown
          className={`h-3.5 w-3.5 opacity-80 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 rounded-xl border border-zinc-200 bg-white py-1.5 text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-[#16161a] dark:text-zinc-100"
        >
          <div className="border-b border-zinc-100 px-3.5 py-2 dark:border-zinc-800">
            <p className="truncate text-xs font-bold">{user.name}</p>
            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              {user.email}
            </p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogoutClick}
            className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-zinc-100 dark:text-red-400 dark:hover:bg-zinc-800/70"
          >
            <FiLogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      )}
    </div>
  );
}
