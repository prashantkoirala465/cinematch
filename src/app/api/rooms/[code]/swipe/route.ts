import { NextResponse } from "next/server";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";

const swipeBodySchema = z.object({
  tmdbId: z.number().int().positive(),
  action: z.enum(["pass", "like", "superlike"]),
});

type Params = {
  params: Promise<{ code: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const { code } = await params;
  const normalizedCode = code.trim().toUpperCase();

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = swipeBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid swipe payload." }, { status: 400 });
  }

  const { data: room } = await supabase
    .from("rooms")
    .select("id")
    .eq("code", normalizedCode)
    .single();

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  const { data, error } = await supabase.rpc("record_room_swipe_graph", {
    p_room_id: room.id,
    p_tmdb_id: parsed.data.tmdbId,
    p_action: parsed.data.action,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
