"use client";

import { Check, Copy, Dices, Link2, Loader2, LogIn, Plus, Sparkles, UserCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import type { MatchResult } from "@/features/deck/match-session";
import type { MovieMatchScore, TasteProfile } from "@/features/deck/taste";
import type { DeckMovie } from "@/features/deck/types";
import { cn } from "@/lib/utils";

import { Poster } from "../movie/poster";
import { Button } from "../ui/button";

export type SidebarTab = "shortlist" | "duo" | "taste";

type DeckSidebarProps = {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  shortlist: DeckMovie[];
  upcoming: DeckMovie[];
  taste: TasteProfile;
  currentMatch: MovieMatchScore | null;
  duoPhase: "p1" | "p2";
  playerOneName: string;
  playerTwoName: string;
  onPlayerOneNameChange: (name: string) => void;
  onPlayerTwoNameChange: (name: string) => void;
  playerOneLikesCount: number;
  duoMatches: MatchResult[];
  onHandOffToPartner: () => void;
  onCopyMatchLink: () => Promise<boolean>;
  isLinkedSession: boolean;
  isAuthenticated: boolean;
  isSupabaseConfigured: boolean;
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
  duoPhase,
  playerOneName,
  playerTwoName,
  onPlayerOneNameChange,
  onPlayerTwoNameChange,
  playerOneLikesCount,
  duoMatches,
  onHandOffToPartner,
  onCopyMatchLink,
  isLinkedSession,
  isAuthenticated,
  isSupabaseConfigured,
  activeGenreSlug,
  activeLane,
  onSelectMovie,
}: DeckSidebarProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);

  async function handleCopy() {
    const ok = await onCopyMatchLink();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  }

  function pickWinner(pool: DeckMovie[]) {
    if (pool.length === 0) return;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (chosen) {
      setPickedId(chosen.id);
      onSelectMovie(chosen);
    }
  }

  async function handleCreateRoom() {
    setRoomError(null);
    setRoomLoading(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          genreSlug: activeGenreSlug,
          lane: activeLane ?? "popular",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create room.");
      router.push(`/rooms/${data.code}`);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : "Could not create room.");
      setRoomLoading(false);
    }
  }

  async function handleJoinRoom(event: FormEvent) {
    event.preventDefault();
    const code = roomCodeInput.trim().toUpperCase();
    if (!code) return;
    setRoomError(null);
    setRoomLoading(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/join`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to join room.");
      router.push(`/rooms/${data.code}`);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : "Could not join room.");
      setRoomLoading(false);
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
          label={`Shortlist · ${shortlist.length}`}
        />
        <TabButton
          selected={activeTab === "duo"}
          onClick={() => onTabChange("duo")}
          label={duoMatches.length > 0 ? `Matches · ${duoMatches.length}` : "Duo Match"}
        />
        <TabButton
          selected={activeTab === "taste"}
          onClick={() => onTabChange("taste")}
          label="Taste"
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
                Swipe right on films you want to watch. Your picks appear here.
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

        {activeTab === "duo" ? (
          <div className="space-y-5">
            {isSupabaseConfigured && !isAuthenticated ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-ink-950">Sign in to match live</h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-600">
                    Two-player rooms require an account so both players&apos; swipes sync in real
                    time and feed the Postgres pgRouting taste graph.
                  </p>
                </div>

                <Link
                  href="/login?next=/?mode=duo"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-crimson-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
                >
                  <LogIn className="size-4" aria-hidden="true" />
                  Sign in for Duo Match
                </Link>
              </div>
            ) : (
              <>
                {isAuthenticated ? (
                  <div className="space-y-3 border-b border-border pb-5">
                    <div>
                      <h2 className="text-sm font-semibold text-ink-950">
                        Live pgRouting Match Room
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-ink-600">
                        Host a room and share the code so both players swipe in real time using the
                        Postgres taste graph.
                      </p>
                    </div>

                    <Button
                      variant="primary"
                      size="md"
                      disabled={roomLoading}
                      onClick={handleCreateRoom}
                      className="w-full"
                    >
                      {roomLoading ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Plus aria-hidden="true" />
                      )}
                      Create match room
                    </Button>

                    <form onSubmit={handleJoinRoom} className="flex gap-2">
                      <input
                        type="text"
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder="Room code (e.g. 4K92AB)"
                        maxLength={8}
                        className="h-9 min-w-0 flex-1 rounded-md border border-border bg-white px-2.5 text-xs font-semibold tracking-wider text-ink-950 uppercase outline-none focus:border-crimson-500"
                      />
                      <Button type="submit" variant="outline" size="sm" disabled={roomLoading}>
                        Join
                      </Button>
                    </form>

                    {roomError ? <p className="text-xs text-crimson-600">{roomError}</p> : null}
                  </div>
                ) : (
                  <div className="border-b border-border pb-4">
                    <Link
                      href="/login?next=/?mode=duo"
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink-950 transition-colors hover:bg-surface"
                    >
                      <LogIn className="size-3.5 text-crimson-500" aria-hidden="true" />
                      Sign in for live pgRouting rooms
                    </Link>
                  </div>
                )}

                {!isSupabaseConfigured ? (
                  <>
                    <div>
                      <h2 className="text-sm font-semibold text-ink-950">
                        {duoPhase === "p1"
                          ? `${playerOneName}'s turn`
                          : `${playerTwoName}'s turn — swipe to match`}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-ink-600">
                        {duoPhase === "p1"
                          ? `Swipe right on films you'd watch (${playerOneLikesCount} liked), then pass the device or share a link.`
                          : `${playerOneName} liked ${playerOneLikesCount} film${playerOneLikesCount === 1 ? "" : "s"}. Mutual likes reveal a match.`}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-ink-600">Player 1</span>
                        <input
                          type="text"
                          value={playerOneName}
                          onChange={(e) => onPlayerOneNameChange(e.target.value)}
                          disabled={duoPhase === "p2" || isLinkedSession}
                          maxLength={18}
                          className="h-9 rounded-md border border-border bg-white px-2.5 text-sm text-ink-950 outline-none focus:border-crimson-500 disabled:bg-surface disabled:text-ink-600"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-ink-600">Player 2</span>
                        <input
                          type="text"
                          value={playerTwoName}
                          onChange={(e) => onPlayerTwoNameChange(e.target.value)}
                          maxLength={18}
                          className="h-9 rounded-md border border-border bg-white px-2.5 text-sm text-ink-950 outline-none focus:border-crimson-500"
                        />
                      </label>
                    </div>

                    {duoPhase === "p1" ? (
                      <div className="flex flex-col gap-2">
                        <Button
                          variant="primary"
                          size="md"
                          disabled={playerOneLikesCount === 0}
                          onClick={onHandOffToPartner}
                          className="w-full"
                        >
                          <UserCheck aria-hidden="true" />
                          Pass to {playerTwoName || "partner"}
                        </Button>

                        <Button
                          variant="outline"
                          size="md"
                          disabled={playerOneLikesCount === 0}
                          onClick={handleCopy}
                          className="w-full"
                        >
                          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                          {copied ? "Match link copied" : "Copy match link"}
                        </Button>
                      </div>
                    ) : null}

                    <div className="border-t border-border pt-4">
                      <div className="mb-2.5 flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-ink-950">
                          Mutual matches ({duoMatches.length})
                        </h3>
                        {duoMatches.length >= 2 ? (
                          <button
                            type="button"
                            onClick={() => pickWinner(duoMatches.map((m) => m.movie))}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-crimson-500 hover:text-crimson-600"
                          >
                            <Dices className="size-3.5" aria-hidden="true" />
                            Pick winner
                          </button>
                        ) : null}
                      </div>

                      {duoMatches.length === 0 ? (
                        <p className="text-xs text-ink-400">
                          No matches yet. Mutual likes appear here as you swipe.
                        </p>
                      ) : (
                        <ul className="divide-y divide-border" aria-label="Mutual matches">
                          {duoMatches.map((match) => (
                            <li key={match.movie.id}>
                              <button
                                type="button"
                                onClick={() => onSelectMovie(match.movie)}
                                className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left transition-colors hover:bg-surface/60"
                              >
                                <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-ink-950">
                                  <Poster
                                    src={match.movie.posterUrl}
                                    title={match.movie.title}
                                    sizes="2.5rem"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-ink-950">
                                    {match.movie.title}
                                  </p>
                                  <p className="flex items-center gap-1 text-xs font-medium text-crimson-500">
                                    <Sparkles className="size-3" aria-hidden="true" />
                                    {match.matchScore}% match · {match.movie.year ?? "TBA"}
                                  </p>
                                </div>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </>
                ) : null}
              </>
            )}
          </div>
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

            {taste.likesCount > 0 ? (
              <Button variant="outline" size="md" onClick={handleCopy} className="w-full">
                {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
                {copied ? "Match link copied" : "Share match link"}
              </Button>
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
