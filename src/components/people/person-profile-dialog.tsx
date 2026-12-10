"use client";

import { Briefcase, MapPin, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { GENDER_LABELS, type Person } from "@/features/people/types";
import { posterUrl } from "@/lib/tmdb/images";

type PersonProfileDialogProps = {
  person: Person;
  onClose: () => void;
};

export function PersonProfileDialog({ person, onClose }: PersonProfileDialogProps) {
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
        aria-label="Close profile"
        onClick={onClose}
        className="absolute inset-0 bg-ink-950/60 backdrop-blur-xs"
        tabIndex={-1}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="person-profile-title"
        className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-white shadow-2xl"
      >
        <div className="relative h-72 bg-ink-950">
          {person.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- profile photos are preset URLs or the API photo route.
            <img src={person.photoUrl} alt="" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-6xl font-bold text-white/80">
              {person.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-transparent to-transparent" />

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="absolute top-3 right-3 grid size-8 cursor-pointer place-items-center rounded-md bg-white/90 text-ink-950 transition-colors hover:bg-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>

          <div className="absolute inset-x-0 bottom-0 p-5">
            <h2 id="person-profile-title" className="text-2xl font-bold text-white">
              {person.displayName}
              {person.age ? (
                <span className="font-normal text-white/85">, {person.age}</span>
              ) : null}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/85">
              {person.city ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {person.city}
                </span>
              ) : null}
              {person.occupation ? (
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="size-3.5" aria-hidden="true" />
                  {person.occupation}
                </span>
              ) : null}
              {person.gender ? <span>{GENDER_LABELS[person.gender]}</span> : null}
            </p>
          </div>
        </div>

        <div className="space-y-5 p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-md bg-crimson-50 px-2 py-1 text-xs font-semibold text-crimson-600">
              {person.matchScore}% movie match
            </span>
            {person.sharedMovies.length > 0 ? (
              <span className="text-xs text-ink-600">
                {person.sharedMovies.length} film{person.sharedMovies.length === 1 ? "" : "s"} in
                common
              </span>
            ) : null}
          </div>

          {person.languages.length > 0 ? (
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-ink-600 uppercase">
                Languages
              </h3>
              <p className="mt-1 text-sm text-ink-950">{person.languages.join(" · ")}</p>
            </div>
          ) : null}

          {person.bio ? (
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-ink-600 uppercase">About</h3>
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink-800">
                {person.bio}
              </p>
            </div>
          ) : null}

          {person.likedMovies.length > 0 ? (
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-ink-600 uppercase">
                Films they liked
              </h3>
              <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {person.likedMovies.map((movie) => {
                  const src = posterUrl(movie.posterPath);
                  const shared = person.sharedMovies.some((item) => item.id === movie.id);
                  return (
                    <li key={movie.id}>
                      <div className="relative aspect-[2/3] overflow-hidden rounded-md border border-border bg-ink-950">
                        {src ? (
                          // eslint-disable-next-line @next/next/no-img-element -- poster grid inside a dialog.
                          <img
                            src={src}
                            alt={movie.title}
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : null}
                        {shared ? (
                          <span className="absolute top-1 left-1 rounded bg-crimson-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Both
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 truncate text-xs font-medium text-ink-950">
                        {movie.title}
                      </p>
                      <p className="text-[11px] text-ink-400">{movie.year ?? "TBA"}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
