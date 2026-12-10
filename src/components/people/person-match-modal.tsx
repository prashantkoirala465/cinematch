"use client";

import { Heart, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import type { PersonMatch } from "@/features/people/types";
import { posterUrl } from "@/lib/tmdb/images";

import { Button } from "../ui/button";

type PersonMatchModalProps = {
  match: PersonMatch;
  onClose: () => void;
};

export function PersonMatchModal({ match, onClose }: PersonMatchModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const person = match.person;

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
        aria-label="Close match"
        onClick={onClose}
        className="absolute inset-0 bg-ink-950/70 backdrop-blur-xs"
        tabIndex={-1}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="person-match-title"
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close match"
          className="absolute top-3 right-3 z-10 grid size-8 cursor-pointer place-items-center rounded-md bg-white/90 text-ink-950 transition-colors hover:bg-white"
        >
          <X className="size-4" aria-hidden="true" />
        </button>

        <div className="relative h-64 bg-ink-950">
          {person.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- profile photos are preset URLs or the API photo route.
            <img src={person.photoUrl} alt="" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-5xl font-bold text-white/80">
              {person.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-transparent to-transparent" />
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-crimson-500 px-2 py-1 text-xs font-semibold text-white">
            <Heart className="size-3.5 fill-current" aria-hidden="true" />
            It&apos;s a match
          </span>
        </div>

        <div className="p-5 text-center">
          <h2 id="person-match-title" className="text-xl font-bold text-ink-950">
            You and {person.displayName} liked each other
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            {match.sharedMovies.length > 0
              ? `You already agree on ${match.sharedMovies.length} film${match.sharedMovies.length === 1 ? "" : "s"}.`
              : "Start with the films on each other's shelf."}
          </p>

          {match.sharedMovies.length > 0 ? (
            <div className="mt-4 flex justify-center gap-1.5">
              {match.sharedMovies.slice(0, 4).map((movie) => {
                const src = posterUrl(movie.posterPath);
                return (
                  <div
                    key={movie.id}
                    title={movie.title}
                    className="h-20 w-14 overflow-hidden rounded-md border border-border bg-ink-950"
                  >
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element -- small poster strip.
                      <img src={src} alt={movie.title} className="size-full object-cover" />
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="mt-5 flex flex-col gap-2">
            <Link
              href="/matches"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-crimson-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
            >
              See your matches
            </Link>
            <Button variant="outline" onClick={onClose}>
              Keep swiping
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
