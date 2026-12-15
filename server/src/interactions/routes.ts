import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { requireSessionUser } from "../auth/sessions.js";
import { query } from "../db.js";
import { HttpError } from "../errors.js";
import { movieSchema, upsertMovie } from "../movies.js";

const saveInteractionSchema = z.object({
  action: z.enum(["pass", "like", "superlike"]),
  movie: movieSchema,
});

type InteractionRow = {
  tmdb_id: string;
  action: "pass" | "like" | "superlike";
  updated_at: Date;
  title: string;
  release_date: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  vote_average: number;
  vote_count: number;
  original_language: string;
  genres: string[];
};

const DEFAULT_LIMIT = 200;
const MAX_LIMIT = 500;

function serializeInteraction(row: InteractionRow) {
  return {
    tmdbId: Number(row.tmdb_id),
    action: row.action,
    title: row.title,
    year: row.release_date.slice(0, 4) || null,
    posterPath: row.poster_path,
    backdropPath: row.backdrop_path,
    overview: row.overview,
    rating: row.vote_average,
    voteCount: row.vote_count,
    genres: row.genres,
    language: row.original_language,
    updatedAt: row.updated_at,
  };
}

export async function registerInteractionRoutes(app: FastifyInstance) {
  app.get<{ Querystring: { limit?: string } }>("/interactions", async (request) => {
    const user = await requireSessionUser(request);
    const requested = Number(request.query.limit ?? DEFAULT_LIMIT);
    const limit = Number.isInteger(requested)
      ? Math.min(MAX_LIMIT, Math.max(1, requested))
      : DEFAULT_LIMIT;

    const result = await query<InteractionRow>(
      `select i.tmdb_id, i.action, i.updated_at,
              m.title, m.release_date, m.poster_path, m.backdrop_path, m.overview,
              m.vote_average, m.vote_count, m.original_language, m.genres
         from interactions i
         join movies m on m.tmdb_id = i.tmdb_id
        where i.user_id = $1
        order by i.updated_at desc
        limit $2`,
      [user.id, limit],
    );

    return { interactions: result.rows.map(serializeInteraction) };
  });

  app.post(
    "/interactions",
    { config: { rateLimit: { max: 240, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const user = await requireSessionUser(request);
      const parsed = saveInteractionSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new HttpError(400, "Invalid swipe payload.");
      }

      await upsertMovie(parsed.data.movie);
      await query("select record_user_interaction($1, $2, $3)", [
        user.id,
        parsed.data.movie.id,
        parsed.data.action,
      ]);

      return reply.status(201).send({
        interaction: { tmdbId: parsed.data.movie.id, action: parsed.data.action },
      });
    },
  );

  app.delete<{ Params: { tmdbId: string } }>("/interactions/:tmdbId", async (request) => {
    const user = await requireSessionUser(request);
    const tmdbId = Number(request.params.tmdbId);

    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      throw new HttpError(400, "Invalid film id.");
    }

    await query("select delete_user_interaction($1, $2)", [user.id, tmdbId]);

    return { ok: true };
  });
}
