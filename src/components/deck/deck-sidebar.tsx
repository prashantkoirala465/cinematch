"use client";

import { Dices } from "lucide-react";
import { useState } from "react";

import type { MovieMatchScore, TasteProfile } from "@/features/deck/taste";
import type { DeckMovie } from "@/features/deck/types";
import { cn } from "@/lib/utils";

import { Poster } from "../movie/poster";
import { MatchPanel } from "./match-panel";

export type SidebarTab = "shortlist" | "match" | "taste";

const EMPTY_TAB_LABELS: Record<SidebarTab, string> = {
  shortlist: "Shortlist",
  match: "Match",
  taste: "Taste",
};

type DeckSidebarProps = {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  shortlist: DeckMovie[];
  upcoming: DeckMovie[];
  taste: TasteProfile;
  currentMatch: MovieMatchScore | null;
  activeGenreSlug?: string;
  activeLane?: string;
  onSelectMovie: (movie: DeckMovie) => void;
};

export function DeckSidebar({
  activeTab,
  onTabChange,
  shortlist,
  upcoming,
  taste,
  currentMatch,
  activeGenreSlug,
  activeLane,
  onSelectMovie,
}: DeckSidebarProps) {
  const [pickedId, setPickedId] = useState<number | null>(null);

  function pickWinner(pool: DeckMovie[]) {
    if (pool.length === 0) return;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (chosen) {
      setPickedId(chosen.id);
      onSelectMovie(chosen);
    }
  }

  return (
    <aside className="flex flex-col border-t border-border bg-white lg:border-t-0 lg:border-l">
      <div
        role="tablist"
        aria-label="Deck panels"
        className="grid grid-cols-3 border-b border-border"
      >
        <TabButton
          selected={activeTab === "shortlist"}
          onClick={() => onTabChange("shortlist")}
          label={`${EMPTY_TAB_LABELS.shortlist} · ${shortlist.length}`}
        />
        <TabButton
          selected={activeTab === "match"}
          onClick={() => onTabChange("match")}
          label={EMPTY_TAB_LABELS.match}
        />
        <TabButton
          selected={activeTab === "taste"}
          onClick={() => onTabChange("taste")}
          label={EMPTY_TAB_LABELS.taste}
        />
      </div>

      <div className="flex-1 p-5">
        {activeTab === "shortlist" ? (
          <div className="space-y-6">
            {shortlist.length > 0 ? (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-ink-950">Saved for tonight</h2>
                  {shortlist.length >= 2 ? (
                    <button
                      type="button"
                      onClick={() => pickWinner(shortlist)}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-crimson-500 hover:text-crimson-600"
                    >
                      <Dices className="size-3.5" aria-hidden="true" />
                      Pick one
                    </button>
                  ) : null}
                </div>

                <ul className="divide-y divide-border" aria-label="Your shortlist">
                  {shortlist.slice(0, 8).map((movie) => (
                    <li key={movie.id}>
                      <button
                        type="button"
                        onClick={() => onSelectMovie(movie)}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-3 py-2.5 text-left transition-colors hover:bg-surface/60",
                          pickedId === movie.id && "bg-crimson-50",
                        )}
                      >
                        <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-ink-950">
                          <Poster src={movie.posterUrl} title={movie.title} sizes="2.5rem" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink-950">
                            {movie.title}
                          </p>
                          <p className="text-xs text-ink-400">
                            {movie.year ?? "TBA"} · ★ {movie.rating.toFixed(1)}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Swipe right on films you want to watch. Your picks are saved to your account and
                appear here.
              </p>
            )}

            {upcoming.length > 0 ? (
              <div className="border-t border-border pt-5">
                <h2 className="mb-3 text-sm font-semibold text-ink-950">Up next in deck</h2>
                <ul className="divide-y divide-border">
                  {upcoming.map((movie) => (
                    <li key={movie.id}>
                      <button
                        type="button"
                        onClick={() => onSelectMovie(movie)}
                        className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left transition-colors hover:bg-surface/60"
                      >
                        <div className="relative h-13 w-9 shrink-0 overflow-hidden rounded-md bg-ink-950">
                          <Poster src={movie.posterUrl} title={movie.title} sizes="2.5rem" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink-950">{movie.title}</p>
                          <p className="truncate text-xs text-ink-400">
                            {movie.year ?? "TBA"} · {movie.genres.slice(0, 2).join(", ")}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {activeTab === "match" ? (
          <MatchPanel activeGenreSlug={activeGenreSlug} activeLane={activeLane} />
        ) : null}

        {activeTab === "taste" ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-ink-950">Taste profile</h2>
              <p className="mt-1 text-xs text-ink-600">
                {taste.likesCount > 0
                  ? `${taste.likesCount} film${taste.likesCount === 1 ? "" : "s"} liked${taste.preferredEra ? ` · ${taste.preferredEra}` : ""}${taste.averageLikedRating ? ` · avg ★ ${taste.averageLikedRating}` : ""}`
                  : "Like a film to see your genre breakdown and card match scores."}
              </p>
            </div>

            {currentMatch ? (
              <div className="border-y border-border py-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-ink-600">Current card</span>
                  <span className="text-sm font-bold text-crimson-500">
                    {currentMatch.percent}% match
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-ink-600">{currentMatch.reason}</p>
              </div>
            ) : null}

            {taste.topGenres.length > 0 ? (
              <ul className="space-y-3">
                {taste.topGenres.map((item) => (
                  <li key={item.genre} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink-950">{item.genre}</span>
                      <span className="text-ink-400">{item.score}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-crimson-500 transition-all duration-300"
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}

function TabButton({
  selected,
  onClick,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        "relative cursor-pointer py-3 text-xs font-semibold transition-colors",
        selected
          ? "text-ink-950 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-crimson-500"
          : "text-ink-600 hover:text-ink-950",
      )}
    >
      {label}
    </button>
  );
}
