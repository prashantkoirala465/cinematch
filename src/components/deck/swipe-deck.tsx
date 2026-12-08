"use client";

import { Heart, RotateCcw, Star, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";

import {
  createDeckState,
  currentMovie,
  deckReducer,
  deckStats,
  isExhausted,
  likedMovies,
  shuffleMovies,
} from "@/features/deck/deck-reducer";
import {
  computeDuoMatchScore,
  encodeMatchLink,
  type MatchResult,
} from "@/features/deck/match-session";
import { buildTasteProfile, scoreMovieForTaste } from "@/features/deck/taste";
import type { DeckMovie, SwipeAction } from "@/features/deck/types";

import { Button } from "../ui/button";
import { DeckSidebar, type SidebarTab } from "./deck-sidebar";
import { MatchCelebrationModal } from "./match-celebration-modal";
import { MovieDetailsDialog } from "./movie-details-dialog";
import { SessionSummary } from "./session-summary";
import { SwipeCard } from "./swipe-card";

type SwipeDeckProps = {
  movies: DeckMovie[];
  initialMode?: "solo" | "duo";
  initialPartnerName?: string;
  initialPartnerLikes?: number[];
  activeGenreSlug?: string;
  activeLane?: string;
  isAuthenticated?: boolean;
  isSupabaseConfigured?: boolean;
  userDisplayName?: string | null;
};

export function SwipeDeck({
  movies,
  initialMode = "solo",
  initialPartnerName,
  initialPartnerLikes = [],
  activeGenreSlug,
  activeLane,
  isAuthenticated = false,
  isSupabaseConfigured = false,
  userDisplayName,
}: SwipeDeckProps) {
  const isLinkedSession = initialPartnerLikes.length > 0;

  const [state, dispatch] = useReducer(deckReducer, movies, createDeckState);
  const [pending, setPending] = useState<SwipeAction | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [detailsMovie, setDetailsMovie] = useState<DeckMovie | null>(null);

  const [activeTab, setActiveTab] = useState<SidebarTab>(
    isLinkedSession || initialMode === "duo" ? "duo" : "shortlist",
  );
  const [duoPhase, setDuoPhase] = useState<"p1" | "p2">(isLinkedSession ? "p2" : "p1");
  const [playerOneName, setPlayerOneName] = useState(
    initialPartnerName || userDisplayName || "You",
  );
  const [playerTwoName, setPlayerTwoName] = useState(isLinkedSession ? "You" : "Partner");

  const [playerOnePicks, setPlayerOnePicks] = useState<Map<number, SwipeAction>>(() => {
    const map = new Map<number, SwipeAction>();
    for (const id of initialPartnerLikes) {
      map.set(id, "like");
    }
    return map;
  });

  const [duoMatches, setDuoMatches] = useState<MatchResult[]>([]);
  const [activeMatchModal, setActiveMatchModal] = useState<MatchResult | null>(null);

  const isDuoActive = activeTab === "duo" || duoPhase === "p2" || isLinkedSession;
  const current = currentMovie(state);
  const exhausted = isExhausted(state);
  const stats = deckStats(state);
  const shortlist = likedMovies(state);
  const upcoming = state.movies.slice(state.cursor + 1, state.cursor + 5);
  const canUndo = state.undosLeft > 0 && state.history.length > 0;

  const tasteProfile = useMemo(() => buildTasteProfile(state.history), [state.history]);
  const currentMatchScore = useMemo(
    () => (current && !isDuoActive ? scoreMovieForTaste(current, tasteProfile) : null),
    [current, isDuoActive, tasteProfile],
  );

  const currentRef = useRef(current);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  const duoStateRef = useRef({ isDuoActive, duoPhase, playerOnePicks });
  useEffect(() => {
    duoStateRef.current = { isDuoActive, duoPhase, playerOnePicks };
  }, [isDuoActive, duoPhase, playerOnePicks]);

  const requestSwipe = useCallback((action: SwipeAction) => {
    setPending((previous) => previous ?? action);
  }, []);

  const completeSwipe = useCallback((action: SwipeAction) => {
    const movie = currentRef.current;
    const {
      isDuoActive: duoOn,
      duoPhase: activePhase,
      playerOnePicks: p1Map,
    } = duoStateRef.current;

    setPending(null);
    dispatch({ type: "swipe", action });

    if (!movie) return;

    setAnnouncement(describeSwipe(action, movie.title));

    if (duoOn && activePhase === "p2" && (action === "like" || action === "superlike")) {
      const p1Action = p1Map.get(movie.id);
      if (p1Action) {
        const match: MatchResult = {
          movie,
          playerOneAction: p1Action,
          playerTwoAction: action,
          matchScore: computeDuoMatchScore(p1Action, action, movie.rating),
        };
        setDuoMatches((prev) =>
          prev.some((existing) => existing.movie.id === movie.id) ? prev : [match, ...prev],
        );
        setActiveMatchModal(match);
        setAnnouncement(`It's a match on ${movie.title}!`);
      }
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

  const handOffToPartner = useCallback(() => {
    const picks = new Map<number, SwipeAction>();
    for (const record of state.history) {
      if (record.action === "like" || record.action === "superlike") {
        picks.set(record.movie.id, record.action);
      }
    }

    if (picks.size === 0) return;

    setPlayerOnePicks(picks);
    setDuoMatches([]);
    setActiveTab("duo");
    setDuoPhase("p2");
    dispatch({ type: "reset", movies });
    setPending(null);
    setAnnouncement(`Handed off to ${playerTwoName}.`);
  }, [movies, playerTwoName, state.history]);

  const copyMatchLink = useCallback(async () => {
    const likedIds =
      duoPhase === "p2" && playerOnePicks.size > 0
        ? [...playerOnePicks.keys()]
        : state.history
            .filter((r) => r.action === "like" || r.action === "superlike")
            .map((r) => r.movie.id);

    if (likedIds.length === 0 || typeof window === "undefined") return false;

    const url = encodeMatchLink({
      origin: window.location.origin,
      playerName: playerOneName || "Friend",
      likedIds,
      genreSlug: activeGenreSlug,
      lane: activeLane,
    });

    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  }, [activeGenreSlug, activeLane, duoPhase, playerOneName, playerOnePicks, state.history]);

  const reset = useCallback(() => {
    dispatch({ type: "reset", movies: shuffleMovies(movies) });
    setPending(null);
    if (isDuoActive && !isLinkedSession) {
      setDuoPhase("p1");
      setPlayerOnePicks(new Map());
      setDuoMatches([]);
    }
    setAnnouncement("New deck dealt.");
  }, [isDuoActive, isLinkedSession, movies]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (detailsMovie || activeMatchModal) return;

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
  }, [activeMatchModal, detailsMovie, requestSwipe, undo]);

  const visible = state.movies.slice(state.cursor, state.cursor + 3);
  const locked = Boolean(pending);
  const activeLikedCount = duoPhase === "p2" ? playerOnePicks.size : shortlist.length;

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
              isDuoMode={isDuoActive}
              duoMatches={duoMatches}
              onHandOffToPartner={isDuoActive && duoPhase === "p1" ? handOffToPartner : undefined}
              onReset={reset}
              onSelectMovie={openDetails}
            />
          ) : (
            visible.map((movie, depth) => (
              <SwipeCard
                key={`${duoPhase}-${movie.id}`}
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
        duoPhase={duoPhase}
        playerOneName={playerOneName}
        playerTwoName={playerTwoName}
        onPlayerOneNameChange={setPlayerOneName}
        onPlayerTwoNameChange={setPlayerTwoName}
        playerOneLikesCount={activeLikedCount}
        duoMatches={duoMatches}
        onHandOffToPartner={handOffToPartner}
        onCopyMatchLink={copyMatchLink}
        isLinkedSession={isLinkedSession}
        isAuthenticated={isAuthenticated}
        isSupabaseConfigured={isSupabaseConfigured}
        activeGenreSlug={activeGenreSlug}
        activeLane={activeLane}
        onSelectMovie={openDetails}
      />

      {detailsMovie ? <MovieDetailsDialog movie={detailsMovie} onClose={closeDetails} /> : null}

      {activeMatchModal ? (
        <MatchCelebrationModal
          match={activeMatchModal}
          playerOneName={playerOneName}
          playerTwoName={playerTwoName}
          onClose={() => setActiveMatchModal(null)}
        />
      ) : null}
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
