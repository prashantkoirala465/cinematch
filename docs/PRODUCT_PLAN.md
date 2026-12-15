# CineMatch — Product and Delivery Plan

## 1. Problem

Choosing a film together is a group decision problem disguised as a browsing
problem. Streaming catalogues are large, recommendations are opaque, and the
person who cares least usually wins by disengaging. Dating-style discovery solves
a similar problem for people: show one option at a time, make the signal cheap,
and only connect when both sides say yes.

## 2. Product

**Tinder for movie people.** Build a profile from the films you love, swipe
through people with similar taste, and match when you both swipe right.

Every session starts with an account and a completed profile. Signup runs a
four-step onboarding: basics (name, age, gender, who you want to meet), about you
(city, languages, occupation, bio), a photo, and at least three liked films that
become the taste signal on your card. The main screen is a deck of **people** —
their photo, name, age, city, languages, bio and liked films. A mutual right
swipe creates a match, shown as a celebration and collected on `/matches` with
the films both people liked.

| Stage        | Who        | Value                                                |
| ------------ | ---------- | ---------------------------------------------------- |
| Onboarding   | One person | Profile, photo and a seeded film taste               |
| Discovery    | One person | A deck of people ordered by shared taste and recency |
| Match        | Two people | Mutual right swipe, a match with shared films        |
| Conversation | Two people | Chat and movie-night planning (future milestone)     |

Film swiping is not a separate product mode any more: it is the onboarding
signal. Rooms, room codes and pass-the-phone decks are gone.

## 3. Scope by milestone

### M0 — Foundation (done)

Repository, verification pipeline, design system, environment validation.

### M1 — TMDB data layer (done)

Server-only client, Zod schemas, cache tags, retries, genre metadata, fixture
fallback for offline development.

### M2 — Film deck (done, now onboarding)

Gesture and keyboard swiping, undo budget, shortlist, details dialog, film detail
pages with streaming providers and JSON-LD. The film deck survives as the movie
step of onboarding rather than the home screen.

### M3 — Accounts and persistence (done)

Email and password accounts with `scrypt` hashes, opaque session cookies stored
as hashes in Postgres, profile display names, and every film swipe persisted.
Signed-out visitors are sent to sign in and unfinished profiles are sent to
onboarding.

### M4 — Profiles and onboarding (done)

- `profiles` table: birth date, gender, who they want to meet, city, languages,
  occupation, bio, photo, onboarding completion.
- Four-step onboarding with validation at every step and a progress bar.
- Photo choice from preset portraits, or an upload cropped to 3:4 in the browser
  and stored as bytes in Postgres with a content-addressed URL.
- Minimum of three liked films before the profile can be published.
- Adults only; birth date is stored, age is computed for display.

### M5 — People deck and mutual matching (done)

- `/people` returns a candidate deck: completed profiles, not yourself, not
  already swiped, filtered by gender preferences in both directions.
- Cards show photo, name, age, city, occupation, languages, bio, a movie-match
  score and the films the two of you share.
- Drag, buttons and keyboard (`←` pass, `→` like, `Z` undo) all drive the same
  swipe path; undo removes the stored swipe and any match it produced.
- `person_swipes` stores like/pass; a reciprocal like inserts one normalised row
  in `person_matches` (`user_a < user_b`).
- Match celebration modal, a `/matches` list with shared films, and a recent
  matches rail on the deck.
- Eight seeded demo profiles make the deck and matches usable immediately.

### M6 — Sharing and conversation

Match cards with Open Graph images, in-app chat between matches, push
notification on match, installable PWA with an offline taste card, Lighthouse
budgets and an accessibility audit.

### M7 — Stretch

Mood decks, blind-date mode (photo hidden until a match), double-feature pairing,
rewatch roulette, public taste profiles, Discord bot, localisation, group
consensus for three or more people.

## 4. Data model

