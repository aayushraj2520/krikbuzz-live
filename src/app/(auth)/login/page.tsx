"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  FiArrowLeft,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiShield,
  FiUser,
} from "react-icons/fi";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-[#0F0F0F] dark:text-zinc-100">
      <div className="bg-[#009270] px-4 py-3 text-white shadow-sm">
        <div className="mx-auto flex max-w-md items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-xs font-semibold hover:underline"
          >
            <FiArrowLeft className="h-4 w-4" />
            Back to Live Match
          </Link>
          <span className="text-base font-extrabold tracking-tight">
            krik
            <span className="rounded-full bg-white px-1.5 py-0.5 text-[#009270]">
              buzz
            </span>
          </span>
        </div>
      </div>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#131316]">
          <h1 className="text-xl font-bold">Welcome back</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Sign in to predict overs, join fan chat, and track the leaderboard.
          </p>

          {/* Quick Demo Credentials */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail("fan@krikbuzz.live");
                setPassword("Fan@123");
              }}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 py-2 text-xs font-semibold hover:border-[#009270] hover:text-[#009270] dark:border-zinc-700"
            >
              <FiUser className="h-3.5 w-3.5" />
              Demo Fan
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@krikbuzz.live");
                setPassword("Admin@123");
              }}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 py-2 text-xs font-semibold hover:border-[#009270] hover:text-[#009270] dark:border-zinc-700"
            >
              <FiShield className="h-3.5 w-3.5" />
              Demo Admin
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">
                Email Address
              </label>
              <div className="relative">
                <FiMail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-transparent py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#009270] dark:border-zinc-700"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">
                Password
              </label>
              <div className="relative">
                <FiLock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-transparent py-2.5 pl-9 pr-10 text-sm outline-none focus:border-[#009270] dark:border-zinc-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                >
                  {showPassword ? (
                    <FiEyeOff className="h-4 w-4" />
                  ) : (
                    <FiEye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-500">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#009270] py-2.5 text-sm font-bold text-white transition hover:bg-[#007a5e] disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-zinc-500">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[#009270] hover:underline"
            >
              Create one
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
