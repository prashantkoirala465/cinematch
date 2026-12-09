import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";

import { requireSessionUser, type SessionUser } from "../auth/sessions.js";
import { query } from "../db.js";
import { HttpError } from "../errors.js";
import { broadcastRoom, subscribeRoom } from "./events.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const movieSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1).max(300),
  year: z.string().max(4).nullable().optional(),
  posterUrl: z.string().max(500).nullable().optional(),
  backdropUrl: z.string().max(500).nullable().optional(),
  overview: z.string().max(4000).optional(),
  rating: z.number().min(0).max(10).optional(),
  voteCount: z.number().int().min(0).optional(),
  genres: z.array(z.string().max(60)).max(20).optional(),
  language: z.string().max(10).optional(),
});

const createRoomSchema = z.object({
  genreSlug: z.string().max(60).nullable().optional(),
  lane: z.enum(["popular", "trending", "now_playing", "top_rated"]).default("popular"),
  movies: z.array(movieSchema).min(1).max(30),
});

const swipeSchema = z.object({
  tmdbId: z.number().int().positive(),
  action: z.enum(["pass", "like", "superlike"]),
});

type RoomRow = {
  id: string;
  code: string;
  host_id: string;
  status: "active" | "completed" | "expired";
  genre_slug: string | null;
  lane: string;
  deck_tmdb_ids: string[];
  expires_at: Date;
};

type MemberRow = {
  user_id: string;
  display_name: string;
  role: string;
  joined_at: Date;
};

type MatchRow = {
  tmdb_id: string;
  score: number;
  graph_cost: number;
  bridge_nodes: string[];
  created_at: Date;
};

type GraphRow = {
  tmdb_id: string;
  title: string;
  compatibility_score: number;
  user_a_cost: number;
  user_b_cost: number;
  joint_graph_cost: number;
  bridge_nodes: string[];
  is_mutual_like: boolean;
};

function generateRoomCode() {
  const bytes = randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[(bytes[i] ?? 0) % CODE_ALPHABET.length];
  }
  return code;
}

function tmdbPath(url: string | null | undefined): string | null {
  if (!url) return null;
  const index = url.lastIndexOf("/");
  return index >= 0 ? `/${url.slice(index + 1)}` : null;
}

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

async function findRoom(code: string): Promise<RoomRow> {
  const result = await query<RoomRow>(
    `select id, code, host_id, status, genre_slug, lane, deck_tmdb_ids, expires_at
       from rooms
      where code = $1`,
    [normalizeCode(code)],
  );

  const room = result.rows[0];
  if (!room) throw new HttpError(404, "Room not found.");

  if (room.status === "active" && room.expires_at.getTime() < Date.now()) {
    await query("update rooms set status = 'expired' where id = $1", [room.id]);
    throw new HttpError(410, "This room has expired.");
  }

  return room;
}

async function requireMember(user: SessionUser, room: RoomRow) {
  const result = await query("select 1 from room_members where room_id = $1 and user_id = $2", [
    room.id,
    user.id,
  ]);

  if (!result.rowCount) {
    throw new HttpError(403, "Join this room before swiping.");
  }
}

async function upsertMember(room: RoomRow, user: SessionUser) {
  const role = room.host_id === user.id ? "host" : "guest";

  const result = await query<MemberRow>(
    `insert into room_members (room_id, user_id, role, display_name)
     values ($1, $2, $3, $4)
     on conflict (room_id, user_id) do update
       set display_name = excluded.display_name
     returning user_id, display_name, role, joined_at`,
    [room.id, user.id, role, user.displayName],
  );

  return result.rows[0]!;
}

async function indexMovies(
  app: FastifyInstance,
  roomId: string,
  movies: z.infer<typeof movieSchema>[],
) {
  for (const movie of movies) {
    await query(
      `select upsert_movie_graph(
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10::text[], $11, $12::text[]
       )`,
      [
        movie.id,
        movie.title,
        movie.year ? `${movie.year}-01-01` : "",
        tmdbPath(movie.posterUrl),
        tmdbPath(movie.backdropUrl),
        movie.overview ?? "",
        movie.rating ?? 0,
        movie.voteCount ?? 0,
        (movie.language ?? "en").toLowerCase(),
        movie.genres ?? [],
        null,
        [],
      ],
    );
  }

  app.log.info({ roomId, movies: movies.length }, "indexed deck into the pgrouting graph");
}

function serializeMatch(row: MatchRow) {
  return {
    tmdbId: Number(row.tmdb_id),
    score: row.score,
    graphCost: row.graph_cost,
    bridgeNodes: row.bridge_nodes,
    createdAt: row.created_at,
  };
}