```sql
users          (id, email, password_hash, display_name, created_at)
sessions       (id, user_id, token_hash, expires_at, created_at)
profiles       (user_id PK, birth_date, gender, interested_in, city,
                languages text[], occupation, bio, photo_url, photo_data,
                photo_mime, photo_updated_at, onboarding_completed_at, updated_at)
movies         (tmdb_id PK, title, release_date, poster_path, runtime,
                vote_average, vote_count, genres jsonb, keywords jsonb, updated_at)
interactions   (user_id, tmdb_id, action, created_at)
                PRIMARY KEY (user_id, tmdb_id)
person_swipes  (swiper_id, target_id, action, created_at)
                PRIMARY KEY (swiper_id, target_id), CHECK (swiper_id <> target_id)
person_matches (id, user_a, user_b, created_at)
                UNIQUE (user_a, user_b), CHECK (user_a < user_b)
```

Indexes: `person_swipes(target_id, action)`, `person_matches(user_a)`,
`person_matches(user_b)`, `profiles(onboarding_completed_at desc)`,
`graph_edges(source)`, `graph_edges(target)`, GIN on `movies.genres`.
Membership and preference filtering are enforced by the API rather than Row Level
Security, because the Node service owns every query.

The film graph helpers from earlier milestones remain, so `interactions` still
feeds the movie-match score; only room-scoped tables were dropped.

## 5. API surface

The API lives in `server/` and is proxied by same-origin Next route handlers so
browser cookies stay first-party.

| Method | Path                    | Purpose                                   |
| ------ | ----------------------- | ----------------------------------------- |
| POST   | `/auth/register`        | Create an account and a session           |
| POST   | `/auth/login`           | Start a session                           |
| POST   | `/auth/logout`          | Revoke the current session                |
| GET    | `/auth/me`              | Current user                              |
| GET    | `/profile`              | My profile and onboarding status          |
| PUT    | `/profile`              | Save profile fields                       |
| POST   | `/profile/photo`        | Upload a portrait as a data URL           |
| POST   | `/profile/complete`     | Publish the profile after validation      |
| GET    | `/photos/:userId`       | Serve an uploaded portrait                |
| GET    | `/interactions`         | My film swipe history with metadata       |
| POST   | `/interactions`         | Record a film swipe                       |
| DELETE | `/interactions/:tmdbId` | Undo a film swipe                         |
| GET    | `/people`               | Candidate deck for the signed-in user     |
| POST   | `/people/:userId/swipe` | Like or pass, returns a match when mutual |
| DELETE | `/people/:userId/swipe` | Undo a swipe and any match it created     |
| GET    | `/matches`              | My matches with shared films              |

TMDB reads stay in Next.js; the API only stores the normalised films it is given.

## 6. Non-functional requirements

- **Performance:** LCP under 2.5s on a mid-range phone; deck interactions at
  60fps; posters served through `next/image` with AVIF/WebP; profile photos
  capped at 1.5 MB after client-side cropping.
- **Accessibility:** WCAG 2.2 AA. Full keyboard path, live-region announcements,
  reduced-motion support, focus management in dialogs, labelled swipe buttons.
- **Security:** TMDB token server-only, Zod at every boundary, rate limiting on
  auth endpoints, scrypt password hashes, hashed session tokens, magic-byte
  checks on uploads, and a size cap before hitting Postgres.
- **Privacy:** profile fields are only readable by signed-in users; birth date is
  never exposed, only derived age. Export and deletion endpoints before launch.
- **Observability:** structured logs, Sentry for exceptions, product analytics for
  deck completion and match rate.

## 7. Legal and API compliance

- TMDB attribution on every surface that shows their data, plus the official
  logo in the footer before public launch.
- JustWatch attribution wherever streaming availability appears.
- Token server-side only; no permanent re-hosting of TMDB images.
- No links to unlicensed streams, no scraping.
- Demo portrait photos come from pravatar.cc and are replaced by user uploads.

## 8. Success measures

- Onboarding completion rate and median time to a published profile.
- Like rate per card and mutual-match rate.
- Percentage of matches with at least one shared film.
- Return rate within seven days for people who matched.

## 9. Non-goals

- Becoming a review or social network.
- Hosting or linking unlicensed content.
- Replacing a streaming service's own catalogue UI.
- Recommending through an opaque model that cannot explain itself.
