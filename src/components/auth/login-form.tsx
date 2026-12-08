"use client";

import { ArrowRight, Loader2, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseClientConfigured } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

type AuthMode = "signin" | "signup" | "magic";

export function LoginForm({ nextPath = "/?mode=duo" }: { nextPath?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Supabase credentials are not set yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "magic") {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (otpError) throw otpError;
        setMessage("Check your inbox for a sign-in link.");
        return;
      }

      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName.trim() || email.split("@")[0] },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          router.push(nextPath);
          router.refresh();
        } else {
          setMessage("Account created. Check your email to confirm, then sign in.");
        }
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw signInError;

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-border bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-ink-950">
        {mode === "signup"
          ? "Create your account"
          : mode === "magic"
            ? "Sign in with email link"
            : "Sign in to CineMatch"}
      </h1>
      <p className="mt-1.5 text-sm text-ink-600">
        Required to host or join live two-player rooms and save your movie taste graph.
      </p>

      {!isSupabaseClientConfigured ? (
        <div className="mt-4 rounded-lg border border-crimson-500/30 bg-crimson-50 p-3 text-xs leading-relaxed text-ink-800">
          Supabase is not configured in this environment. Set{" "}
          <code className="font-semibold">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-semibold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> and run{" "}
          <code className="font-semibold">supabase/migrations/0001_pgrouting_graph.sql</code>.
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-3 border-b border-border">
        {(
          [
            { id: "signin", label: "Sign in" },
            { id: "signup", label: "Sign up" },
            { id: "magic", label: "Magic link" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              setError(null);
              setMessage(null);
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
              maxLength={32}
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

        {mode !== "magic" ? (
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ink-800">Password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink-950 outline-none focus:border-crimson-500"
            />
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-lg bg-crimson-50 px-3 py-2 text-xs text-crimson-600">
            {error}
          </p>
        ) : null}

        {message ? (
          <p className="rounded-lg bg-surface px-3 py-2 text-xs text-ink-950">{message}</p>
        ) : null}

        <Button type="submit" disabled={loading} className="w-full" size="lg">
          {loading ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : mode === "magic" ? (
            <Mail aria-hidden="true" />
          ) : (
            <ArrowRight aria-hidden="true" />
          )}
          {mode === "signup" ? "Create account" : mode === "magic" ? "Send magic link" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
