# CineMatch — Product and Delivery Plan

## 1. Problem

Choosing a film together is a group decision problem disguised as a browsing
problem. Streaming catalogues are large, recommendations are opaque, and the
person who cares least usually wins by disengaging. Existing tools either make
one person choose or produce a list nobody agrees on.

## 2. Product

**A swipe deck that turns film discovery into a two-minute decision, then matches
two people on what they both want to watch.**

Every session starts with an account. A signed-in player swipes a solo deck that
feeds their shortlist and taste profile, then opens a room with one other person
when they want to decide together. There is no signed-out or pass-the-phone mode:
matching only means anything when both sides have a real identity behind them.

| Stage | Who        | Value                                                        |
| ----- | ---------- | ------------------------------------------------------------ |
| Solo  | One person | Persisted shortlist and taste profile, per account           |
| Match | Two people | Room code or open-room list, live swiping, instant match     |
| Group | Three-plus | Consensus deck scored for the whole group (future milestone) |

Solo swiping is the cold-start mechanism. Pair matching is only as good as the
taste signal each person has already produced, so the solo deck is the entry
point and every room builds on the same graph.

## 3. Scope by milestone

### M0 — Foundation (done)

Repository, verification pipeline, design system, environment validation.

### M1 — TMDB data layer (done)

Server-only client, Zod schemas, cache tags, retries, genre metadata, fixture
fallback for offline development.

### M2 — Solo deck (done)

Gesture and keyboard swiping, undo budget, shortlist, genre filters, details
dialog, film detail pages with streaming providers and JSON-LD.

### M3 — Taste profile and card scores (done)

Genre affinity from likes and passes, preferred era, average liked rating, and a
per-card match score with a one-line explanation. All of it is derived in the
browser from the swipe history, so it needs no round trip.

### M4 — Accounts and persistence (done)

Email and password accounts with `scrypt` hashes, opaque session cookies stored
as hashes in Postgres, profile display names, and every room swipe persisted.
The app is gated behind an account: signed-out visitors are sent to sign in, and
solo swipes are stored per user so the shortlist and taste profile survive a
refresh and feed the matching graph.

### M5 — Rooms and realtime matching (done)

- Six-character room codes that expire after 24 hours.
- Rooms hold exactly two players. Re-opening your own room is idempotent; a
  third person gets a clear "room is full" response instead of joining a group
  call by accident.
- The Match panel lists the rooms you are already in and the open rooms waiting
  for a partner, so a match can start from either side.
- Host and guest membership; a seeded deck both players swipe in parallel.
- Swipes upsert on `(room_id, user_id, tmdb_id)`, so reconnects cannot
  double-count.
- pgRouting scores the pair across genres, cast and era, and mutual likes create
  a persisted match with its graph cost and bridge labels.
- Server-sent events push partner joins and new matches to the other browser.
- Dashboard grid of matches, graph recommendations and shortest-path explanations.

### M6 — Sharing and group matching

Open Graph match cards, installable PWA with an offline deck, push notification
on match, Lighthouse budgets, accessibility audit. Group consensus for three or
more people: `average score − λ · variance`, which avoids the least-misery
outcome where nobody is happy.

### M7 — Stretch

Mood decks, blind-date mode (poster hidden until a match), double-feature
pairing, rewatch roulette, public taste profiles, Discord bot, localisation.

## 4. Data model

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

Indexes: `room_swipes(room_id, tmdb_id)`, `graph_edges(source)`,
`graph_edges(target)`, GIN on `movies.genres`. Membership is enforced by the API
rather than Row Level Security, because the Node service owns every query.

## 5. API surface

The API lives in `server/` and is proxied by same-origin Next route handlers so
browser cookies stay first-party.

| Method | Path                  | Purpose                             |
| ------ | --------------------- | ----------------------------------- |
| POST   | `/auth/register`      | Create an account and a session     |
| POST   | `/auth/login`         | Start a session                     |
| POST   | `/auth/logout`        | Revoke the current session          |
| GET    | `/auth/me`            | Current user                        |
| GET    | `/interactions`       | My solo swipe history with metadata |
| POST   | `/interactions`       | Record a solo swipe                 |
| DELETE | `/interactions/:id`   | Undo a solo swipe                   |
| GET    | `/rooms`              | Open rooms and my active rooms      |
| POST   | `/rooms`              | Create a room from a TMDB deck      |
| POST   | `/rooms/:code/join`   | Join a room as host or guest        |
| GET    | `/rooms/:code/state`  | Members, my swipes and matches      |
| POST   | `/rooms/:code/swipe`  | Idempotent swipe, returns the match |
| GET    | `/rooms/:code/graph`  | pgRouting compatibility and bridges |
| GET    | `/rooms/:code/events` | Server-sent member and match events |

TMDB reads stay in Next.js; the API only stores the normalised films it is given.

## 6. Non-functional requirements

- **Performance:** LCP under 2.5s on a mid-range phone; deck interactions at
  60fps; posters served through `next/image` with AVIF/WebP.
- **Accessibility:** WCAG 2.2 AA. Full keyboard path, live-region announcements,
  reduced-motion support, focus management in dialogs.
- **Security:** TMDB token server-only, Zod at every boundary, rate limiting on
  auth endpoints, scrypt password hashes, hashed session tokens, membership
  checks on every room route.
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
