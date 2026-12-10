import { hashPassword } from "./auth/password.js";
import { closePool, query } from "./db.js";
import { upsertMovie } from "./movies.js";

/**
 * Development seed: a small cast of finished profiles, a shared film catalogue
 * and a few one-way likes aimed at the demo accounts so right-swiping one of
 * them produces a match immediately.
 *
 * Run with `npm run db:seed`. It never touches accounts outside this list.
 */

type CatalogMovie = {
  id: number;
  title: string;
  year: string;
  posterPath: string;
  overview: string;
  rating: number;
  genres: string[];
};

type Persona = {
  email: string;
  displayName: string;
  birthDate: string;
  gender: "woman" | "man" | "nonbinary";
  interestedIn: "women" | "men" | "everyone";
  city: string;
  languages: string[];
  occupation: string;
  bio: string;
  photo: number;
  likes: number[];
};

const PASSWORD = "password123";

const CATALOG: CatalogMovie[] = [
  {
    id: 693134,
    title: "Dune: Part Two",
    year: "2024",
    posterPath: "/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg",
    overview:
      "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.",
    rating: 8.2,
    genres: ["Science Fiction", "Adventure"],
  },
  {
    id: 872585,
    title: "Oppenheimer",
    year: "2023",
    posterPath: "/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg",
    overview:
      "The story of J. Robert Oppenheimer's role in the development of the atomic bomb during World War II.",
    rating: 8.1,
    genres: ["Drama", "History"],
  },
  {
    id: 346698,
    title: "Barbie",
    year: "2023",
    posterPath: "/iuFNMS8U5cb6xfzi51Dbkovj7vM.jpg",
    overview:
      "Barbie and Ken are having the time of their lives in the colorful and seemingly perfect world of Barbie Land.",
    rating: 7.0,
    genres: ["Comedy", "Adventure", "Fantasy"],
  },
  {
    id: 545611,
    title: "Everything Everywhere All at Once",
    year: "2022",
    posterPath: "/u68AjlvlutfEIcpmbYpKcdi09ut.jpg",
    overview:
      "An exhausted Chinese-American laundromat owner gets swept up in a wild multiverse adventure.",
    rating: 7.8,
    genres: ["Action", "Adventure", "Science Fiction"],
  },
  {
    id: 496243,
    title: "Parasite",
    year: "2019",
    posterPath: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
    overview:
      "A poor family schemes to become employed by a wealthy household, with consequences nobody expects.",
    rating: 8.5,
    genres: ["Comedy", "Thriller", "Drama"],
  },
  {
    id: 569094,
    title: "Spider-Man: Across the Spider-Verse",
    year: "2023",
    posterPath: "/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg",
    overview:
      "Miles Morales catapults across the multiverse, where he encounters a team of Spider-People.",
    rating: 8.4,
    genres: ["Animation", "Action", "Adventure"],
  },
  {
    id: 155,
    title: "The Dark Knight",
    year: "2008",
    posterPath: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
    overview:
      "Batman raises the stakes in his war on crime when the Joker begins a campaign of chaos in Gotham.",
    rating: 8.5,
    genres: ["Drama", "Action", "Crime", "Thriller"],
  },
  {
    id: 313369,
    title: "La La Land",
    year: "2016",
    posterPath: "/uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg",
    overview:
      "A jazz pianist and an aspiring actress fall in love while pursuing their dreams in Los Angeles.",
    rating: 7.9,
    genres: ["Comedy", "Drama", "Romance"],
  },
  {
    id: 157336,
    title: "Interstellar",
    year: "2014",
    posterPath: "/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg",
    overview:
      "A team of explorers travels through a wormhole in space in an attempt to ensure humanity's survival.",
    rating: 8.4,
    genres: ["Adventure", "Drama", "Science Fiction"],
  },
  {
    id: 666277,
    title: "Past Lives",
    year: "2023",
    posterPath: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
    overview:
      "Two childhood friends reunite for one fateful week after decades apart, confronting what might have been.",
    rating: 7.8,
    genres: ["Romance", "Drama"],
  },
  {
    id: 120467,
    title: "The Grand Budapest Hotel",
    year: "2014",
    posterPath: "/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg",
    overview:
      "A legendary concierge and his lobby boy become embroiled in the theft of a priceless painting.",
    rating: 8.0,
    genres: ["Comedy", "Drama"],
  },
  {
    id: 419430,
    title: "Get Out",
    year: "2017",
    posterPath: "/tFXcEccSQMf3lfhfXKSU9iRBpa3.jpg",
    overview:
      "A young photographer visits his girlfriend's family estate and uncovers a disturbing secret.",
    rating: 7.8,
    genres: ["Horror", "Mystery", "Thriller"],
  },
];

