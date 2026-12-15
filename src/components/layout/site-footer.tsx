import { TmdbLogo } from "../brand/cinema-vectors";
import { Wordmark } from "./wordmark";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <Wordmark />
          <p className="max-w-sm text-sm text-ink-600">
            Swipe through people who love the same films. Match, compare shelves, settle movie
            night.
          </p>
        </div>

        <div className="flex flex-col gap-1.5 text-xs leading-relaxed text-ink-400 md:items-end md:text-right">
          <div className="flex items-center gap-2 text-ink-600">
            <TmdbLogo />
          </div>
          <p>
            This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming
            availability provided by JustWatch.
          </p>
          <p>© {new Date().getFullYear()} CineMatch.</p>
        </div>
      </div>
    </footer>
  );
}
