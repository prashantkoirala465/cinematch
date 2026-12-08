"use client";

import { LogOut, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type UserMenuProps = {
  userEmail: string | null;
  displayName: string | null;
};

export function UserMenu({ userEmail, displayName }: UserMenuProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  if (!userEmail) {
    return (
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-white px-3 py-1.5 text-xs font-medium whitespace-nowrap text-ink-950 transition-colors hover:bg-surface sm:text-sm"
      >
        <User className="size-3.5 text-ink-600" aria-hidden="true" />
        Sign in
      </Link>
    );
  }

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setSigningOut(true);
    await supabase.auth.signOut();
    router.refresh();
    setSigningOut(false);
  }

  const label = displayName || userEmail.split("@")[0];

  return (
    <div className="flex items-center gap-1.5">
      <span
        title={userEmail}
        className="hidden items-center gap-1.5 rounded-md bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-950 sm:inline-flex"
      >
        <User className="size-3.5 text-crimson-500" aria-hidden="true" />
        <span className="max-w-28 truncate">{label}</span>
      </span>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        aria-label="Sign out"
        title="Sign out"
        className="grid size-8 cursor-pointer place-items-center rounded-md border border-border text-ink-600 transition-colors hover:bg-surface hover:text-ink-950"
      >
        <LogOut className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
