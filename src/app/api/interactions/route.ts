import { proxyToApi } from "@/lib/api/proxy";

export async function GET(request: Request) {
  return proxyToApi(request, "/interactions");
}

export async function POST(request: Request) {
  const body = await request.text();

  return proxyToApi(request, "/interactions", {
    method: "POST",
    body: body || undefined,
  });
}
