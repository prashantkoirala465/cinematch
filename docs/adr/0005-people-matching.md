# 0005 — People deck and mutual matching

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

CineMatch originally matched two people on a shared film inside a room: create a
room, share a six-character code, and swipe the same deck. That made the product
a decision tool for an existing couple, not a way to meet someone. It also meant
the home screen was a film deck with a side panel of rooms, which is not what
"movie dating" needs.

## Decision

Make the main experience Tinder-style:

- Signup runs a four-step onboarding that produces a real profile: basics, about
  you, photo, then at least three liked films. The film deck is the taste
  onboarding, not the product.
- `GET /people` returns completed profiles, excluding yourself, anyone already
  swiped, and anyone whose gender preference excludes you.
- Swipes are `like` or `pass` in `person_swipes`, keyed by `(swiper_id,
target_id)`. A reciprocal like inserts one row in `person_matches` with the
  pair normalised so `user_a < user_b`.
- Undo deletes the swipe and any match it created. The deck does not hide undo
  behind a separate endpoint.
- Cards show the person, their details and the films they liked, with shared
  films first and a score derived from shared likes plus genre similarity.
- Rooms, room swipes, room matches, their SSE stream and the room UI are removed.
  The solo `interactions` table stays as the film taste signal and keeps the
  graph helpers from the earlier backend.

## Consequences

- The database no longer needs room state or the room-scoped match tables. The
  `delete_user_interaction` function was recreated without its room fallback.
- Gender preferences are filtered on both sides in SQL, so the deck never shows
  someone who cannot see you back.
- Photos are either preset URLs or client-cropped JPEG/PNG/WebP stored as bytes
  in Postgres with a versioned URL. This avoids adding object storage for a
  feature that only needs one portrait per person.
- Chat is deliberately out of scope for this milestone; a match is a durable
  record and `/matches` shows the shared films, which is the next hook.
