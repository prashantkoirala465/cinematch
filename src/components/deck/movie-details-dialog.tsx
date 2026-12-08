"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import type { DeckMovie } from "@/features/deck/types";

import { Poster } from "../movie/poster";

type MovieDetailsDialogProps = {
  movie: DeckMovie;
  onClose: () => void;
};

export function MovieDetailsDialog({ movie, onClose }: MovieDetailsDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-70 grid place-items-center p-4">
      <button
        type="button"
        aria-label="Close details"
        onClick={onClose}
        className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
        tabIndex={-1}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="movie-dialog-title"
        className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-mist-100/10 bg-ink-900 p-6 shadow-[var(--shadow-card)]"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-mist-400 transition-colors hover:bg-mist-100/10 hover:text-mist-100"
          aria-label="Close details"
        >
          <X className="size-4.5" aria-hidden="true" />
        </button>

        <div className="flex gap-4 pr-8">
          <div className="relative h-36 w-24 shrink-0 overflow-hidden rounded-xl bg-ink-800">
            <Poster src={movie.posterUrl} title={movie.title} sizes="6rem" />
          </div>

          <div className="min-w-0">
            <h2 id="movie-dialog-title" className="font-display text-2xl leading-tight">
              {movie.title}
            </h2>
            <p className="mt-1 text-xs text-mist-400">
              {movie.year ?? "TBA"} · {movie.language} · {movie.rating.toFixed(1)}/10
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {movie.genres.map((genre) => (
                <span
                  key={genre}
                  className="rounded-full border border-mist-100/10 px-2.5 py-1 text-[11px] text-mist-300"
                >
                  {genre}
                </span>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-mist-300">
          {movie.overview || "No synopsis available for this title yet."}
        </p>

        <p className="mt-4 text-xs text-mist-500">
          Based on {movie.voteCount.toLocaleString("en-US")} TMDB ratings.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href={`/movie/${movie.id}`}
            className="inline-flex h-10 items-center rounded-full bg-ember-500 px-5 text-sm font-medium text-ink-950 transition-colors hover:bg-ember-400"
          >
            Full details
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-full border border-mist-100/15 px-5 text-sm text-mist-200 transition-colors hover:bg-mist-100/5"
          >
            Back to swiping
          </button>
        </div>
      </div>
    </div>
  );
}
