# CineMatch — Product and Delivery Plan

## 1. Problem

Choosing a film together is a group decision problem disguised as a browsing
problem. Streaming catalogues are large, recommendations are opaque, and the
person who cares least usually wins by disengaging. Existing tools either make
one person choose or produce a list nobody agrees on.

## 2. Product

**A swipe deck that turns film discovery into a two-minute decision, then matches
two people on what they both want to watch.**

Three modes, in order of delivery:

| Mode  | Who            | Value                                             |
| ----- | -------------- | ------------------------------------------------- |
| Solo  | One person     | Builds a taste profile and a shortlist            |
| Duo   | Two people     | Simultaneous private swiping and an instant match |
| Group | Three to eight | Consensus deck scored for the whole group         |

Solo mode is the cold-start mechanism. Pair matching is only as good as the taste
signal each person has already produced, so the solo deck ships first.

## 3. Scope by milestone

### M0 — Foundation (done)

Repository, verification pipeline, design system, environment validation.

### M1 — TMDB data layer (done)

Server-only client, Zod schemas, cache tags, retries, genre metadata, fixture
fallback for offline development.

### M2 — Solo deck (done)

Gesture and keyboard swiping, undo budget, shortlist, genre filters, details
dialog, film detail pages with streaming providers and JSON-LD.

### M3 — Taste engine

- Onboarding calibration: pick five films you love to seed the profile.
- Affinity vectors: 19 TMDB genres, ~200 keywords, director and lead cast, decade
  buckets, plus constraints (runtime, minimum rating, language).
- Update rule per swipe: `v ← (1 − α)v + α · w · onehot`, with `α = 0.08` and
  weights `pass −0.5`, `like +1`, `must-watch +2`.
- **Pair score** = `0.40 · genre cosine + 0.20 · keyword Jaccard + 0.15 · people
overlap + 0.10 · decade affinity + 0.15 · runtime and rating fit`.
- Explainability is mandatory: return the top three contributing factors so the
  UI can say _"92% — you both love science fiction and Denis Villeneuve, you
  disagree on horror."_
- Candidate generation uses `/discover/movie` seeded from the strongest genres
  and excludes strongly disliked ones.

### M4 — Accounts and persistence

Email OTP and OAuth, guest sessions upgraded on sign-in, interactions and taste
snapshots persisted, watchlist, data export and account deletion.

### M5 — Rooms and realtime matching

- Six-character room codes, expiring rooms, up to eight members.
- Simultaneous private swiping on one seeded deck; matches reveal instantly.
- Presence, live progress, rejoin on refresh.
- Group aggregation for three or more: `average score − λ · variance`, which
  avoids the classic least-misery outcome where nobody is happy.

### M6 — Sharing and polish

Open Graph match cards, installable PWA with an offline deck, push notification
on match, Lighthouse budgets, accessibility audit.

### M7 — Stretch

Mood decks, blind-date mode (poster hidden until a match), double-feature
pairing, rewatch roulette, public taste profiles, Discord bot, localisation.

## 4. Data model (M4+)

```sql
users          (id, handle, display_name, avatar_url, created_at)
profiles       (user_id PK, region, providers[], onboarding_complete, taste_version)
movies         (tmdb_id PK, title, release_date, poster_path, runtime,
                vote_average, vote_count, genres jsonb, keywords jsonb, updated_at)
interactions   (id, user_id, tmdb_id, action, weight, room_id NULL, created_at)
                UNIQUE (user_id, tmdb_id)
taste_profiles (user_id PK, genre_vec jsonb, keyword_vec jsonb, people_vec jsonb,
                decade_vec jsonb, constraints jsonb, updated_at)
rooms          (id, code UNIQUE, host_id, status, region, filters jsonb,
                deck_seed, expires_at)
room_members   (room_id, user_id, role, joined_at, last_seen_at)
room_swipes    (room_id, user_id, tmdb_id, action, created_at)
                UNIQUE (room_id, user_id, tmdb_id)
matches        (id, room_id NULL, user_a, user_b NULL, tmdb_id, score,
                factors jsonb, created_at)
watchlist      (user_id, tmdb_id, matched_with NULL, provider, added_at)
```

Indexes: `interactions(user_id, action)`, `room_swipes(room_id, tmdb_id)`, GIN on
`movies.genres`. Row Level Security on every table holding user data, with a
policy test per table.

## 5. API surface

| Method | Path                      | Purpose                       |
| ------ | ------------------------- | ----------------------------- |
| GET    | `/api/movies/discover`    | Filtered candidate deck       |
| GET    | `/api/movies/[id]`        | Normalised film detail        |
| POST   | `/api/interactions`       | Persist a solo swipe          |
| POST   | `/api/rooms`              | Create a room                 |
| POST   | `/api/rooms/[code]/join`  | Join a room                   |
| GET    | `/api/rooms/[code]/state` | Snapshot for reconnects       |
| POST   | `/api/rooms/[code]/swipe` | Idempotent room swipe         |
| GET    | `/api/me/taste`           | Taste profile and explanation |

Mutations that are purely user-driven use server actions; the realtime room path
uses route handlers so it can be rate-limited and validated independently.

## 6. Non-functional requirements

- **Performance:** LCP under 2.5s on a mid-range phone; deck interactions at
  60fps; posters served through `next/image` with AVIF/WebP.
- **Accessibility:** WCAG 2.2 AA. Full keyboard path, live-region announcements,
  reduced-motion support, focus management in dialogs.
- **Security:** TMDB token server-only, Zod at every boundary, rate limiting on
  room joins and swipes, RLS on user tables.
- **Privacy:** export and deletion endpoints from the first persisted milestone,
  not retrofitted before launch.
- **Observability:** structured logs, Sentry for exceptions, product analytics for
  deck completion and match rate.

## 7. Legal and API compliance

- TMDB attribution on every surface that shows their data, plus the official
  logo in the footer before public launch.
- JustWatch attribution wherever streaming availability appears.
- Token server-side only; no permanent re-hosting of TMDB images.
- No links to unlicensed streams, no scraping.

## 8. Success measures

- Deck completion rate (sessions that reach the summary).
- Match rate per room (matches ÷ films both users saw).
- Time from opening the app to a confirmed film.
- Return rate for solo users within seven days.

## 9. Non-goals

- Becoming a review or social network.
- Hosting or linking unlicensed content.
- Replacing a streaming service's own catalogue UI.
- Recommending through an opaque model that cannot explain itself.
