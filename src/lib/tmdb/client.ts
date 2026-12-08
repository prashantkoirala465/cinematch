import "server-only";

import type { z } from "zod";

import { env } from "@/lib/env";

import { TmdbError } from "./errors";

const MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 250;
const REQUEST_TIMEOUT_MS = 10_000;

type QueryValue = string | number | boolean | undefined | null;

type RequestOptions = {
  params?: Record<string, QueryValue>;
  /** Seconds. Pass `false` to opt out of the Next.js data cache. */
  revalidate?: number | false;
  tags?: string[];
};

/**
 * Single entry point for TMDB reads. Handles auth, query serialisation,
 * Next.js caching, response validation and bounded retries for transient
 * failures (429 and 5xx).
 */
export async function tmdbRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  { params, revalidate = 86_400, tags }: RequestOptions = {},
): Promise<T> {
  const token = env.TMDB_ACCESS_TOKEN;

  if (!token) {
    throw new TmdbError("TMDB_ACCESS_TOKEN is not configured", 0, path);
  }

  const url = buildUrl(path, params);
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          accept: "application/json",
        },
        next: { revalidate, tags },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;

        if (!retryable || attempt === MAX_ATTEMPTS) {
          throw new TmdbError(
            `TMDB responded with ${response.status} for ${path}`,
            response.status,
            path,
          );
        }

        await sleep(BASE_BACKOFF_MS * 2 ** (attempt - 1));
        continue;
      }

      const parsed = schema.safeParse(await response.json());

      if (!parsed.success) {
        throw new TmdbError("Unexpected TMDB response shape", 502, path, {
          cause: parsed.error,
        });
      }

      return parsed.data;
    } catch (error) {
      lastError = error;

      // Validation and non-retryable HTTP errors should surface immediately.
      if (error instanceof TmdbError) {
        throw error;
      }

      if (attempt === MAX_ATTEMPTS) {
        break;
      }

      await sleep(BASE_BACKOFF_MS * 2 ** (attempt - 1));
    }
  }

  throw new TmdbError("TMDB request failed", 503, path, { cause: lastError });
}

function buildUrl(path: string, params: Record<string, QueryValue> = {}) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${env.TMDB_API_BASE_URL}${normalizedPath}`);

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }

  if (!url.searchParams.has("language")) {
    url.searchParams.set("language", env.TMDB_LANGUAGE);
  }

  return url;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
