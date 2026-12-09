import { proxyToApi } from "@/lib/api/proxy";

type Params = {
  params: Promise<{ code: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const { code } = await params;
  const body = await request.text();

  return proxyToApi(request, `/rooms/${encodeURIComponent(code)}/swipe`, {
    method: "POST",
    body: body || undefined,
  });
}
