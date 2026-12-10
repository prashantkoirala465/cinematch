import type { Metadata } from "next";
import Link from "next/link";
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
  return { title: `Room ${code.trim().toUpperCase()}` };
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

  if (join.status === 401) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  if (join.status === 404) {
    notFound();
  }

  if (join.status === 409 || join.status === 410) {
    const body = (await join.json().catch(() => ({}))) as { error?: string };
    return <RoomNotice code={normalizedCode} message={body.error ?? "This room is unavailable."} />;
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

function RoomNotice({ code, message }: { code: string; message: string }) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-20 text-center">
      <h1 className="text-2xl font-bold text-ink-950">Room {code} is not open</h1>
      <p className="mt-2 text-sm text-ink-600">{message}</p>
      <p className="mt-2 text-sm text-ink-600">
        Ask your partner for a fresh code, or start your own room from the match tab.
      </p>
      <Link
        href="/?tab=match"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-crimson-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
      >
        Back to matching
      </Link>
    </div>
  );
}
