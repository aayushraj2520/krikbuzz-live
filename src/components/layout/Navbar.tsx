"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  FiChevronDown,
  FiLogIn,
  FiLogOut,
  FiMenu,
  FiMoon,
  FiRadio,
  FiSun,
  FiTv,
  FiUser,
  FiUserPlus,
  FiX,
} from "react-icons/fi";
import type { AuthUser } from "@/types/match";

interface NavbarProps {
  wsStatus?: "connecting" | "live" | "reconnecting";
  user: AuthUser | null;
  onAuthChange: (user: AuthUser | null, token: string | null) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function Navbar({
  wsStatus = "live",
  user,
  onAuthChange,
  isDark,
  onToggleTheme,
}: NavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  // Close profile dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("krikbuzz_token");
    onAuthChange(null, null);
    setDrawerOpen(false);
    setProfileOpen(false);
    router.refresh();
  };

  const navLinks = [
    { href: "/", label: "Live Scores", icon: FiRadio },
    { href: "/matches", label: "Matches", icon: FiTv },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#009270] text-white shadow-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-3 sm:px-4">
          {/* Left: Mobile Menu + Logo + Desktop Links */}
          <div className="flex items-center gap-3 sm:gap-6">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="rounded-md p-1.5 hover:bg-white/15 sm:hidden"
            >
              <FiMenu className="h-5 w-5" />
            </button>

            <Link
              href="/"
              className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight"
            >
              <span>
                krik
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[#009270]">
                  buzz
                </span>
              </span>
              <span className="hidden items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:inline-flex">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    wsStatus === "live"
                      ? "animate-pulse bg-emerald-300"
                      : "bg-amber-300"
                  }`}
                />
                {wsStatus === "live" ? "Live" : wsStatus}
              </span>
            </Link>

            <nav className="hidden items-center gap-1 sm:flex">
              {navLinks.map(({ href, label }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                      active
                        ? "bg-black/20 text-white"
                        : "text-white/90 hover:bg-white/15 hover:text-white"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Theme Toggle + Profile Dropdown (No direct Logout button) */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
            >
              {isDark ? (
                <FiSun className="h-4 w-4" />
              ) : (
                <FiMoon className="h-4 w-4" />
              )}
            </button>

            {user ? (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((o) => !o)}
                  className="flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5 text-xs font-semibold transition hover:bg-black/30"
                >
                  <FiUser className="h-3.5 w-3.5" />
                  <span className="max-w-[90px] truncate">{user.name}</span>
                  {user.role === "admin" && (
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black">
                      ADMIN
                    </span>
                  )}
                  <FiChevronDown className="h-3.5 w-3.5 opacity-80" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-xl border border-zinc-200 bg-white py-1.5 text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-[#131316] dark:text-zinc-100">
                    <div className="border-b border-zinc-100 px-3.5 py-2 dark:border-zinc-800">
                      <p className="truncate text-xs font-bold">{user.name}</p>
                      <p className="truncate text-[11px] text-zinc-500">
                        {user.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-semibold text-red-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                    >
                      <FiLogOut className="h-3.5 w-3.5" />
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/login"
                  className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#009270] transition hover:bg-emerald-50"
                >
                  <FiLogIn className="h-3.5 w-3.5" />
                  <span>Log In</span>
                </Link>
                <Link
                  href="/signup"
                  className="hidden items-center gap-1 rounded-full bg-black/25 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-black/40 sm:flex"
                >
                  <FiUserPlus className="h-3.5 w-3.5" />
                  <span>Sign Up</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex sm:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[80vw] flex-col bg-white text-zinc-900 shadow-2xl dark:bg-[#131316] dark:text-zinc-100">
            <div className="flex items-center justify-between bg-[#009270] px-4 py-3.5 text-white">
              <span className="text-base font-bold">Menu</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="rounded p-1 hover:bg-white/15"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 divide-y divide-zinc-100 dark:divide-zinc-800">
              {user && (
                <div className="flex items-center gap-3 px-4 py-3.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#009270]/15 text-[#009270]">
                    <FiUser className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">
                      {user.name}
                    </div>
                    <div className="truncate text-xs text-zinc-500">
                      {user.email}
                    </div>
                  </div>
                </div>
              )}

              <nav className="py-1">
                {navLinks.map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 text-sm font-medium ${
                      pathname === href
                        ? "bg-emerald-500/10 text-[#009270]"
                        : "hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </Link>
                ))}
              </nav>

              <div className="py-1">
                {user ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-red-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                  >
                    <FiLogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                ) : (
                  <>
                    <Link
                      href="/login"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                    >
                      <FiLogIn className="h-4 w-4 text-[#009270]" />
                      <span>Log In</span>
                    </Link>
                    <Link
                      href="/signup"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                    >
                      <FiUserPlus className="h-4 w-4 text-[#009270]" />
                      <span>Create Account</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
