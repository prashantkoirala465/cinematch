import Link from "next/link";

import { getAuthenticatedUser } from "@/lib/api/server";

import { UserMenu } from "../auth/user-menu";
import { GitHubIcon } from "../icons/github-icon";
import { Wordmark } from "./wordmark";

export async function SiteHeader() {
  const user = await getAuthenticatedUser();

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-white">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Wordmark />

        <nav aria-label="Primary" className="flex items-center gap-1.5 sm:gap-2">
          {user ? (
            <>
              <Link
                href="/"
                className="hidden rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-ink-950 transition-colors hover:bg-surface sm:inline-flex"
              >
                Discover
              </Link>
              <Link
                href="/matches"
                className="hidden rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-ink-600 transition-colors hover:bg-surface hover:text-ink-950 sm:inline-flex"
              >
                Matches
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-ink-950 transition-colors hover:bg-surface sm:inline-flex"
            >
              How it works
            </Link>
          )}

          <Link
            href={user ? "/" : "/login"}
            className="inline-flex items-center rounded-md bg-crimson-500 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-crimson-600 sm:text-sm"
          >
            {user ? "Start swiping" : "Join CineMatch"}
          </Link>

          <UserMenu userEmail={user?.email ?? null} displayName={user?.displayName ?? null} />

          <a
            href="https://github.com/prashantkoirala465/cinematch"
            target="_blank"
            rel="noreferrer"
            className="hidden size-8 place-items-center rounded-md text-ink-600 transition-colors hover:bg-surface hover:text-ink-950 sm:grid"
            aria-label="View source on GitHub"
          >
            <GitHubIcon className="size-4.5" />
          </a>
        </nav>
      </div>
    </header>
  );
}
