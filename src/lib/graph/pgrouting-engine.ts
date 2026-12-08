import type { DeckMovie, SwipeAction } from "@/features/deck/types";

export type GraphNodeType = "user" | "movie" | "genre" | "person" | "era";

export type GraphEdgeType =
  "liked" | "superliked" | "passed" | "has_genre" | "directed_by" | "starring" | "released_in";

export type GraphNode = {
  id: string;
  type: GraphNodeType;
  label: string;
};

export type GraphEdge = {
  source: string;
  target: string;
  cost: number;
  reverseCost: number;
  edgeType: GraphEdgeType;
};

export type GraphPathResult = {
  cost: number;
  nodes: string[];
};

export type DuoGraphMatchScore = {
  tmdbId: number;
  title: string;
  compatibilityScore: number;
  userACost: number;
  userBCost: number;
  jointGraphCost: number;
  bridgeNodes: string[];
  isMutualLike: boolean;
};

export const EDGE_COSTS = {
  superliked: 0.2,
  liked: 0.5,
  passed: 8.0,
  has_genre: 1.0,
  directed_by: 0.75,
  starring: 1.2,
  released_in: 1.5,
} as const;

/**
 * In-memory mirror of the Postgres pgRouting graph (graph_nodes + graph_edges).
 * Used for deterministic unit testing and real-time path explanations alongside
 * Supabase pgRouting RPC execution.
 */
export class MovieGraph {
  readonly nodes = new Map<string, GraphNode>();
  readonly edges: GraphEdge[] = [];

  ensureNode(id: string, type: GraphNodeType, label: string): GraphNode {
    const existing = this.nodes.get(id);
    if (existing) return existing;
    const node: GraphNode = { id, type, label };
    this.nodes.set(id, node);
    return node;
  }

  upsertEdge(edge: GraphEdge) {
    const index = this.edges.findIndex(
      (e) => e.source === edge.source && e.target === edge.target && e.edgeType === edge.edgeType,
    );
    if (index >= 0) {
      this.edges[index] = edge;
    } else {
      this.edges.push(edge);
    }
  }

  removeUserMovieEdges(userNodeId: string, movieNodeId: string) {
    for (let i = this.edges.length - 1; i >= 0; i -= 1) {
      const e = this.edges[i];
      if (
        e &&
        e.source === userNodeId &&
        e.target === movieNodeId &&
        (e.edgeType === "liked" || e.edgeType === "superliked" || e.edgeType === "passed")
      ) {
        this.edges.splice(i, 1);
      }
    }
  }

  indexMovie(movie: DeckMovie, credits?: { director?: string | null; cast?: string[] }) {
    const movieKey = `movie:${movie.id}`;
    this.ensureNode(movieKey, "movie", movie.title);

    for (const genre of movie.genres) {
      const clean = genre.trim();
      if (!clean) continue;
      const genreKey = `genre:${clean.toLowerCase()}`;
      this.ensureNode(genreKey, "genre", clean);
      this.upsertEdge({
        source: movieKey,
        target: genreKey,
        cost: EDGE_COSTS.has_genre,
        reverseCost: EDGE_COSTS.has_genre,
        edgeType: "has_genre",
      });
    }

    if (credits?.director?.trim()) {
      const director = credits.director.trim();
      const personKey = `person:${director.toLowerCase()}`;
      this.ensureNode(personKey, "person", director);
      this.upsertEdge({
        source: movieKey,
        target: personKey,
        cost: EDGE_COSTS.directed_by,
        reverseCost: EDGE_COSTS.directed_by,
        edgeType: "directed_by",
      });
    }

    for (const actor of credits?.cast ?? []) {
      const clean = actor.trim();
      if (!clean) continue;
      const personKey = `person:${clean.toLowerCase()}`;
      this.ensureNode(personKey, "person", clean);
      this.upsertEdge({
        source: movieKey,
        target: personKey,
        cost: EDGE_COSTS.starring,
        reverseCost: EDGE_COSTS.starring,
        edgeType: "starring",
      });
    }

    const year = Number(movie.year);
    if (Number.isFinite(year) && year > 1900) {
      const era =
        year >= 2020 ? "2020s" : year >= 2010 ? "2010s" : year >= 2000 ? "2000s" : "Classics";
      const eraKey = `era:${era.toLowerCase()}`;
      this.ensureNode(eraKey, "era", era);
      this.upsertEdge({
        source: movieKey,
        target: eraKey,
        cost: EDGE_COSTS.released_in,
        reverseCost: EDGE_COSTS.released_in,
        edgeType: "released_in",
      });
    }
  }

  recordSwipe(userId: string, displayName: string, movieId: number, action: SwipeAction) {
    const userKey = `user:${userId}`;
    const movieKey = `movie:${movieId}`;
    this.ensureNode(userKey, "user", displayName);
    if (!this.nodes.has(movieKey)) {
      this.ensureNode(movieKey, "movie", `Movie #${movieId}`);
    }

    this.removeUserMovieEdges(userKey, movieKey);

    const edgeType: GraphEdgeType =
      action === "superlike" ? "superliked" : action === "like" ? "liked" : "passed";
    const cost = EDGE_COSTS[edgeType];

    this.upsertEdge({
      source: userKey,
      target: movieKey,
      cost,
      reverseCost: action === "pass" ? -1 : cost,
      edgeType,
    });
  }

