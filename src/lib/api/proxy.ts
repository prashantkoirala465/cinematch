import { NextResponse } from "next/server";

import { apiBaseUrl } from "./server";

type ProxyOptions = {
  method?: string;
  body?: string;
};

/**
 * Forwards a same-origin request to the Node API and relays the response,
 * including Set-Cookie headers, so the browser only ever talks to Next.
 */
export async function proxyToApi(request: Request, path: string, options: ProxyOptions = {}) {
  const headers: Record<string, string> = {
    accept: request.headers.get("accept") ?? "application/json",
    cookie: request.headers.get("cookie") ?? "",
  };

  if (options.body) {
    headers["content-type"] = "application/json";
  }

  let upstream: Response;

  try {
    upstream = await fetch(`${apiBaseUrl}${path}`, {
      method: options.method ?? request.method,
      headers,
      body: options.body,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      {
        error: "The matching API is unreachable. Start it with `npm run api:dev` and try again.",
      },
      { status: 503 },
    );
  }

  const responseHeaders = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) responseHeaders.set("content-type", contentType);
  responseHeaders.set("cache-control", "no-store, no-transform");

  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", cookie);
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}
