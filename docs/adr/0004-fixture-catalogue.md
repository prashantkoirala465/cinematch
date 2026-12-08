# 0004 — Fixture catalogue for offline development

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

CI has no TMDB credentials, and contributors should be able to open the app
without creating an API account. Tests also need a stable dataset: a deck that
changes with TMDB popularity makes assertions flaky.

## Decision

Ship a small curated catalogue in `src/lib/tmdb/fixtures.ts`. It is used only
when `TMDB_ACCESS_TOKEN` is absent:

- development and CI render the full UI from fixtures,
- production with credentials always reads TMDB,
- the UI states that it is running on the demo catalogue.

Fixtures are shaped like TMDB responses and mapped through the same view-model
functions, so the rendering path is identical.

## Consequences

- The project builds, tests and demos without any external dependency.
- There are two data sources to keep aligned. The fixture shape is covered by the
  same Zod schema tests as live responses, which catches drift.
- Fixtures are a development aid, not a content strategy: they are never expanded
  into a substitute catalogue.
