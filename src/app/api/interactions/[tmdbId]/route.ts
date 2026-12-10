import { NextResponse } from "next/server";

import { proxyToApi } from "@/lib/api/proxy";

type Params = {
  params: Promise<{ tmdbId: string }>;
};

export async function DELETE(request: Request, { params }: Params) {
  const { tmdbId } = await params;

  if (!/^\d+$/.test(tmdbId)) {
    return NextResponse.json({ error: "Invalid film id." }, { status: 400 });
  }

  return proxyToApi(request, `/interactions/${tmdbId}`, { method: "DELETE" });
}
