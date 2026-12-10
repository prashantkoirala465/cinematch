import { describe, expect, it } from "vitest";

import {
  createDeckState,
  currentMovie,
  deckReducer,
  deckStats,
  isExhausted,
  likedMovies,
  shuffleMovies,
} from "./deck-reducer";
import type { DeckMovie } from "./types";

function movie(id: number, title = `Film ${id}`): DeckMovie {
  return {
    id,
    title,
    year: "2024",
    overview: "A test film.",
    posterUrl: null,
    rating: 7.5,
    voteCount: 100,
    genres: ["Drama"],
    language: "EN",
  };
}

const films = [movie(1), movie(2), movie(3), movie(4)];

describe("deckReducer", () => {
  it("starts at the first film with no history", () => {
    const state = createDeckState(films);

    expect(currentMovie(state)?.id).toBe(1);
    expect(state.history).toHaveLength(0);
    expect(isExhausted(state)).toBe(false);
  });

  it("advances the cursor and records the swipe", () => {
    const state = deckReducer(createDeckState(films), { type: "swipe", action: "like" });

    expect(currentMovie(state)?.id).toBe(2);
    expect(state.history).toEqual([{ movie: films[0], action: "like" }]);
  });

  it("is a no-op when the deck is exhausted", () => {
    let state = createDeckState([movie(1)]);
    state = deckReducer(state, { type: "swipe", action: "pass" });

    const unchanged = deckReducer(state, { type: "swipe", action: "pass" });

    expect(isExhausted(unchanged)).toBe(true);
    expect(unchanged.history).toHaveLength(1);
  });

  it("undoes the last swipe and restores the film", () => {
    let state = createDeckState(films);
    state = deckReducer(state, { type: "swipe", action: "like" });
    state = deckReducer(state, { type: "swipe", action: "pass" });

    state = deckReducer(state, { type: "undo" });

    expect(currentMovie(state)?.id).toBe(2);
    expect(state.history).toHaveLength(1);
    expect(state.undosLeft).toBe(2);
  });

  it("stops undoing once the limit is reached", () => {
    let state = createDeckState(films);

    for (let index = 0; index < 4; index += 1) {
      state = deckReducer(state, { type: "swipe", action: "like" });
    }

    for (let index = 0; index < 5; index += 1) {
      state = deckReducer(state, { type: "undo" });
    }

    expect(state.undosLeft).toBe(0);
    expect(state.cursor).toBe(1);
  });

  it("keeps saved history without letting undo cross into a previous session", () => {
    const state = createDeckState(films, [{ movie: films[0]!, action: "like" }]);

    expect(state.history).toHaveLength(1);
    expect(state.swipesThisSession).toBe(0);

    const undone = deckReducer(state, { type: "undo" });
    expect(undone).toBe(state);

    const swiped = deckReducer(state, { type: "swipe", action: "pass" });
    const restored = deckReducer(swiped, { type: "undo" });

    expect(restored.cursor).toBe(0);
    expect(restored.history).toHaveLength(1);
    expect(restored.history[0]?.movie.id).toBe(1);
  });

  it("never moves the cursor below zero", () => {
    const state = deckReducer(createDeckState(films), { type: "undo" });

    expect(state.cursor).toBe(0);
  });

  it("resets to a fresh deck", () => {
    let state = createDeckState(films);
    state = deckReducer(state, { type: "swipe", action: "like" });
    state = deckReducer(state, { type: "reset", movies: [movie(9)] });

    expect(state.cursor).toBe(0);
    expect(state.history).toHaveLength(0);
    expect(currentMovie(state)?.id).toBe(9);
    expect(state.undosLeft).toBe(3);
  });
});

describe("deckStats", () => {
  it("counts each action separately", () => {
    let state = createDeckState(films);
    state = deckReducer(state, { type: "swipe", action: "like" });
    state = deckReducer(state, { type: "swipe", action: "superlike" });
    state = deckReducer(state, { type: "swipe", action: "pass" });

    expect(deckStats(state)).toEqual({ liked: 1, superliked: 1, passed: 1 });
  });
});

describe("likedMovies", () => {
  it("returns liked films most recent first", () => {
    let state = createDeckState(films);
    state = deckReducer(state, { type: "swipe", action: "like" });
    state = deckReducer(state, { type: "swipe", action: "pass" });
    state = deckReducer(state, { type: "swipe", action: "superlike" });

    expect(likedMovies(state).map((item) => item.id)).toEqual([3, 1]);
  });
});

describe("shuffleMovies", () => {
  it("keeps every film exactly once", () => {
    const shuffled = shuffleMovies(films);

    expect(shuffled).toHaveLength(films.length);
    expect(shuffled.map((item) => item.id).sort()).toEqual([1, 2, 3, 4]);
  });

  it("does not mutate the input", () => {
    const input = [...films];
    shuffleMovies(input);

    expect(input).toEqual(films);
  });
});
