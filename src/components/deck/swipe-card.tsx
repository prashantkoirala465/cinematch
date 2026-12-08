"use client";

import { Star } from "lucide-react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "motion/react";
import { useEffect } from "react";

import type { DeckMovie, SwipeAction } from "@/features/deck/types";
import { cn } from "@/lib/utils";

import { Poster } from "../movie/poster";

type SwipeCardProps = {
  movie: DeckMovie;
  depth: number;
  isTop: boolean;
  exitAction: SwipeAction | null;
  onRequestSwipe: (action: SwipeAction) => void;
  onExitComplete: (action: SwipeAction) => void;
  onOpenDetails: () => void;
};

const SWIPE_DISTANCE = 120;
const SWIPE_VELOCITY = 650;
const EXIT_DISTANCE = 640;

export function SwipeCard({
  movie,
  depth,
  isTop,
  exitAction,
  onRequestSwipe,
  onExitComplete,
  onOpenDetails,
}: SwipeCardProps) {
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-280, 280], [-16, 16]);
  const likeOpacity = useTransform(x, [40, 170], [0, 1]);
  const passOpacity = useTransform(x, [-170, -40], [1, 0]);
  const superlikeOpacity = useTransform(y, [-60, -140], [0, 1]);

  useEffect(() => {
    if (!exitAction) return;

    const horizontal =
      exitAction === "pass" ? -EXIT_DISTANCE : exitAction === "superlike" ? 0 : EXIT_DISTANCE;

    const horizontalControls = animate(x, horizontal, {
      duration: reduceMotion ? 0 : 0.26,
      ease: [0.22, 1, 0.36, 1],
      onComplete: () => onExitComplete(exitAction),
    });

    const verticalControls =
      exitAction === "superlike"
        ? animate(y, -EXIT_DISTANCE * 1.2, {
            duration: reduceMotion ? 0 : 0.3,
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

    animate(x, 0, { type: "spring", stiffness: 420, damping: 34 });
    animate(y, 0, { type: "spring", stiffness: 420, damping: 34 });
  }

  return (
    <div
      inert={!isTop}
      aria-hidden={!isTop}
      className="absolute inset-0 transition-transform duration-300 ease-out will-change-transform"
      style={{
        zIndex: 40 - depth,
        transform: `translateY(${depth * 10}px) scale(${1 - depth * 0.04})`,
      }}
    >
      <motion.div
        drag={isTop && !exitAction}
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={0.9}
        onDragEnd={handleDragEnd}
        style={{ x, y, rotate }}
        className={cn(
          "relative size-full touch-none overflow-hidden rounded-[28px] border border-white/10 bg-ink-900 shadow-[var(--shadow-card)] select-none",
          isTop ? "cursor-grab active:cursor-grabbing" : "pointer-events-none",
        )}
      >
        <Poster
          src={movie.posterUrl}
          title={movie.title}
          sizes="(max-width: 640px) 90vw, 26rem"
          priority={depth === 0}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/45 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-ink-950/70 to-transparent" />

        {depth > 0 ? <div className="absolute inset-0 bg-ink-950/40" /> : null}

        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-400/25 bg-ink-950/60 px-2.5 py-1 text-xs font-medium text-ember-400 backdrop-blur-sm">
            <Star className="size-3.5 fill-current" aria-hidden="true" />
            {movie.rating.toFixed(1)}
          </span>
          <span className="rounded-full bg-ink-950/60 px-2.5 py-1 text-[11px] tracking-widest text-mist-300 uppercase backdrop-blur-sm">
            {movie.language}
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 space-y-2.5 p-5">
          <div className="flex flex-wrap gap-1.5">
            {movie.genres.slice(0, 3).map((genre) => (
              <span
                key={genre}
                className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-white/80 backdrop-blur-sm"
              >
                {genre}
              </span>
            ))}
          </div>

          <h3 className="font-display text-[2rem] leading-[1.02] tracking-tight text-white">
            {movie.title}
          </h3>

          <p className="text-xs text-mist-400">
            {movie.year ?? "TBA"} · {movie.voteCount.toLocaleString("en-US")} ratings
          </p>

          <p className="line-clamp-2 text-sm leading-relaxed text-mist-300">{movie.overview}</p>

          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onOpenDetails}
            className="rounded-full text-xs font-medium text-mist-200 underline decoration-white/25 underline-offset-4 transition-colors hover:text-ember-400"
          >
            More about this film
          </button>
        </div>

        <motion.div
          aria-hidden="true"
          style={{ opacity: isTop ? likeOpacity : 0 }}
          className="pointer-events-none absolute top-16 left-6 -rotate-12 rounded-lg border-4 border-ember-400 px-3 py-1 text-xl font-black tracking-widest text-ember-400 uppercase"
        >
          Like
        </motion.div>

        <motion.div
          aria-hidden="true"
          style={{ opacity: isTop ? passOpacity : 0 }}
          className="pointer-events-none absolute top-16 right-6 rotate-12 rounded-lg border-4 border-mist-300 px-3 py-1 text-xl font-black tracking-widest text-mist-300 uppercase"
        >
          Pass
        </motion.div>

        <motion.div
          aria-hidden="true"
          style={{ opacity: isTop ? superlikeOpacity : 0 }}
          className="pointer-events-none absolute inset-x-8 bottom-1/2 translate-y-1/2 rounded-lg border-4 border-rose-400 px-3 py-1 text-center text-xl font-black tracking-widest text-rose-400 uppercase"
        >
          Must watch
        </motion.div>
      </motion.div>
    </div>
  );
}
