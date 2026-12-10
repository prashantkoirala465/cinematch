"use client";

import { RotateCcw } from "lucide-react";

import { EmptyDeckIllustration } from "@/components/brand/cinema-vectors";
import type { DeckMovie, DeckStats } from "@/features/deck/types";

import { Poster } from "../movie/poster";
import { Button } from "../ui/button";

type SessionSummaryProps = {
  stats: DeckStats;
  liked: DeckMovie[];
  onReset: () => void;
  onSelectMovie?: (movie: DeckMovie) => void;
};

export function SessionSummary({ stats, liked, onReset, onSelectMovie }: SessionSummaryProps) {
  const saved = stats.liked + stats.superliked;

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-white p-6 text-center">
      <EmptyDeckIllustration className="h-20" />

      <h3 className="text-xl font-bold text-ink-950">
        {saved > 0 ? `${saved} film${saved === 1 ? "" : "s"} shortlisted` : "You are all caught up"}
      </h3>

      <p className="max-w-xs text-sm text-ink-600">
        {stats.passed} skipped · {stats.liked} liked · {stats.superliked} top picks
      </p>

      {liked.length > 0 ? (
        <ul className="mt-1 flex flex-wrap justify-center gap-2" aria-label="Saved films">
          {liked.slice(0, 5).map((movie) => (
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

      <p className="max-w-xs text-xs leading-relaxed text-ink-400">
        Open the Match tab to start a room with someone and swipe this deck together.
      </p>

      <Button variant="ink" onClick={onReset} className="mt-2">
        <RotateCcw aria-hidden="true" />
        Deal a new deck
      </Button>
    </div>
  );
}
