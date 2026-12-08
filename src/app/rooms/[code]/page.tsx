import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { RoomMatchClient } from "@/components/rooms/room-match-client";
import { toDeckMovie } from "@/features/deck/mappers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getMoviesByIds } from "@/lib/tmdb";

type RoomPageProps = {
  params: Promise<{ code: string }>;
};

export async function generateMetadata({ params }: RoomPageProps): Promise<Metadata> {
  const { code } = await params;
  return { title: `Room ${code.toUpperCase()}` };
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { code } = await params;
  const normalizedCode = code.trim().toUpperCase();

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/login?next=/rooms/" + encodeURIComponent(normalizedCode));
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/rooms/${normalizedCode}`)}`);
  }

  const { data: room } = await supabase
    .from("rooms")
    .select("id, code, host_id, status, deck_tmdb_ids")
    .eq("code", normalizedCode)
    .single();

  if (!room) {
    notFound();
  }

  const displayName =
    (user.user_metadata?.display_name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Player";

  await supabase.from("room_members").upsert({
    room_id: room.id,
    user_id: user.id,
    role: room.host_id === user.id ? "host" : "guest",
    display_name: displayName,
  });

  const [{ data: members }, { data: swipes }, { data: matches }, rawMovies] = await Promise.all([
    supabase.from("room_members").select("user_id, display_name, role").eq("room_id", room.id),
    supabase.from("room_swipes").select("tmdb_id").eq("room_id", room.id).eq("user_id", user.id),
    supabase
      .from("matches")
      .select("tmdb_id, score, graph_cost, bridge_nodes")
      .eq("room_id", room.id)
      .order("created_at", { ascending: false }),
    getMoviesByIds((room.deck_tmdb_ids as number[]) ?? []),
  ]);

  const allMovies = rawMovies.map(toDeckMovie);
  const swipedIds = new Set((swipes ?? []).map((s) => Number(s.tmdb_id)));
  const remainingDeck = allMovies.filter((m) => !swipedIds.has(m.id));

  return (
    <RoomMatchClient
      roomId={room.id}
      code={room.code}
      currentUserId={user.id}
      currentUserName={displayName}
      deck={remainingDeck}
      allMovies={allMovies}
      initialMembers={members ?? []}
      initialMatches={matches ?? []}
    />
  );
}
