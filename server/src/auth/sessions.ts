import { createHash, randomBytes } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

import { config } from "../config.js";
import { query } from "../db.js";
import { HttpError } from "../errors.js";

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
};

const SESSION_TTL_MS = config.sessionTtlDays * 24 * 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Creates an opaque session token and stores only its hash. */
export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await query("insert into sessions (user_id, token_hash, expires_at) values ($1, $2, $3)", [
    userId,
    hashToken(token),
    expiresAt,
  ]);

  return token;
}

export async function resolveSessionUser(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;

  const result = await query<{ id: string; email: string; display_name: string }>(
    `select u.id, u.email, u.display_name
       from sessions s
       join users u on u.id = s.user_id
      where s.token_hash = $1
        and s.expires_at > now()`,
    [hashToken(token)],
  );

  const row = result.rows[0];
  if (!row) return null;

  return { id: row.id, email: row.email, displayName: row.display_name };
}

export async function revokeSession(token: string | undefined) {
  if (!token) return;
  await query("delete from sessions where token_hash = $1", [hashToken(token)]);
}

export function setSessionCookie(reply: FastifyReply, token: string) {
  reply.setCookie(config.sessionCookieName, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: config.secureCookies,
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export function clearSessionCookie(reply: FastifyReply) {
  reply.clearCookie(config.sessionCookieName, { path: "/" });
}

export function readSessionToken(request: FastifyRequest): string | undefined {
  return request.cookies[config.sessionCookieName];
}

export async function getSessionUser(request: FastifyRequest): Promise<SessionUser | null> {
  return resolveSessionUser(readSessionToken(request));
}

export async function requireSessionUser(request: FastifyRequest): Promise<SessionUser> {
  const user = await getSessionUser(request);
  if (!user) throw new HttpError(401, "Authentication required.");
  return user;
}
