import "server-only";

import { env, isTmdbConfigured } from "@/lib/env";

import { tmdbRequest } from "./client";
import { TmdbError } from "./errors";
import { findFixtureMovie, fixtureMovies, toMovieSummary } from "./fixtures";
import { genreNames } from "./genres";
import {
  creditsSchema,
  movieDetailSchema,
  paginatedMoviesSchema,
  videosSchema,
  watchProvidersResponseSchema,
  type MovieSummary,
} from "./schemas";

export type CastMember = {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
};

export type WatchProviderItem = {
  name: string;
  logoPath: string | null;
};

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
  directorProfilePath: string | null;
  cast: string[];
  castProfiles: CastMember[];
  providers: string[];
  providersDetailed: WatchProviderItem[];
  providerLink: string | null;
  trailerKey: string | null;
  homepage: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  recommendations: MovieSummary[];
};

const DETAIL_REVALIDATE_SECONDS = 60 * 60 * 24;

export async function getMovieDetail(id: number): Promise<MovieDetailData | null> {
  if (!Number.isInteger(id)) return null;

  if (!isTmdbConfigured) {
    return getFixtureMovieDetail(id);
  }

  try {
    const [detail, credits, videos, providers, recommendations] = await Promise.all([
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
      tmdbRequest(`/movie/${id}/recommendations`, paginatedMoviesSchema, {
        params: { page: 1 },
        revalidate: DETAIL_REVALIDATE_SECONDS,
      }).catch(() => null),
    ]);

    const region = providers?.results[env.TMDB_REGION];
    const allProviders = [
      ...(region?.flatrate ?? []),
      ...(region?.free ?? []),
      ...(region?.ads ?? []),
    ];
    const providersDetailed = uniqueProviders(allProviders);
    const providerNames = providersDetailed.map((provider) => provider.name);

    const directorEntry = credits?.crew.find((member) => member.job === "Director");
    const castProfiles: CastMember[] = (credits?.cast ?? [])
      .toSorted((a, b) => a.order - b.order)
      .slice(0, 8)
      .map((member) => ({
        id: member.id,
        name: member.name,
        character: member.character,
        profilePath: member.profile_path ?? null,
      }));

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
      director: directorEntry?.name ?? null,
      directorProfilePath: directorEntry?.profile_path ?? null,
      cast: castProfiles.slice(0, 5).map((member) => member.name),
      castProfiles,
      providers: providerNames,
      providersDetailed,
      providerLink: region?.link ?? null,
      trailerKey: pickTrailerKey(videos?.results ?? []),
      homepage: detail.homepage?.trim() || null,
      posterPath: detail.poster_path,
      backdropPath: detail.backdrop_path,
      recommendations: (recommendations?.results ?? []).slice(0, 6),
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

  const recs = fixtureMovies
    .filter(
      (candidate) =>
        candidate.id !== movie.id &&
        candidate.genreIds.some((genreId) => movie.genreIds.includes(genreId)),
    )
    .slice(0, 6)
    .map(toMovieSummary);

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
    directorProfilePath: null,
    cast: movie.cast,
    castProfiles: movie.cast.map((name, index) => ({
      id: index + 1,
      name,
      character: "",
      profilePath: null,
    })),
    providers: movie.providers,
    providersDetailed: movie.providers.map((name) => ({ name, logoPath: null })),
    providerLink: null,
    trailerKey: null,
    homepage: null,
    posterPath: movie.posterPath,
    backdropPath: null,
    recommendations: recs,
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

function uniqueProviders(
  items: { provider_name: string; logo_path?: string | null }[],
): WatchProviderItem[] {
  const seen = new Map<string, WatchProviderItem>();

  for (const item of items) {
    if (!seen.has(item.provider_name)) {
      seen.set(item.provider_name, {
        name: item.provider_name,
        logoPath: item.logo_path ?? null,
      });
    }
  }

  return [...seen.values()];
}
