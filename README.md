<div align="center">

# CineMatch

**Tinder for movie people. Match on what you both love watching.**

[![CI](https://github.com/prashantkoirala465/cinematch/actions/workflows/ci.yml/badge.svg)](https://github.com/prashantkoirala465/cinematch/actions/workflows/ci.yml)
[![E2E](https://github.com/prashantkoirala465/cinematch/actions/workflows/e2e.yml/badge.svg)](https://github.com/prashantkoirala465/cinematch/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0b0b0d.svg)](LICENSE)

</div>

![CineMatch home page](docs/screenshots/home-desktop.jpg)

## What this is

CineMatch is a dating-style app for people who care about films. You sign up,
build a profile through a short onboarding (your details, a photo and at least
three films you love), then swipe through a deck of **people** instead of films.
Each card shows their photo, age, city, languages, bio and the films they liked,
with the films you both love pulled to the front. When two people swipe right on
each other, it is a match and the pair lands on `/matches` with their shared
films.

Onboarding film swipes are stored per account and become the taste signal behind
the match score. There is no signed-out or pass-the-phone mode: matching is
between two real accounts.

## Features

- **Four-step onboarding** — basics, about you, photo, and films you love, with
  validation and a progress bar at every step.
- **People deck** — photo-led cards with name, age, city, occupation, languages,
  bio, liked films and a movie-match percentage.
- **Swipe how you like** — drag with spring physics, use the labelled buttons, or
  press `←` to pass and `→` to like. `Z` undoes the last swipe.
- **Mutual matching** — a right swipe stores a like; a reciprocal like creates a
  match and a celebration modal. `/matches` lists every match with the films you
  share.
- **Profile controls** — preset portraits or an uploaded photo cropped to 3:4 in
  the browser, gender and who-you-want-to-meet preferences, city, languages,
  occupation and a short bio.
- **Film detail pages** — synopsis, runtime, rating, director, cast, streaming
  providers, trailer, and `Movie` JSON-LD.
- **Accessible by default** — live-region announcements, focus-visible styles,
  skip link, `inert` stacked cards, reduced-motion support.
- **Offline-friendly** — a bundled fixture catalogue keeps development, tests and
  builds working without TMDB credentials.

### Status

| Milestone | Scope                                      | State |
| --------- | ------------------------------------------ | ----- |
| M0        | Repo, CI, tooling, design system           | Done  |
| M1        | TMDB data layer and caching                | Done  |
| M2        | Film deck, details and film pages          | Done  |
| M3        | Taste profile and explainable match scores | Done  |
| M4        | Accounts, sessions and persistence         | Done  |
| M5        | Profiles, people deck and mutual matches   | Done  |

## Tech stack

| Layer      | Choice                                                             |
| ---------- | ------------------------------------------------------------------ |
| Framework  | Next.js 16 (App Router, React Server Components, Turbopack)        |
| Language   | TypeScript, strict + `noUncheckedIndexedAccess`                    |
| Styling    | Tailwind CSS v4, component variants via `class-variance-authority` |
| Motion     | Motion (Framer Motion) for drag and spring physics                 |
| Validation | Zod at every external boundary                                     |
| Testing    | Vitest + Testing Library, Playwright for end-to-end                |
| Quality    | ESLint, Prettier, Husky, lint-staged, commitlint                   |
| CI         | GitHub Actions (typecheck, lint, format, unit, build, e2e)         |
| Data       | TMDB API, server-only; Postgres with PostGIS + pgRouting           |
| Backend    | Node.js API (Fastify) owning accounts, profiles and matches        |

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|fetch · cookie| N[Next.js App Router]
  N -->|server-only fetch<br/>cache tags · retries| T[TMDB API]
  N -.->|no credentials| F[Bundled fixtures]
  N -->|REST<br/>session cookie| A[Node API<br/>Fastify]
  A --> P[(Postgres<br/>PostGIS + pgRouting)]
  B --> D[People deck<br/>Motion + swipe state]
```

```
server/                  # standalone Node API
├── migrations/          # schema, graph helpers and pgRouting functions
└── src/
    ├── auth/            # scrypt passwords, opaque sessions, cookies
    ├── interactions/    # per-account film swipes and undo
    ├── profiles/        # onboarding, photos, people deck, matches
    ├── seed.ts          # demo personas and film catalogue
    └── db.ts            # pg pool
src/
├── app/                 # routes, layout, loading and error boundaries
│   ├── api/             # same-origin proxy to the Node API
│   ├── movie/[id]/      # film detail route with JSON-LD
│   ├── onboarding/      # four-step profile setup
│   ├── matches/         # matched people and shared films
│   └── page.tsx         # people deck
├── components/
│   ├── deck/            # onboarding film card and details dialog
│   ├── onboarding/      # setup flow
│   ├── people/          # person card, profile dialog, match modal, deck
│   ├── layout/          # header, footer, wordmark
│   └── ui/              # design primitives
├── features/people/     # profile types, photo cropping
├── features/deck/       # onboarding film types and mappers
└── lib/
    ├── api/             # server-side API client and proxy
    ├── tmdb/            # client, schemas, caching, fixtures
    └── env.ts           # validated environment
```

Data flows one way: pages fetch through `lib/tmdb`, map responses into view
models, and pass them to client components as plain data. No component ever
talks to TMDB directly, and the access token cannot reach the browser.

## Getting started

Requires Node.js 22 or newer.

```bash
git clone https://github.com/prashantkoirala465/cinematch.git
cd cinematch
npm ci

# 1. Postgres with PostGIS + pgRouting
npm run db:up
npm run db:migrate
npm run db:seed   # demo people, films and likes

# 2. Node API on :4000
npm --prefix server ci
npm run api:dev

# 3. Next.js on :3000 (separate terminal)
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000> and sign in as `alex@cinematch.app` /
`password123` (a seeded, finished profile) or register a new account to walk the
onboarding. The database is exposed on port `5433` so it does not collide with a
local Postgres; the API reads `DATABASE_URL` from `server/.env` (see
`server/.env.example`).

### TMDB credentials

Create a v4 read access token at
<https://www.themoviedb.org/settings/api> and set it in `.env.local`:

```bash
TMDB_ACCESS_TOKEN=eyJhbGciOi...
TMDB_REGION=US
```

Without a token the app serves a curated fixture catalogue and says so in the UI,
so you can work on the interface offline.

## Scripts

| Command              | Purpose                       |
| -------------------- | ----------------------------- |
| `npm run dev`        | Start the development server  |
| `npm run build`      | Production build              |
| `npm run typecheck`  | TypeScript, no emit           |
| `npm run lint`       | ESLint                        |
| `npm run format`     | Prettier write                |
| `npm run test`       | Unit tests (Vitest)           |
| `npm run test:e2e`   | End-to-end tests (Playwright) |
| `npm run api:dev`    | Node API in watch mode        |
| `npm run api:test`   | API unit tests                |
| `npm run db:up`      | Start Postgres in Docker      |
| `npm run db:migrate` | Apply SQL migrations          |
| `npm run db:seed`    | Seed demo people and films    |

## Testing

- **Unit** — password hashing, TMDB schema parsing, image URL construction and
  interaction mapping.
- **End-to-end** — sign-in redirects, onboarding (including the three-film
  minimum), deck swiping, undo, the full-profile dialog, a real two-account
  mutual match with its celebration and `/matches` page, the exhausted-deck
  state, and film pages, on desktop and mobile Chromium.

Both suites run in CI; end-to-end tests execute against a production build.

## Design decisions

Architecture Decision Records live in [`docs/adr`](docs/adr):

- [0001 — Server-first TMDB access](docs/adr/0001-server-first-tmdb-access.md)
- [0002 — Deck state in a pure reducer (superseded)](docs/adr/0002-deck-state-in-a-pure-reducer.md)
- [0003 — Node API with Postgres and pgRouting](docs/adr/0003-node-api-backend.md)
- [0004 — Fixture catalogue for offline development](docs/adr/0004-fixture-catalogue.md)
- [0005 — People deck and mutual matching](docs/adr/0005-people-matching.md)

The product roadmap lives in [`docs/PRODUCT_PLAN.md`](docs/PRODUCT_PLAN.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Commits follow Conventional Commits and
`main` is protected by the verification pipeline.

## About this project

This project was built as part of the **Agentic Development** class project
taught by [Rojan Rajbhandari](https://github.com/rrojan).

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
Streaming availability is provided by JustWatch. Posters and metadata remain the
property of their respective rights holders.

## License

[MIT](LICENSE) © 2026 Prashant Koirala