const PERSONAS: Persona[] = [
  {
    email: "maya@cinematch.app",
    displayName: "Maya",
    birthDate: "1997-04-18",
    gender: "woman",
    interestedIn: "men",
    city: "Kathmandu",
    languages: ["Nepali", "English"],
    occupation: "Architect",
    bio: "Will drive across the valley for a good IMAX seat. Ask me about sci-fi endings.",
    photo: 5,
    likes: [693134, 157336, 666277, 496243],
  },
  {
    email: "rohan@cinematch.app",
    displayName: "Rohan",
    birthDate: "1994-09-02",
    gender: "man",
    interestedIn: "women",
    city: "Kathmandu",
    languages: ["Nepali", "English", "Hindi"],
    occupation: "Product designer",
    bio: "Nolan apologist, occasional film-festival volunteer, always up for a late show.",
    photo: 12,
    likes: [155, 872585, 496243, 419430],
  },
  {
    email: "anisha@cinematch.app",
    displayName: "Anisha",
    birthDate: "1999-01-27",
    gender: "woman",
    interestedIn: "everyone",
    city: "Pokhara",
    languages: ["Nepali", "English"],
    occupation: "Photographer",
    bio: "Pastels, musicals and films that make me cry on a Tuesday. Lakeside screenings are my favourite.",
    photo: 15,
    likes: [346698, 313369, 545611, 666277],
  },
  {
    email: "bikash@cinematch.app",
    displayName: "Bikash",
    birthDate: "1993-06-11",
    gender: "man",
    interestedIn: "women",
    city: "Lalitpur",
    languages: ["Nepali", "English"],
    occupation: "Civil engineer",
    bio: "I rewatch Interstellar every year and still find a new detail. Looking for someone with strong popcorn opinions.",
    photo: 25,
    likes: [157336, 693134, 155, 120467],
  },
  {
    email: "priya@cinematch.app",
    displayName: "Priya",
    birthDate: "1998-11-09",
    gender: "woman",
    interestedIn: "men",
    city: "Kathmandu",
    languages: ["Nepali", "English", "Hindi"],
    occupation: "Doctor",
    bio: "Twelve-hour shifts, then a comfort rewatch. I will defend the emotional logic of Everything Everywhere.",
    photo: 32,
    likes: [545611, 496243, 666277, 313369],
  },
  {
    email: "arjun@cinematch.app",
    displayName: "Arjun",
    birthDate: "1996-03-24",
    gender: "man",
    interestedIn: "everyone",
    city: "Bhaktapur",
    languages: ["Nepali", "English"],
    occupation: "Teacher",
    bio: "Animation is not a genre. I keep a running list of films that deserve a big screen.",
    photo: 44,
    likes: [569094, 419430, 693134, 872585],
  },
  {
    email: "sofia@cinematch.app",
    displayName: "Sofia",
    birthDate: "1995-07-30",
    gender: "woman",
    interestedIn: "everyone",
    city: "Kathmandu",
    languages: ["English", "Nepali", "Spanish"],
    occupation: "Chef",
    bio: "I judge a film by its dinner scene. Bring a recommendation and I will bring the snacks.",
    photo: 47,
    likes: [313369, 120467, 346698, 666277],
  },
  {
    email: "dev@cinematch.app",
    displayName: "Dev",
    birthDate: "2001-12-05",
    gender: "man",
    interestedIn: "women",
    city: "Pokhara",
    languages: ["Nepali", "English"],
    occupation: "Music producer",
    bio: "Soundtrack nerd. If the score is good I will forgive almost any plot hole.",
    photo: 60,
    likes: [569094, 545611, 419430, 157336],
  },
];

const DEMO_PROFILES = [
  {
    email: "alex@cinematch.app",
    displayName: "Alex",
    birthDate: "1996-08-14",
    gender: "man" as const,
    interestedIn: "women" as const,
    city: "Kathmandu",
    languages: ["Nepali", "English"],
    occupation: "Software engineer",
    bio: "Looking for someone who also thinks the book was good but the film was better.",
    photo: 33,
    likes: [693134, 157336, 496243, 155, 666277],
  },
  {
    email: "sam@cinematch.app",
    displayName: "Sam",
    birthDate: "1998-02-21",
    gender: "woman" as const,
    interestedIn: "men" as const,
    city: "Lalitpur",
    languages: ["Nepali", "English"],
    occupation: "Illustrator",
    bio: "Comfort films, long walks after the credits, and debating the best needledrop.",
    photo: 45,
    likes: [346698, 313369, 545611, 666277, 872585],
  },
];

async function upsertPerson(
  person: { email: string; displayName: string; photo: number },
  loginSeed: boolean,
) {
  const photoUrl = `https://i.pravatar.cc/600?img=${person.photo}`;

  if (loginSeed) {
    const passwordHash = await hashPassword(PASSWORD);
    const result = await query<{ id: string }>(
      `insert into users (email, password_hash, display_name)
       values ($1, $2, $3)
       on conflict (lower(email)) do update
         set display_name = excluded.display_name,
             password_hash = excluded.password_hash
       returning id`,
      [person.email, passwordHash, person.displayName],
    );
    const id = result.rows[0]?.id;
    if (!id) throw new Error(`Could not seed ${person.email}`);
    return { id, photoUrl };
  }

  const existing = await query<{ id: string }>("select id from users where lower(email) = $1", [
    person.email,
  ]);
  const id = existing.rows[0]?.id;
  if (!id) throw new Error(`${person.email} must exist before it can be seeded.`);

  await query("update users set display_name = $2 where id = $1", [id, person.displayName]);
  return { id, photoUrl };
}

