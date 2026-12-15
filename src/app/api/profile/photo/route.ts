import { proxyToApi } from "@/lib/api/proxy";

export async function POST(request: Request) {
  const body = await request.text();

  return proxyToApi(request, "/profile/photo", {
    method: "POST",
    body: body || undefined,
  });
}
