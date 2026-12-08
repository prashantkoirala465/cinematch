import Link from "next/link";

import { GitHubIcon } from "../icons/github-icon";
import { Wordmark } from "./wordmark";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-mist-100/5 bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Wordmark />

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="rounded-full px-3 py-2 text-sm text-mist-300 transition-colors hover:text-mist-100"
          >
            Discover
          </Link>
          <Link
            href="/#how-it-works"
            className="hidden rounded-full px-3 py-2 text-sm text-mist-300 transition-colors hover:text-mist-100 sm:block"
          >
            How it works
          </Link>
          <a
            href="https://github.com/prashantkoirala465/cinematch"
            target="_blank"
            rel="noreferrer"
            className="ml-1 grid size-9 place-items-center rounded-full text-mist-300 transition-colors hover:bg-mist-100/5 hover:text-mist-100"
            aria-label="View source on GitHub"
          >
            <GitHubIcon className="size-4.5" />
          </a>
        </nav>
      </div>
    </header>
  );
}