async function seedProfile(
  userId: string,
  person: Persona | (typeof DEMO_PROFILES)[number],
  photoUrl: string,
) {
  await query(
    `insert into profiles (
       user_id, birth_date, gender, interested_in, city, languages,
       occupation, bio, photo_url, photo_data, photo_mime, photo_updated_at,
       onboarding_completed_at
     )
     values ($1, $2, $3, $4, $5, $6::text[], $7, $8, $9, null, null, null, now())
     on conflict (user_id) do update
       set birth_date = excluded.birth_date,
           gender = excluded.gender,
           interested_in = excluded.interested_in,
           city = excluded.city,
           languages = excluded.languages,
           occupation = excluded.occupation,
           bio = excluded.bio,
           photo_url = excluded.photo_url,
           photo_data = null,
           photo_mime = null,
           photo_updated_at = null,
           onboarding_completed_at = coalesce(profiles.onboarding_completed_at, now()),
           updated_at = now()`,
    [
      userId,
      person.birthDate,
      person.gender,
      person.interestedIn,
      person.city,
      person.languages,
      person.occupation,
      person.bio,
      photoUrl,
    ],
  );
}

async function replaceLikes(userId: string, likes: number[]) {
  const existing = await query<{ tmdb_id: string }>(
    "select tmdb_id from interactions where user_id = $1",
    [userId],
  );

  for (const row of existing.rows) {
    await query("select delete_user_interaction($1, $2)", [userId, Number(row.tmdb_id)]);
  }

  for (const tmdbId of likes) {
    await query("select record_user_interaction($1, $2, 'like')", [userId, tmdbId]);
  }
}

async function seed() {
  console.log("Seeding film catalogue…");
  for (const movie of CATALOG) {
    await upsertMovie({
      id: movie.id,
      title: movie.title,
      year: movie.year,
      posterUrl: `https://image.tmdb.org/t/p/w500${movie.posterPath}`,
      overview: movie.overview,
      rating: movie.rating,
      voteCount: 1000,
      genres: movie.genres,
      language: "en",
    });
  }

  const seeded: { id: string; email: string }[] = [];

  for (const persona of PERSONAS) {
    const { id, photoUrl } = await upsertPerson(persona, true);
    await seedProfile(id, persona, photoUrl);
    await replaceLikes(id, persona.likes);
    seeded.push({ id, email: persona.email });
  }

  for (const demo of DEMO_PROFILES) {
    const { id, photoUrl } = await upsertPerson(demo, true);
    await seedProfile(id, demo, photoUrl);
    await replaceLikes(id, demo.likes);
    seeded.push({ id, email: demo.email });
  }

  const demoIds = new Map(seeded.map((person) => [person.email, person.id]));
  const alex = demoIds.get("alex@cinematch.app");
  const sam = demoIds.get("sam@cinematch.app");

  // Clear old demo matches and one-way likes so the seed is repeatable.
  const ids = seeded.map((person) => person.id);
  await query(
    `delete from person_matches
      where user_a = any($1::uuid[]) or user_b = any($1::uuid[])`,
    [ids],
  );
  await query(`delete from person_swipes where swiper_id = any($1::uuid[])`, [ids]);

  const likesDemo: Record<string, string[]> = {
    "alex@cinematch.app": ["anisha@cinematch.app", "priya@cinematch.app", "sofia@cinematch.app"],
    "sam@cinematch.app": ["rohan@cinematch.app", "arjun@cinematch.app", "dev@cinematch.app"],
  };

  for (const [demoEmail, admirers] of Object.entries(likesDemo)) {
    const demoId = demoEmail === "alex@cinematch.app" ? alex : sam;
    if (!demoId) continue;

    for (const email of admirers) {
      const admirerId = demoIds.get(email);
      if (!admirerId) continue;

      await query(
        `insert into person_swipes (swiper_id, target_id, action)
         values ($1, $2, 'like')
         on conflict (swiper_id, target_id) do update set action = 'like'`,
        [admirerId, demoId],
      );
    }
  }

  await query(
    `update profiles
        set onboarding_completed_at = coalesce(onboarding_completed_at, now())
      where user_id = any($1::uuid[])`,
    [ids],
  );

  console.log("");
  console.log("Seed complete. Sign in with any of these accounts:");
  console.log(`  alex@cinematch.app / ${PASSWORD}  (demo player, profile ready)`);
  console.log(`  sam@cinematch.app  / ${PASSWORD}  (second demo player)`);
  for (const persona of PERSONAS) {
    console.log(`  ${persona.email} / ${PASSWORD}  (${persona.displayName})`);
  }
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
