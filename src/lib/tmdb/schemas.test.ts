import { describe, expect, it } from "vitest";

import {
  movieDetailSchema,
  movieSummarySchema,
  paginatedMoviesSchema,
  watchProvidersResponseSchema,
} from "./schemas";

const summary = {
  id: 603,
  title: "The Matrix",
  original_title: "The Matrix",
  overview: "A hacker learns the truth.",
  poster_path: "/poster.jpg",
  backdrop_path: null,
  release_date: "1999-03-31",
  vote_average: 8.2,
  vote_count: 24000,
  popularity: 80.5,
  original_language: "en",
};

describe("movieSummarySchema", () => {
  it("parses a valid payload and applies defaults", () => {
    const parsed = movieSummarySchema.parse(summary);

    expect(parsed.id).toBe(603);
    expect(parsed.adult).toBe(false);
    expect(parsed.genre_ids).toEqual([]);
  });

  it("rejects a payload missing required fields", () => {
    const withoutTitle: Record<string, unknown> = { ...summary };
    delete withoutTitle.title;

    expect(movieSummarySchema.safeParse(withoutTitle).success).toBe(false);
  });

  it("rejects a malformed numeric field", () => {
    expect(movieSummarySchema.safeParse({ ...summary, vote_average: "high" }).success).toBe(false);
  });
});

describe("paginatedMoviesSchema", () => {
  it("parses a discover response", () => {
    const parsed = paginatedMoviesSchema.parse({
      page: 1,
      total_pages: 4,
      total_results: 80,
      results: [summary],
    });

    expect(parsed.results).toHaveLength(1);
  });
});

describe("movieDetailSchema", () => {
  it("requires genres and a runtime field", () => {
    expect(movieDetailSchema.safeParse(summary).success).toBe(false);

    const parsed = movieDetailSchema.parse({
      ...summary,
      runtime: 136,
      tagline: "Welcome to the real world.",
      status: "Released",
      homepage: "https://example.com",
      imdb_id: "tt0133093",
      genres: [{ id: 28, name: "Action" }],
    });

    expect(parsed.genres[0]?.name).toBe("Action");
  });
});

describe("watchProvidersResponseSchema", () => {
  it("parses a region map and defaults missing collections", () => {
    const parsed = watchProvidersResponseSchema.parse({
      id: 603,
      results: {
        US: {
          link: "https://example.com/watch",
          flatrate: [{ provider_id: 8, provider_name: "Netflix" }],
        },
      },
    });

    expect(parsed.results.US?.flatrate).toHaveLength(1);
    expect(parsed.results.US?.rent).toEqual([]);
  });

  it("accepts an empty results payload", () => {
    expect(watchProvidersResponseSchema.parse({ id: 603 }).results).toEqual({});
  });
});
