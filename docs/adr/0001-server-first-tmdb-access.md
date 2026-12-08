# 0001 — Server-first TMDB access

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

TMDB issues a bearer token that must never reach the browser. The API also has
rate limits and returns payloads that change shape over time. Client-side calls
would leak the token, multiply request volume per user, and spread response
handling across components.

## Decision

Every TMDB read goes through `src/lib/tmdb/client.ts`, which:

- is marked with the `server-only` import guard,
- validates responses with Zod,
- opts into the Next.js data cache with an explicit `revalidate` window and cache
  tags per resource,
- retries `429` and `5xx` responses with exponential backoff.

Pages and route handlers consume normalised view models (`MovieSummary`,
`MovieDetailData`), never raw TMDB payloads.

## Consequences

- The token is structurally unable to reach the client bundle.
- Caching is centralised: one place controls freshness for discover, detail,
  credits, videos and provider responses.
- Client-side features that need live data must go through a route handler or a
  server action. That is a deliberate trade: it keeps rate limiting server-side.
- A single schema change in the upstream API fails at one boundary with a clear
  error instead of producing `undefined` inside the UI.
