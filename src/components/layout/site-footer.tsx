import { Wordmark } from "./wordmark";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-mist-100/5">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3">
          <Wordmark />
          <p className="max-w-sm text-sm text-mist-500">
            Swipe through films, keep a shortlist, and settle movie night without the forty-minute
            argument.
          </p>
        </div>

        <div className="flex flex-col gap-2 text-xs leading-relaxed text-mist-500 md:max-w-sm md:text-right">
          <p>
            This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming
            availability is provided by JustWatch.
          </p>
          <p>
            © {new Date().getFullYear()} CineMatch. Posters and metadata remain the property of
            their respective rights holders.
          </p>
        </div>
      </div>
    </footer>
  );
}
