import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";

import { requireSessionUser } from "../auth/sessions.js";
import { query, withTransaction } from "../db.js";
import { HttpError } from "../errors.js";

const GENDERS = ["woman", "man", "nonbinary"] as const;
const INTERESTS = ["women", "men", "everyone"] as const;

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date.");

const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  birthDate: isoDateSchema.nullable().optional(),
  gender: z.enum(GENDERS).nullable().optional(),
  interestedIn: z.enum(INTERESTS).nullable().optional(),
  city: z.string().trim().min(1).max(80).nullable().optional(),
  languages: z.array(z.string().trim().min(2).max(40)).max(6).optional(),
  occupation: z.string().trim().max(80).nullable().optional(),
  bio: z.string().trim().max(400).nullable().optional(),
  photoUrl: z.string().trim().max(500).nullable().optional(),
});

const swipeSchema = z.object({
  action: z.enum(["pass", "like"]),
});

type ProfileRow = {
  user_id: string;
  display_name: string;
  birth_date: string | null;
  gender: string | null;
  interested_in: string | null;
  city: string | null;
  languages: string[];
  occupation: string | null;
  bio: string | null;
  photo_url: string | null;
  has_photo: boolean;
  photo_updated_at: Date | null;
  onboarding_completed_at: Date | null;
  liked_movie_count: number;
};

type CandidateRow = {
  id: string;
  display_name: string;
  birth_date: string | null;
  gender: string | null;
  interested_in: string | null;
  city: string | null;
  languages: string[];
  occupation: string | null;
  bio: string | null;
  photo_url: string | null;
  has_photo: boolean;
  photo_updated_at: Date | null;
  onboarding_completed_at: Date;
};

type MovieRow = {
  user_id: string;
  tmdb_id: string;
  title: string;
  release_date: string;
  poster_path: string | null;
  vote_average: number;
  genres: string[];
};

export type PersonMovie = {
  id: number;
  title: string;
  year: string | null;
  posterPath: string | null;
  rating: number;
  genres: string[];
};

export type PersonCard = {
  userId: string;
  displayName: string;
  age: number | null;
  gender: string | null;
  city: string | null;
  languages: string[];
  occupation: string | null;
  bio: string | null;
  photoUrl: string | null;
  likedMovies: PersonMovie[];
  sharedMovies: PersonMovie[];
  matchScore: number;
};

function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;

  const birth = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return null;

  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const month = now.getUTCMonth() - birth.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }

  return age >= 0 && age < 130 ? age : null;
}

function assertAdult(birthDate: string) {
  const age = ageFromBirthDate(birthDate);
  if (age === null) {
    throw new HttpError(400, "Enter a valid date of birth.");
  }
  if (age < 18) {
    throw new HttpError(400, "You must be at least 18 to use CineMatch.");
  }
  if (age > 100) {
    throw new HttpError(400, "Enter a valid date of birth.");
  }
}

function photoUrlFor(row: {
  user_id: string;
  has_photo: boolean;
  photo_updated_at: Date | null;
  photo_url: string | null;
}) {
  if (row.has_photo) {
    const version = row.photo_updated_at?.getTime() ?? 0;
    return `/api/photos/${row.user_id}?v=${version}`;
  }
  return row.photo_url;
}

function toPersonMovie(row: MovieRow): PersonMovie {
  return {
    id: Number(row.tmdb_id),
    title: row.title,
    year: row.release_date.slice(0, 4) || null,
    posterPath: row.poster_path,
    rating: Math.round(row.vote_average * 10) / 10,
    genres: row.genres,
  };
}

function serializeProfile(row: ProfileRow) {
  return {
    userId: row.user_id,
    displayName: row.display_name,
    birthDate: row.birth_date,
    age: ageFromBirthDate(row.birth_date),
    gender: row.gender,
    interestedIn: row.interested_in,
    city: row.city,
    languages: row.languages ?? [],
    occupation: row.occupation,
    bio: row.bio,
    photoUrl: photoUrlFor(row),
    onboardingCompleted: row.onboarding_completed_at !== null,
    likedMovieCount: row.liked_movie_count,
  };
}

