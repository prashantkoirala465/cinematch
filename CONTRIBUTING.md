# Contributing

## Local setup

```bash
npm ci
cp .env.example .env.local   # add your TMDB credentials
npm run dev
```

Without a TMDB token the app serves a bundled fixture deck, so UI work is possible offline.

## Branching

Work on a short-lived branch off `main`:

```
feat/rooms-realtime
fix/undo-double-pop
chore/upgrade-next
```

Squash-merge into `main`; the pull request title becomes the commit subject.

## Commit messages

Conventional Commits, imperative mood, 72-character subject, body explains **why**:

```
feat(deck): add gesture-driven swipe deck with undo stack

Swipes use spring physics so the card follows the pointer and settles
naturally on release. Undo keeps a three-entry stack so a mis-swipe does
not cost the user a film.

Refs: #12
```

Allowed types: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`,
`revert`, `style`, `test`.

## Before opening a pull request

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

All four must pass; CI runs the same commands.
