import type { DeckMovie, DeckState, DeckStats, SwipeAction, SwipeRecord } from "./types";

export const DEFAULT_UNDO_LIMIT = 3;

export type DeckAction =
  | { type: "swipe"; action: SwipeAction }
  | { type: "undo" }
  | { type: "reset"; movies: DeckMovie[] };

export function createDeckState(movies: DeckMovie[], history: SwipeRecord[] = []): DeckState {
  return {
    movies,
    cursor: 0,
    history,
    undosLeft: DEFAULT_UNDO_LIMIT,
    swipesThisSession: 0,
  };
}

export function deckReducer(state: DeckState, action: DeckAction): DeckState {
  switch (action.type) {
    case "swipe": {
      const movie = state.movies[state.cursor];
      if (!movie) return state;

      return {
        ...state,
        cursor: state.cursor + 1,
        history: [...state.history, { movie, action: action.action }],
        swipesThisSession: state.swipesThisSession + 1,
      };
    }

    case "undo": {
      if (state.undosLeft === 0 || state.swipesThisSession === 0) return state;

      return {
        ...state,
        cursor: state.cursor - 1,
        history: state.history.slice(0, -1),
        undosLeft: state.undosLeft - 1,
        swipesThisSession: state.swipesThisSession - 1,
      };
    }

    case "reset":
      return createDeckState(action.movies);

    default:
      return state;
  }
}

export function currentMovie(state: DeckState): DeckMovie | null {
  return state.movies[state.cursor] ?? null;
}

export function isExhausted(state: DeckState): boolean {
  return state.cursor >= state.movies.length;
}

export function deckStats(state: DeckState): DeckStats {
  return state.history.reduce<DeckStats>(
    (stats, record) => {
      if (record.action === "like") stats.liked += 1;
      if (record.action === "superlike") stats.superliked += 1;
      if (record.action === "pass") stats.passed += 1;
      return stats;
    },
    { liked: 0, superliked: 0, passed: 0 },
  );
}

export function likedMovies(state: DeckState): DeckMovie[] {
  return state.history
    .filter((record) => record.action === "like" || record.action === "superlike")
    .map((record) => record.movie)
    .reverse();
}

/** Fisher-Yates shuffle. Returns a new array; the input is never mutated. */
export function shuffleMovies(movies: DeckMovie[]): DeckMovie[] {
  const shuffled = [...movies];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const current = shuffled[index];
    const swap = shuffled[swapIndex];

    if (!current || !swap) continue;

    shuffled[index] = swap;
    shuffled[swapIndex] = current;
  }

  return shuffled;
}
