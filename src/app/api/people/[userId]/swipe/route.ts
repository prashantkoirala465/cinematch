import { NextResponse } from "next/server";

import { proxyToApi } from "@/lib/api/proxy";

type Params = {
  params: Promise<{ userId: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const { userId } = await params;
  const body = await request.text();

  return proxyToApi(request, `/people/${encodeURIComponent(userId)}/swipe`, {
    method: "POST",
    body: body || undefined,
  });
}

export async function DELETE(request: Request, { params }: Params) {
  const { userId } = await params;

  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    return NextResponse.json({ error: "Invalid profile." }, { status: 400 });
  }

  return proxyToApi(request, `/people/${encodeURIComponent(userId)}/swipe`, { method: "DELETE" });
}