async function loadProfileRow(userId: string): Promise<ProfileRow> {
  const result = await query<ProfileRow>(
    `select u.id as user_id,
            u.display_name,
            to_char(p.birth_date, 'YYYY-MM-DD') as birth_date,
            p.gender,
            p.interested_in,
            p.city,
            coalesce(p.languages, '{}') as languages,
            p.occupation,
            p.bio,
            p.photo_url,
            (p.photo_data is not null) as has_photo,
            p.photo_updated_at,
            p.onboarding_completed_at,
            (select count(*)::int
               from interactions i
              where i.user_id = u.id and i.action in ('like', 'superlike')) as liked_movie_count
       from users u
       left join profiles p on p.user_id = u.id
      where u.id = $1`,
    [userId],
  );

  const row = result.rows[0];
  if (!row) throw new HttpError(404, "Account not found.");
  return row;
}

async function loadMoviesByUser(userIds: string[]): Promise<Map<string, PersonMovie[]>> {
  const grouped = new Map<string, PersonMovie[]>();
  if (userIds.length === 0) return grouped;

  const result = await query<MovieRow>(
    `select i.user_id, m.tmdb_id, m.title, m.release_date, m.poster_path,
            m.vote_average, m.genres
       from interactions i
       join movies m on m.tmdb_id = i.tmdb_id
      where i.user_id = any($1::uuid[])
        and i.action in ('like', 'superlike')
      order by i.updated_at desc`,
    [userIds],
  );

  for (const row of result.rows) {
    const list = grouped.get(row.user_id) ?? [];
    if (list.length < 12) list.push(toPersonMovie(row));
    grouped.set(row.user_id, list);
  }

  return grouped;
}

function genreVector(movies: PersonMovie[]) {
  const vector = new Map<string, number>();
  for (const movie of movies) {
    for (const genre of movie.genres) {
      vector.set(genre, (vector.get(genre) ?? 0) + 1);
    }
  }
  return vector;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>) {
  if (a.size === 0 || b.size === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const value of a.values()) normA += value * value;
  for (const value of b.values()) normB += value * value;
  for (const [key, value] of a) dot += value * (b.get(key) ?? 0);

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function buildCard(
  row: CandidateRow,
  myMovies: PersonMovie[],
  theirMovies: PersonMovie[],
): PersonCard {
  const myIds = new Set(myMovies.map((movie) => movie.id));
  const shared = theirMovies.filter((movie) => myIds.has(movie.id));
  const sharedIds = new Set(shared.map((movie) => movie.id));
  const rest = theirMovies.filter((movie) => !sharedIds.has(movie.id));

  const sharedRatio =
    shared.length / Math.max(1, Math.min(myMovies.length || 1, theirMovies.length || 1));
  const genreSimilarity = cosineSimilarity(genreVector(myMovies), genreVector(theirMovies));
  const matchScore = Math.max(
    35,
    Math.min(99, Math.round(35 + sharedRatio * 40 + genreSimilarity * 25)),
  );

  return {
    userId: row.id,
    displayName: row.display_name,
    age: ageFromBirthDate(row.birth_date),
    gender: row.gender,
    city: row.city,
    languages: row.languages ?? [],
    occupation: row.occupation,
    bio: row.bio,
    photoUrl: photoUrlFor({
      user_id: row.id,
      has_photo: row.has_photo,
      photo_updated_at: row.photo_updated_at,
      photo_url: row.photo_url,
    }),
    likedMovies: [...shared, ...rest].slice(0, 10),
    sharedMovies: shared.slice(0, 6),
    matchScore,
  };
}

async function loadCardsForUsers(userId: string, rows: CandidateRow[]): Promise<PersonCard[]> {
  if (rows.length === 0) return [];

  const moviesByUser = await loadMoviesByUser([userId, ...rows.map((row) => row.id)]);
  const myMovies = moviesByUser.get(userId) ?? [];

  return rows.map((row) => buildCard(row, myMovies, moviesByUser.get(row.id) ?? []));
}

async function loadCandidateRow(userId: string): Promise<CandidateRow> {
  const result = await query<CandidateRow>(
    `select u.id, u.display_name,
            to_char(p.birth_date, 'YYYY-MM-DD') as birth_date,
            p.gender, p.interested_in, p.city,
            coalesce(p.languages, '{}') as languages,
            p.occupation, p.bio, p.photo_url,
            (p.photo_data is not null) as has_photo,
            p.photo_updated_at,
            p.onboarding_completed_at
       from users u
       join profiles p on p.user_id = u.id
      where u.id = $1 and p.onboarding_completed_at is not null`,
    [userId],
  );

  const row = result.rows[0];
  if (!row) throw new HttpError(404, "That profile is not available.");
  return row;
}

async function loadMatchSummary(userId: string, otherId: string, matchId: string, createdAt: Date) {
  const [other] = await loadCardsForUsers(userId, [await loadCandidateRow(otherId)]);
  if (!other) throw new HttpError(404, "That profile is not available.");

  return {
    id: matchId,
    createdAt,
    person: other,
    sharedMovies: other.sharedMovies,
  };
}

function parseImageDataUrl(dataUrl: string) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([a-z0-9+/=]+)$/i.exec(dataUrl.trim());
  if (!match) throw new HttpError(400, "Upload a JPEG, PNG or WebP image.");

  const mime = match[1]!.toLowerCase();
  const buffer = Buffer.from(match[2]!, "base64");
  if (buffer.byteLength < 512) throw new HttpError(400, "That image is too small.");
  if (buffer.byteLength > 1_500_000) throw new HttpError(400, "Keep the photo under 1.5 MB.");

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp = buffer.subarray(0, 4).toString("ascii") === "RIFF";

  if ((mime === "image/jpeg" && !isJpeg) || (mime === "image/png" && !isPng)) {
    throw new HttpError(400, "That file is not a valid image.");
  }
  if (mime === "image/webp" && !isWebp) {
    throw new HttpError(400, "That file is not a valid image.");
  }

  return { mime, buffer };
}

