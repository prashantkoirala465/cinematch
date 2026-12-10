import { redirect } from "next/navigation";

import { GenreChips } from "@/components/deck/genre-chips";
import { SwipeDeck } from "@/components/deck/swipe-deck";
import { TrendingFilmstrip } from "@/components/deck/trending-filmstrip";
import { toDeckMovie } from "@/features/deck/mappers";
import type { DeckMovie, SwipeAction, SwipeRecord } from "@/features/deck/types";
import { apiFetch, getAuthenticatedUser } from "@/lib/api/server";
import {
  getDiscoverDeck,
  getTrendingShowcase,
  resolveGenreSlug,
  type DiscoverLane,
} from "@/lib/tmdb";
import { backdropUrl, posterUrl } from "@/lib/tmdb/images";

type HomePageProps = {
  searchParams: Promise<{
    genre?: string;
    lane?: string;
    tab?: string;
    page?: string;
  }>;
};

type InteractionRecord = {
  tmdbId: number;
  action: SwipeAction;
  title: string;
  year: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string;
  rating: number;
  voteCount: number;
  genres: string[];
  language: string;
  updatedAt: string;
};

const VALID_LANES = new Set<DiscoverLane>(["popular", "trending", "now_playing", "top_rated"]);
const VALID_TABS = new Set(["shortlist", "match", "taste"]);

function interactionToDeckMovie(interaction: InteractionRecord): DeckMovie {
  return {
    id: interaction.tmdbId,
    title: interaction.title,
    year: interaction.year,
    overview: interaction.overview,
    posterUrl: posterUrl(interaction.posterPath),
    backdropUrl: backdropUrl(interaction.backdropPath),
    rating: interaction.rating,
    voteCount: interaction.voteCount,
    genres: interaction.genres,
    language: interaction.language,
  };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const { genre, lane, tab, page } = params;

  const activeGenre = resolveGenreSlug(genre);
  const activeLane: DiscoverLane = VALID_LANES.has(lane as DiscoverLane)
    ? (lane as DiscoverLane)
    : "popular";
  const parsedPage = Number(page);
  const activePage =
    Number.isInteger(parsedPage) && parsedPage > 0 && parsedPage <= 500 ? parsedPage : 1;
  const initialTab = tab && VALID_TABS.has(tab) ? tab : "shortlist";

  const nextParams = new URLSearchParams();
  if (genre) nextParams.set("genre", genre);
  if (lane) nextParams.set("lane", lane);
  if (tab) nextParams.set("tab", tab);
  if (page) nextParams.set("page", page);
  const nextPath = nextParams.size > 0 ? `/?${nextParams.toString()}` : "/";

  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const [discoverMovies, showcase, interactionsResponse] = await Promise.all([
    getDiscoverDeck({ genreId: activeGenre?.id, lane: activeLane, page: activePage }),
    getTrendingShowcase(),
    apiFetch(`/interactions`),
  ]);

  const interactionsPayload = interactionsResponse.ok
    ? ((await interactionsResponse.json().catch(() => ({}))) as {
        interactions?: InteractionRecord[];
      })
    : {};

  const interactions = interactionsPayload.interactions ?? [];
  const history: SwipeRecord[] = [...interactions].reverse().map((interaction) => ({
    movie: interactionToDeckMovie(interaction),
    action: interaction.action,
  }));
  const swipedIds = new Set(interactions.map((interaction) => interaction.tmdbId));

  const deck = discoverMovies.map(toDeckMovie).filter((movie) => !swipedIds.has(movie.id));
  const deckKey = `${activeGenre?.slug ?? activeLane}-${activePage}`;

  return (
    <>
      <GenreChips activeSlug={activeGenre?.slug} activeLane={activeLane} />

      <SwipeDeck
        key={deckKey}
        movies={deck}
        history={history}
        page={activePage}
        initialTab={initialTab as "shortlist" | "match" | "taste"}
        activeGenreSlug={activeGenre?.slug}
        activeLane={activeLane}
      />

      <TrendingFilmstrip movies={showcase} />
    </>
  );
}
