import type { FastifyBaseLogger } from "fastify";
import { z } from "zod";

import { query } from "./db.js";

/**
 * The web app resolves films through TMDB and posts the normalised payload, so
 * the API never talks to TMDB and can cache what it needs to serve history.
 */
export const movieSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1).max(300),
  year: z.string().max(4).nullable().optional(),
  posterUrl: z.string().max(500).nullable().optional(),
  backdropUrl: z.string().max(500).nullable().optional(),
  overview: z.string().max(4000).optional(),
  rating: z.number().min(0).max(10).optional(),
  voteCount: z.number().int().min(0).optional(),
  genres: z.array(z.string().max(60)).max(20).optional(),
  language: z.string().max(10).optional(),
});

export type MovieInput = z.infer<typeof movieSchema>;

export function tmdbPath(url: string | null | undefined): string | null {
  if (!url) return null;
  const index = url.lastIndexOf("/");
  return index >= 0 ? `/${url.slice(index + 1)}` : null;
}

export async function upsertMovie(movie: MovieInput) {
  await query(
    `select upsert_movie_graph(
       $1, $2, $3, $4, $5, $6, $7, $8, $9, $10::text[], $11, $12::text[]
     )`,
    [
      movie.id,
      movie.title,
      movie.year ? `${movie.year}-01-01` : "",
      tmdbPath(movie.posterUrl),
      tmdbPath(movie.backdropUrl),
      movie.overview ?? "",
      movie.rating ?? 0,
      movie.voteCount ?? 0,
      (movie.language ?? "en").toLowerCase(),
      movie.genres ?? [],
      null,
      [],
    ],
  );
}

export async function upsertMovies(
  movies: MovieInput[],
  logger?: FastifyBaseLogger,
  context?: Record<string, unknown>,
) {
  for (const movie of movies) {
    await upsertMovie(movie);
  }

  logger?.info({ ...context, movies: movies.length }, "indexed films into the pgrouting graph");
}
