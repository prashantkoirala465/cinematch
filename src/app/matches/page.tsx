import { Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import type { PersonMatch } from "@/features/people/types";
import { apiFetch, getAuthenticatedUser, getMyProfile } from "@/lib/api/server";
import { posterUrl } from "@/lib/tmdb/images";

export const metadata: Metadata = {
  title: "Your matches",
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

export default async function MatchesPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent("/matches")}`);
  }

  const profile = await getMyProfile();
  if (!profile) {
    redirect(`/login?next=${encodeURIComponent("/matches")}`);
  }
  if (!profile.onboardingCompleted) {
    redirect("/onboarding");
  }

  const response = await apiFetch("/matches");
  if (!response.ok) {
    throw new Error("Could not load your matches. The matching API may be unavailable.");
  }

  const payload = (await response.json().catch(() => ({}))) as { matches?: PersonMatch[] };
  const matches = payload.matches ?? [];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-950">Your matches</h1>
          <p className="mt-1 text-sm text-ink-600">
            You both swiped right. Start with the films you already agree on.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink-950 transition-colors hover:bg-surface"
        >
          Keep swiping
        </Link>
      </div>

      {matches.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-border bg-white p-10 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-crimson-50 text-crimson-500">
            <Heart className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink-950">No matches yet</h2>
          <p className="mt-1 max-w-sm text-sm text-ink-600">
            Like people whose film shelf you would actually watch. When they like you back, the
            match lands here with the films you share.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-10 items-center rounded-lg bg-crimson-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
          >
            Discover people
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {matches.map((match) => {
            const person = match.person;
            return (
              <li
                key={match.id}
                className="overflow-hidden rounded-2xl border border-border bg-white"
              >
                <div className="flex items-center gap-3 border-b border-border p-4">
                  <div className="size-14 shrink-0 overflow-hidden rounded-full border border-border bg-surface">
                    {person.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- profile photos are preset URLs or the API photo route.
                      <img src={person.photoUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <span className="grid size-full place-items-center text-base font-semibold text-ink-400">
                        {person.displayName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-semibold text-ink-950">
                      {person.displayName}
                      {person.age ? (
                        <span className="font-normal text-ink-600">, {person.age}</span>
                      ) : null}
                    </p>
                    <p className="truncate text-xs text-ink-400">
                      {[person.city, person.occupation].filter(Boolean).join(" · ") || "CineMatch"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-400">
                      Matched {formatDate(match.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="p-4">
                  <p className="text-xs font-semibold tracking-wide text-ink-600 uppercase">
                    {match.sharedMovies.length > 0
                      ? "Films you both liked"
                      : "Films on their shelf"}
                  </p>

                  {(match.sharedMovies.length > 0 ? match.sharedMovies : person.likedMovies)
                    .length > 0 ? (
                    <div className="mt-2 flex gap-1.5">
                      {(match.sharedMovies.length > 0 ? match.sharedMovies : person.likedMovies)
                        .slice(0, 5)
                        .map((movie) => {
                          const src = posterUrl(movie.posterPath);
                          return (
                            <div
                              key={movie.id}
                              title={movie.title}
                              className="h-20 w-14 shrink-0 overflow-hidden rounded-md border border-border bg-ink-950"
                            >
                              {src ? (
                                // eslint-disable-next-line @next/next/no-img-element -- poster strip.
                                <img
                                  src={src}
                                  alt={movie.title}
                                  loading="lazy"
                                  className="size-full object-cover"
                                />
                              ) : null}
                            </div>
                          );
                        })}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-ink-400">No liked films yet.</p>
                  )}

                  {person.bio ? (
                    <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink-600">
                      {person.bio}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
