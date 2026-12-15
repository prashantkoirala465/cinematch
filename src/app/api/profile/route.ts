import { proxyToApi } from "@/lib/api/proxy";

export async function GET(request: Request) {
  return proxyToApi(request, "/profile");
}

export async function PUT(request: Request) {
  const body = await request.text();

  return proxyToApi(request, "/profile", {
    method: "PUT",
    body: body || undefined,
  });
}
