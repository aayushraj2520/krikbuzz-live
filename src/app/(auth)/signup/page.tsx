"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FiEye, FiEyeOff, FiLock, FiMail, FiUser } from "react-icons/fi";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";

export default function SignupPage() {
  // 1. Hooks
  const router = useRouter();
  const [name, setName] = useState("");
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
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Sign up failed");
        return;
      }

      localStorage.setItem("krikbuzz_token", data.token);
      setName("");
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
      title="Create your account"
      subtitle="Join Krikbuzz Live to predict overs and chat with fans in real time."
    >
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="signup-name"
            className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Full Name
          </label>
          <div className="relative">
            <FiUser
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              id="signup-name"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              placeholder="Virat Fan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-transparent py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#009270] focus-visible:ring-2 focus-visible:ring-[#009270]/30 dark:border-zinc-700"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="signup-email"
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
              id="signup-email"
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
            htmlFor="signup-password"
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
              id="signup-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Min 6 characters"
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
          {loading ? "Creating account..." : "Sign Up"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#007a5e] hover:underline dark:text-emerald-400"
        >
          Sign in
        </Link>
      </p>
    </AuthCardLayout>
  );
}
