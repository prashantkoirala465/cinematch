import { Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Poster } from "@/components/movie/poster";
import { backdropUrl, posterUrl, type MovieSummary } from "@/lib/tmdb";

type TrendingFilmstripProps = {
  movies: MovieSummary[];
};

export function TrendingFilmstrip({ movies }: TrendingFilmstripProps) {
  if (movies.length === 0) return null;

  return (
    <section aria-labelledby="filmstrip-heading" className="border-t border-border bg-white py-10">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="filmstrip-heading" className="text-lg font-bold text-ink-950">
            Trending this week
          </h2>
          <Link
            href="/?lane=trending"
            className="text-sm font-medium text-crimson-500 transition-colors hover:text-crimson-600"
          >
            Swipe trending →
          </Link>
        </div>

        <ul className="no-scrollbar flex gap-4 overflow-x-auto pb-1">
          {movies.map((movie) => {
            const backdrop = backdropUrl(movie.backdrop_path, "w780");
            const poster = posterUrl(movie.poster_path, "sm");
            const year = movie.release_date.slice(0, 4) || "TBA";

            return (
              <li key={movie.id} className="w-64 shrink-0 sm:w-72">
                <Link href={`/movie/${movie.id}`} className="group block">
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-border bg-ink-950">
                    {backdrop ? (
                      <Image
                        src={backdrop}
                        alt={movie.title}
                        fill
                        sizes="18rem"
                        className="object-cover transition-transform duration-300 group-hover:scale-103"
                      />
                    ) : (
                      <Poster src={poster} title={movie.title} sizes="18rem" />
                    )}
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold text-ink-950 group-hover:text-crimson-500">
                      {movie.title}
                    </h3>
                    {movie.vote_average > 0 ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-ink-600">
                        <Star className="size-3 fill-star-500 text-star-500" aria-hidden="true" />
                        {movie.vote_average.toFixed(1)}
                      </span>
                    ) : (
                      <span className="shrink-0 text-xs text-ink-400">Upcoming</span>
                    )}
                  </div>
                  <p className="text-xs text-ink-400">
                    {year} · {movie.original_language.toUpperCase()}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
