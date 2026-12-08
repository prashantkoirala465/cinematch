import { z } from "zod";

/**
 * Response schemas for the TMDB endpoints this app consumes. Every external
 * boundary is parsed rather than cast: upstream field changes should fail loudly
 * in one place instead of surfacing as `undefined` deep inside the UI.
 */

export const genreSchema = z.object({
  id: z.number().int(),
  name: z.string(),
});

export const genresResponseSchema = z.object({
  genres: z.array(genreSchema),
});

export const movieSummarySchema = z.object({
  id: z.number().int(),
  title: z.string(),
  original_title: z.string(),
  overview: z.string(),
  poster_path: z.string().nullable(),
  backdrop_path: z.string().nullable(),
  release_date: z.string(),
  vote_average: z.number(),
  vote_count: z.number(),
  popularity: z.number(),
  original_language: z.string(),
  adult: z.boolean().optional().default(false),
  genre_ids: z.array(z.number().int()).optional().default([]),
});

export const paginatedMoviesSchema = z.object({
  page: z.number().int(),
  total_pages: z.number().int(),
  total_results: z.number().int(),
  results: z.array(movieSummarySchema),
});

export const movieDetailSchema = movieSummarySchema.extend({
  runtime: z.number().int().nullable(),
  tagline: z.string().nullable(),
  status: z.string(),
  homepage: z.string().nullable(),
  imdb_id: z.string().nullable(),
  genres: z.array(genreSchema),
});

export const creditsSchema = z.object({
  cast: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      character: z.string().optional().default(""),
      order: z.number().int().optional().default(0),
      profile_path: z.string().nullable().optional(),
    }),
  ),
  crew: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      job: z.string().optional().default(""),
      department: z.string().optional().default(""),
      profile_path: z.string().nullable().optional(),
    }),
  ),
});

export const videosSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      key: z.string(),
      site: z.string(),
      type: z.string(),
      name: z.string(),
      official: z.boolean().optional().default(false),
    }),
  ),
});

export const watchProviderSchema = z.object({
  provider_id: z.number().int(),
  provider_name: z.string(),
  logo_path: z.string().nullable().optional(),
  display_priority: z.number().int().optional(),
});

const providerRegionSchema = z.object({
  link: z.string().optional(),
  flatrate: z.array(watchProviderSchema).optional().default([]),
  free: z.array(watchProviderSchema).optional().default([]),
  ads: z.array(watchProviderSchema).optional().default([]),
  rent: z.array(watchProviderSchema).optional().default([]),
  buy: z.array(watchProviderSchema).optional().default([]),
});

export const watchProvidersResponseSchema = z.object({
  id: z.number().int(),
  results: z.record(z.string(), providerRegionSchema).optional().default({}),
});

export type Genre = z.infer<typeof genreSchema>;
export type MovieSummary = z.infer<typeof movieSummarySchema>;
export type MovieDetail = z.infer<typeof movieDetailSchema>;
export type Credits = z.infer<typeof creditsSchema>;
export type Videos = z.infer<typeof videosSchema>;
export type WatchProvidersResponse = z.infer<typeof watchProvidersResponseSchema>;
