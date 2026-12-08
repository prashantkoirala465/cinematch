"use client";

import { Clapperboard, Star } from "lucide-react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "motion/react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { SwipeStamp } from "@/components/brand/cinema-vectors";
import type { MovieMatchScore } from "@/features/deck/taste";
import type { DeckMovie, SwipeAction } from "@/features/deck/types";
import { cn } from "@/lib/utils";

import { Poster } from "../movie/poster";

type SwipeCardProps = {
  movie: DeckMovie;
  depth: number;
  isTop: boolean;
  exitAction: SwipeAction | null;
  matchScore: MovieMatchScore | null;
  onRequestSwipe: (action: SwipeAction) => void;
  onExitComplete: (action: SwipeAction) => void;
  onOpenDetails: () => void;
};

const SWIPE_DISTANCE = 115;
const SWIPE_VELOCITY = 620;
const EXIT_DISTANCE = 640;

export function SwipeCard({
  movie,
  depth,
  isTop,
  exitAction,
  matchScore,
  onRequestSwipe,
  onExitComplete,
  onOpenDetails,
}: SwipeCardProps) {
  const reduceMotion = useReducedMotion();
  const [showStill, setShowStill] = useState(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-280, 280], [-14, 14]);
  const likeOpacity = useTransform(x, [35, 150], [0, 1]);
  const passOpacity = useTransform(x, [-150, -35], [1, 0]);
  const superlikeOpacity = useTransform(y, [-55, -135], [0, 1]);

  useEffect(() => {
    if (!exitAction) return;

    const horizontal =
      exitAction === "pass" ? -EXIT_DISTANCE : exitAction === "superlike" ? 0 : EXIT_DISTANCE;

    const horizontalControls = animate(x, horizontal, {
      duration: reduceMotion ? 0 : 0.25,
      ease: [0.22, 1, 0.36, 1],
      onComplete: () => onExitComplete(exitAction),
    });

    const verticalControls =
      exitAction === "superlike"
        ? animate(y, -EXIT_DISTANCE * 1.2, {
            duration: reduceMotion ? 0 : 0.28,
            ease: "easeIn",
          })
        : null;

    return () => {
      horizontalControls.stop();
      verticalControls?.stop();
    };
  }, [exitAction, onExitComplete, reduceMotion, x, y]);

  function handleDragEnd(_event: globalThis.MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    const { offset, velocity } = info;

    if (offset.y < -SWIPE_DISTANCE && Math.abs(offset.x) < 100) {
      onRequestSwipe("superlike");
      return;
    }

    if (offset.x > SWIPE_DISTANCE || velocity.x > SWIPE_VELOCITY) {
      onRequestSwipe("like");
      return;
    }

    if (offset.x < -SWIPE_DISTANCE || velocity.x < -SWIPE_VELOCITY) {
      onRequestSwipe("pass");
      return;
    }

    animate(x, 0, { type: "spring", stiffness: 440, damping: 34 });
    animate(y, 0, { type: "spring", stiffness: 440, damping: 34 });
  }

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
        drag={isTop && !exitAction}
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={0.88}
        onDragEnd={handleDragEnd}
        style={{ x, y, rotate }}
        className={cn(
          "relative size-full touch-none overflow-hidden rounded-2xl border border-ink-950/10 bg-ink-950 shadow-[var(--shadow-deck)] select-none",
          isTop ? "cursor-grab active:cursor-grabbing" : "pointer-events-none",
        )}
      >
        {showStill && movie.backdropUrl ? (
          <div className="absolute inset-0 bg-ink-950">
            <Image
              src={movie.backdropUrl}
              alt=""
              fill
              sizes="(max-width: 640px) 90vw, 24rem"
              className="object-cover"
            />
          </div>
        ) : (
          <Poster
            src={movie.posterUrl}
            title={movie.title}
            sizes="(max-width: 640px) 90vw, 24rem"
            priority={depth === 0}
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/45 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-ink-950/60 to-transparent" />

        {depth > 0 ? <div className="absolute inset-0 bg-white/10" /> : null}

        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3.5">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md bg-ink-950/75 px-2 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              <Star className="size-3.5 fill-star-500 text-star-500" aria-hidden="true" />
              {movie.rating.toFixed(1)}
            </span>

            {matchScore ? (
              <span className="rounded-md bg-crimson-500 px-2 py-1 text-xs font-semibold text-white">
                {matchScore.percent}% match
              </span>
            ) : null}
          </div>

          {movie.backdropUrl && isTop ? (
            <button
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => setShowStill((prev) => !prev)}
              aria-label={showStill ? "Show movie poster" : "Peek scene still"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium backdrop-blur-sm transition-colors",
                showStill
                  ? "bg-crimson-500 text-white"
                  : "bg-ink-950/75 text-white/90 hover:bg-ink-950",
              )}
            >
              <Clapperboard className="size-3.5" aria-hidden="true" />
              {showStill ? "Poster" : "Still"}
            </button>
          ) : null}
        </div>

        <div className="absolute inset-x-0 bottom-0 space-y-2 p-5">
          <p className="text-xs font-medium text-white/80">
            {[movie.year ?? "TBA", movie.genres.slice(0, 3).join(", "), movie.language]
              .filter(Boolean)
              .join(" · ")}
          </p>

          <h3 className="text-2xl leading-tight font-bold tracking-tight text-white">
            {movie.title}
          </h3>

          <p className="line-clamp-2 text-sm leading-relaxed text-white/85">{movie.overview}</p>

          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onOpenDetails}
            className="inline-flex cursor-pointer items-center pt-0.5 text-xs font-semibold text-white/95 underline decoration-white/35 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
          >
            More about this film
          </button>
        </div>

        <motion.div
          aria-hidden="true"
          style={{ opacity: isTop ? likeOpacity : 0 }}
          className="pointer-events-none absolute top-14 left-5 -rotate-12"
        >
          <SwipeStamp variant="like" />
        </motion.div>

        <motion.div
          aria-hidden="true"
          style={{ opacity: isTop ? passOpacity : 0 }}
          className="pointer-events-none absolute top-14 right-5 rotate-12"
        >
          <SwipeStamp variant="pass" />
        </motion.div>

        <motion.div
          aria-hidden="true"
          style={{ opacity: isTop ? superlikeOpacity : 0 }}
          className="pointer-events-none absolute inset-x-0 bottom-1/2 flex translate-y-1/2 justify-center"
        >
          <SwipeStamp variant="superlike" />
        </motion.div>
      </motion.div>
    </div>
  );
}
