import { proxyToApi } from "@/lib/api/proxy";

type Params = {
  params: Promise<{ code: string }>;
};

export async function GET(request: Request, { params }: Params) {
  const { code } = await params;
  return proxyToApi(request, `/rooms/${encodeURIComponent(code)}/graph`);
}
