import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { RoomMatchClient } from "@/components/rooms/room-match-client";
import { toDeckMovie } from "@/features/deck/mappers";
import { apiFetch, getAuthenticatedUser } from "@/lib/api/server";
import { getMoviesByIds } from "@/lib/tmdb";

type RoomPageProps = {
  params: Promise<{ code: string }>;
};

type RoomState = {
  room: {
    id: string;
    code: string;
    hostId: string;
    status: string;
    deckTmdbIds: number[];
  };
  members: { userId: string; displayName: string; role: string }[];
  mySwipes: { tmdbId: number; action: string }[];
  matches: { tmdbId: number; score: number; graphCost: number; bridgeNodes: string[] }[];
};

export async function generateMetadata({ params }: RoomPageProps): Promise<Metadata> {
  const { code } = await params;
  return { title: `Room ${code.toUpperCase()}` };
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { code } = await params;
  const normalizedCode = code.trim().toUpperCase();
  const nextPath = `/rooms/${encodeURIComponent(normalizedCode)}`;

  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const join = await apiFetch(`/rooms/${encodeURIComponent(normalizedCode)}/join`, {
    method: "POST",
  });

  if (join.status === 404 || join.status === 410) {
    notFound();
  }

  if (!join.ok) {
    throw new Error("Could not join this room. The matching API may be unavailable.");
  }

  const stateResponse = await apiFetch(`/rooms/${encodeURIComponent(normalizedCode)}/state`);
  if (!stateResponse.ok) {
    notFound();
  }

  const state = (await stateResponse.json()) as RoomState;
  const allMovies = (await getMoviesByIds(state.room.deckTmdbIds)).map(toDeckMovie);
  const swipedIds = new Set(state.mySwipes.map((swipe) => swipe.tmdbId));
  const remainingDeck = allMovies.filter((movie) => !swipedIds.has(movie.id));

  return (
    <RoomMatchClient
      code={state.room.code}
      currentUserId={user.id}
      currentUserName={user.displayName}
      deck={remainingDeck}
      allMovies={allMovies}
      initialMembers={state.members}
      initialMatches={state.matches}
    />
  );
}
