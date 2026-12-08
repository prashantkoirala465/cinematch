"use client";

import { RotateCcw } from "lucide-react";

import type { DeckMovie, DeckStats } from "@/features/deck/types";

import { Poster } from "../movie/poster";
import { Button } from "../ui/button";

type SessionSummaryProps = {
  stats: DeckStats;
  liked: DeckMovie[];
  onReset: () => void;
};

export function SessionSummary({ stats, liked, onReset }: SessionSummaryProps) {
  const saved = stats.liked + stats.superliked;

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-[28px] border border-dashed border-mist-100/12 bg-ink-900/50 p-7 text-center">
      <p className="text-xs font-medium tracking-[0.2em] text-ember-400 uppercase">Deck complete</p>

      <h3 className="font-display text-3xl leading-tight">
        {saved > 0 ? `${saved} film${saved === 1 ? "" : "s"} saved.` : "Nothing landed."}
      </h3>

      <p className="max-w-xs text-sm leading-relaxed text-mist-400">
        You passed on {stats.passed} {stats.passed === 1 ? "film" : "films"} and flagged{" "}
        {stats.superliked} as a must-watch.
      </p>

      {liked.length > 0 ? (
        <ul className="mt-1 flex flex-wrap justify-center gap-2" aria-label="Saved films">
          {liked.slice(0, 6).map((movie) => (
            <li key={movie.id} className="relative h-24 w-16 overflow-hidden rounded-lg">
              <Poster src={movie.posterUrl} title={movie.title} sizes="4rem" />
            </li>
          ))}
        </ul>
      ) : null}

      <Button onClick={onReset} className="mt-2">
        <RotateCcw aria-hidden="true" />
        Deal another deck
      </Button>
    </div>
  );
}
