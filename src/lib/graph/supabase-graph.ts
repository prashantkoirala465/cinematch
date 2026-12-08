import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { DeckMovie } from "@/features/deck/types";

/**
 * Indexes a batch of TMDB movies into Postgres `movies`, `graph_nodes`, and
 * `graph_edges` so pgRouting queries can traverse genres, eras, and cast.
 */
export async function syncMoviesToPostgresGraph(supabase: SupabaseClient, movies: DeckMovie[]) {
  await Promise.all(
    movies.map((movie) =>
      supabase.rpc("upsert_movie_graph", {
        p_tmdb_id: movie.id,
        p_title: movie.title,
        p_release_date: movie.year ? `${movie.year}-01-01` : "",
        p_poster_path: extractTmdbPath(movie.posterUrl),
        p_backdrop_path: extractTmdbPath(movie.backdropUrl ?? null),
        p_overview: movie.overview,
        p_vote_average: movie.rating,
        p_vote_count: movie.voteCount,
        p_language: movie.language.toLowerCase(),
        p_genres: movie.genres,
        p_director: null,
        p_cast: [],
      }),
    ),
  );
}

function extractTmdbPath(url: string | null): string | null {
  if (!url) return null;
  const idx = url.lastIndexOf("/");
  return idx >= 0 ? `/${url.slice(idx + 1)}` : null;
}
