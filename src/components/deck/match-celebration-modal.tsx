"use client";

import { ArrowRight, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { MatchDualRings } from "@/components/brand/cinema-vectors";
import type { MatchResult } from "@/features/deck/match-session";

import { Poster } from "../movie/poster";
import { Button } from "../ui/button";

type MatchCelebrationModalProps = {
  match: MatchResult;
  playerOneName: string;
  playerTwoName: string;
  bridgeNodes?: string[];
  onClose: () => void;
};

export function MatchCelebrationModal({
  match,
  playerOneName,
  playerTwoName,
  bridgeNodes = [],
  onClose,
}: MatchCelebrationModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const { movie, matchScore } = match;

  return (
    <div className="fixed inset-0 z-80 grid place-items-center p-4">
      <button
        type="button"
        aria-label="Close match overlay"
        onClick={onClose}
        tabIndex={-1}
        className="absolute inset-0 bg-ink-950/70 backdrop-blur-xs"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-modal-title"
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
      >
        <div className="relative h-44 w-full bg-ink-950">
          {movie.backdropUrl ? (
            <Image
              src={movie.backdropUrl}
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, 28rem"
              className="object-cover opacity-80"
            />
          ) : (
            <Poster
              src={movie.posterUrl}
              title={movie.title}
              sizes="28rem"
              className="opacity-65"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/30 to-transparent" />

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close match"
            className="absolute top-3 right-3 grid size-8 cursor-pointer place-items-center rounded-md bg-white/90 text-ink-950 transition-colors hover:bg-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>

          <div className="absolute inset-x-0 bottom-3 flex items-center justify-between px-5 text-xs font-semibold text-white">
            <span className="rounded-md bg-crimson-500 px-2.5 py-1">{matchScore}% match</span>
            <span>
              {playerOneName} + {playerTwoName}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center px-6 pt-5 pb-6 text-center">
          <MatchDualRings className="h-9" />

          <p className="mt-2 text-xs font-semibold text-crimson-500">It&apos;s a match</p>

          <h2
            id="match-modal-title"
            className="mt-1 text-2xl font-bold tracking-tight text-ink-950"
          >
            {movie.title}
          </h2>

          <p className="mt-1 text-xs text-ink-600">
            {movie.year ?? "TBA"} · {movie.genres.slice(0, 3).join(", ")} · ★{" "}
            {movie.rating.toFixed(1)}
          </p>

          {bridgeNodes.length > 0 ? (
            <p className="mt-2 text-xs font-medium text-crimson-500">
              Graph bridge: {bridgeNodes.slice(0, 3).join(" · ")}
            </p>
          ) : null}

          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-600">{movie.overview}</p>

          <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
            <Link
              href={`/movie/${movie.id}`}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-crimson-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
            >
              Where to watch
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Button variant="outline" onClick={onClose} className="flex-1">
              Keep swiping
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