async function photoResponse(reply: FastifyReply, userId: string) {
  const result = await query<{ photo_data: Buffer | null; photo_mime: string | null }>(
    "select photo_data, photo_mime from profiles where user_id = $1",
    [userId],
  );

  const row = result.rows[0];
  if (!row?.photo_data) throw new HttpError(404, "No photo.");

  return reply
    .header("content-type", row.photo_mime ?? "image/jpeg")
    .header("cache-control", "public, max-age=3600, immutable")
    .send(row.photo_data);
}

export async function registerProfileRoutes(app: FastifyInstance) {
  app.get("/profile", async (request) => {
    const user = await requireSessionUser(request);
    return { profile: serializeProfile(await loadProfileRow(user.id)) };
  });

  app.put("/profile", async (request) => {
    const user = await requireSessionUser(request);
    const parsed = profileUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid profile details.");
    }

    const data = parsed.data;
    if (data.birthDate) assertAdult(data.birthDate);

    await withTransaction(async (client) => {
      await client.query("insert into profiles (user_id) values ($1) on conflict do nothing", [
        user.id,
      ]);

      if (data.displayName !== undefined) {
        await client.query("update users set display_name = $2 where id = $1", [
          user.id,
          data.displayName,
        ]);
      }

      const fields: string[] = [];
      const values: unknown[] = [user.id];

      const setField = (column: string, value: unknown) => {
        if (value === undefined) return;
        values.push(value);
        fields.push(`${column} = $${values.length}`);
      };

      setField("birth_date", data.birthDate);
      setField("gender", data.gender);
      setField("interested_in", data.interestedIn);
      setField("city", data.city);
      setField("languages", data.languages);
      setField("occupation", data.occupation);
      setField("bio", data.bio);

      if (data.photoUrl !== undefined) {
        if (data.photoUrl === null) {
          setField("photo_url", null);
        } else if (/^https:\/\/\S+$/i.test(data.photoUrl)) {
          values.push(data.photoUrl);
          fields.push(`photo_url = $${values.length}`);
          fields.push("photo_data = null");
          fields.push("photo_mime = null");
          fields.push("photo_updated_at = null");
        } else {
          throw new HttpError(400, "Choose a preset photo or upload one.");
        }
      }

      if (fields.length > 0) {
        fields.push("updated_at = now()");
        await client.query(`update profiles set ${fields.join(", ")} where user_id = $1`, values);
      }
    });

    return { profile: serializeProfile(await loadProfileRow(user.id)) };
  });

  app.post("/profile/photo", { bodyLimit: 2_500_000 }, async (request) => {
    const user = await requireSessionUser(request);
    const parsed = z.object({ dataUrl: z.string().max(2_400_000) }).safeParse(request.body);
    if (!parsed.success) throw new HttpError(400, "Choose a photo to upload.");

    const { mime, buffer } = parseImageDataUrl(parsed.data.dataUrl);

    await query(`insert into profiles (user_id) values ($1) on conflict do nothing`, [user.id]);
    await query(
      `update profiles
            set photo_data = $2,
                photo_mime = $3,
                photo_url = null,
                photo_updated_at = now(),
                updated_at = now()
          where user_id = $1`,
      [user.id, buffer, mime],
    );

    return { profile: serializeProfile(await loadProfileRow(user.id)) };
  });

  app.post("/profile/complete", async (request) => {
    const user = await requireSessionUser(request);
    const profile = await loadProfileRow(user.id);

    if (!profile.display_name.trim()) {
      throw new HttpError(400, "Add your name before finishing.");
    }
    if (!profile.birth_date || ageFromBirthDate(profile.birth_date) === null) {
      throw new HttpError(400, "Add your date of birth before finishing.");
    }
    assertAdult(profile.birth_date);
    if (!profile.gender) throw new HttpError(400, "Choose how you identify.");
    if (!profile.interested_in) throw new HttpError(400, "Choose who you want to meet.");
    if (!profile.city) throw new HttpError(400, "Add your city.");
    if ((profile.languages ?? []).length === 0)
      throw new HttpError(400, "Add at least one language.");
    if (!profile.has_photo && !profile.photo_url) throw new HttpError(400, "Add a photo.");
    if (profile.liked_movie_count < 3) {
      throw new HttpError(400, "Like at least three films so people know your taste.");
    }

    await query(
      `update profiles
          set onboarding_completed_at = coalesce(onboarding_completed_at, now()),
              updated_at = now()
        where user_id = $1`,
      [user.id],
    );

    return { profile: serializeProfile(await loadProfileRow(user.id)) };
  });

  app.get("/people", async (request) => {
    const user = await requireSessionUser(request);
    const me = await loadProfileRow(user.id);

    if (!me.onboarding_completed_at) {
      throw new HttpError(403, "Finish your profile before meeting people.");
    }

    const result = await query<CandidateRow>(
      `select u.id, u.display_name,
              to_char(p.birth_date, 'YYYY-MM-DD') as birth_date,
              p.gender, p.interested_in, p.city,
              coalesce(p.languages, '{}') as languages,
              p.occupation, p.bio, p.photo_url,
              (p.photo_data is not null) as has_photo,
              p.photo_updated_at,
              p.onboarding_completed_at
         from users u
         join profiles p on p.user_id = u.id
        where p.onboarding_completed_at is not null
          and u.id <> $1
          and not exists (
            select 1 from person_swipes s
             where s.swiper_id = $1 and s.target_id = u.id
          )
          and (
            $2::text is null or $2 = 'everyone'
            or ($2 = 'women' and p.gender = 'woman')
            or ($2 = 'men' and p.gender = 'man')
          )
          and (
            p.interested_in is null or p.interested_in = 'everyone'
            or ($3::text is not null and (
              (p.interested_in = 'women' and $3 = 'woman')
              or (p.interested_in = 'men' and $3 = 'man')
            ))
          )
        order by p.onboarding_completed_at desc
        limit 20`,
      [user.id, me.interested_in, me.gender],
    );

    return { people: await loadCardsForUsers(user.id, result.rows) };
  });

  app.post<{ Params: { userId: string } }>("/people/:userId/swipe", async (request) => {
    const user = await requireSessionUser(request);
    const targetId = z.string().uuid().safeParse(request.params.userId);
    if (!targetId.success) throw new HttpError(400, "Invalid profile.");
    if (targetId.data === user.id) throw new HttpError(400, "You cannot swipe on yourself.");

    const parsed = swipeSchema.safeParse(request.body);
    if (!parsed.success) throw new HttpError(400, "Invalid swipe.");

    const target = await loadCandidateRow(targetId.data);

    const outcome = await withTransaction(async (client) => {
      await client.query(
        `insert into person_swipes (swiper_id, target_id, action)
         values ($1, $2, $3)
         on conflict (swiper_id, target_id) do update
           set action = excluded.action,
               created_at = now()`,
        [user.id, target.id, parsed.data.action],
      );

      if (parsed.data.action !== "like") {
        return { matched: false as const, matchId: null, createdAt: null };
      }

      const reciprocal = await client.query(
        `select 1 from person_swipes
          where swiper_id = $1 and target_id = $2 and action = 'like'`,
        [target.id, user.id],
      );

      if (!reciprocal.rowCount) {
        return { matched: false as const, matchId: null, createdAt: null };
      }

      const pair = [user.id, target.id].sort();
      const inserted = await client.query<{ id: string; created_at: Date }>(
        `insert into person_matches (user_a, user_b)
         values ($1, $2)
         on conflict (user_a, user_b) do nothing
         returning id, created_at`,
        [pair[0], pair[1]],
      );

      const created = inserted.rows[0];
      if (created) {
        return { matched: true as const, matchId: created.id, createdAt: created.created_at };
      }

      const existing = await client.query<{ id: string; created_at: Date }>(
        "select id, created_at from person_matches where user_a = $1 and user_b = $2",
        [pair[0], pair[1]],
      );

      const match = existing.rows[0];
      return match
        ? { matched: true as const, matchId: match.id, createdAt: match.created_at }
        : { matched: false as const, matchId: null, createdAt: null };
    });

    if (!outcome.matched) {
      return { matched: false as const };
    }

    return {
      matched: true as const,
      match: await loadMatchSummary(user.id, target.id, outcome.matchId, outcome.createdAt),
    };
  });

  app.delete<{ Params: { userId: string } }>("/people/:userId/swipe", async (request) => {
    const user = await requireSessionUser(request);
    const targetId = z.string().uuid().safeParse(request.params.userId);
    if (!targetId.success) throw new HttpError(400, "Invalid profile.");

    await withTransaction(async (client) => {
      await client.query("delete from person_swipes where swiper_id = $1 and target_id = $2", [
        user.id,
        targetId.data,
      ]);

      const pair = [user.id, targetId.data].sort();
      await client.query("delete from person_matches where user_a = $1 and user_b = $2", [
        pair[0],
        pair[1],
      ]);
    });

    return { ok: true };
  });

  app.get("/matches", async (request) => {
    const user = await requireSessionUser(request);

    const result = await query<{
      id: string;
      created_at: Date;
      other_id: string;
    }>(
      `select id,
              created_at,
              case when user_a = $1 then user_b else user_a end as other_id
         from person_matches
        where user_a = $1 or user_b = $1
        order by created_at desc
        limit 50`,
      [user.id],
    );

    if (result.rows.length === 0) return { matches: [] };

    const otherIds = result.rows.map((row) => row.other_id);
    const moviesByUser = await loadMoviesByUser([user.id, ...otherIds]);
    const myMovies = moviesByUser.get(user.id) ?? [];

    const profileResult = await query<CandidateRow>(
      `select u.id, u.display_name,
              to_char(p.birth_date, 'YYYY-MM-DD') as birth_date,
              p.gender, p.interested_in, p.city,
              coalesce(p.languages, '{}') as languages,
              p.occupation, p.bio, p.photo_url,
              (p.photo_data is not null) as has_photo,
              p.photo_updated_at,
              p.onboarding_completed_at
         from users u
         join profiles p on p.user_id = u.id
        where u.id = any($1::uuid[])`,
      [otherIds],
    );

    const rowsById = new Map(profileResult.rows.map((row) => [row.id, row]));

    return {
      matches: result.rows.flatMap((match) => {
        const row = rowsById.get(match.other_id);
        if (!row) return [];
        const person = buildCard(row, myMovies, moviesByUser.get(row.id) ?? []);

        return [
          {
            id: match.id,
            createdAt: match.created_at,
            person,
            sharedMovies: person.sharedMovies,
          },
        ];
      }),
    };
  });

  app.get<{ Params: { userId: string } }>("/photos/:userId", async (request, reply) => {
    const userId = z.string().uuid().safeParse(request.params.userId);
    if (!userId.success) throw new HttpError(404, "No photo.");

    return photoResponse(reply, userId.data);
  });
}
