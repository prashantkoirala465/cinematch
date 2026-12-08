# 0003 — Supabase as the backend

- **Status:** Proposed (not yet implemented)
- **Date:** 2026-12-08

## Context

The next milestones need accounts, durable swipe history, taste profiles and
low-latency room state for two people swiping in parallel. Options considered:

| Option                            | Trade-off                                                      |
| --------------------------------- | -------------------------------------------------------------- |
| Supabase                          | Postgres, Auth, Realtime and Row Level Security in one service |
| Neon + Better Auth + Ably         | More portable, three vendors to configure and monitor          |
| Self-managed Postgres + Socket.IO | Maximum control, most operational surface                      |

## Decision

Use Supabase for Postgres, authentication and realtime channels, with Drizzle as
the typed query layer and migrations committed to the repository.

Realtime rooms use Postgres change subscriptions plus presence, with the database
as the source of truth. The swipe endpoint is an upsert on
`(room_id, user_id, tmdb_id)` so reconnects cannot double-count a swipe.

## Consequences

- Fastest path to a working room feature, which is the differentiating part of
  the product.
- Row Level Security policies become part of the schema review checklist: every
  table holding user data needs a policy and a test.
- Vendor coupling is real. Data access stays behind `src/lib/db` so the query
  layer can be moved without touching components.
