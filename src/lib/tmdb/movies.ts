import "server-only";

import { env, isTmdbConfigured } from "@/lib/env";

import { tmdbRequest } from "./client";
import { TmdbError } from "./errors";
import { findFixtureMovie } from "./fixtures";
import { genreNames } from "./genres";
import {
  creditsSchema,
  movieDetailSchema,
  videosSchema,
  watchProvidersResponseSchema,
} from "./schemas";

/**
 * Normalised shape consumed by the UI. Keeping the mapping here means pages and
 * components never depend on the raw TMDB payload.
 */
export type MovieDetailData = {
  id: number;
  title: string;
  tagline: string | null;
  overview: string;
  releaseDate: string;
  runtime: number | null;
  voteAverage: number;
  voteCount: number;
  originalLanguage: string;
  genres: string[];
  director: string | null;
  cast: string[];
  providers: string[];
  providerLink: string | null;
  trailerKey: string | null;
  homepage: string | null;
  posterPath: string | null;
  backdropPath: string | null;
};

const DETAIL_REVALIDATE_SECONDS = 60 * 60 * 24;

export async function getMovieDetail(id: number): Promise<MovieDetailData | null> {
  if (!Number.isInteger(id)) return null;

  if (!isTmdbConfigured) {
    return getFixtureMovieDetail(id);
  }

  try {
    const [detail, credits, videos, providers] = await Promise.all([
      tmdbRequest(`/movie/${id}`, movieDetailSchema, {
        tags: [`tmdb:movie:${id}`],
        revalidate: DETAIL_REVALIDATE_SECONDS,
      }),
      tmdbRequest(`/movie/${id}/credits`, creditsSchema, {
        revalidate: DETAIL_REVALIDATE_SECONDS,
      }).catch(() => null),
      tmdbRequest(`/movie/${id}/videos`, videosSchema, {
        revalidate: DETAIL_REVALIDATE_SECONDS,
      }).catch(() => null),
      tmdbRequest(`/movie/${id}/watch/providers`, watchProvidersResponseSchema, {
        revalidate: DETAIL_REVALIDATE_SECONDS,
      }).catch(() => null),
    ]);

    const region = providers?.results[env.TMDB_REGION];
    const providerNames = unique(
      [...(region?.flatrate ?? []), ...(region?.free ?? []), ...(region?.ads ?? [])].map(
        (provider) => provider.provider_name,
      ),
    );

    return {
      id: detail.id,
      title: detail.title,
      tagline: detail.tagline?.trim() || null,
      overview: detail.overview,
      releaseDate: detail.release_date,
      runtime: detail.runtime,
      voteAverage: detail.vote_average,
      voteCount: detail.vote_count,
      originalLanguage: detail.original_language,
      genres: detail.genres.map((genre) => genre.name),
      director: credits?.crew.find((member) => member.job === "Director")?.name ?? null,
      cast: (credits?.cast ?? [])
        .toSorted((a, b) => a.order - b.order)
        .slice(0, 5)
        .map((member) => member.name),
      providers: providerNames,
      providerLink: region?.link ?? null,
      trailerKey: pickTrailerKey(videos?.results ?? []),
      homepage: detail.homepage?.trim() || null,
      posterPath: detail.poster_path,
      backdropPath: detail.backdrop_path,
    };
  } catch (error) {
    if (error instanceof TmdbError && error.isNotFound) {
      return null;
    }

    throw error;
  }
}

function getFixtureMovieDetail(id: number): MovieDetailData | null {
  const movie = findFixtureMovie(id);
  if (!movie) return null;

  return {
    id: movie.id,
    title: movie.title,
    tagline: null,
    overview: movie.overview,
    releaseDate: movie.releaseDate,
    runtime: movie.runtime,
    voteAverage: movie.voteAverage,
    voteCount: movie.voteCount,
    originalLanguage: movie.language,
    genres: genreNames(movie.genreIds),
    director: movie.director,
    cast: movie.cast,
    providers: movie.providers,
    providerLink: null,
    trailerKey: null,
    homepage: null,
    posterPath: movie.posterPath,
    backdropPath: null,
  };
}

function pickTrailerKey(
  videos: { key: string; site: string; type: string; official: boolean }[],
): string | null {
  const trailers = videos.filter(
    (video) => video.site.toLowerCase() === "youtube" && video.type === "Trailer",
  );

  const trailer = trailers.find((video) => video.official) ?? trailers[0];

  return trailer?.key ?? null;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
