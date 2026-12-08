import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

type Params = {
  params: Promise<{ code: string }>;
};

export async function GET(_request: Request, { params }: Params) {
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

  const { data: room } = await supabase
    .from("rooms")
    .select("id, host_id")
    .eq("code", normalizedCode)
    .single();

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  const { data: members } = await supabase
    .from("room_members")
    .select("user_id, display_name, role")
    .eq("room_id", room.id);

  const partner = (members ?? []).find((m) => m.user_id !== user.id);
  if (!partner) {
    return NextResponse.json({
      ready: false,
      recommendations: [],
      message: "Waiting for another player to join.",
    });
  }

  const { data: graphMatches, error } = await supabase.rpc("pgr_match_players", {
    p_room_id: room.id,
    p_user_a: user.id,
    p_user_b: partner.user_id,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ready: true,
    partnerName: partner.display_name,
    recommendations: graphMatches ?? [],
  });
}
