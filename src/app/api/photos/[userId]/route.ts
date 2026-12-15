import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/api/server";

type Params = {
  params: Promise<{ userId: string }>;
};

export async function GET(_request: Request, { params }: Params) {
  const { userId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    return NextResponse.json({ error: "No photo." }, { status: 404 });
  }

  try {
    const upstream = await fetch(`${apiBaseUrl}/photos/${userId}`, { cache: "no-store" });
    if (!upstream.ok || !upstream.body) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(upstream.body, {
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "image/jpeg",
        "cache-control": upstream.headers.get("cache-control") ?? "public, max-age=3600",
      },
    });
  } catch {
    return new NextResponse(null, { status: 503 });
  }
}
