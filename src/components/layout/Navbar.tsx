"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import {
  FiLogIn,
  FiMenu,
  FiMoon,
  FiRadio,
  FiSun,
  FiTv,
  FiUserPlus,
} from "react-icons/fi";
import type { AuthUser } from "@/types/match";
import { MobileNavDrawer } from "./MobileNavDrawer";
import { ProfileMenu } from "./ProfileMenu";

interface NavbarProps {
  wsStatus?: "connecting" | "live" | "reconnecting";
  user: AuthUser | null;
  onAuthChange: (user: AuthUser | null, token: string | null) => void;
}

const NAV_LINKS = [
  { href: "/", label: "Live Scores", icon: FiRadio },
  { href: "/matches", label: "Matches", icon: FiTv },
];

function subscribeNoop() {
  return () => {};
}

export function Navbar({ wsStatus = "live", user, onAuthChange }: NavbarProps) {
  // 1. Hooks
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  // 2. Derived state
  const isDark = mounted ? resolvedTheme === "dark" : true;
  const statusDotColor =
    wsStatus === "live" ? "bg-emerald-300 animate-pulse" : "bg-amber-300";

  // 3. Handlers
  const handleToggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  const handleLogout = () => {
    onAuthChange(null, null);
    setDrawerOpen(false);
    router.refresh();
  };

  // 4. Render
  return (
    <>
      <header className="sticky top-0 z-40 bg-[#009270] text-white shadow-sm">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-3 sm:px-4">
          <div className="flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:hidden"
            >
              <FiMenu className="h-5 w-5" aria-hidden="true" />
            </button>

            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-extrabold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>
                krik
                <span className="ml-0.5 rounded-full bg-white px-1.5 py-0.5 text-[#009270]">
                  buzz
                </span>
              </span>
              <span
                role="status"
                aria-label={`Connection status: ${wsStatus}`}
                className="hidden items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:inline-flex"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${statusDotColor}`}
                  aria-hidden="true"
                />
                {wsStatus}
              </span>
            </Link>

            <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
              {NAV_LINKS.map(({ href, label }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isDark ? (
                <FiSun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <FiMoon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {user ? (
              <ProfileMenu user={user} onLogout={handleLogout} />
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/login"
                  className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#009270] transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <FiLogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Log In</span>
                </Link>
                <Link
                  href="/signup"
                  className="hidden items-center gap-1 rounded-full bg-black/25 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:flex"
                >
                  <FiUserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Up</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <MobileNavDrawer
        open={drawerOpen}
        pathname={pathname}
        navLinks={NAV_LINKS}
        user={user}
        onClose={() => setDrawerOpen(false)}
        onLogout={handleLogout}
      />
    </>
  );
}
