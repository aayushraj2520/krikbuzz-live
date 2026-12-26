"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiShield,
  FiUser,
} from "react-icons/fi";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";

export default function LoginPage() {
  // 1. Hooks
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // 2. Handlers
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid email or password");
        return;
      }

      localStorage.setItem("krikbuzz_token", data.token);
      setEmail("");
      setPassword("");
      router.push("/");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // 3. Render
  return (
    <AuthCardLayout
      title="Welcome back"
      subtitle="Sign in to predict overs, join fan chat, and track the leaderboard."
    >
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setEmail("fan@krikbuzz.live");
            setPassword("Fan@123");
          }}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 py-2 text-xs font-semibold transition hover:border-[#009270] hover:text-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] dark:border-zinc-700 dark:hover:text-emerald-400"
        >
          <FiUser className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Demo Fan</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setEmail("admin@krikbuzz.live");
            setPassword("Admin@123");
          }}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 py-2 text-xs font-semibold transition hover:border-[#009270] hover:text-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] dark:border-zinc-700 dark:hover:text-emerald-400"
        >
          <FiShield className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Demo Admin</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Email Address
          </label>
          <div className="relative">
            <FiMail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-transparent py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#009270] focus-visible:ring-2 focus-visible:ring-[#009270]/30 dark:border-zinc-700"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Password
          </label>
          <div className="relative">
            <FiLock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-transparent py-2.5 pl-9 pr-10 text-sm outline-none focus:border-[#009270] focus-visible:ring-2 focus-visible:ring-[#009270]/30 dark:border-zinc-700"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
            >
              {showPassword ? (
                <FiEyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <FiEye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[#009270] py-2.5 text-sm font-bold text-white transition hover:bg-[#007a5e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-semibold text-[#007a5e] hover:underline dark:text-emerald-400"
        >
          Create one
        </Link>
      </p>
    </AuthCardLayout>
  );
}
