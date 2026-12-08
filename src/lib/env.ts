import "server-only";

import { z } from "zod";

const envSchema = z.object({
  TMDB_ACCESS_TOKEN: z.string().trim().min(1).optional(),
  TMDB_API_BASE_URL: z.string().url().default("https://api.themoviedb.org/3"),
  TMDB_IMAGE_BASE_URL: z.string().url().default("https://image.tmdb.org/t/p"),
  TMDB_REGION: z.string().length(2, "TMDB_REGION must be a two-letter country code").default("US"),
  TMDB_LANGUAGE: z.string().min(2).default("en-US"),
  SITE_URL: z.string().url().default("http://localhost:3000"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

export const env = parsed.data;

/**
 * Without a token the app falls back to the bundled fixture catalogue. That keeps
 * UI development and CI builds possible offline, and makes tests deterministic.
 */
export const isTmdbConfigured = Boolean(env.TMDB_ACCESS_TOKEN);
