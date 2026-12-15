import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { query } from "../db.js";
import { config } from "../config.js";
import { HttpError } from "../errors.js";
import { hashPassword, verifyPassword } from "./password.js";
import {
  clearSessionCookie,
  createSession,
  getSessionUser,
  readSessionToken,
  requireSessionUser,
  revokeSession,
  setSessionCookie,
  type SessionUser,
} from "./sessions.js";

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string().min(8).max(200);

const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().max(40).optional(),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

type UserRow = {
  id: string;
  email: string;
  display_name: string;
};

function toSessionUser(row: UserRow): SessionUser {
  return { id: row.id, email: row.email, displayName: row.display_name };
}

function displayNameFrom(email: string, displayName?: string) {
  const trimmed = displayName?.trim();
  if (trimmed) return trimmed.slice(0, 40);
  return email.split("@")[0]?.slice(0, 40) || "Movie Fan";
}

async function ensureUserGraphNode(user: SessionUser) {
  await query("select ensure_graph_node('user', 'user:' || $1::uuid::text, $2, $3::jsonb)", [
    user.id,
    user.displayName,
    JSON.stringify({ user_id: user.id }),
  ]);
}

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post(
    "/auth/register",
    { config: { rateLimit: { max: config.authRateLimitMax, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new HttpError(400, "Enter a valid email and a password of at least 8 characters.");
      }

      const { email, password } = parsed.data;
      const existing = await query("select 1 from users where lower(email) = $1", [email]);
      if (existing.rowCount) {
        throw new HttpError(409, "An account with that email already exists.");
      }

      const passwordHash = await hashPassword(password);
      let row: UserRow | undefined;

      try {
        const inserted = await query<UserRow>(
          `insert into users (email, password_hash, display_name)
           values ($1, $2, $3)
           returning id, email, display_name`,
          [email, passwordHash, displayNameFrom(email, parsed.data.displayName)],
        );
        row = inserted.rows[0];
      } catch (error) {
        if ((error as { code?: string }).code === "23505") {
          throw new HttpError(409, "An account with that email already exists.");
        }
        throw error;
      }

      if (!row) throw new HttpError(500, "Could not create the account.");

      const user = toSessionUser(row);
      await ensureUserGraphNode(user);

      const token = await createSession(user.id);
      setSessionCookie(reply, token);

      return reply.status(201).send({ user });
    },
  );

  app.post(
    "/auth/login",
    { config: { rateLimit: { max: config.authRateLimitMax * 2, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new HttpError(400, "Enter your email and password.");
      }

      const result = await query<{
        id: string;
        email: string;
        display_name: string;
        password_hash: string;
      }>(
        `select id, email, display_name, password_hash
           from users
          where lower(email) = $1`,
        [parsed.data.email],
      );

      const row = result.rows[0];
      const valid = row ? await verifyPassword(parsed.data.password, row.password_hash) : false;

      if (!row || !valid) {
        throw new HttpError(401, "Email or password is incorrect.");
      }

      const user = toSessionUser(row);
      await ensureUserGraphNode(user);

      const token = await createSession(user.id);
      setSessionCookie(reply, token);

      return { user };
    },
  );

  app.post("/auth/logout", async (request, reply) => {
    await revokeSession(readSessionToken(request));
    clearSessionCookie(reply);
    return { ok: true };
  });

  app.get("/auth/me", async (request) => {
    const user = await getSessionUser(request);
    return { user };
  });

  app.delete("/auth/session", async (request) => {
    const user = await requireSessionUser(request);
    await query("delete from sessions where user_id = $1", [user.id]);
    return { ok: true };
  });
}
