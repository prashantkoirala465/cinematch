# 0003 — Node API with Postgres and pgRouting

- **Status:** Accepted (supersedes the Supabase proposal)
- **Date:** 2026-12-09

## Context

Accounts, durable swipes and low-latency room state for two people swiping in
parallel need a backend. The first implementation used Supabase: managed auth,
Postgres, Realtime subscriptions and Row Level Security, with a pgRouting graph
inside the database.

That worked, but it made the product depend on a hosted service for its core
loop, kept the match logic in SQL functions that only the Supabase runtime could
authenticate, and tied realtime to a vendor channel.

## Decision

Own the backend. A standalone Node.js service (`server/`) runs Fastify against
Postgres with PostGIS and pgRouting, and the Next.js app talks to it over HTTP.

- **Accounts** — email + password, hashed with `scrypt` from Node's `crypto`, so
  there is no native build step. Sessions are opaque random tokens; only their
  SHA-256 hash is stored, and the token travels in an `httpOnly`, `SameSite=Lax`
  cookie.
- **Rooms** — six-character codes, host and guest membership, idempotent swipes
  on `(room_id, user_id, tmdb_id)`, and mutual matches scored by `pgr_match_players`.
- **Realtime** — a server-sent event stream per room (`/rooms/:code/events`)
  replaces the Supabase Realtime channel. `EventSource` reconnects on its own.
- **Graph** — the pgRouting functions from the Supabase migration are preserved
  and take the acting user as an argument instead of reading `auth.uid()`.
- **Next.js** — route handlers under `src/app/api` are a same-origin proxy that
  forwards cookies to the API, so the browser never needs CORS or a second
  origin for credentials.
- **TMDB stays server-only in Next.** Room creation fetches the deck there and
  posts the normalised films to the API, which indexes them into the graph.

## Consequences

- The whole stack runs locally with `docker compose` and has no managed-service
  dependency. Deployment is a Node process plus a Postgres instance.
- Row Level Security is gone; the API enforces membership and ownership on every
  room route. Those checks need endpoint tests, not policy reviews.
- SSE fan-out is in-process, which is correct for one API instance. Horizontal
  scaling needs `LISTEN/NOTIFY` or a broker behind `broadcastRoom`.
- Magic-link sign-in did not survive the move: it depended on Supabase's mail
  delivery. Password auth ships now; email links need an SMTP provider.
