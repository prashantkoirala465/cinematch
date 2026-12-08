"use client";

import { RotateCcw, Users } from "lucide-react";

import { EmptyDeckIllustration } from "@/components/brand/cinema-vectors";
import type { MatchResult } from "@/features/deck/match-session";
import type { DeckMovie, DeckStats } from "@/features/deck/types";

import { Poster } from "../movie/poster";
import { Button } from "../ui/button";

type SessionSummaryProps = {
  stats: DeckStats;
  liked: DeckMovie[];
  isDuoMode?: boolean;
  duoMatches?: MatchResult[];
  onHandOffToPartner?: () => void;
  onReset: () => void;
  onSelectMovie?: (movie: DeckMovie) => void;
};

export function SessionSummary({
  stats,
  liked,
  isDuoMode = false,
  duoMatches = [],
  onHandOffToPartner,
  onReset,
  onSelectMovie,
}: SessionSummaryProps) {
  const saved = stats.liked + stats.superliked;

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-white p-6 text-center">
      <EmptyDeckIllustration className="h-20" />

      <h3 className="text-xl font-bold text-ink-950">
        {isDuoMode && duoMatches.length > 0
          ? `${duoMatches.length} mutual match${duoMatches.length === 1 ? "" : "es"}`
          : saved > 0
            ? `${saved} film${saved === 1 ? "" : "s"} shortlisted`
            : "End of deck"}
      </h3>

      <p className="max-w-xs text-sm text-ink-600">
        {stats.passed} skipped · {stats.liked} liked · {stats.superliked} top picks
      </p>

      {liked.length > 0 ? (
        <ul className="mt-1 flex flex-wrap justify-center gap-2" aria-label="Saved films">
          {(isDuoMode && duoMatches.length > 0 ? duoMatches.map((m) => m.movie) : liked)
            .slice(0, 5)
            .map((movie) => (
              <li key={movie.id}>
                <button
                  type="button"
                  onClick={() => onSelectMovie?.(movie)}
                  title={movie.title}
                  className="relative h-20 w-14 cursor-pointer overflow-hidden rounded-md border border-border bg-ink-950 transition-transform hover:-translate-y-0.5"
                >
                  <Poster src={movie.posterUrl} title={movie.title} sizes="3.5rem" />
                </button>
              </li>
            ))}
        </ul>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {onHandOffToPartner && saved > 0 ? (
          <Button variant="primary" onClick={onHandOffToPartner}>
            <Users aria-hidden="true" />
            Pass to partner
          </Button>
        ) : null}

        <Button variant={onHandOffToPartner && saved > 0 ? "outline" : "ink"} onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          Deal new deck
        </Button>
      </div>
    </div>
  );
}
