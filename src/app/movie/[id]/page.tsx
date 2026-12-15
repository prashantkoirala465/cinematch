import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, Calendar, Clock, Play, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Poster } from "@/components/movie/poster";
import { backdropUrl, getMovieDetail, posterUrl, profileUrl, providerLogoUrl } from "@/lib/tmdb";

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
  const backdrop = backdropUrl(movie.backdropPath, "w1280");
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
    <article className="pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <div className="relative overflow-hidden bg-ink-950 text-white">
        <div aria-hidden="true" className="absolute inset-0">
          {backdrop ? (
            <Image
              src={backdrop}
              alt=""
              fill
              sizes="100vw"
              priority
              className="object-cover opacity-45"
            />
          ) : (
            <Poster
              src={poster}
              title={movie.title}
              sizes="100vw"
              priority
              className="scale-110 opacity-30 blur-xl"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/75 to-ink-950/50" />
        </div>

        <div className="relative mx-auto w-full max-w-6xl px-4 pt-6 pb-10 sm:px-6 sm:pt-8 sm:pb-12">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-white/80 transition-colors hover:text-white"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to the deck
          </Link>

          <div className="mt-6 grid gap-8 sm:grid-cols-[13.5rem_minmax(0,1fr)] sm:items-end sm:gap-10">
            <div className="relative mx-auto aspect-[2/3] w-44 overflow-hidden rounded-xl border border-white/15 sm:mx-0 sm:w-full">
              <Poster
                src={poster}
                title={movie.title}
                sizes="(max-width: 640px) 11rem, 13.5rem"
                priority
              />
            </div>

            <div>
              {movie.genres.length > 0 ? (
                <p className="text-xs font-medium text-white/75">{movie.genres.join(" · ")}</p>
              ) : null}

              <h1 className="mt-2 text-3xl leading-tight font-bold tracking-tight text-white sm:text-5xl">
                {movie.title}
              </h1>

              {movie.tagline ? (
                <p className="mt-2 text-base text-white/75">{movie.tagline}</p>
              ) : null}

              <dl className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/80">
                <div className="flex items-center gap-1.5">
                  <Calendar className="size-4 text-white/60" aria-hidden="true" />
                  <dt className="sr-only">Release year</dt>
                  <dd>{year}</dd>
                </div>
                {movie.runtime ? (
                  <div className="flex items-center gap-1.5">
                    <Clock className="size-4 text-white/60" aria-hidden="true" />
                    <dt className="sr-only">Runtime</dt>
                    <dd>{formatRuntime(movie.runtime)}</dd>
                  </div>
                ) : null}
                <div className="flex items-center gap-1.5">
                  <Star className="size-4 fill-star-500 text-star-500" aria-hidden="true" />
                  <dt className="sr-only">Rating</dt>
                  <dd>
                    <strong className="text-white">{movie.voteAverage.toFixed(1)}</strong> / 10 ·{" "}
                    {movie.voteCount.toLocaleString("en-US")} ratings
                  </dd>
                </div>
              </dl>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
                {movie.overview || "No synopsis available for this title yet."}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                {movie.trailerKey ? (
                  <a
                    href={`https://www.youtube.com/watch?v=${movie.trailerKey}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-crimson-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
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
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 text-sm font-medium text-white transition-colors hover:bg-white hover:text-ink-950"
                  >
                    Where to watch
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-labelledby="cast-heading">
            <div className="flex items-baseline justify-between border-b border-border pb-3">
              <h2 id="cast-heading" className="text-lg font-bold text-ink-950">
                Cast
              </h2>
              {movie.director ? (
                <p className="text-xs text-ink-600">
                  Directed by <strong className="text-ink-950">{movie.director}</strong>
                </p>
              ) : null}
            </div>

            {movie.castProfiles.length > 0 ? (
              <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {movie.castProfiles.map((member) => {
                  const photo = profileUrl(member.profilePath);
                  return (
                    <li
                      key={member.id}
                      className="overflow-hidden rounded-lg border border-border bg-white"
                    >
                      <div className="relative aspect-[4/5] w-full bg-surface">
                        {photo ? (
                          <Image
                            src={photo}
                            alt={member.name}
                            fill
                            sizes="(max-width: 640px) 45vw, 12rem"
                            className="object-cover"
                          />
                        ) : (
                          <div className="grid size-full place-items-center bg-surface text-xl font-bold text-ink-400">
                            {initials(member.name)}
                          </div>
                        )}
                      </div>
                      <div className="p-2.5">
                        <p className="truncate text-sm font-semibold text-ink-950">{member.name}</p>
                        {member.character ? (
                          <p className="mt-0.5 truncate text-xs text-ink-400">{member.character}</p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-ink-400">Cast information unavailable.</p>
            )}
          </section>

          <section
            aria-labelledby="watch-heading"
            className="h-fit border-t border-border pt-6 lg:border-t-0 lg:pt-0"
          >
            <h2
              id="watch-heading"
              className="border-b border-border pb-3 text-lg font-bold text-ink-950"
            >
              Where to watch
            </h2>

            {movie.providersDetailed.length > 0 ? (
              <>
                <ul className="mt-4 space-y-2">
                  {movie.providersDetailed.map((provider) => {
                    const logo = providerLogoUrl(provider.logoPath);
                    return (
                      <li
                        key={provider.name}
                        className="flex items-center gap-3 rounded-lg border border-border bg-white p-2.5"
                      >
                        {logo ? (
                          <Image
                            src={logo}
                            alt=""
                            width={32}
                            height={32}
                            className="size-8 rounded-md object-cover"
                          />
                        ) : (
                          <span className="grid size-8 place-items-center rounded-md bg-ink-950 text-xs font-bold text-white">
                            {provider.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <span className="text-sm font-medium text-ink-950">{provider.name}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-ink-400">
                  Availability for your region, provided by JustWatch.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-ink-400">
                No streaming options listed for your region right now.
              </p>
            )}

            <dl className="mt-5 border-t border-border pt-4 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-ink-400">Original language</dt>
                <dd className="font-semibold text-ink-950">
                  {movie.originalLanguage.toUpperCase()}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {movie.recommendations.length > 0 ? (
          <section aria-labelledby="recs-heading" className="mt-12 border-t border-border pt-8">
            <h2 id="recs-heading" className="text-lg font-bold text-ink-950">
              More like {movie.title}
            </h2>

            <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
              {movie.recommendations.map((rec) => (
                <li key={rec.id}>
                  <Link href={`/movie/${rec.id}`} className="group block">
                    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg border border-border bg-ink-950">
                      <Poster
                        src={posterUrl(rec.poster_path, "sm")}
                        title={rec.title}
                        sizes="(max-width: 640px) 45vw, 12rem"
                      />
                    </div>
                    <p className="mt-2 truncate text-sm font-semibold text-ink-950 group-hover:text-crimson-500">
                      {rec.title}
                    </p>
                    <p className="text-xs text-ink-400">
                      {rec.release_date.slice(0, 4) || "TBA"} · ★ {rec.vote_average.toFixed(1)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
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

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}
