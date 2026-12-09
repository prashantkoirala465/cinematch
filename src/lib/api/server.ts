import "server-only";

import { cookies } from "next/headers";

export const apiBaseUrl = process.env.API_URL ?? "http://localhost:4000";

export type AuthenticatedUser = {
  id: string;
  email: string;
  displayName: string;
};

export class ApiUnavailableError extends Error {
  constructor() {
    super("The CineMatch API is not reachable. Start it with `npm run api:dev`.");
    this.name = "ApiUnavailableError";
  }
}

async function requestCookieHeader() {
  const cookieStore = await cookies();
  return cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

/** Calls the Node API from a server component or route handler, forwarding cookies. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const cookie = await requestCookieHeader();

  try {
    return await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers: {
        accept: "application/json",
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...(init.headers as Record<string, string> | undefined),
        cookie,
      },
      cache: "no-store",
    });
  } catch {
    throw new ApiUnavailableError();
  }
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  try {
    const response = await apiFetch("/auth/me");
    if (!response.ok) return null;

    const data = (await response.json()) as { user: AuthenticatedUser | null };
    return data.user ?? null;
  } catch {
    return null;
  }
}
