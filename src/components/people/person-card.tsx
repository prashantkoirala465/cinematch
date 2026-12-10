"use client";

import { Info } from "lucide-react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "motion/react";
import { useEffect } from "react";

import type { Person, SwipeAction } from "@/features/people/types";
import { posterUrl } from "@/lib/tmdb/images";
import { cn } from "@/lib/utils";

type PersonCardProps = {
  person: Person;
  depth: number;
  isTop: boolean;
  exitAction: SwipeAction | null;
  onRequestSwipe: (action: SwipeAction) => void;
  onExitComplete: (action: SwipeAction) => void;
  onOpenProfile: () => void;
};

const SWIPE_DISTANCE = 110;
const SWIPE_VELOCITY = 600;
const EXIT_DISTANCE = 640;

export function PersonCard({
  person,
  depth,
  isTop,
  exitAction,
  onRequestSwipe,
  onExitComplete,
  onOpenProfile,
}: PersonCardProps) {
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-280, 280], [-12, 12]);
  const likeOpacity = useTransform(x, [35, 150], [0, 1]);
  const passOpacity = useTransform(x, [-150, -35], [1, 0]);

  useEffect(() => {
    if (!exitAction) return;

    const destination = exitAction === "pass" ? -EXIT_DISTANCE : EXIT_DISTANCE;
    const controls = animate(x, destination, {
      duration: reduceMotion ? 0 : 0.25,
      ease: [0.22, 1, 0.36, 1],
      onComplete: () => onExitComplete(exitAction),
    });

    return () => controls.stop();
  }, [exitAction, onExitComplete, reduceMotion, x]);

  function handleDragEnd(_event: globalThis.MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_VELOCITY) {
      onRequestSwipe("like");
      return;
    }
    if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY) {
      onRequestSwipe("pass");
      return;
    }

    animate(x, 0, { type: "spring", stiffness: 440, damping: 34 });
  }

  const shelf =
    person.sharedMovies.length > 0 ? person.sharedMovies : person.likedMovies.slice(0, 4);

  return (
    <div
      inert={!isTop}
      aria-hidden={!isTop}
      className="absolute inset-0 transition-transform duration-300 ease-out will-change-transform"
      style={{
        zIndex: 40 - depth,
        transform: `translateY(${depth * 8}px) scale(${1 - depth * 0.035})`,
      }}
    >
      <motion.div
        drag={isTop && !exitAction ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.9}
        onDragEnd={handleDragEnd}
        style={{ x, rotate }}
        className={cn(
          "relative size-full touch-none overflow-hidden rounded-2xl border border-ink-950/10 bg-ink-950 shadow-[var(--shadow-deck)] select-none",
          isTop ? "cursor-grab active:cursor-grabbing" : "pointer-events-none",
        )}
      >
        {person.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- profile photos are preset URLs or the API photo route.
          <img
            src={person.photoUrl}
            alt=""
            draggable={false}
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-crimson-500 via-ink-800 to-ink-950">
            <span className="text-6xl font-bold text-white/80">
              {person.displayName.slice(0, 1).toUpperCase()}
            </span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/40 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink-950/55 to-transparent" />

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3.5">
          <span className="rounded-md bg-crimson-500 px-2 py-1 text-xs font-semibold text-white">
            {person.matchScore}% movie match
          </span>

          {isTop ? (
            <button
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onOpenProfile}
              aria-label={`View ${person.displayName}'s full profile`}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-ink-950/70 px-2 py-1 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-ink-950"
            >
              <Info className="size-3.5" aria-hidden="true" />
              Profile
            </button>
          ) : null}
        </div>

        <div className="absolute inset-x-0 bottom-0 space-y-2.5 p-5">
          <h2 className="text-2xl leading-tight font-bold tracking-tight text-white">
            {person.displayName}
            {person.age ? <span className="font-normal text-white/85">, {person.age}</span> : null}
          </h2>

          <p className="text-xs font-medium text-white/85">
            {[person.city, person.occupation].filter(Boolean).join(" · ") || "Somewhere nearby"}
          </p>

          {person.languages.length > 0 ? (
            <p className="text-xs text-white/70">{person.languages.join(" · ")}</p>
          ) : null}

          {person.bio ? (
            <p className="line-clamp-2 text-sm leading-relaxed text-white/85">{person.bio}</p>
          ) : null}

          {shelf.length > 0 ? (
            <div className="pt-0.5">
              <p className="text-[11px] font-semibold tracking-wide text-white/70 uppercase">
                {person.sharedMovies.length > 0 ? "You both liked" : "Loves"}
              </p>
              <div className="mt-1.5 flex gap-1.5">
                {shelf.map((movie) => {
                  const src = posterUrl(movie.posterPath);
                  return (
                    <div
                      key={movie.id}
                      title={movie.title}
                      className="h-14 w-10 shrink-0 overflow-hidden rounded border border-white/15 bg-ink-950/60"
                    >
                      {src ? (
                        // eslint-disable-next-line @next/next/no-img-element -- tiny poster strip inside a card.
                        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
                      ) : null}
                    </div>
                  );
                })}
                {person.likedMovies.length > shelf.length ? (
                  <span className="grid h-14 w-10 shrink-0 place-items-center rounded border border-white/15 text-xs font-semibold text-white/80">
                    +{person.likedMovies.length - shelf.length}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <motion.span
          aria-hidden="true"
          style={{ opacity: isTop ? likeOpacity : 0 }}
          className="absolute top-16 left-5 -rotate-12 rounded-lg border-[3px] border-white px-3 py-1 text-xl font-black tracking-wide text-white"
        >
          LIKE
        </motion.span>

        <motion.span
          aria-hidden="true"
          style={{ opacity: isTop ? passOpacity : 0 }}
          className="absolute top-16 right-5 rotate-12 rounded-lg border-[3px] border-white px-3 py-1 text-xl font-black tracking-wide text-white"
        >
          NOPE
        </motion.span>
      </motion.div>
    </div>
  );
}
