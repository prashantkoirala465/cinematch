import "server-only";

import { isTmdbConfigured } from "@/lib/env";

import { tmdbRequest } from "./client";
import { fixtureMovies, toMovieSummary } from "./fixtures";
import { paginatedMoviesSchema, type MovieSummary } from "./schemas";

export type DiscoverFilters = {
  genreId?: number;
  page?: number;
};

const DISCOVER_REVALIDATE_SECONDS = 60 * 60 * 6;

/**
 * Returns one deck worth of candidate films. Live results are filtered to
 * reasonably well-known titles so the deck does not fill up with obscure
 * entries that nobody can judge from a poster.
 */
export async function getDiscoverDeck({ genreId, page = 1 }: DiscoverFilters = {}): Promise<
  MovieSummary[]
> {
  if (!isTmdbConfigured) {
    const pool = genreId
      ? fixtureMovies.filter((movie) => movie.genreIds.includes(genreId))
      : fixtureMovies;

    return pool.map(toMovieSummary);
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

function dedupeById(movies: MovieSummary[]): MovieSummary[] {
  const seen = new Set<number>();

  return movies.filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
}
