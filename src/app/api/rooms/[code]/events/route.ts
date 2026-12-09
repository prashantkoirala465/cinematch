import { proxyToApi } from "@/lib/api/proxy";

type Params = {
  params: Promise<{ code: string }>;
};

/**
 * Server-sent events from the Node API are streamed straight through, replacing
 * the Supabase Realtime channel the room client used to subscribe to.
 */
export async function GET(request: Request, { params }: Params) {
  const { code } = await params;
  return proxyToApi(request, `/rooms/${encodeURIComponent(code)}/events`);
}
