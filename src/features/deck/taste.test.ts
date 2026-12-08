import { describe, expect, it } from "vitest";

import { computeDuoMatchScore, encodeMatchLink, parsePartnerLikesParam } from "./match-session";
import { buildTasteProfile, scoreMovieForTaste } from "./taste";
import type { DeckMovie } from "./types";

function makeMovie(id: number, genres: string[], rating = 8.0, year = "2023"): DeckMovie {
  return {
    id,
    title: `Film ${id}`,
    year,
    overview: "Overview",
    posterUrl: null,
    backdropUrl: null,
    rating,
    voteCount: 1000,
    genres,
    language: "EN",
  };
}

describe("buildTasteProfile & scoreMovieForTaste", () => {
  it("builds genre affinities and scores matching films higher", () => {
    const profile = buildTasteProfile([
      { movie: makeMovie(1, ["Science Fiction", "Drama"], 8.2, "2024"), action: "superlike" },
      { movie: makeMovie(2, ["Science Fiction", "Thriller"], 7.8, "2021"), action: "like" },
      { movie: makeMovie(3, ["Horror"], 6.1, "2018"), action: "pass" },
    ]);

    expect(profile.likesCount).toBe(2);
    expect(profile.topGenres[0]?.genre).toBe("Science Fiction");
    expect(profile.preferredEra).toBe("2020s");

    const scifiScore = scoreMovieForTaste(makeMovie(4, ["Science Fiction", "Drama"], 8.1), profile);
    const comedyScore = scoreMovieForTaste(makeMovie(5, ["Comedy"], 6.5), profile);

    expect(scifiScore).not.toBeNull();
    expect(comedyScore).not.toBeNull();
    expect(scifiScore!.percent).toBeGreaterThan(comedyScore!.percent);
  });

  it("returns null score before any likes exist", () => {
    const profile = buildTasteProfile([{ movie: makeMovie(1, ["Drama"]), action: "pass" }]);
    expect(scoreMovieForTaste(makeMovie(2, ["Drama"]), profile)).toBeNull();
  });
});

describe("match-session helpers", () => {
  it("encodes and parses partner match links cleanly", () => {
    const link = encodeMatchLink({
      origin: "http://localhost:3000",
      playerName: "Alex",
      likedIds: [693134, 157336, 496243],
      genreSlug: "sci-fi",
    });

    const parsedUrl = new URL(link);
    expect(parsedUrl.searchParams.get("p1")).toBe("Alex");
    expect(parsedUrl.searchParams.get("genre")).toBe("sci-fi");
    expect(parsePartnerLikesParam(parsedUrl.searchParams.get("likes") ?? undefined)).toEqual([
      693134, 157336, 496243,
    ]);
  });

  it("computes higher match scores when both players superlike", () => {
    const normal = computeDuoMatchScore("like", "like", 7.5);
    const doubleSuper = computeDuoMatchScore("superlike", "superlike", 8.5);
    expect(doubleSuper).toBeGreaterThan(normal);
    expect(doubleSuper).toBeLessThanOrEqual(99);
  });
});
