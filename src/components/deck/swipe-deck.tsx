"use client";

import { Heart, RotateCcw, Star, X } from "lucide-react";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import {
  createDeckState,
  currentMovie,
  deckReducer,
  deckStats,
  isExhausted,
  likedMovies,
  shuffleMovies,
} from "@/features/deck/deck-reducer";
import type { DeckMovie, SwipeAction } from "@/features/deck/types";

import { Button } from "../ui/button";
import { MovieDetailsDialog } from "./movie-details-dialog";
import { SessionSummary } from "./session-summary";
import { ShortlistStrip } from "./shortlist-strip";
import { SwipeCard } from "./swipe-card";

type SwipeDeckProps = {
  movies: DeckMovie[];
};

export function SwipeDeck({ movies }: SwipeDeckProps) {
  const [state, dispatch] = useReducer(deckReducer, movies, createDeckState);
  const [pending, setPending] = useState<SwipeAction | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [detailsMovie, setDetailsMovie] = useState<DeckMovie | null>(null);

  const current = currentMovie(state);
  const exhausted = isExhausted(state);
  const stats = deckStats(state);
  const shortlist = likedMovies(state);
  const canUndo = state.undosLeft > 0 && state.history.length > 0;

  // The swipe completes after the exit animation, so the callback needs the
  // movie that was current when the animation started.
  const currentRef = useRef(current);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  const requestSwipe = useCallback((action: SwipeAction) => {
    setPending((previous) => previous ?? action);
  }, []);

  const completeSwipe = useCallback((action: SwipeAction) => {
    const movie = currentRef.current;
    setPending(null);
    dispatch({ type: "swipe", action });

    if (movie) {
      setAnnouncement(describeSwipe(action, movie.title));
    }
  }, []);

  const undo = useCallback(() => {
    if (!canUndo) return;

    const last = state.history[state.history.length - 1];
    dispatch({ type: "undo" });

    if (last) {
      setAnnouncement(`Restored ${last.movie.title}.`);
    }
  }, [canUndo, state.history]);

  const openDetails = useCallback((movie: DeckMovie) => {
    setDetailsMovie(movie);
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsMovie(null);
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: "reset", movies: shuffleMovies(state.movies) });
    setPending(null);
    setAnnouncement("New deck dealt.");
  }, [state.movies]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (detailsMovie) return;

      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault();
          requestSwipe("pass");
          break;
        case "ArrowRight":
          event.preventDefault();
          requestSwipe("like");
          break;
        case "ArrowUp":
          event.preventDefault();
          requestSwipe("superlike");
          break;
        case "z":
        case "Z":
          event.preventDefault();
          undo();
          break;
        case "Enter":
          if (currentRef.current) {
            event.preventDefault();
            setDetailsMovie(currentRef.current);
          }
          break;
        default:
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detailsMovie, requestSwipe, undo]);

  const visible = state.movies.slice(state.cursor, state.cursor + 3);
  const locked = Boolean(pending);

  return (
    <div className="flex w-full flex-col gap-7">
      <div
        role="group"
        aria-roledescription="Swipe deck"
        aria-label="Movie deck"
        aria-describedby="deck-instructions"
        className="relative mx-auto h-[clamp(24rem,62vh,37rem)] w-full max-w-[23rem]"
      >
        <p id="deck-instructions" className="sr-only">
          Swipe left to pass, right to like, or up to add a film to must-watch.
        </p>
        {exhausted || !current ? (
          <SessionSummary stats={stats} liked={shortlist} onReset={reset} />
        ) : (
          visible.map((movie, depth) => (
            <SwipeCard
              key={movie.id}
              movie={movie}
              depth={depth}
              isTop={depth === 0}
              exitAction={depth === 0 ? pending : null}
              onRequestSwipe={requestSwipe}
              onExitComplete={completeSwipe}
              onOpenDetails={() => openDetails(movie)}
            />
          ))
        )}
      </div>

      <div className="flex items-center justify-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={undo}
          disabled={!canUndo || locked}
          aria-label={`Undo last swipe, ${state.undosLeft} remaining`}
          title="Undo (Z)"
          className="border border-mist-100/10"
        >
          <RotateCcw aria-hidden="true" />
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={() => requestSwipe("pass")}
          disabled={!current || locked}
          aria-label="Pass"
          aria-keyshortcuts="ArrowLeft"
          title="Pass (←)"
        >
          <X aria-hidden="true" />
        </Button>

        <Button
          variant="secondary"
          size="icon"
          onClick={() => requestSwipe("superlike")}
          disabled={!current || locked}
          aria-label="Add to must-watch"
          aria-keyshortcuts="ArrowUp"
          title="Must watch (↑)"
          className="text-rose-400"
        >
          <Star aria-hidden="true" />
        </Button>

        <Button
          variant="primary"
          size="icon"
          onClick={() => requestSwipe("like")}
          disabled={!current || locked}
          aria-label="Like"
          aria-keyshortcuts="ArrowRight"
          title="Like (→)"
        >
          <Heart aria-hidden="true" />
        </Button>
      </div>

      <p className="hidden text-center text-[11px] text-mist-500 sm:block">
        <kbd className="font-sans">←</kbd> pass · <kbd className="font-sans">→</kbd> like ·{" "}
        <kbd className="font-sans">↑</kbd> must watch · <kbd className="font-sans">Z</kbd> undo ·{" "}
        <kbd className="font-sans">Enter</kbd> details
      </p>

      <ShortlistStrip movies={shortlist} onSelect={openDetails} />

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {detailsMovie ? <MovieDetailsDialog movie={detailsMovie} onClose={closeDetails} /> : null}
    </div>
  );
}

function describeSwipe(action: SwipeAction, title: string) {
  switch (action) {
    case "like":
      return `Liked ${title}.`;
    case "pass":
      return `Passed on ${title}.`;
    case "superlike":
      return `Added ${title} to your must-watch list.`;
  }
}