export async function registerRoomRoutes(app: FastifyInstance) {
  app.post("/rooms", async (request, reply) => {
    const user = await requireSessionUser(request);
    const parsed = createRoomSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new HttpError(400, "Invalid room parameters.");
    }

    const deckIds = parsed.data.movies.map((movie) => movie.id);
    let room: { id: string; code: string } | undefined;

    for (let attempt = 0; attempt < 5 && !room; attempt += 1) {
      const code = generateRoomCode();
      const inserted = await query<{ id: string; code: string }>(
        `insert into rooms (code, host_id, genre_slug, lane, deck_tmdb_ids)
         values ($1, $2, $3, $4, $5::bigint[])
         on conflict (code) do nothing
         returning id, code`,
        [code, user.id, parsed.data.genreSlug ?? null, parsed.data.lane, deckIds],
      );
      room = inserted.rows[0];
    }

    if (!room) {
      throw new HttpError(503, "Could not allocate a room code. Try again.");
    }

    const roomRow = await findRoom(room.code);
    await upsertMember(roomRow, user);
    await indexMovies(app, room.id, parsed.data.movies);

    return reply.status(201).send({ roomId: room.id, code: room.code });
  });

  app.post<{ Params: { code: string } }>("/rooms/:code/join", async (request) => {
    const user = await requireSessionUser(request);
    const room = await findRoom(request.params.code);

    if (room.status !== "active") {
      throw new HttpError(410, "This room is no longer active.");
    }

    const member = await upsertMember(room, user);

    broadcastRoom(room.id, "member.joined", {
      userId: member.user_id,
      displayName: member.display_name,
      role: member.role,
    });

    return { roomId: room.id, code: room.code };
  });

  app.get<{ Params: { code: string } }>("/rooms/:code/state", async (request) => {
    const user = await requireSessionUser(request);
    const room = await findRoom(request.params.code);
    await requireMember(user, room);

    const [members, swipes, matches] = await Promise.all([
      query<MemberRow>(
        `select user_id, display_name, role, joined_at
           from room_members
          where room_id = $1
          order by joined_at asc`,
        [room.id],
      ),
      query<{ tmdb_id: string; action: string }>(
        "select tmdb_id, action from room_swipes where room_id = $1 and user_id = $2",
        [room.id, user.id],
      ),
      query<MatchRow>(
        `select tmdb_id, score, graph_cost, bridge_nodes, created_at
           from matches
          where room_id = $1
          order by created_at asc`,
        [room.id],
      ),
    ]);

    return {
      room: {
        id: room.id,
        code: room.code,
        hostId: room.host_id,
        status: room.status,
        genreSlug: room.genre_slug,
        lane: room.lane,
        deckTmdbIds: room.deck_tmdb_ids.map(Number),
        expiresAt: room.expires_at,
      },
      members: members.rows.map((member) => ({
        userId: member.user_id,
        displayName: member.display_name,
        role: member.role,
      })),
      mySwipes: swipes.rows.map((swipe) => ({
        tmdbId: Number(swipe.tmdb_id),
        action: swipe.action,
      })),
      matches: matches.rows.map(serializeMatch),
    };
  });

  app.post<{ Params: { code: string } }>("/rooms/:code/swipe", async (request) => {
    const user = await requireSessionUser(request);
    const parsed = swipeSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new HttpError(400, "Invalid swipe payload.");
    }

    const room = await findRoom(request.params.code);
    await requireMember(user, room);

    const result = await query<{
      result: {
        matched: boolean;
        score: number;
        graph_cost: number;
        bridge_nodes: string[];
      };
    }>("select record_room_swipe_graph($1, $2, $3, $4) as result", [
      room.id,
      user.id,
      parsed.data.tmdbId,
      parsed.data.action,
    ]);

    const outcome = result.rows[0]?.result;
    if (!outcome) throw new HttpError(500, "Could not record the swipe.");

    let match: ReturnType<typeof serializeMatch> | null = null;

    if (outcome.matched) {
      const stored = await query<MatchRow>(
        `select tmdb_id, score, graph_cost, bridge_nodes, created_at
           from matches
          where room_id = $1 and tmdb_id = $2`,
        [room.id, parsed.data.tmdbId],
      );

      match = stored.rows[0] ? serializeMatch(stored.rows[0]) : null;

      broadcastRoom(room.id, "match.created", {
        match,
        swipedBy: user.displayName,
      });
    }

    return {
      matched: outcome.matched,
      score: outcome.score,
      graphCost: outcome.graph_cost,
      bridgeNodes: outcome.bridge_nodes,
      match,
    };
  });

  app.get<{ Params: { code: string } }>("/rooms/:code/graph", async (request) => {
    const user = await requireSessionUser(request);
    const room = await findRoom(request.params.code);
    await requireMember(user, room);

    const members = await query<MemberRow>(
      "select user_id, display_name, role, joined_at from room_members where room_id = $1",
      [room.id],
    );

    const partner = members.rows.find((member) => member.user_id !== user.id);
    if (!partner) {
      return { ready: false, recommendations: [] };
    }

    const graph = await query<GraphRow>("select * from pgr_match_players($1, $2, $3)", [
      room.id,
      user.id,
      partner.user_id,
    ]);

    return {
      ready: true,
      partnerName: partner.display_name,
      recommendations: graph.rows.map((row) => ({
        tmdbId: Number(row.tmdb_id),
        title: row.title,
        compatibilityScore: row.compatibility_score,
        userACost: row.user_a_cost,
        userBCost: row.user_b_cost,
        jointGraphCost: row.joint_graph_cost,
        bridgeNodes: row.bridge_nodes,
        isMutualLike: row.is_mutual_like,
      })),
    };
  });

  app.get<{ Params: { code: string } }>("/rooms/:code/events", async (request, reply) => {
    const user = await requireSessionUser(request);
    const room = await findRoom(request.params.code);
    await requireMember(user, room);

    openEventStream(reply, room.id);
  });

  app.get("/db/health", async () => {
    await query("select 1");
    return { ok: true, rooms: await query("select count(*)::int as count from rooms") };
  });
}

function openEventStream(reply: FastifyReply, roomId: string) {
  reply.hijack();
  const response = reply.raw;

  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  response.write("retry: 3000\n\n");
  response.write("event: ready\ndata: {}\n\n");

  const subscriber = {
    send(event: string, data: unknown) {
      response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
  };

  const unsubscribe = subscribeRoom(roomId, subscriber);
  const heartbeat = setInterval(() => response.write(": ping\n\n"), 25_000);

  const cleanup = () => {
    clearInterval(heartbeat);
    unsubscribe();
  };

  response.on("close", cleanup);
  response.on("error", cleanup);
}
