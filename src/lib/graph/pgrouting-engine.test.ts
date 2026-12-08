import { describe, expect, it } from "vitest";

import type { DeckMovie, SwipeAction } from "@/features/deck/types";

import { MovieGraph } from "./pgrouting-engine";

function movie(id: number, title: string, genres: string[], year = "2024"): DeckMovie {
  return {
    id,
    title,
    year,
    overview: "Test film",
    posterUrl: null,
    backdropUrl: null,
    rating: 8.1,
    voteCount: 1500,
    genres,
    language: "EN",
  };
}

describe("MovieGraph (pgRouting graph model)", () => {
  it("computes shortest path between two users through shared movie attributes", () => {
    const graph = new MovieGraph();
    const dune = movie(693134, "Dune: Part Two", ["Science Fiction", "Adventure"]);
    const arrival = movie(329865, "Arrival", ["Science Fiction", "Drama"], "2016");
    const getOut = movie(419430, "Get Out", ["Horror", "Thriller"], "2017");

    graph.indexMovie(dune, { director: "Denis Villeneuve", cast: ["Timothée Chalamet"] });
    graph.indexMovie(arrival, { director: "Denis Villeneuve", cast: ["Amy Adams"] });
    graph.indexMovie(getOut, { director: "Jordan Peele", cast: ["Daniel Kaluuya"] });

    graph.recordSwipe("alice", "Alice", dune.id, "superlike");
    graph.recordSwipe("bob", "Bob", arrival.id, "like");

    const path = graph.dijkstraShortestPath("user:alice", "user:bob");
    expect(path).not.toBeNull();
    // Alice -> Dune (0.2) -> Denis Villeneuve (0.75) -> Arrival (0.75) -> Bob (0.5) = 2.2
    expect(path!.cost).toBeCloseTo(2.2, 2);
    expect(path!.nodes).toContain("person:denis villeneuve");

    const bridges = graph.extractSharedBridges("alice", "bob");
    expect(bridges).toContain("Denis Villeneuve");
    expect(bridges).toContain("Science Fiction");
  });

  it("ranks mutually compatible films above mismatched films and excludes passes", () => {
    const graph = new MovieGraph();
    const dune = movie(693134, "Dune: Part Two", ["Science Fiction", "Drama"]);
    const arrival = movie(329865, "Arrival", ["Science Fiction", "Drama"], "2016");
    const horror = movie(419430, "Get Out", ["Horror"], "2017");

    graph.indexMovie(dune, { director: "Denis Villeneuve" });
    graph.indexMovie(arrival, { director: "Denis Villeneuve" });
    graph.indexMovie(horror, { director: "Jordan Peele" });

    graph.recordSwipe("alice", "Alice", dune.id, "like");
    graph.recordSwipe("bob", "Bob", arrival.id, "like");
    graph.recordSwipe("bob", "Bob", horror.id, "pass");

    const aSwipes = new Map<number, SwipeAction>([[dune.id, "like"]]);
    const bSwipes = new Map<number, SwipeAction>([
      [arrival.id, "like"],
      [horror.id, "pass"],
    ]);

    const ranked = graph.scoreDuoCompatibility(
      "alice",
      "bob",
      [dune, arrival, horror],
      aSwipes,
      bSwipes,
    );

    expect(ranked.map((r) => r.tmdbId)).not.toContain(horror.id);
    expect(ranked[0]?.compatibilityScore).toBeGreaterThan(60);
    expect(ranked[0]?.bridgeNodes).toContain("Science Fiction");
  });
});
