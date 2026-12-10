"use client";

import { Heart, RefreshCw, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { EmptyDeckIllustration } from "@/components/brand/cinema-vectors";
import type { MyProfile, Person, PersonMatch, SwipeAction } from "@/features/people/types";

import { Button } from "../ui/button";
import { PersonCard } from "./person-card";
import { PersonMatchModal } from "./person-match-modal";
import { PersonProfileDialog } from "./person-profile-dialog";

const UNDO_LIMIT = 3;

type PeopleDeckProps = {
  people: Person[];
  profile: MyProfile;
  recentMatches: PersonMatch[];
};

export function PeopleDeck({ people, profile, recentMatches }: PeopleDeckProps) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState<SwipeAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [undoStack, setUndoStack] = useState<Person[]>([]);
  const [undosLeft, setUndosLeft] = useState(UNDO_LIMIT);
  const [match, setMatch] = useState<PersonMatch | null>(null);
  const [details, setDetails] = useState<Person | null>(null);
  const [error, setError] = useState<string | null>(null);

  const current = people[index] ?? null;
  const currentRef = useRef<Person | null>(null);
  const visible = people.slice(index, index + 3);
  const canUndo = undosLeft > 0 && undoStack.length > 0;

  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  const requestSwipe = useCallback((action: SwipeAction) => {
    setError(null);
    setPending((previous) => previous ?? action);
  }, []);

  const completeSwipe = useCallback((action: SwipeAction) => {
    const person = currentRef.current;
    if (!person) return;

    setPending(null);
    setIndex((value) => value + 1);
    setUndoStack((stack) => [...stack, person]);
    setBusy(true);

    void fetch(`/api/people/${person.userId}/swipe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as {
          matched?: boolean;
          match?: PersonMatch;
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error ?? "Could not save that swipe.");
        }
        if (payload.matched && payload.match) {
          setMatch(payload.match);
        }
      })
      .catch((cause: unknown) => {
        setIndex((value) => Math.max(0, value - 1));
        setUndoStack((stack) => stack.slice(0, -1));
        setError(cause instanceof Error ? cause.message : "Could not save that swipe.");
      })
      .finally(() => setBusy(false));
  }, []);

  const undo = useCallback(() => {
    if (!canUndo || busy) return;

    const last = undoStack[undoStack.length - 1];
    if (!last) return;

    setError(null);
    setBusy(true);

    void fetch(`/api/people/${last.userId}/swipe`, { method: "DELETE" })
      .then(async (response) => {
        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error ?? "Could not undo that swipe.");
        }

        setIndex((value) => Math.max(0, value - 1));
        setUndoStack((stack) => stack.slice(0, -1));
        setUndosLeft((value) => value - 1);
        setMatch((currentMatch) =>
          currentMatch?.person.userId === last.userId ? null : currentMatch,
        );
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Could not undo that swipe.");
      })
      .finally(() => setBusy(false));
  }, [busy, canUndo, undoStack]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (details || match) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        requestSwipe("pass");
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        requestSwipe("like");
      } else if (event.key === "z" || event.key === "Z") {
        event.preventDefault();
        undo();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [details, match, requestSwipe, undo]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-950">Discover</h1>
          <p className="mt-1 text-sm text-ink-600">
            People who love films as much as you do. Swipe right on someone you would watch with.
          </p>
        </div>

        <Link
          href="/matches"
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-white px-3 py-1.5 text-xs font-medium text-ink-950 transition-colors hover:bg-surface"
        >
          <Heart className="size-3.5 text-crimson-500" aria-hidden="true" />
          {recentMatches.length} match{recentMatches.length === 1 ? "" : "es"}
        </Link>
      </div>

      {error ? (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-crimson-50 px-3 py-2 text-xs text-crimson-600"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <section aria-label="People deck" className="flex flex-col items-center">
          <div className="relative h-[clamp(26rem,64vh,38rem)] w-full max-w-[24rem]">
            {current ? (
              visible.map((person, depth) => (
                <PersonCard
                  key={person.userId}
                  person={person}
                  depth={depth}
                  isTop={depth === 0}
                  exitAction={depth === 0 ? pending : null}
                  onRequestSwipe={requestSwipe}
                  onExitComplete={completeSwipe}
                  onOpenProfile={() => setDetails(person)}
                />
              ))
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-white p-6 text-center">
                <EmptyDeckIllustration className="h-20" />
                <div>
                  <h2 className="text-lg font-bold text-ink-950">You have seen everyone for now</h2>
                  <p className="mt-1 max-w-xs text-sm text-ink-600">
                    New people join as they finish their profile. Refresh in a moment, or check the
                    matches you already made.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="outline" onClick={() => router.refresh()}>
                    <RefreshCw aria-hidden="true" />
                    Refresh
                  </Button>
                  <Link
                    href="/matches"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-crimson-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
                  >
                    <Heart className="size-4" aria-hidden="true" />
                    See matches
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={undo}
              disabled={!canUndo || busy || Boolean(pending)}
              aria-label={`Undo last swipe, ${undosLeft} remaining`}
              title="Undo (Z)"
              className="size-11"
            >
              <RotateCcw className="size-4.5" aria-hidden="true" />
            </Button>

            <Button
              variant="outline"
              size="icon"
              onClick={() => requestSwipe("pass")}
              disabled={!current || busy || Boolean(pending)}
              aria-label="Pass"
              title="Pass (←)"
              className="size-14 text-ink-950 hover:border-ink-950 hover:bg-ink-950 hover:text-white"
            >
              <X className="size-6" aria-hidden="true" />
            </Button>

            <Button
              variant="primary"
              size="icon"
              onClick={() => requestSwipe("like")}
              disabled={!current || busy || Boolean(pending)}
              aria-label="Like"
              title="Like (→)"
              className="size-14"
            >
              <Heart className="size-6 fill-current" aria-hidden="true" />
            </Button>
          </div>

          <p className="mt-3 hidden text-center text-xs text-ink-400 sm:block">
            ← Pass · → Like · Z Undo · Tap Profile for the full card
          </p>
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-border bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="size-12 shrink-0 overflow-hidden rounded-full border border-border bg-surface">
                {profile.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- profile photos are preset URLs or the API photo route.
                  <img src={profile.photoUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="grid size-full place-items-center text-sm font-semibold text-ink-400">
                    {profile.displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-950">
                  {profile.displayName}
                  {profile.age ? (
                    <span className="font-normal text-ink-600">, {profile.age}</span>
                  ) : null}
                </p>
                <p className="truncate text-xs text-ink-400">
                  {[profile.city, profile.occupation].filter(Boolean).join(" · ") || "Your profile"}
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-ink-600">
              Your card shows {profile.likedMovieCount} liked film
              {profile.likedMovieCount === 1 ? "" : "s"} and the languages you speak.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-950">Recent matches</h2>
              <Link
                href="/matches"
                className="text-xs font-medium text-crimson-500 hover:text-crimson-600"
              >
                All
              </Link>
            </div>

            {recentMatches.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {recentMatches.slice(0, 3).map((item) => (
                  <li key={item.id} className="flex items-center gap-2.5">
                    <div className="size-9 shrink-0 overflow-hidden rounded-full border border-border bg-surface">
                      {item.person.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- match avatar.
                        <img src={item.person.photoUrl} alt="" className="size-full object-cover" />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink-950">
                        {item.person.displayName}
                      </p>
                      <p className="truncate text-[11px] text-ink-400">
                        {item.sharedMovies.length > 0
                          ? `${item.sharedMovies.length} film${item.sharedMovies.length === 1 ? "" : "s"} in common`
                          : "Say hello"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-ink-400">
                No matches yet. When someone you like likes you back, they appear here.
              </p>
            )}
          </div>

          <div className="rounded-xl bg-surface p-4">
            <h2 className="text-sm font-semibold text-ink-950">How matching works</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
              A match needs both people to swipe right. The percentage on each card comes from the
              films you have liked and the genres you share.
            </p>
          </div>
        </aside>
      </div>

      {match ? <PersonMatchModal match={match} onClose={() => setMatch(null)} /> : null}
      {details ? <PersonProfileDialog person={details} onClose={() => setDetails(null)} /> : null}
    </div>
  );
}
