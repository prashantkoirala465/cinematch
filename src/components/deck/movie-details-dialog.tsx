"use client";

import { ArrowUpRight, Star, X } from "lucide-react";
import Image from "next/image";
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
        className="absolute inset-0 bg-ink-950/60 backdrop-blur-xs"
        tabIndex={-1}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="movie-dialog-title"
        className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-white shadow-2xl"
      >
        <div className="relative h-40 w-full bg-ink-950">
          {movie.backdropUrl ? (
            <Image
              src={movie.backdropUrl}
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, 32rem"
              className="object-cover opacity-80"
            />
          ) : (
            <Poster
              src={movie.posterUrl}
              title={movie.title}
              sizes="32rem"
              className="scale-110 opacity-40 blur-md"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/25 to-transparent" />

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 grid size-8 cursor-pointer place-items-center rounded-md bg-white/90 text-ink-950 transition-colors hover:bg-white"
            aria-label="Close details"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 pb-6">
          <div className="relative -mt-12 flex items-end gap-4">
            <div className="relative h-32 w-22 shrink-0 overflow-hidden rounded-lg border-2 border-white bg-ink-950 shadow-md">
              <Poster src={movie.posterUrl} title={movie.title} sizes="6rem" />
            </div>

            <div className="min-w-0 pb-0.5">
              <h2 id="movie-dialog-title" className="text-xl leading-tight font-bold text-ink-950">
                {movie.title}
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-600">
                <span>{movie.year ?? "TBA"}</span>
                <span>·</span>
                <span>{movie.language}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-ink-950">
                  <Star className="size-3.5 fill-star-500 text-star-500" aria-hidden="true" />
                  {movie.rating.toFixed(1)}
                </span>
              </p>
            </div>
          </div>

          {movie.genres.length > 0 ? (
            <p className="mt-4 text-xs font-medium text-ink-600">{movie.genres.join(" · ")}</p>
          ) : null}

          <p className="mt-3 text-sm leading-relaxed text-ink-800">
            {movie.overview || "No synopsis available for this title yet."}
          </p>

          <p className="mt-3 text-xs text-ink-400">
            {movie.voteCount.toLocaleString("en-US")} TMDB ratings
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              href={`/movie/${movie.id}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-crimson-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
            >
              Cast &amp; streaming
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink-950 transition-colors hover:bg-surface"
            >
              Back to deck
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
