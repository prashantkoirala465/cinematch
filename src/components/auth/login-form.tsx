"use client";

import { ArrowRight, Loader2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AuthMode = "signin" | "signup";

export function LoginForm({ nextPath = "/" }: { nextPath?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch(`/api/auth/${mode === "signup" ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(mode === "signup" ? { displayName } : {}),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(payload.error ?? "Authentication failed.");
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-border bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-ink-950">
        {mode === "signup" ? "Create your account" : "Sign in to CineMatch"}
      </h1>
      <p className="mt-1.5 text-sm text-ink-600">
        Sign in to build your shortlist, keep your taste profile and match films with someone.
      </p>

      <div className="mt-5 grid grid-cols-2 border-b border-border">
        {(
          [
            { id: "signin", label: "Sign in" },
            { id: "signup", label: "Sign up" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              setError(null);
            }}
            className={cn(
              "relative cursor-pointer py-2.5 text-xs font-semibold transition-colors",
              mode === tab.id
                ? "text-ink-950 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-crimson-500"
                : "text-ink-600 hover:text-ink-950",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode === "signup" ? (
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ink-800">Display name</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Alex"
              maxLength={40}
              autoComplete="nickname"
              className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink-950 outline-none focus:border-crimson-500"
            />
          </label>
        ) : null}

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-ink-800">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink-950 outline-none focus:border-crimson-500"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-ink-800">Password</span>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink-950 outline-none focus:border-crimson-500"
          />
        </label>

        {error ? (
          <p role="alert" className="rounded-lg bg-crimson-50 px-3 py-2 text-xs text-crimson-600">
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={loading} className="w-full" size="lg">
          {loading ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : mode === "signup" ? (
            <UserPlus aria-hidden="true" />
          ) : (
            <ArrowRight aria-hidden="true" />
          )}
          {mode === "signup" ? "Create account" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
