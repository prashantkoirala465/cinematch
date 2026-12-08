import type { DeckMovie, SwipeAction } from "./types";

export type MatchResult = {
  movie: DeckMovie;
  playerOneAction: SwipeAction;
  playerTwoAction: SwipeAction;
  matchScore: number;
};

export function encodeMatchLink({
  origin,
  playerName,
  likedIds,
  genreSlug,
  lane,
}: {
  origin: string;
  playerName: string;
  likedIds: number[];
  genreSlug?: string;
  lane?: string;
}): string {
  const url = new URL(origin);
  if (genreSlug) url.searchParams.set("genre", genreSlug);
  if (lane && lane !== "popular") url.searchParams.set("lane", lane);
  if (playerName.trim()) url.searchParams.set("p1", playerName.trim().slice(0, 24));
  if (likedIds.length > 0) {
    url.searchParams.set("likes", likedIds.slice(0, 24).join(","));
  }
  return url.toString();
}

export function parsePartnerLikesParam(raw: string | undefined): number[] {
  if (!raw) return [];
  return [
    ...new Set(
      raw
        .split(",")
        .map((token) => Number(token.trim()))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  ].slice(0, 24);
}

export function computeDuoMatchScore(
  p1Action: SwipeAction,
  p2Action: SwipeAction,
  rating: number,
): number {
  const base = 78;
  const superBoost = (p1Action === "superlike" ? 9 : 0) + (p2Action === "superlike" ? 9 : 0);
  const ratingBoost = Math.round(Math.max(0, rating - 6) * 2);
  return Math.min(99, base + superBoost + ratingBoost);
}
