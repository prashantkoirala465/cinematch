import { NextResponse } from "next/server";

import { proxyToApi } from "@/lib/api/proxy";

const POST_ACTIONS = new Set(["register", "login", "logout"]);

type Params = {
  params: Promise<{ action: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const { action } = await params;

  if (!POST_ACTIONS.has(action)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const body = await request.text();
  return proxyToApi(request, `/auth/${action}`, { body: body || undefined });
}

export async function GET(request: Request, { params }: Params) {
  const { action } = await params;

  if (action !== "me") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  return proxyToApi(request, "/auth/me");
}
