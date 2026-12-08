import "server-only";

import { isTmdbConfigured } from "@/lib/env";

import { tmdbRequest } from "./client";
import { fixtureMovies, toMovieSummary } from "./fixtures";
import { movieDetailSchema, paginatedMoviesSchema, type MovieSummary } from "./schemas";

export type DiscoverLane = "popular" | "trending" | "now_playing" | "top_rated";

export type DiscoverFilters = {
  genreId?: number;
  lane?: DiscoverLane;
  page?: number;
};

const DISCOVER_REVALIDATE_SECONDS = 60 * 60 * 6;

/**
 * Returns one deck worth of candidate films. Live results are filtered to
 * reasonably well-known titles so the deck does not fill up with obscure
 * entries that nobody can judge from a poster.
 */
export async function getDiscoverDeck({
  genreId,
  lane = "popular",
  page = 1,
}: DiscoverFilters = {}): Promise<MovieSummary[]> {
  if (!isTmdbConfigured) {
    const pool = genreId
      ? fixtureMovies.filter((movie) => movie.genreIds.includes(genreId))
      : fixtureMovies;

    return pool.map(toMovieSummary);
  }

  if (!genreId && lane === "trending") {
    const response = await tmdbRequest("/trending/movie/week", paginatedMoviesSchema, {
      params: { page },
      revalidate: DISCOVER_REVALIDATE_SECONDS,
      tags: ["tmdb:trending"],
    });
    return dedupeById(response.results);
  }

  if (!genreId && lane === "now_playing") {
    const response = await tmdbRequest("/movie/now_playing", paginatedMoviesSchema, {
      params: { page },
      revalidate: DISCOVER_REVALIDATE_SECONDS,
      tags: ["tmdb:now-playing"],
    });
    return dedupeById(response.results);
  }

  if (!genreId && lane === "top_rated") {
    const response = await tmdbRequest("/movie/top_rated", paginatedMoviesSchema, {
      params: { page },
      revalidate: DISCOVER_REVALIDATE_SECONDS,
      tags: ["tmdb:top-rated"],
    });
    return dedupeById(response.results);
  }

  const response = await tmdbRequest("/discover/movie", paginatedMoviesSchema, {
    params: {
      page,
      sort_by: "popularity.desc",
      include_adult: false,
      "vote_count.gte": 200,
      "vote_average.gte": 6,
      with_genres: genreId,
    },
    revalidate: DISCOVER_REVALIDATE_SECONDS,
    tags: ["tmdb:discover"],
  });

  return dedupeById(response.results);
}

/**
 * Fetches trending films with widescreen backdrops for visual editorial strips.
 */
export async function getTrendingShowcase(): Promise<MovieSummary[]> {
  if (!isTmdbConfigured) {
    return fixtureMovies.slice(0, 8).map(toMovieSummary);
  }

  try {
    const response = await tmdbRequest("/trending/movie/week", paginatedMoviesSchema, {
      params: { page: 1 },
      revalidate: DISCOVER_REVALIDATE_SECONDS,
      tags: ["tmdb:trending"],
    });

    return dedupeById(response.results)
      .filter((movie) => Boolean(movie.backdrop_path && movie.poster_path))
      .slice(0, 10);
  } catch {
    return fixtureMovies.slice(0, 8).map(toMovieSummary);
  }
}

/**
 * Resolves a list of specific TMDB movie IDs so shared partner match decks
 * always contain the films the first player already swiped on.
 */
export async function getMoviesByIds(ids: number[]): Promise<MovieSummary[]> {
  const uniqueIds = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))].slice(0, 24);
  if (uniqueIds.length === 0) return [];

  if (!isTmdbConfigured) {
    return fixtureMovies.filter((m) => uniqueIds.includes(m.id)).map(toMovieSummary);
  }

  const results = await Promise.all(
    uniqueIds.map((id) =>
      tmdbRequest(`/movie/${id}`, movieDetailSchema, {
        revalidate: DISCOVER_REVALIDATE_SECONDS,
        tags: [`tmdb:movie:${id}`],
      })
        .then((detail): MovieSummary => ({
          id: detail.id,
          title: detail.title,
          original_title: detail.original_title,
          overview: detail.overview,
          poster_path: detail.poster_path,
          backdrop_path: detail.backdrop_path,
          release_date: detail.release_date,
          vote_average: detail.vote_average,
          vote_count: detail.vote_count,
          popularity: detail.popularity,
          original_language: detail.original_language,
          adult: detail.adult,
          genre_ids: detail.genres.map((g) => g.id),
        }))
        .catch(() => null),
    ),
  );

  return results.filter((item): item is MovieSummary => item !== null);
}

function dedupeById(movies: MovieSummary[]): MovieSummary[] {
  const seen = new Set<number>();

  return movies.filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
}
