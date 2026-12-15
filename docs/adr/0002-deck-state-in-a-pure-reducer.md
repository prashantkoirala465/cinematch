# 0002 — Deck state in a pure reducer

- **Status:** Superseded by [0005](0005-people-matching.md)
- **Date:** 2026-12-08

## Context

The deck can be driven by four input paths: pointer drag, the action buttons,
keyboard shortcuts and undo. All of them have to produce identical state
transitions, and the exit animation has to finish before the next card becomes
interactive.

## Decision

Model the deck as a pure reducer in `src/features/deck/deck-reducer.ts`:

- `swipe` advances the cursor and appends to history,
- `undo` rewinds one entry against a fixed three-undo budget,
- `reset` deals a shuffled copy of the same catalogue.

The card owns its exit animation and calls `onExitComplete` when the animation
finishes, so the state transition and the visual transition stay in sync without
a global animation library.

> **Superseded:** the film deck is now only the onboarding step. The home deck
> became a people deck in ADR 0005, and the reducer was removed with the room
> model. The reasoning below still applies to the onboarding film cards.

## Consequences

- Every transition is unit-testable without a DOM or timers.
- The undo budget and exhausted-deck behaviour are explicit, not emergent.
- Persistence is intentionally absent in this milestone. When accounts land, the
  reducer stays the client model and a server action mirrors each swipe.
