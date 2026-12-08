import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { toDeckMovie } from "@/features/deck/mappers";
import { syncMoviesToPostgresGraph } from "@/lib/graph/supabase-graph";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDiscoverDeck, resolveGenreSlug, type DiscoverLane } from "@/lib/tmdb";

const createRoomSchema = z.object({
  genreSlug: z.string().optional(),
  lane: z.enum(["popular", "trending", "now_playing", "top_rated"]).default("popular"),
});

function generateRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[(bytes[i] ?? 0) % alphabet.length];
  }
  return code;
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured on this server." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid room parameters." }, { status: 400 });
  }

  const genre = resolveGenreSlug(parsed.data.genreSlug);
  const lane: DiscoverLane = parsed.data.lane;
  const movies = await getDiscoverDeck({ genreId: genre?.id, lane });
  const deckMovies = movies.slice(0, 20).map(toDeckMovie);
  const deckIds = deckMovies.map((m) => m.id);

  // Index deck films into Postgres graph_nodes & graph_edges for pgRouting
  await syncMoviesToPostgresGraph(supabase, deckMovies).catch(() => null);

  const displayName =
    (user.user_metadata?.display_name as string | undefined) ?? user.email?.split("@")[0] ?? "Host";

  const code = generateRoomCode();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .insert({
      code,
      host_id: user.id,
      genre_slug: genre?.slug ?? null,
      lane,
      deck_tmdb_ids: deckIds,
    })
    .select("id, code")
    .single();

  if (roomError || !room) {
    return NextResponse.json(
      { error: roomError?.message ?? "Failed to create room." },
      { status: 500 },
    );
  }

  const { error: memberError } = await supabase.from("room_members").upsert({
    room_id: room.id,
    user_id: user.id,
    role: "host",
    display_name: displayName,
  });

  if (memberError) {
    return NextResponse.json({ error: memberError.message }, { status: 500 });
  }

  return NextResponse.json({ roomId: room.id, code: room.code }, { status: 201 });
}
