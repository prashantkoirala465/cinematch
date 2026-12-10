"use client";

import { Heart, RotateCcw, Star, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";

import {
  createDeckState,
  currentMovie,
  deckReducer,
  deckStats,
  isExhausted,
  likedMovies,
} from "@/features/deck/deck-reducer";
import { buildTasteProfile, scoreMovieForTaste } from "@/features/deck/taste";
import type { DeckMovie, SwipeAction, SwipeRecord } from "@/features/deck/types";

import { Button } from "../ui/button";
import { DeckSidebar, type SidebarTab } from "./deck-sidebar";
import { MovieDetailsDialog } from "./movie-details-dialog";
import { SessionSummary } from "./session-summary";
import { SwipeCard } from "./swipe-card";

type SwipeDeckProps = {
  movies: DeckMovie[];
  history?: SwipeRecord[];
  page?: number;
  initialTab?: SidebarTab;
  activeGenreSlug?: string;
  activeLane?: string;
};

export function SwipeDeck({
  movies,
  history = [],
  page = 1,
  initialTab = "shortlist",
  activeGenreSlug,
  activeLane,
}: SwipeDeckProps) {
  const router = useRouter();
  const [state, dispatch] = useReducer(deckReducer, { movies, history }, ({ movies, history }) =>
    createDeckState(movies, history),
  );
  const [pending, setPending] = useState<SwipeAction | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [detailsMovie, setDetailsMovie] = useState<DeckMovie | null>(null);
  const [activeTab, setActiveTab] = useState<SidebarTab>(initialTab);

  const current = currentMovie(state);
  const exhausted = isExhausted(state);
  const stats = deckStats(state);
  const shortlist = likedMovies(state);
  const upcoming = state.movies.slice(state.cursor + 1, state.cursor + 5);
  const canUndo = state.undosLeft > 0 && state.swipesThisSession > 0;

  const tasteProfile = useMemo(() => buildTasteProfile(state.history), [state.history]);
  const currentMatchScore = useMemo(
    () => (current ? scoreMovieForTaste(current, tasteProfile) : null),
    [current, tasteProfile],
  );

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

    if (!movie) return;

    setAnnouncement(describeSwipe(action, movie.title));

    // Swipes belong to the account; the deck keeps moving if the request fails.
    void fetch("/api/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, movie }),
      keepalive: true,
    }).catch(() => null);
  }, []);

  const undo = useCallback(() => {
    if (!canUndo) return;

    const last = state.history[state.history.length - 1];
    dispatch({ type: "undo" });

    if (!last) return;

    setAnnouncement(`Restored ${last.movie.title}.`);
    void fetch(`/api/interactions/${last.movie.id}`, {
      method: "DELETE",
      keepalive: true,
    }).catch(() => null);
  }, [canUndo, state.history]);

  const openDetails = useCallback((movie: DeckMovie) => {
    setDetailsMovie(movie);
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsMovie(null);
  }, []);

  const reset = useCallback(() => {
    const nextParams = new URLSearchParams(window.location.search);
    nextParams.set("page", String(page + 1));
    setPending(null);
    setAnnouncement("Fetching a new deck.");
    router.push(`/?${nextParams.toString()}`);
  }, [page, router]);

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
    <div className="mx-auto grid w-full max-w-7xl lg:grid-cols-[minmax(0,1fr)_22rem] lg:border-x lg:border-border">
      <div className="flex flex-col items-center justify-center bg-surface px-4 py-7 sm:px-8 sm:py-10">
        <div
          role="group"
          aria-roledescription="Swipe deck"
          aria-label="Movie deck"
          aria-describedby="deck-instructions"
          className="relative mx-auto h-[clamp(25rem,60vh,35rem)] w-full max-w-[22.5rem]"
        >
          <p id="deck-instructions" className="sr-only">
            Swipe left to pass, right to like, or up to add a film to must-watch.
          </p>

          {exhausted || !current ? (
            <SessionSummary
              stats={stats}
              liked={shortlist}
              onReset={reset}
              onSelectMovie={openDetails}
            />
          ) : (
            visible.map((movie, depth) => (
              <SwipeCard
                key={movie.id}
                movie={movie}
                depth={depth}
                isTop={depth === 0}
                exitAction={depth === 0 ? pending : null}
                matchScore={depth === 0 ? currentMatchScore : null}
                onRequestSwipe={requestSwipe}
                onExitComplete={completeSwipe}
                onOpenDetails={() => openDetails(movie)}
              />
            ))
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={undo}
            disabled={!canUndo || locked}
            aria-label={`Undo last swipe, ${state.undosLeft} remaining`}
            title="Undo (Z)"
            className="size-11"
          >
            <RotateCcw className="size-4.5" aria-hidden="true" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => requestSwipe("pass")}
            disabled={!current || locked}
            aria-label="Pass"
            aria-keyshortcuts="ArrowLeft"
            title="Pass (←)"
            className="size-14 text-ink-950 hover:border-ink-950 hover:bg-ink-950 hover:text-white"
          >
            <X className="size-6" aria-hidden="true" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => requestSwipe("superlike")}
            disabled={!current || locked}
            aria-label="Add to must-watch"
            aria-keyshortcuts="ArrowUp"
            title="Top pick (↑)"
            className="size-12 text-crimson-500 hover:border-crimson-500 hover:bg-crimson-50"
          >
            <Star className="size-5 fill-current" aria-hidden="true" />
          </Button>

          <Button
            variant="primary"
            size="icon"
            onClick={() => requestSwipe("like")}
            disabled={!current || locked}
            aria-label="Like"
            aria-keyshortcuts="ArrowRight"
            title="Like (→)"
            className="size-14"
          >
            <Heart className="size-6 fill-current" aria-hidden="true" />
          </Button>
        </div>

        <p className="mt-3 hidden text-center text-xs text-ink-400 sm:block">
          ← Pass · → Like · ↑ Top pick · Z Undo · Enter Details
        </p>

        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
      </div>

      <DeckSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        shortlist={shortlist}
        upcoming={upcoming}
        taste={tasteProfile}
        currentMatch={currentMatchScore}
        activeGenreSlug={activeGenreSlug}
        activeLane={activeLane}
        onSelectMovie={openDetails}
      />

      {detailsMovie ? <MovieDetailsDialog movie={detailsMovie} onClose={closeDetails} /> : null}
    </div>
  );
}

function describeSwipe(action: SwipeAction, title = "film") {
  switch (action) {
    case "like":
      return `Liked ${title}.`;
    case "pass":
      return `Passed on ${title}.`;
    case "superlike":
      return `Added ${title} to your must-watch list.`;
  }
}
