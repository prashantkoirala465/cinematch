import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";

import { requireSessionUser, type SessionUser } from "../auth/sessions.js";
import { query, withTransaction } from "../db.js";
import { HttpError } from "../errors.js";
import { movieSchema, upsertMovies } from "../movies.js";
import { broadcastRoom, subscribeRoom } from "./events.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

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

type JoinOutcome = { member: MemberRow; created: boolean };

/**
 * A room is a two-person session. Re-opening an existing room is idempotent,
 * while a second stranger is rejected, so a shared link cannot turn a date into
 * a group call.
 */
async function joinRoom(room: RoomRow, user: SessionUser): Promise<JoinOutcome> {
  return withTransaction(async (client) => {
    await client.query("select id from rooms where id = $1 for update", [room.id]);

    const existing = await client.query<MemberRow>(
      `select user_id, display_name, role, joined_at
         from room_members
        where room_id = $1 and user_id = $2`,
      [room.id, user.id],
    );

    if (existing.rows[0]) {
      return { member: existing.rows[0], created: false };
    }

    const count = await client.query<{ count: number }>(
      "select count(*)::int as count from room_members where room_id = $1",
      [room.id],
    );

    if ((count.rows[0]?.count ?? 0) >= 2) {
      throw new HttpError(409, "This room already has two players.");
    }

    const role = room.host_id === user.id ? "host" : "guest";
    const inserted = await client.query<MemberRow>(
      `insert into room_members (room_id, user_id, role, display_name)
       values ($1, $2, $3, $4)
       returning user_id, display_name, role, joined_at`,
      [room.id, user.id, role, user.displayName],
    );

    return { member: inserted.rows[0]!, created: true };
  });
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
    await upsertMovies(parsed.data.movies, app.log, { roomId: room.id });

    return reply.status(201).send({ roomId: room.id, code: room.code });
  });

  app.get("/rooms", async (request) => {
    const user = await requireSessionUser(request);

    const result = await query<{
      code: string;
      host_name: string;
      partner_name: string | null;
      member_count: number;
      match_count: number;
      genre_slug: string | null;
      lane: string;
      deck_size: number;
      is_member: boolean;
    }>(
      `select r.code,
              host.display_name as host_name,
              (select m.display_name
                 from room_members m
                where m.room_id = r.id and m.user_id <> $1
                order by m.joined_at asc
                limit 1) as partner_name,
              (select count(*)::int from room_members m where m.room_id = r.id) as member_count,
              (select count(*)::int from matches mt where mt.room_id = r.id) as match_count,
              r.genre_slug,
              r.lane,
              coalesce(array_length(r.deck_tmdb_ids, 1), 0) as deck_size,
              exists(
                select 1 from room_members m
                 where m.room_id = r.id and m.user_id = $1
              ) as is_member
         from rooms r
         join users host on host.id = r.host_id
        where r.status = 'active' and r.expires_at > now()
        order by r.created_at desc
        limit 40`,
      [user.id],
    );

    return {
      rooms: result.rows.map((row) => ({
        code: row.code,
        hostName: row.host_name,
        partnerName: row.partner_name,
        memberCount: row.member_count,
        matchCount: row.match_count,
        genreSlug: row.genre_slug,
        lane: row.lane,
        deckSize: row.deck_size,
        isMember: row.is_member,
        isFull: row.member_count >= 2,
      })),
    };
  });

  app.post<{ Params: { code: string } }>("/rooms/:code/join", async (request) => {
    const user = await requireSessionUser(request);
    const room = await findRoom(request.params.code);

    if (room.status !== "active") {
      throw new HttpError(410, "This room is no longer active.");
    }

    const { member, created } = await joinRoom(room, user);

    if (created) {
      broadcastRoom(room.id, "member.joined", {
        userId: member.user_id,
        displayName: member.display_name,
        role: member.role,
      });
    }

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
