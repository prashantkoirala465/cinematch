"use client";

import { Loader2, Plus, RefreshCw, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { resolveGenreSlug } from "@/lib/tmdb/genres";

import { Button } from "../ui/button";

type RoomSummary = {
  code: string;
  hostName: string;
  partnerName: string | null;
  memberCount: number;
  matchCount: number;
  genreSlug: string | null;
  lane: string;
  deckSize: number;
  isMember: boolean;
  isFull: boolean;
};

type MatchPanelProps = {
  activeGenreSlug?: string;
  activeLane?: string;
};

const LANE_LABELS: Record<string, string> = {
  popular: "Popular",
  trending: "Trending",
  now_playing: "In theatres",
  top_rated: "Top rated",
};

function deckLabel(room: RoomSummary) {
  const genre = resolveGenreSlug(room.genreSlug ?? undefined)?.name;
  const lane = LANE_LABELS[room.lane] ?? "Popular";
  return genre ?? lane;
}

export function MatchPanel({ activeGenreSlug, activeLane = "popular" }: MatchPanelProps) {
  const router = useRouter();
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadRooms = useCallback(async () => {
    try {
      const response = await fetch("/api/rooms", { cache: "no-store" });
      const payload = (await response.json().catch(() => ({}))) as {
        rooms?: RoomSummary[];
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "Could not load rooms.");
        return;
      }

      setRooms(payload.rooms ?? []);
    } catch {
      setError("Could not reach the matching service.");
    }
  }, []);

  useEffect(() => {
    // The panel loads rooms from the API when the tab mounts; refresh is manual.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadRooms();
  }, [loadRooms]);

  async function createRoom() {
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ genreSlug: activeGenreSlug, lane: activeLane }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        code?: string;
        error?: string;
      };

      if (!response.ok || !payload.code) {
        setError(payload.error ?? "Could not start a room.");
        setLoading(false);
        return;
      }

      router.push(`/rooms/${payload.code}`);
    } catch {
      setError("Could not reach the matching service.");
      setLoading(false);
    }
  }

  async function joinRoom(code: string) {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;

    setError(null);
    setPendingCode(normalized);

    try {
      const response = await fetch(`/api/rooms/${encodeURIComponent(normalized)}/join`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        code?: string;
        error?: string;
      };

      if (!response.ok || !payload.code) {
        setError(payload.error ?? "Could not join that room.");
        setPendingCode(null);
        await loadRooms();
        return;
      }

      router.push(`/rooms/${payload.code}`);
    } catch {
      setError("Could not reach the matching service.");
      setPendingCode(null);
    }
  }

  function handleJoinByCode(event: FormEvent) {
    event.preventDefault();
    void joinRoom(codeInput);
  }

  const myRooms = rooms?.filter((room) => room.isMember) ?? [];
  const openRooms = rooms?.filter((room) => !room.isMember && !room.isFull) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-ink-950">Match with someone</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-600">
          Start a room and send the code, or join someone who is already waiting. Both of you swipe
          the same deck; a film you both like becomes a match.
        </p>
      </div>

      <div className="space-y-3 border-b border-border pb-5">
        <Button
          variant="primary"
          size="md"
          onClick={createRoom}
          disabled={loading}
          className="w-full"
        >
          {loading ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Plus aria-hidden="true" />
          )}
          Start a room
        </Button>

        <form onSubmit={handleJoinByCode} className="flex gap-2">
          <input
            type="text"
            value={codeInput}
            onChange={(event) => setCodeInput(event.target.value.toUpperCase())}
            placeholder="Room code (e.g. 4K92AB)"
            maxLength={8}
            aria-label="Room code"
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-white px-2.5 text-xs font-semibold tracking-wider text-ink-950 uppercase outline-none focus:border-crimson-500"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={pendingCode !== null || codeInput.trim().length === 0}
          >
            {pendingCode && pendingCode === codeInput.trim().toUpperCase() ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            Join
          </Button>
        </form>

        {error ? (
          <p role="alert" className="text-xs text-crimson-600">
            {error}
          </p>
        ) : null}
      </div>

      {myRooms.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-ink-950">Your rooms</h3>
          <ul className="mt-2 divide-y divide-border">
            {myRooms.map((room) => (
              <li key={room.code} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-wider text-ink-950">{room.code}</p>
                  <p className="truncate text-xs text-ink-400">
                    {room.isFull
                      ? `With ${room.partnerName ?? "your partner"}`
                      : "Waiting for your partner"}
                    {room.matchCount > 0
                      ? ` · ${room.matchCount} match${room.matchCount === 1 ? "" : "es"}`
                      : ""}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/rooms/${room.code}`)}
                  disabled={pendingCode !== null}
                >
                  Open
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink-950">Waiting for a partner</h3>
          <button
            type="button"
            onClick={() => void loadRooms()}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-ink-600 hover:text-ink-950"
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {rooms === null ? (
          <p className="mt-2 flex items-center gap-2 text-xs text-ink-400">
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
            Looking for open rooms…
          </p>
        ) : openRooms.length === 0 ? (
          <p className="mt-2 text-xs leading-relaxed text-ink-400">
            No one is waiting right now. Start a room and share the code, or leave this tab open and
            refresh.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {openRooms.slice(0, 6).map((room) => (
              <li key={room.code} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-950">{room.hostName}</p>
                  <p className="truncate text-xs text-ink-400">
                    {deckLabel(room)} · {room.deckSize} films
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void joinRoom(room.code)}
                  disabled={pendingCode !== null}
                >
                  {pendingCode === room.code ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Users aria-hidden="true" />
                  )}
                  Join
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
