<div align="center">

# CineMatch

**Swipe-to-match movie discovery. Stop scrolling, start watching.**

[![CI](https://github.com/prashantkoirala465/cinematch/actions/workflows/ci.yml/badge.svg)](https://github.com/prashantkoirala465/cinematch/actions/workflows/ci.yml)
[![E2E](https://github.com/prashantkoirala465/cinematch/actions/workflows/e2e.yml/badge.svg)](https://github.com/prashantkoirala465/cinematch/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0b0b0d.svg)](LICENSE)

</div>

![CineMatch home page](docs/screenshots/home-desktop.jpg)

## What this is

CineMatch is a movie night decision tool. You swipe through a deck of films, keep
the ones you would actually watch, and open a film's page to check runtime, cast
and where it is streaming.

The first milestone ships a complete solo experience: a gesture-driven deck,
keyboard controls, undo, a shortlist, genre filters and film detail pages backed
by the TMDB API.

## Features

- **Gesture-driven deck** — cards follow the pointer with spring physics and
  settle based on drag distance or velocity.
- **Full keyboard control** — `←` pass, `→` like, `↑` must-watch, `Z` undo,
  `Enter` details. Every action has a labelled button equivalent.
- **Undo with a budget** — three rewinds per session, so a mis-swipe is cheap but
  not free.
- **Shortlist** — liked films stay visible under the deck and reopen in the
  details dialog.
- **Genre filters** — shareable URLs (`/?genre=sci-fi`) that reseed the deck.
- **Film detail pages** — synopsis, runtime, rating, director, cast, streaming
  providers, trailer, and `Movie` JSON-LD.
- **Accessible by default** — live-region announcements, focus-visible styles,
  skip link, `inert` stacked cards, reduced-motion support.
- **Offline-friendly** — a bundled fixture catalogue keeps development, tests and
  builds working without TMDB credentials.

### Status

| Milestone | Scope                                      | State   |
| --------- | ------------------------------------------ | ------- |
| M0        | Repo, CI, tooling, design system           | Done    |
| M1        | TMDB data layer and caching                | Done    |
| M2        | Swipe deck, shortlist, detail pages        | Done    |
| M3        | Taste profile and explainable match scores | Planned |
| M4        | Auth, persistence, watchlist               | Planned |
| M5        | Rooms and realtime duo matching            | Planned |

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
| Data       | TMDB API, server-only                                              |
| Planned    | Supabase (Postgres, Auth, Realtime), Upstash Redis                 |

## Architecture

```mermaid
flowchart LR
  B[Browser] --> N[Next.js App Router]
  N -->|server-only fetch<br/>cache tags · retries| T[TMDB API]
  N -.->|no credentials| F[Bundled fixtures]
  N -->|RSC payload| B
  B --> D[Deck<br/>Motion + pure reducer]
```

```
src/
├── app/                 # routes, layout, loading and error boundaries
│   ├── movie/[id]/      # film detail route with JSON-LD
│   └── page.tsx         # discovery deck
├── components/
│   ├── deck/            # swipe card, deck, dialog, shortlist
│   ├── layout/          # header, footer, wordmark
│   └── ui/              # design primitives
├── features/deck/       # types, mappers, pure reducer
└── lib/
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
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>.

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

| Command             | Purpose                       |
| ------------------- | ----------------------------- |
| `npm run dev`       | Start the development server  |
| `npm run build`     | Production build              |
| `npm run typecheck` | TypeScript, no emit           |
| `npm run lint`      | ESLint                        |
| `npm run format`    | Prettier write                |
| `npm run test`      | Unit tests (Vitest)           |
| `npm run test:e2e`  | End-to-end tests (Playwright) |

## Testing

- **Unit** — deck reducer, swipe/undo limits, shuffle invariants, TMDB schema
  parsing and image URL construction.
- **End-to-end** — swiping, undo, details dialog, genre filtering, film pages and
  the not-found path, on desktop and mobile Chromium.

Both suites run in CI; end-to-end tests execute against a production build.

## Design decisions

Architecture Decision Records live in [`docs/adr`](docs/adr):

- [0001 — Server-first TMDB access](docs/adr/0001-server-first-tmdb-access.md)
- [0002 — Deck state in a pure reducer](docs/adr/0002-deck-state-in-a-pure-reducer.md)
- [0003 — Supabase as the backend](docs/adr/0003-supabase-backend.md)
- [0004 — Fixture catalogue for offline development](docs/adr/0004-fixture-catalogue.md)

The product roadmap lives in [`docs/PRODUCT_PLAN.md`](docs/PRODUCT_PLAN.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Commits follow Conventional Commits and
`main` is protected by the verification pipeline.

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
Streaming availability is provided by JustWatch. Posters and metadata remain the
property of their respective rights holders.

## License

[MIT](LICENSE) © 2026 Prashant Koirala
