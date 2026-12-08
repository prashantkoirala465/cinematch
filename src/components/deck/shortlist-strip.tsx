"use client";

import type { DeckMovie } from "@/features/deck/types";

import { Poster } from "../movie/poster";

type ShortlistStripProps = {
  movies: DeckMovie[];
  onSelect: (movie: DeckMovie) => void;
};

export function ShortlistStrip({ movies, onSelect }: ShortlistStripProps) {
  if (movies.length === 0) {
    return (
      <p className="text-center text-xs text-mist-500">
        Films you like collect here while you swipe.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-center text-[11px] tracking-[0.18em] text-mist-500 uppercase">
        Shortlist · {movies.length}
      </p>
      <ul className="flex justify-center gap-2 overflow-x-auto pb-1" aria-label="Your shortlist">
        {movies.slice(0, 7).map((movie) => (
          <li key={movie.id}>
            <button
              type="button"
              onClick={() => onSelect(movie)}
              title={movie.title}
              className="group relative h-16 w-11 overflow-hidden rounded-md ring-1 ring-white/10 transition-transform hover:-translate-y-1 focus-visible:-translate-y-1"
            >
              <Poster src={movie.posterUrl} title={movie.title} sizes="3rem" />
              <span className="sr-only">{movie.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
