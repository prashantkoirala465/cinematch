import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, Calendar, Clock, Play, Star } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Poster } from "@/components/movie/poster";
import { getMovieDetail, posterUrl } from "@/lib/tmdb";

type MoviePageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: MoviePageProps): Promise<Metadata> {
  const { id } = await params;
  const movie = await getMovieDetail(Number(id));

  if (!movie) {
    return { title: "Film not found" };
  }

  const description = movie.overview.slice(0, 160);

  return {
    title: movie.title,
    description,
    openGraph: {
      type: "video.movie",
      title: `${movie.title} · CineMatch`,
      description,
      images: movie.posterPath ? [{ url: posterUrl(movie.posterPath, "lg") ?? "" }] : undefined,
    },
  };
}

export default async function MoviePage({ params }: MoviePageProps) {
  const { id } = await params;
  const movieId = Number(id);

  if (!Number.isInteger(movieId)) {
    notFound();
  }

  const movie = await getMovieDetail(movieId);

  if (!movie) {
    notFound();
  }

  const poster = posterUrl(movie.posterPath, "lg");
  const year = movie.releaseDate.slice(0, 4) || "TBA";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Movie",
    name: movie.title,
    description: movie.overview,
    datePublished: movie.releaseDate || undefined,
    genre: movie.genres,
    director: movie.director ? { "@type": "Person", name: movie.director } : undefined,
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: movie.voteAverage,
      ratingCount: movie.voteCount,
      bestRating: 10,
      worstRating: 0,
    },
  };

  return (
    <article className="relative">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[26rem] overflow-hidden"
      >
        <div className="absolute inset-0 scale-110 opacity-25 blur-2xl">
          <Poster src={poster} title={movie.title} sizes="100vw" priority />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950/80 via-ink-950/85 to-ink-950" />
      </div>

      <div className="relative mx-auto w-full max-w-5xl px-5 pt-8 pb-4 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full text-sm text-mist-400 transition-colors hover:text-mist-100"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to the deck
        </Link>

        <div className="mt-8 grid gap-8 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-10">
          <div className="relative mx-auto aspect-[2/3] w-48 overflow-hidden rounded-2xl shadow-card ring-1 ring-white/10 sm:mx-0 sm:w-full">
            <Poster
              src={poster}
              title={movie.title}
              sizes="(max-width: 640px) 12rem, 13rem"
              priority
            />
          </div>

          <div>
            <h1 className="font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">
              {movie.title}
            </h1>

            {movie.tagline ? (
              <p className="mt-3 font-display text-xl text-ember-400 italic">{movie.tagline}</p>
            ) : null}

            <dl className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mist-300">
              <div className="flex items-center gap-1.5">
                <Calendar className="size-4 text-mist-500" aria-hidden="true" />
                <dt className="sr-only">Release year</dt>
                <dd>{year}</dd>
              </div>
              {movie.runtime ? (
                <div className="flex items-center gap-1.5">
                  <Clock className="size-4 text-mist-500" aria-hidden="true" />
                  <dt className="sr-only">Runtime</dt>
                  <dd>{formatRuntime(movie.runtime)}</dd>
                </div>
              ) : null}
              <div className="flex items-center gap-1.5">
                <Star className="size-4 fill-current text-ember-400" aria-hidden="true" />
                <dt className="sr-only">Rating</dt>
                <dd>
                  {movie.voteAverage.toFixed(1)}
                  <span className="text-mist-500">
                    {" "}
                    / 10 · {movie.voteCount.toLocaleString("en-US")} ratings
                  </span>
                </dd>
              </div>
            </dl>

            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Genres">
              {movie.genres.map((genre) => (
                <li
                  key={genre}
                  className="rounded-full border border-mist-100/12 px-3 py-1 text-xs text-mist-300"
                >
                  {genre}
                </li>
              ))}
            </ul>

            <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-mist-300">
              {movie.overview || "No synopsis available for this title yet."}
            </p>

            <div className="mt-7 flex flex-wrap gap-2.5">
              {movie.trailerKey ? (
                <a
                  href={`https://www.youtube.com/watch?v=${movie.trailerKey}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-ember-500 px-5 text-sm font-medium text-ink-950 transition-colors hover:bg-ember-400"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  Watch trailer
                </a>
              ) : null}

              {movie.providerLink ? (
                <a
                  href={movie.providerLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-mist-100/15 px-5 text-sm text-mist-100 transition-colors hover:bg-mist-100/5"
                >
                  Where to watch
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-6 border-t border-mist-100/8 pt-8 sm:grid-cols-2">
          <section aria-labelledby="credits-heading">
            <h2
              id="credits-heading"
              className="text-[11px] tracking-[0.2em] text-mist-500 uppercase"
            >
              Credits
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              {movie.director ? (
                <div>
                  <dt className="text-mist-500">Director</dt>
                  <dd className="mt-0.5 text-mist-100">{movie.director}</dd>
                </div>
              ) : null}
              {movie.cast.length > 0 ? (
                <div>
                  <dt className="text-mist-500">Cast</dt>
                  <dd className="mt-0.5 text-mist-100">{movie.cast.join(", ")}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-mist-500">Original language</dt>
                <dd className="mt-0.5 text-mist-100">{movie.originalLanguage.toUpperCase()}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="watch-heading">
            <h2 id="watch-heading" className="text-[11px] tracking-[0.2em] text-mist-500 uppercase">
              Where to watch
            </h2>

            {movie.providers.length > 0 ? (
              <>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {movie.providers.map((provider) => (
                    <li
                      key={provider}
                      className="rounded-full bg-ink-800 px-3 py-1.5 text-xs text-mist-200"
                    >
                      {provider}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-mist-500">
                  Availability for your region, provided by JustWatch.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-mist-400">
                No streaming options listed for your region right now.
              </p>
            )}
          </section>
        </div>

        <div className="mt-12 border-t border-mist-100/8 pt-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-mist-300 transition-colors hover:text-ember-400"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Keep swiping
          </Link>
        </div>
      </div>
    </article>
  );
}

function formatRuntime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;

  if (hours === 0) return `${remainder}m`;
  if (remainder === 0) return `${hours}h`;

  return `${hours}h ${remainder}m`;
}
