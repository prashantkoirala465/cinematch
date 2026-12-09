import { proxyToApi } from "@/lib/api/proxy";

type Params = {
  params: Promise<{ code: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const { code } = await params;
  return proxyToApi(request, `/rooms/${encodeURIComponent(code)}/join`, { method: "POST" });
}