  /**
   * Mirrors pgRouting's pgr_dijkstra(..., directed => false) skipping 'passed' edges.
   */
  dijkstraShortestPath(startId: string, endId: string): GraphPathResult | null {
    const adj = this.buildUndirectedAdjacency();
    const dist = new Map<string, number>();
    const prev = new Map<string, string>();
    const visited = new Set<string>();

    dist.set(startId, 0);

    while (true) {
      let current: string | null = null;
      let bestDist = Infinity;

      for (const [nodeId, d] of dist.entries()) {
        if (!visited.has(nodeId) && d < bestDist) {
          bestDist = d;
          current = nodeId;
        }
      }

      if (!current) break;
      if (current === endId) {
        const path: string[] = [];
        let step: string | undefined = endId;
        while (step) {
          path.unshift(step);
          step = prev.get(step);
        }
        return { cost: bestDist, nodes: path };
      }

      visited.add(current);

      for (const neighbor of adj.get(current) ?? []) {
        if (visited.has(neighbor.to)) continue;
        const candidateDist = bestDist + neighbor.cost;
        if (candidateDist < (dist.get(neighbor.to) ?? Infinity)) {
          dist.set(neighbor.to, candidateDist);
          prev.set(neighbor.to, current);
        }
      }
    }

    return null;
  }

  /**
   * Mirrors pgRouting's pgr_drivingDistance(startId, maxCost) to find reachable
   * nodes within a cost radius.
   */
  drivingDistance(startId: string, maxCost = 3.5): Map<string, number> {
    const adj = this.buildUndirectedAdjacency();
    const dist = new Map<string, number>();
    const visited = new Set<string>();
    dist.set(startId, 0);

    while (true) {
      let current: string | null = null;
      let best = Infinity;
      for (const [id, d] of dist.entries()) {
        if (!visited.has(id) && d <= maxCost && d < best) {
          best = d;
          current = id;
        }
      }
      if (!current) break;
      visited.add(current);

      for (const neighbor of adj.get(current) ?? []) {
        const nextDist = best + neighbor.cost;
        if (nextDist <= maxCost && nextDist < (dist.get(neighbor.to) ?? Infinity)) {
          dist.set(neighbor.to, nextDist);
        }
      }
    }

    return dist;
  }

  /**
   * Mirrors pgRouting's pgr_KSP between Player A and Player B to surface shared
   * taste bridges (genres, directors, actors, eras).
   */
  extractSharedBridges(userAId: string, userBId: string): string[] {
    const start = `user:${userAId}`;
    const end = `user:${userBId}`;
    const bridges = new Set<string>();

    // Find shortest paths via distinct intermediate attributes
    const adj = this.buildUndirectedAdjacency();
    const seenPaths = new Set<string>();

    const dfs = (node: string, depth: number, path: string[]) => {
      if (depth > 4) return;
      if (node === end && path.length > 2) {
        const signature = path.join("->");
        if (!seenPaths.has(signature)) {
          seenPaths.add(signature);
          for (const id of path) {
            const meta = this.nodes.get(id);
            if (meta && (meta.type === "genre" || meta.type === "person" || meta.type === "era")) {
              bridges.add(meta.label);
            }
          }
        }
        return;
      }

      for (const next of adj.get(node) ?? []) {
        if (path.includes(next.to)) continue;
        dfs(next.to, depth + 1, [...path, next.to]);
      }
    };

    dfs(start, 0, [start]);
    return [...bridges].slice(0, 6);
  }

  scoreDuoCompatibility(
    userAId: string,
    userBId: string,
    movies: DeckMovie[],
    userASwipes: Map<number, SwipeAction>,
    userBSwipes: Map<number, SwipeAction>,
  ): DuoGraphMatchScore[] {
    const userAKey = `user:${userAId}`;
    const userBKey = `user:${userBId}`;
    const distA = this.drivingDistance(userAKey, 6.0);
    const distB = this.drivingDistance(userBKey, 6.0);
    const sharedBridges = this.extractSharedBridges(userAId, userBId);

    const results: DuoGraphMatchScore[] = [];

    for (const movie of movies) {
      const aAction = userASwipes.get(movie.id);
      const bAction = userBSwipes.get(movie.id);
      if (aAction === "pass" || bAction === "pass") continue;

      const movieKey = `movie:${movie.id}`;
      const costA = distA.get(movieKey) ?? 6.0;
      const costB = distB.get(movieKey) ?? 6.0;
      const jointCost = costA + costB;
      const imbalance = Math.abs(costA - costB);
      const isMutualLike =
        (aAction === "like" || aAction === "superlike") &&
        (bAction === "like" || bAction === "superlike");

      const baseScore = Math.round(100 - (jointCost + imbalance) * 7.5);
      const score = Math.max(15, Math.min(99, baseScore + (isMutualLike ? 12 : 0)));

      results.push({
        tmdbId: movie.id,
        title: movie.title,
        compatibilityScore: score,
        userACost: Number(costA.toFixed(2)),
        userBCost: Number(costB.toFixed(2)),
        jointGraphCost: Number(jointCost.toFixed(2)),
        bridgeNodes: sharedBridges,
        isMutualLike,
      });
    }

    return results.sort((a, b) => {
      if (a.isMutualLike !== b.isMutualLike) return a.isMutualLike ? -1 : 1;
      return a.jointGraphCost - b.jointGraphCost;
    });
  }

  private buildUndirectedAdjacency() {
    const adj = new Map<string, { to: string; cost: number }[]>();
    const push = (from: string, to: string, cost: number) => {
      const list = adj.get(from) ?? [];
      list.push({ to, cost });
      adj.set(from, list);
    };

    for (const edge of this.edges) {
      if (edge.edgeType === "passed") continue;
      push(edge.source, edge.target, edge.cost);
      if (edge.reverseCost > 0) {
        push(edge.target, edge.source, edge.reverseCost);
      }
    }

    return adj;
  }
}
