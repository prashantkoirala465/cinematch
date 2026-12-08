import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

type Params = {
  params: Promise<{ code: string }>;
};

export async function POST(_request: Request, { params }: Params) {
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

  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id, code, host_id, status")
    .eq("code", normalizedCode)
    .single();

  if (roomError || !room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (room.status !== "active") {
    return NextResponse.json({ error: "Room is no longer active." }, { status: 410 });
  }

  const displayName =
    (user.user_metadata?.display_name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Partner";

  const { error: joinError } = await supabase.from("room_members").upsert({
    room_id: room.id,
    user_id: user.id,
    role: room.host_id === user.id ? "host" : "guest",
    display_name: displayName,
  });

  if (joinError) {
    return NextResponse.json({ error: joinError.message }, { status: 500 });
  }

  return NextResponse.json({ roomId: room.id, code: room.code });
}
