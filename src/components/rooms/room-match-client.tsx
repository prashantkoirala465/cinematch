"use client";

import { Check, Copy, Heart, RotateCcw, Sparkles, Star, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";

import { MatchCelebrationModal } from "@/components/deck/match-celebration-modal";
import { MovieDetailsDialog } from "@/components/deck/movie-details-dialog";
import { SessionSummary } from "@/components/deck/session-summary";
import { SwipeCard } from "@/components/deck/swipe-card";
import { Poster } from "@/components/movie/poster";
import { Button } from "@/components/ui/button";
import {
  createDeckState,
  currentMovie,
  deckReducer,
  deckStats,
  isExhausted,
  likedMovies,
} from "@/features/deck/deck-reducer";
import type { MatchResult } from "@/features/deck/match-session";
import type { DeckMovie, SwipeAction } from "@/features/deck/types";

type RoomMember = {
  userId: string;
  displayName: string;
  role: string;
};

export type RoomMatchRow = {
  tmdbId: number;
  score: number;
  graphCost: number;
  bridgeNodes: string[];
};

export type GraphRecommendation = {
  tmdbId: number;
  title: string;
  compatibilityScore: number;
  jointGraphCost: number;
  bridgeNodes: string[];
  isMutualLike: boolean;
};

type RoomMatchClientProps = {
  code: string;
  currentUserId: string;
  currentUserName: string;
  deck: DeckMovie[];
  allMovies: DeckMovie[];
  initialMembers: RoomMember[];
  initialMatches: RoomMatchRow[];
};

type SwipeResponse = {
  matched: boolean;
  score: number;
  graphCost: number;
  bridgeNodes: string[];
  match: RoomMatchRow | null;
};

export function RoomMatchClient({
  code,
  currentUserId,
  currentUserName,
  deck,
  allMovies,
  initialMembers,
  initialMatches,
}: RoomMatchClientProps) {
  const [state, dispatch] = useReducer(deckReducer, deck, createDeckState);
  const [pending, setPending] = useState<SwipeAction | null>(null);
  const [detailsMovie, setDetailsMovie] = useState<DeckMovie | null>(null);
  const [members, setMembers] = useState<RoomMember[]>(initialMembers);
  const [matches, setMatches] = useState<RoomMatchRow[]>(initialMatches);
  const [graphRecs, setGraphRecs] = useState<GraphRecommendation[]>([]);
  const [activeMatchModal, setActiveMatchModal] = useState<MatchResult | null>(null);
  const [activeBridges, setActiveBridges] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const movieMap = useMemo(() => new Map(allMovies.map((m) => [m.id, m])), [allMovies]);
  const partner = members.find((m) => m.userId !== currentUserId) ?? null;

  const current = currentMovie(state);
  const exhausted = isExhausted(state);
  const stats = deckStats(state);
  const shortlist = likedMovies(state);
  const canUndo = state.undosLeft > 0 && state.history.length > 0;

  const currentRef = useRef(current);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  const createdMatches = useRef(new Set(initialMatches.map((match) => match.tmdbId)));

  const refreshGraph = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${code}/graph`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        ready?: boolean;
        recommendations?: GraphRecommendation[];
      };
      if (data.ready && Array.isArray(data.recommendations)) {
        setGraphRecs(data.recommendations);
      }
    } catch {
      // Ignore transient network errors.
    }
  }, [code]);

  useEffect(() => {
    let active = true;
    fetch(`/api/rooms/${code}/graph`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ready?: boolean; recommendations?: GraphRecommendation[] } | null) => {
        if (active && data?.ready && Array.isArray(data.recommendations)) {
          setGraphRecs(data.recommendations);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [code]);

  // Server-sent events replace the Supabase Realtime channel the room used to
  // subscribe to. EventSource reconnects on its own if the stream drops.
  useEffect(() => {
    const source = new EventSource(`/api/rooms/${code}/events`);

    source.addEventListener("member.joined", (event) => {
      try {
        const member = JSON.parse((event as MessageEvent).data) as RoomMember;
        if (!member?.userId) return;
        setMembers((prev) =>
          prev.some((existing) => existing.userId === member.userId) ? prev : [...prev, member],
        );
        void refreshGraph();
      } catch {
        // Ignore malformed events.
      }
    });

    source.addEventListener("match.created", (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          match: RoomMatchRow | null;
        };
        const row = payload.match;
        if (!row || createdMatches.current.has(row.tmdbId)) return;

        createdMatches.current.add(row.tmdbId);
        setMatches((prev) => [row, ...prev.filter((match) => match.tmdbId !== row.tmdbId)]);

        const movie = movieMap.get(row.tmdbId);
        if (movie) {
          setActiveBridges(row.bridgeNodes ?? []);
          setActiveMatchModal({
            movie,
            playerOneAction: "like",
            playerTwoAction: "like",
            matchScore: row.score,
          });
        }
        void refreshGraph();
      } catch {
        // Ignore malformed events.
      }
    });

    return () => {
      source.close();
    };
  }, [code, movieMap, refreshGraph]);

  const requestSwipe = useCallback((action: SwipeAction) => {
    setPending((prev) => prev ?? action);
  }, []);

  const completeSwipe = useCallback(
    async (action: SwipeAction) => {
      const movie = currentRef.current;
      setPending(null);
      dispatch({ type: "swipe", action });

      if (!movie) return;

      try {
        const res = await fetch(`/api/rooms/${code}/swipe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tmdbId: movie.id, action }),
        });

        if (res.ok) {
          const result = (await res.json()) as SwipeResponse;
          const createdMatch = result.match;

          if (result.matched && createdMatch) {
            createdMatches.current.add(createdMatch.tmdbId);
            setMatches((prev) => [
              createdMatch,
              ...prev.filter((match) => match.tmdbId !== createdMatch.tmdbId),
            ]);
            setActiveBridges(Array.isArray(result.bridgeNodes) ? result.bridgeNodes : []);
            setActiveMatchModal({
              movie,
              playerOneAction: "like",
              playerTwoAction: action,
              matchScore: result.score ?? 88,
            });
          }
          void refreshGraph();
        }
      } catch {
        // Keep the deck responsive even if the network hiccups.
      }
    },
    [code, refreshGraph],
  );

  const undo = useCallback(() => {
    if (!canUndo) return;
    dispatch({ type: "undo" });
  }, [canUndo]);

  async function copyRoomLink() {
    if (typeof window === "undefined") return;
    await navigator.clipboard.writeText(`${window.location.origin}/rooms/${code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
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
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeMatchModal, detailsMovie, requestSwipe, undo]);

  const visible = state.movies.slice(state.cursor, state.cursor + 3);
  const locked = Boolean(pending);

  return (
    <div className="mx-auto grid w-full max-w-7xl lg:grid-cols-[minmax(0,1fr)_24rem] lg:border-x lg:border-border">
      <div className="flex flex-col items-center justify-center bg-surface px-4 py-8 sm:px-8">
        <div
          role="group"
          aria-roledescription="Swipe deck"
          aria-label="Room movie deck"
          className="relative mx-auto h-[clamp(25rem,60vh,35rem)] w-full max-w-[22.5rem]"
        >
          {exhausted || !current ? (
            <SessionSummary
              stats={stats}
              liked={shortlist}
              isDuoMode
              duoMatches={matches.flatMap((m): MatchResult[] => {
                const mov = movieMap.get(m.tmdbId);
                if (!mov) return [];
                return [
                  {
                    movie: mov,
                    playerOneAction: "like",
                    playerTwoAction: "like",
                    matchScore: m.score,
                  },
                ];
              })}
              onReset={() => dispatch({ type: "reset", movies: allMovies })}
              onSelectMovie={setDetailsMovie}
            />
          ) : (
            visible.map((movie, depth) => (
              <SwipeCard
                key={movie.id}
                movie={movie}
                depth={depth}
                isTop={depth === 0}
                exitAction={depth === 0 ? pending : null}
                matchScore={null}
                onRequestSwipe={requestSwipe}
                onExitComplete={completeSwipe}
                onOpenDetails={() => setDetailsMovie(movie)}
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
            aria-label="Undo last swipe"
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
            className="size-14 text-ink-950 hover:border-ink-950 hover:bg-ink-950 hover:text-white"
          >
            <X className="size-6" aria-hidden="true" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => requestSwipe("superlike")}
            disabled={!current || locked}
            aria-label="Top pick"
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
            className="size-14"
          >
            <Heart className="size-6 fill-current" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <aside className="flex flex-col gap-6 border-t border-border bg-white p-5 lg:border-t-0 lg:border-l">
        <div className="border-b border-border pb-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-ink-400">Room code</p>
              <h1 className="text-xl font-bold tracking-wider text-ink-950">{code}</h1>
            </div>
            <Button variant="outline" size="sm" onClick={copyRoomLink}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copied ? "Copied" : "Invite link"}
            </Button>
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs text-ink-600">
            <Users className="size-3.5 text-crimson-500" aria-hidden="true" />
            <span>
              {currentUserName}
              {partner ? ` + ${partner.displayName}` : " · Waiting for partner to join"}
            </span>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-ink-950">Mutual matches ({matches.length})</h2>
          {matches.length === 0 ? (
            <p className="mt-2 text-xs text-ink-400">
              Swipe in parallel — matches appear here the moment you both swipe right.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {matches.map((row) => {
                const movie = movieMap.get(row.tmdbId);
                if (!movie) return null;
                return (
                  <li key={row.tmdbId}>
                    <button
                      type="button"
                      onClick={() => setDetailsMovie(movie)}
                      className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left hover:bg-surface/60"
                    >
                      <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-ink-950">
                        <Poster src={movie.posterUrl} title={movie.title} sizes="2.5rem" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink-950">{movie.title}</p>
                        <p className="text-xs font-medium text-crimson-500">
                          {row.score}% graph match
                          {row.bridgeNodes?.length
                            ? ` · via ${row.bridgeNodes.slice(0, 2).join(", ")}`
                            : ""}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-950">pgRouting taste graph</h2>
            <Sparkles className="size-3.5 text-crimson-500" aria-hidden="true" />
          </div>
          {graphRecs.length === 0 ? (
            <p className="mt-2 text-xs text-ink-400">
              {partner
                ? "Swipe a few films to compute shortest-path compatibility across genres, cast, and eras."
                : "Share the room link above so a partner can join and build the taste graph."}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {graphRecs.slice(0, 5).map((rec) => (
                <li key={rec.tmdbId} className="py-2">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-ink-950">{rec.title}</span>
                    <span className="shrink-0 font-semibold text-crimson-500">
                      {rec.compatibilityScore}%
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-400">
                    Graph cost {rec.jointGraphCost.toFixed(2)}
                    {rec.bridgeNodes?.length
                      ? ` · Bridges: ${rec.bridgeNodes.slice(0, 3).join(", ")}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {detailsMovie ? (
        <MovieDetailsDialog movie={detailsMovie} onClose={() => setDetailsMovie(null)} />
      ) : null}

      {activeMatchModal ? (
        <MatchCelebrationModal
          match={activeMatchModal}
          playerOneName={currentUserName}
          playerTwoName={partner?.displayName ?? "Partner"}
          bridgeNodes={activeBridges}
          onClose={() => setActiveMatchModal(null)}
        />
      ) : null}
    </div>
  );
}
