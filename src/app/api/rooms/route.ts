import { NextResponse } from "next/server";
import { z } from "zod";

import { toDeckMovie } from "@/features/deck/mappers";
import { apiFetch, getAuthenticatedUser } from "@/lib/api/server";
import { proxyToApi } from "@/lib/api/proxy";
import { getDiscoverDeck, resolveGenreSlug, type DiscoverLane } from "@/lib/tmdb";

const createRoomSchema = z.object({
  genreSlug: z.string().optional(),
  lane: z.enum(["popular", "trending", "now_playing", "top_rated"]).default("popular"),
});

export async function GET(request: Request) {
  return proxyToApi(request, "/rooms");
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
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

  try {
    const upstream = await apiFetch("/rooms", {
      method: "POST",
      body: JSON.stringify({
        genreSlug: genre?.slug ?? null,
        lane,
        movies: deckMovies,
      }),
    });

    const payload = await upstream.json().catch(() => ({}));

    return NextResponse.json(payload, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { error: "The matching API is unreachable. Start it with `npm run api:dev`." },
      { status: 503 },
    );
  }
}
